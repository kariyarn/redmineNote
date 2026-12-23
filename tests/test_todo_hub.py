"""할 일 모아보기(2.48): 포스트잇 체크 줄 읽기 · 한 줄만 바꾸기 · 예전 화면의 저장이 종류를 지우지 않는지.  사용: python3 tests/test_todo_hub.py [저장소 폴더]"""
import os
import sys
import tempfile

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), ".."))
os.environ["REDMINE_NOTES_HOME"] = os.environ["REDMINE_NOTES_DATA"] = tempfile.mkdtemp()
sys.path.insert(0, ROOT)
from rnotes import rm_deploy, storage, sticky  # noqa: E402

storage.init_db()
fails = 0


def t(name, ok, got=""):
    global fails
    fails += not ok
    print("ok  " if ok else "FAIL", name, "" if ok else got)


def refused(d):
    try:
        sticky.sticky_check(d)
    except ValueError:
        return True
    return False


D = "2026-12-22"
a = sticky.sticky_save({"day": D, "text": "제목\n[ ] 하나\n```\n[ ] 코드 안\n```\n  [x] 둘\n[ ]셋", "color": "blue"})
b = sticky.sticky_save({"day": D, "text": "", "kind": "todo"})
c = sticky.sticky_save({"day": D, "text": "체크 없는 메모 [ ] 가운데"})
t("종류 저장", (a["kind"], b["kind"]) == ("", "todo"))
t("모르는 종류는 일반", sticky.sticky_save({"day": D, "text": "x", "kind": "<b>"})["kind"] == "")
t("코드 상자 안은 빼고 읽기", [(x[2], x[3]) for x in sticky.check_lines(a["text"])] == [(False, "하나"), (True, "둘"), (False, "셋")], sticky.check_lines(a["text"]))
t("모아보기 대상", {r["id"] for r in sticky.sticky_todos()} == {a["id"], b["id"]}, sticky.sticky_todos())
r = sticky.sticky_check({"id": a["id"], "k": 2, "text": "셋", "done": True})
t("한 줄만 바뀜", r["text"] == "제목\n[ ] 하나\n```\n[ ] 코드 안\n```\n  [x] 둘\n[x] 셋", r["text"])
r = sticky.sticky_check({"id": a["id"], "k": 1, "text": "둘", "done": False})
t("체크 풀기 · 들여쓰기 유지", "\n  [ ] 둘\n" in r["text"], r["text"])
t("글이 바뀌었으면 거절", refused({"id": a["id"], "k": 0, "text": "다른 글", "done": True}))
t("없는 줄 거절", refused({"id": a["id"], "k": 9, "text": "하나", "done": True}))
t("없는 메모 거절", refused({"id": 9999, "k": 0, "text": "하나", "done": True}))
t("빈 추가 거절", refused({"id": b["id"], "add": "  "}))
t("추가", sticky.sticky_check({"id": b["id"], "add": "새 일\n둘째"})["text"] == "[ ] 새 일 둘째")
t("이어서 추가", sticky.sticky_check({"id": b["id"], "add": "또"})["text"] == "[ ] 새 일 둘째\n[ ] 또")
t("종류를 안 보낸 저장은 종류 유지", sticky.sticky_save({"id": b["id"], "day": D, "text": "[ ] 새 일"})["kind"] == "todo")
o = sticky.sticky_save({"day": D, "text": "# 제목\n[ ] 가\n보통 글\n  [x] 나\n```\n[ ] 코드\n```\n[ ] 다"})
r = sticky.sticky_check({"id": o["id"], "was": o["text"], "order": [2, 0, 1]})
t("순서 바꾸기: 체크 줄끼리만", r["text"] == "# 제목\n[ ] 다\n보통 글\n[ ] 가\n```\n[ ] 코드\n```\n  [x] 나", r["text"])
t("순서: 글이 바뀌었으면 거절", refused({"id": o["id"], "was": o["text"], "order": [0, 1, 2]}))
t("순서: 빠지거나 겹친 번호 거절", all(refused({"id": o["id"], "was": r["text"], "order": x}) for x in ([0, 1], [0, 0, 1], [0, 1, 3], None, [0, 1, True], "012")))
e = sticky.sticky_save({"day": D, "text": "제목\n[ ] 가\n  [x] 나\n끝"})
r = sticky.sticky_check({"id": e["id"], "k": 1, "text": "나", "set": " 새\n글 "})
t("고치기: 완료 · 들여쓰기 유지", r["text"] == "제목\n[ ] 가\n  [x] 새 글\n끝", r["text"])
t("고치기: 빈 글 · 바뀐 글 거절", refused({"id": e["id"], "k": 0, "text": "가", "set": " "}) and refused({"id": e["id"], "k": 1, "text": "나", "set": "x"}))
q = sticky.sticky_check({"id": e["id"], "k": 0, "text": "가", "del": True})
t("지우기: 그 줄만", q["text"] == "제목\n  [x] 새 글\n끝", q["text"])
t("되돌리기: 그 사이 바뀌면 거절", refused({"id": e["id"], "was": "다름", "restore": "x"}))
t("되돌리기", sticky.sticky_check({"id": e["id"], "was": q["text"], "restore": r["text"]})["text"] == r["text"])
t("만들기 양식이 요청 댓글로 인식됨", rm_deploy.deploy_comment_kind("<p>- 요청 사유:</p><p> #94000 가</p><p> #94001 나</p><p>- 반영대상: B/O</p>") == rm_deploy.deploy_comment_kind("- 요청 사유: #1 가\n- 반영대상: B/O"))
print("실패", fails)
sys.exit(1 if fails else 0)
