"""휠 버튼의 브라우저 자동 스크롤 끝내기.

크롬 · 엣지의 자동 스크롤은 휠 버튼을 누르는 순간 시작하고, 화면(JS)에서 끌 수 없다. 진짜 키 입력이 오면 끝나므로
아무 기능도 없는 키(F24)를 한 번 눌렀다 뗀다. 휠을 꾹 눌러 바로가기 패널이 열릴 때만 부른다 (web/js/pie.js pieNative)."""
import sys

VK_F24, KEYUP = 0x87, 0x0002


def tap_idle_key():
    """보냈으면 True. 윈도우가 아니거나 실패하면 False (화면이 다른 방법으로 스크롤만 멈춘다)."""
    if sys.platform != "win32":
        return False
    try:
        import ctypes
        user32 = ctypes.windll.user32
        user32.keybd_event(VK_F24, 0, 0, 0)
        user32.keybd_event(VK_F24, 0, KEYUP, 0)
        return True
    except Exception:
        return False
