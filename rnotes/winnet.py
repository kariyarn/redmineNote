"""Windows 의 인터넷 연결(WinINet)로 받기: 브라우저와 같은 프록시 설정(자동 구성 스크립트 포함) · 같은 인증서 저장소를 쓴다.
파이썬의 urllib 은 자동 프록시를 읽지 않고, 윈도우가 필요할 때 내려받는 루트 인증서도 못 써서 '브라우저는 되는데 앱만 안 되는' PC 가 있다.
updater 가 urllib 으로 안 될 때만 쓴다. 인증서 검사는 끄지 않는다. 이 모듈은 윈도우에서만 import 한다."""
import ctypes
import urllib.error
from ctypes import wintypes

_w = ctypes.WinDLL("wininet", use_last_error=True)
_H, _D, _P = ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(wintypes.DWORD)
_w.InternetOpenW.argtypes, _w.InternetOpenW.restype = [wintypes.LPCWSTR, _D, wintypes.LPCWSTR, wintypes.LPCWSTR, _D], _H
_w.InternetOpenUrlW.argtypes, _w.InternetOpenUrlW.restype = [_H, wintypes.LPCWSTR, wintypes.LPCWSTR, _D, _D, ctypes.c_size_t], _H
_w.InternetSetOptionW.argtypes, _w.InternetSetOptionW.restype = [_H, _D, ctypes.c_void_p, _D], wintypes.BOOL
_w.InternetReadFile.argtypes, _w.InternetReadFile.restype = [_H, ctypes.c_void_p, _D, _P], wintypes.BOOL
_w.HttpQueryInfoW.argtypes, _w.HttpQueryInfoW.restype = [_H, _D, ctypes.c_void_p, _P, _P], wintypes.BOOL
_w.InternetCloseHandle.argtypes, _w.InternetCloseHandle.restype = [_H], wintypes.BOOL

PRECONFIG = 0                                   # 윈도우(브라우저)의 프록시 설정 그대로
RELOAD, NO_CACHE, NO_UI, NO_COOKIES = 0x80000000, 0x04000000, 0x00000200, 0x00080000
OPT_CONNECT_TIMEOUT, OPT_SEND_TIMEOUT, OPT_RECEIVE_TIMEOUT = 2, 5, 6
Q_CONTENT_LENGTH, Q_STATUS, Q_NUMBER = 5, 19, 0x20000000


class WinResponse:
    """urlopen 의 응답처럼 쓴다: read(n) · headers.get("Content-Length") · with."""

    def __init__(self, url, headers, timeout):
        self._s = self._r = None
        agent = headers.get("User-Agent") or "RedmineNotes2"
        rest = "".join(f"{k}: {v}\r\n" for k, v in headers.items() if k != "User-Agent")
        try:
            self._s = _w.InternetOpenW(agent, PRECONFIG, None, None, 0)
            if not self._s:
                self._fail()
            ms = wintypes.DWORD(int(timeout * 1000))
            for o in (OPT_CONNECT_TIMEOUT, OPT_SEND_TIMEOUT, OPT_RECEIVE_TIMEOUT):
                _w.InternetSetOptionW(self._s, o, ctypes.byref(ms), 4)
            self._r = _w.InternetOpenUrlW(self._s, url, rest or None, len(rest), RELOAD | NO_CACHE | NO_UI | NO_COOKIES, 0)
            if not self._r:
                self._fail()
            self.status = self._num(Q_STATUS) or 0
            n = self._num(Q_CONTENT_LENGTH)
            self.headers = {} if n is None else {"Content-Length": str(n)}
            if self.status >= 400:
                raise urllib.error.HTTPError(url, self.status, "", None, None)
        except BaseException:
            self.close()
            raise

    @staticmethod
    def _fail():
        code = ctypes.get_last_error()
        raise OSError(f"WinINet {code}")

    def _num(self, what):
        v, size = wintypes.DWORD(), wintypes.DWORD(4)
        return v.value if _w.HttpQueryInfoW(self._r, what | Q_NUMBER, ctypes.byref(v), ctypes.byref(size), None) else None

    def read(self, n=None):
        if n is None:
            out = []
            while True:
                b = self.read(65536)
                if not b:
                    return b"".join(out)
                out.append(b)
        buf, got = ctypes.create_string_buffer(n), wintypes.DWORD()
        if not _w.InternetReadFile(self._r, buf, n, ctypes.byref(got)):
            self._fail()
        return buf.raw[:got.value]

    def close(self):
        for h in (self._r, self._s):
            if h:
                _w.InternetCloseHandle(h)
        self._r = self._s = None

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.close()


def win_open(url, headers, timeout=20):
    return WinResponse(url, headers, timeout)
