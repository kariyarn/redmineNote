"""실제 윈도우의 크롬에서 마우스 버튼을 진짜로 눌러 본다 (깃허브 windows 러너용, 시험용 데이터만 쓴다).

휠 짧게 = 브라우저 자동 스크롤 그대로 · 꾹 = 패널로 바뀌고 자동 스크롤과 커서 모양이 남지 않는지 · 뒤로/앞으로 버튼으로도 열리는지.
필요한 것: pip install playwright (브라우저는 설치된 크롬을 쓴다)"""
import ctypes
import os
import re
import subprocess
import sys
import time
from ctypes import wintypes

from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")
U = ctypes.windll.user32
U.SetProcessDPIAware()


class CURSORINFO(ctypes.Structure):
    _fields_ = [("cbSize", wintypes.DWORD), ("flags", wintypes.DWORD), ("hCursor", ctypes.c_void_p), ("pt", wintypes.POINT)]


def cursor():
    ci = CURSORINFO(cbSize=ctypes.sizeof(CURSORINFO))
    U.GetCursorInfo(ctypes.byref(ci))
    return ci.hCursor


BTN = {"left": (2, 4, 0), "wheel": (0x20, 0x40, 0), "back": (0x80, 0x100, 1), "fwd": (0x80, 0x100, 2)}


def move(x, y):
    U.SetCursorPos(int(x), int(y))
    U.mouse_event(1, 1, 0, 0, 0)      # 자리만 바꾸면 창에 알림이 안 갈 수 있어 조금 움직여 준다
    time.sleep(.06)


def down(b):
    U.mouse_event(BTN[b][0], 0, 0, BTN[b][2], 0)


def up(b):
    U.mouse_event(BTN[b][1], 0, 0, BTN[b][2], 0)


bad = 0


def ck(name, ok, info=""):
    global bad
    bad += not ok
    print(("ok   " if ok else "FAIL ") + name, info, flush=True)


root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen([sys.executable, "-u", os.path.join(root, "tests", "test_comment_browser.py"), "--serve"], cwd=root,
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace")
try:
    url = None
    for line in srv.stdout:
        print("[서버]", line.rstrip())
        m = re.match(r"APP (\S+)", line)
        if m:
            url = m.group(1)
            break
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome", headless=False, args=["--window-position=0,0", "--window-size=1000,720"])
        p = b.new_page(no_viewport=True)
        E = p.evaluate
        p.goto(url)
        p.wait_for_function("typeof all!=='undefined'&&all.length>0&&uiSynced")
        E("()=>{S.patchnote_seen=cfg.appVersion;return saveS('patchnote_seen',cfg.appVersion)}")      # 새 버전 안내가 시험 중에 뜨지 않게
        time.sleep(1.5)
        E("""()=>{const w=document.querySelector('#wdlg.show #wyes');if(w)w.click();delete ui.pieHold;delete ui.pieMouse;ui.pieKeep=[];ui.keys={};setNav('history');openNote(all[0].issue_id);
          const f=document.createElement('div');f.style.height='4000px';document.querySelector('.notemain').prepend(f);
          window.L=[];const T=()=>Math.round(performance.now()%100000),log=(...a)=>L.push(a.join(':')+'@'+T());
          for(const t of ['mousedown','mouseup','mousemove','keydown','pointercancel','auxclick'])document.addEventListener(t,e=>0),addEventListener(t,e=>log(t,e.code||e.button,e.buttons??'',e.clientX??'',e.clientY??''),true);
          for(const t of ['blur','focus','popstate','resize'])addEventListener(t,()=>log(t));
          const s0=pieShow,c0=pieClose;window.pieShow=(...a)=>{log('OPEN');return s0(...a)};window.pieClose=()=>{if(pie.el)log('CLOSE');return c0()}}""")
        r = E("[screenX+(outerWidth-innerWidth)/2,screenY+outerHeight-innerHeight,innerWidth,innerHeight,devicePixelRatio]")
        k = r[4]
        X, Y = (r[0] + r[2] * .55) * k, (r[1] + r[3] * .5) * k
        top = lambda: E("Math.round($('#center').scrollTop)")
        opened = lambda: E("!!pie.el")

        def state(when):
            print("INFO", when, E('''()=>JSON.stringify({busy:appBusy(),rec:ctxRec,wdlg:$('#wdlg.show')?.textContent.slice(0,80),modal:$('#modal').className+'|'+$('#modal').textContent.trim().slice(0,60),view,
              at:(e=>e&&e.tagName+'#'+e.id+'.'+e.className+' '+getComputedStyle(e).cursor)(document.elementFromPoint(542,410)),mice:pieMice(),keep:ui.pieKeep,focus:document.hasFocus()})'''), flush=True)

        def reset():
            E("$('#center').scrollTop=1500;L.length=0")
            move(X, Y - 60)
            move(X, Y)
            time.sleep(.2)
        # 노트 맨 위에 끼워 넣은 빈 자리라 평소 커서는 화살표
        reset()
        base = cursor()
        down("left"), up("left")
        time.sleep(.2)
        down("wheel"), time.sleep(.08), up("wheel")
        time.sleep(.3)
        ck("짧게: 패널 없음 · 자동 스크롤 커서", not opened() and cursor() != base)
        move(X, Y + 90)
        time.sleep(.5)
        ck("짧게: 윈도우 자동 스크롤이 움직인다", top() > 1520, top())
        down("left"), up("left")
        time.sleep(.3)
        move(X, Y)
        time.sleep(.2)
        ck("클릭하면 끝난다", cursor() == base)

        for name, dx in (("제자리에서 떼기", 0), ("조금 움직여 떼기", 8), ("칸 위에서 떼기", 100)):
            reset()
            E("()=>{pie.ran=0;pieRun=()=>{pie.ran=1}}")
            down("wheel")
            time.sleep(.6)
            ck(f"꾹({name}): 열린다", opened(), E("L.join(' ')"))
            ck(f"꾹({name}): 여는 순간 커서가 원래대로", cursor() == base)
            if dx:
                move(X, Y - dx)
            time.sleep(.2)
            up("wheel")
            time.sleep(.4)
            ck(f"꾹({name}): 닫힌다", not opened() and E("pie.ran") == (1 if dx == 100 else 0), E("pie.ran+' '+L.join(' ')"))
            move(X, Y + 90)
            time.sleep(.4)
            ck(f"꾹({name}): 스크롤 · 커서가 남지 않는다", top() == 1500 and cursor() == base, f"{top()} {cursor() == base} {E('L.join(" ")')}")
            state(name)
            down("left"), up("left")
            time.sleep(.1)

        E("()=>{ui.pieHold=0;pie.ran=0}")
        reset()
        down("wheel"), time.sleep(.08), up("wheel")
        time.sleep(.4)
        ck("누르자마자: 떼도 떠 있다", opened(), E("L.join(' ')"))
        move(X, Y - 100)
        down("left"), up("left")
        time.sleep(.4)
        ck("누르자마자: 칸을 클릭하면 실행", not opened() and E("pie.ran") == 1)
        move(X, Y + 90)
        time.sleep(.3)
        ck("누르자마자: 스크롤 · 커서가 남지 않는다", top() == 1500 and cursor() == base)
        E("()=>{delete ui.pieHold}")
        state("설정 열기 전")
        E("pieClose();ui.setTab='pie';openSettings()")
        p.wait_for_selector("[data-pmadd]")
        for name, code in (("back", "M3"), ("fwd", "M4")):
            q = E("(()=>{const e=$('[data-pmadd]');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return [r.left+8,r.top+8]})()")
            move((r[0] + q[0]) * k, (r[1] + q[1]) * k)
            time.sleep(.1)
            E("L.length=0")
            down("left"), up("left")
            time.sleep(.3)
            down(name), time.sleep(.08), up(name)
            time.sleep(.4)
            ck(f"{name}: 설정에서 눌러 넣기", E(f"pieMice().includes('{code}')&&!ctxRec"), E("L.join(' ')"))
        state("설정")
        E("closeSettings()")
        for name in ("back", "fwd"):
            E("()=>{setNav('today');setNav('history');openNote(all[0].issue_id);pie.ran=0}")
            E("()=>{const f=document.createElement('div');f.style.height='4000px';document.querySelector('.notemain').prepend(f)}")
            reset()
            down(name)
            time.sleep(.15)
            move(X + 4, Y + 3)
            time.sleep(.4)
            ck(f"{name}: 꾹 누르면 열린다", opened(), E("L.join(' ')"))
            move(X, Y - 100)
            ck(f"{name}: 옮기는 동안 열려 있다", opened())
            up(name)
            time.sleep(.4)
            ck(f"{name}: 떼면 실행", not opened() and E("pie.ran") == 1 and E("view") == "note", E("L.join(' ')"))
        E("L.length=0")
        reset()
        was = E("nav+view")
        down("back"), time.sleep(.06), up("back")
        time.sleep(.5)
        ck("back: 짧게 누르면 뒤로", E("nav+view") != was and not opened(), E("nav+view") + " " + E("L.join(' ')"))
        b.close()
finally:
    srv.terminate()
print("실패", bad)
sys.exit(1 if bad else 0)
