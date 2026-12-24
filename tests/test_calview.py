"""큰 달력(2.54): 등록 시각 채우기 · 날짜별 모으기 · 화면. 가짜 레드마인만 쓴다.  사용: python3 tests/test_calview.py [화면을 저장할 폴더]  (playwright 가 없으면 화면 시험은 건너뛴다)"""
import json
import os
import signal
import sqlite3
import subprocess
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
proc = subprocess.Popen([sys.executable, os.path.join(HERE, "start_ui_test.py"), os.path.join(HERE, "..", "main.py")], stdout=subprocess.PIPE, text=True)
fails = 0


def chk(name, ok, got=""):
    global fails
    fails += not ok
    print("PASS" if ok else "FAIL", name, "" if ok else got)


def call(path, body=None):
    req = urllib.request.Request(BASE + path, data=None if body is None else json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json", "Origin": BASE}, method="GET" if body is None else "POST")
    return json.loads(urllib.request.urlopen(req, timeout=60).read())


try:
    _, BASE, home = proc.stdout.readline().split(maxsplit=2)
    notes = {n["issue_id"]: n for n in call("/api/notes")}
    chk("새로 받은 일감에 등록 시각", notes[200]["created_on"] == "2026-10-01T01:00:00Z", notes[200]["created_on"])
    db = next(os.path.join(r, f) for r, _, fs in os.walk(home.strip()) for f in fs if f == "notes.db")
    con = sqlite3.connect(db, timeout=10)
    with con:
        con.execute("UPDATE notes SET created_on=''")
        con.execute("INSERT INTO notes (issue_id, subject, roles, journals, updated_on, author_id) VALUES (99001,'지워진 일감','담당자','[]','2001-01-01T00:00:00Z',1)")
    con.close()
    call("/api/sync", {"from": "2026-10-01", "to": "2026-10-31"})
    notes = {n["issue_id"]: n for n in call("/api/notes")}
    chk("예전 일감은 가져오기에서 채움", notes[200]["created_on"] == "2026-10-01T01:00:00Z", notes[200]["created_on"])
    chk("목록에 없는 일감은 다시 묻지 않게 표시", notes[99001]["created_on"] == "-", notes[99001]["created_on"])
    call("/api/progress", {"issue_id": 200, "day": "2026-10-05", "text": "원인 확인함"})
    call("/api/sticky", {"day": "2026-10-05", "text": "회의 준비\n[x] 자료 <b>인쇄</b>", "remind_time": "14:00"})
    call("/api/sticky", {"day": "2026-10-04", "until": "2026-10-06", "text": "기간 메모", "color": "blue"})
    call("/api/trouble", {"title": "배치 멈춤", "day": "2026-10-05"})
    call("/api/settings", {"patchnote_seen": call("/api/config")["appVersion"]})
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("SKIP 화면 시험 (playwright 없음)")
        raise SystemExit(fails > 0)
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1600, "height": 1000}, timezone_id="Asia/Seoul")
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE)
        pg.wait_for_selector("#list .nrow, #list [data-id]")
        pg.evaluate("sbc.y=2026;sbc.m=9;sbcLoad()")
        pg.wait_for_function("sbc.items.length===2")
        if pg.locator('#sbCal [data-cd="2026-10-05"]').count() == 0:
            pg.click('#sbCal [data-sc="tog"]')
        pg.click('#sbCal [data-cd="2026-10-05"]')
        pg.wait_for_selector("#calD .cale.m")
        pg.wait_for_function("document.querySelector('#calD').innerText.includes('배치 멈춤')")
        tx = pg.inner_text("#calD")
        for w in ("10월 5일", "회의 준비", "자료 <b>인쇄</b>", "기간 메모", "진행 기록: 원인 확인함", "배치 멈춤", "캡처 첨부합니다", "상태 접수 → 최종확인요청", "14:00"):
            chk("그 날에 보임: " + w, w in tx, tx)
        chk("체크 표시 (앱이 글자를 아이콘으로 바꿔 그린다)", pg.locator("#calD .cale.m .x svg").count() == 1)
        chk("왼쪽 달력에도 고른 날", pg.locator("#sbCal .sbc-d.sel").get_attribute("data-cd") == "2026-10-05")
        if len(sys.argv) > 1:
            pg.screenshot(path=os.path.join(sys.argv[1], "cal.png"))
        pg.click('#calM [data-cvd="2026-10-01"]')
        pg.wait_for_function("document.querySelector('#calD').innerText.includes('10월 1일')")
        tx = pg.inner_text("#calD")
        chk("받은 일감: 등록된 날", "#93599" in tx and "새 일감" in tx, tx)
        # 담당이 다른 사람 → 나 로 바뀐 날. UTC 16시 = 한국 다음 날
        r = pg.evaluate("""()=>{const n={...all.find(n=>n.issue_id===200),roles:"담당자",created_on:"2026-10-01T01:00:00Z",
          changes:[{created_on:"2026-10-07T16:00:00Z",user:"김",items:[{label:"담당자",old:"김",new:cfg.meName.split("").join(" ")}]}]};
          return calRecv(n).map(x=>[calAt(x.at)[0],!!x.born])}""")
        chk("받은 일감: 나에게 넘어온 날 (이 PC 날짜)", r == [["2026-10-08", False]], r)
        pg.keyboard.press("ArrowRight")
        chk("방향키로 다음 날", pg.evaluate("calDay") == "2026-10-02")
        pg.click('#calM [data-cvf="recv"]')
        chk("종류 끄기", pg.locator("#calM .calc-l .cv-recv").count() == 0 and "calHide" in pg.evaluate("JSON.stringify(ui)"))
        pg.click('#calM [data-cvf="recv"]')
        pg.click('#calM [data-cv="-1"]')
        pg.wait_for_function("document.querySelector('#calM h2').innerText==='2026년 9월'")
        pg.click('#sbCal [data-sc="1"]')
        pg.wait_for_function("document.querySelector('#calM h2').innerText==='2026년 10월'")
        pg.click('#calM [data-cvd="2026-10-05"]')
        pg.click('#calD .cale:has-text("캡처 첨부합니다")')
        pg.wait_for_selector("#sec-cm .cal-hit")
        chk("댓글을 누르면 그 노트의 댓글로", pg.evaluate("[nav,view,cur].join()") == "cal,note,200")
        pg.evaluate("goBack()")
        pg.wait_for_selector("#calD .cale.m")
        chk("뒤로 = 보던 날 그대로", pg.evaluate("calDay") == "2026-10-05")
        pg.click("#calBoard")
        pg.wait_for_selector("#cork .stk")
        chk("메모 보드로", pg.evaluate("[nav,memoDay].join()") == "memo,2026-10-05")
        pg.evaluate("calGo('2026-10-05')")
        pg.wait_for_selector("#calD .cale.m")
        pg.click("#calD .cale.m >> nth=0")
        pg.wait_for_selector("#cork .stk.found")
        chk("메모를 누르면 그 메모로", True)
        for w, theme, design in ((1180, "dark", "v2"), (860, "light", "classic")):
            pg.set_viewport_size({"width": w, "height": 900})
            pg.evaluate(f"ui.theme='{theme}';ui.design='{design}';applyTheme();calGo('2026-10-05')")
            pg.wait_for_selector("#calD .cale.m")
            over = pg.evaluate("(()=>{const c=document.querySelector('#center');return c.scrollWidth-c.clientWidth})()")
            chk(f"가로로 넘치지 않음 {w}px", over <= 0, over)
            if len(sys.argv) > 1:
                pg.wait_for_timeout(400)
                pg.screenshot(path=os.path.join(sys.argv[1], f"cal{w}.png"))
        chk("화면 오류 없음", not errs, errs)
        b.close()
finally:
    proc.send_signal(signal.SIGINT)
    try:
        proc.wait(timeout=15)
    except subprocess.TimeoutExpired:
        proc.kill()
print("실패", fails)
sys.exit(1 if fails else 0)
