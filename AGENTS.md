# AGENTS.md — 레드마인 노트 2 전체 프로그램 가이드 (AI 에이전트용)

> 이 문서는 AI 코딩 에이전트가 이 저장소를 빠르게 이해하고 안전하게 고칠 수 있도록 정리한 **구조 · 규칙 · 작업 절차** 문서입니다.
> 사람용 소개 · 설치 안내는 `README.md`, 버전별 변경은 `docs/CHANGELOG.md` 를 보세요.
> 기준: `main` @ `8a94d74` · 앱 버전 `2.44.0` (`rnotes/config.py` 의 `APP_VERSION`) · 작성일 2026-12-07.
> 코드가 이 문서와 다르면 **코드가 맞습니다**. 고친 뒤에는 이 문서도 함께 고쳐 주세요.

---

## 0. 한눈에 보기 (TL;DR)

| 항목 | 값 |
|---|---|
| 무엇 | 레드마인(Redmine) 일감을 PC 로컬 노트로 모으고 처리 내용 · 코드 · 이유를 기록하는 **개인용 Windows 데스크톱 도구** |
| 형태 | 파이썬 로컬 HTTP 서버(`127.0.0.1:8791`) + 같은 서버가 내려주는 순수 HTML/CSS/JS 화면. 크롬/엣지 `--app` 모드 창으로 띄움 |
| 언어 | Python 3.10+ (표준 라이브러리만) · 바닐라 JS (프레임워크 · 번들러 · npm 없음) |
| 외부 의존성 | **없음**. 추가 금지 (README "기여하기" 3번) |
| 저장소 | SQLite `notes.db` (`%APPDATA%\RedmineNotes2`, `REDMINE_NOTES_HOME` 으로 변경 가능) |
| 시작점 | `python main.py` → `rnotes/main.py:run()` |
| 배포 | PyInstaller 단일 exe(`build.bat`) + Inno Setup 설치 파일(`installer/RedmineNotes2.iss`), GitHub Actions(`.github/workflows/build.yml`) |
| 대상 OS | Windows 10/11. Linux 에서도 서버 · 시험은 돌아감 (트레이 · 앱 창 · 알림 창 · DPAPI 는 윈도우 전용이라 건너뜀) |
| 화면/주석/커밋 언어 | **한국어**. 쉬운 우리말 위주("가져오기", "일감", "올리기") 로 쓰는 것이 이 저장소의 문체 |

---

## 1. 절대 규칙 (어기면 안 되는 것)

1. **외부 패키지 금지**: `import` 는 파이썬 표준 라이브러리, 화면은 브라우저 기본 API 만. CDN · npm 패키지 · pip 패키지를 추가하지 않는다.
2. **레드마인 쓰기는 좁게**: 앱이 레드마인에 쓰는 것은 **신규 댓글 · 첨부파일 · 상태 · 담당자/개발담당자** 뿐이며, **사용자가 버튼을 직접 눌렀을 때만** 보낸다.
   - 제목 · 본문 · 기간 쓰기, 기존 댓글 수정, 첨부 삭제 기능을 만들지 않는다 (`rnotes/rm_write.py` 상단 주석, `WRITE_FIELDS` 허용 목록).
   - 응답이 불분명한(타임아웃 등) 쓰기를 **자동으로 재전송하지 않는다**. `write_requests` 표에 PUT 전 의도를 기록하고, 미확정이면 사용자가 확인하게 한다.
   - 업로드 토큰 · 파일 바이너리를 DB 에 저장하지 않는다 (메모리 `_REQUESTS` 에만).
3. **인증 요청은 리다이렉트를 모두 거절**한다 (`rnotes/http_client.py`, 같은 origin 포함). API 키가 다른 곳으로 새지 않게.
4. **서버는 127.0.0.1 에서만** 열리고, `Handler._guard` 가 Host(DNS 리바인딩) · Origin/`Sec-Fetch-Site`(CSRF) 를 검사한다. 이 검사를 우회하는 경로를 만들지 않는다.
5. **HTML 은 허용 목록으로 거른다**: 위키 본문(`rnotes/wiki.py`), 댓글(`rnotes/comment_format.py`, `web/js/comment_editor.js` 의 `CommentCodec`), 레드마인 이미지 프록시(`/api/rm/img` 는 정해진 경로 패턴만). 거르기를 느슨하게 하지 않는다.
6. **DB 스키마는 "추가만"**: `storage.init_db()` 에서 `CREATE TABLE IF NOT EXISTS` / `PRAGMA table_info` 확인 후 `ALTER TABLE ... ADD COLUMN`. 칼럼 삭제 · 이름 변경 · 형 변경 금지 (낮은 버전 앱도 같은 DB 를 열 수 있어야 하고, 정식/베타가 같은 DB 를 쓴다).
7. **`rnotes/channel.py` 는 저장소에서 늘 `CHANNEL = "stable"`, `BUILD = ""`**. 베타 값은 CI 가 빌드 때만 바꿔 쓴다.
8. **시험은 실제 레드마인 · 실제 사용자 데이터를 쓰지 않는다**. 가짜 서버(`tests/fake_rm_write.py`, `tests/fake_github.py`)와 임시 홈, 루프백 전용 네트워크 가드(`tests/isolated_env.py`)를 쓴다. 실제 레드마인 주소 · API 키 · 회사 데이터를 커밋하지 않는다.
9. **API 키는 화면으로 돌려주지 않는다**. 윈도우에서는 DPAPI 로 암호화해 `config.json` 에 저장 (`rnotes/secret.py`).

---

## 2. 저장소 지도

```
main.py                     시작점 (from rnotes.main import run)
run.bat / build.bat         소스 실행 / exe 빌드 (PyInstaller --onefile --noconsole, web/ 와 icon.ico 포함)
rnotes/                     서버 (파이썬 패키지, 기능별 모듈)
web/index.html              화면 뼈대 + CSS/JS 불러오기 (<script> 순서 중요)
web/css/*.css               기능별 스타일 (v2.css = 새 디자인 전용)
web/js/*.js                 기능별 스크립트 (모두 한 전역 범위를 공유, 모듈 시스템 없음)
tests/                      시험 (파이썬 HTTP 통합 시험 + Node DOM 대역 시험 + 가짜 서버)
tools/make_icon.py          아이콘 생성
tools/make_version_info.py  exe 속성(버전 정보) 파일 생성 (build.bat 이 부름)
installer/RedmineNotes2.iss Inno Setup 설치 스크립트 (/DAppVer, /DChannel)
docs/CHANGELOG.md           버전별 변경 기록 (최신이 위)
.github/workflows/build.yml CI: PR 확인 빌드 · 머지 시 베타 릴리스 · 수동 실행 시 정식 릴리스
```

### 2.1 서버 모듈 (`rnotes/`)

**의존 방향 (위 → 아래로만 import)**: `config → storage → (http_client, textutil) → redmine → rm_write / rm_deploy / 기능 모듈 → http_handler → lifecycle/main`. 거꾸로 import 하지 않는다 (순환 import 방지).

| 모듈 | 역할 | 핵심 이름 |
|---|---|---|
| `config.py` | 경로 · 상수 · 첫 실행 준비(`bootstrap`) · 공유 상태 | `APP_VERSION`, `PORT`, `CHANNEL`/`BETA`, `HOME_DIR`, `DATA_DIR`, `DB_PATH`, `SETTING_KEYS`, `conn`(url/key/dev_field), `STATE`(dict), `RUN`(tray/popup) |
| `channel.py` | 실행 채널(stable/beta) · 빌드 커밋. CI 가 덮어씀 | `CHANNEL`, `BUILD` |
| `storage.py` | SQLite 연결 · 스키마(`init_db`) · 설정값 · 로컬 백업/복원 · 업그레이드 전 백업 | `db()`, `init_db()`, `get_settings()`, `save_config()`, `snapshot_zip()`, `restore_bytes()`, `ensure_daily_backup()` |
| `http_client.py` | 인증 요청 공통 전송, 모든 리다이렉트 거절 | `open_authenticated()`, `RedirectBlocked` |
| `textutil.py` | 레드마인 HTML → 일반 글자 | `plain()` |
| `redmine.py` | 레드마인 **읽기**: API 호출 · 캐시 · 가져오기(`sync`) · 일감 저장(`upsert_issue`) · 연관 일감 | `rm_get`, `sync`, `fetch_ids`, `fetch_linked`, `rm_issue`, `rm_put`, `rm_upload`, `cached` |
| `rm_write.py` | 레드마인 **쓰기**(댓글 · 첨부 · 상태 · 담당자) · 첨부 목록 · 미확정 요청 복구 | `do_write`, `preview_write`, `recover_write`, `parse_write_request`, `WRITE_FIELDS`, `MAX_FILE_SIZE`(20MB)/`MAX_FILES_SIZE`(50MB)/`MAX_FILES`(10) |
| `write_requests.py` | PUT 전 의도 기록 · 미확정 요청 차단 · 중복 전송 방지 | `begin`, `set_state`, `unresolved`, `recently_succeeded` |
| `comment_format.py` | 댓글 형식 · HTML 태그/속성/URL 허용 목록 검증 · 이미지 경로 판정 | `check_format`, `image_path`, `attachment_image_url` |
| `rm_deploy.py` | 레드마인 검색 · 배포요청 일감과 진행(로켓) 상태 | `rm_search`, `rm_peek`, `deploy_issues`, `deploy_state` |
| `sticky.py` / `alarms.py` / `memoimg.py` | 포스트잇 메모 저장 / 메모 알림 · 달력 / 메모 사진 파일(`memo_img/`) | `sticky_save`, `alarms_due`, `alarm_ack`, `sticky_calendar` |
| `holidays.py` | 한국 공휴일 내장 표(2026~2028) + 설정 `holiday_extra` | `holiday_dates`, `extra_days` |
| `autosync.py` | 자동 가져오기 스레드 (영업일 08:30~18:30, 최대 7일) | `autosync_loop`, `status` |
| `gitbackup.py` | 개인 비공개 GitHub 저장소로 DB 스냅샷 백업 · 시점 목록 · 복원 | `loop`, 경로 `/api/gitbackup/*` |
| `updater.py` | 앱 안 업데이트 (Releases 확인 → 받기 → 크기/SHA-256 검증 → 교체 후 재시작). 설치 방식 `installer`/`exe`/`source` | `loop`, `/api/update*` |
| `wiki.py` | 업무 위키 (나무 구조 문서, HTML 허용 목록, 주제 잠금(PBKDF2), 변경 이력, 사진은 DB `wiki_img`) | `wiki_save`, `wiki_move`, `wiki_delete`, `Locked` |
| `queries.py` | 보관함: 코드/쿼리 (버전 메모 포함) | `query_save`, `query_versions`, `query_restore` |
| `commands.py` | 보관함: 명령어(댓글 단축어) · 명령어 변수(상수/JS 함수, 실행은 화면 Worker) | `command_save`, `var_save` |
| `trouble.py` | 트러블슈팅 문서 | `trouble_save` |
| `downloads.py` | 앱 안 다운로드 ("다운로드" 폴더에 서버가 직접 저장) | `/api/dl/*` |
| `attention.py` | 사용자가 창을 안 보고 있을 때 작업 표시줄 반짝임 · 윈도우 알림 | `notify` |
| `fonts.py` | 등록한 글꼴 목록 | `font_files` |
| `http_handler.py` | **모든 HTTP 경로**: 요청 검사, `/`, `/static/*`, `/api/*`, `/fonts/*` | `Handler`(`do_GET`/`do_POST`/`do_DELETE`), `Server` |
| `lifecycle.py` | 창 열기 · 트레이 · 유휴 자동 종료 · 알림 스케줄러 · 종료 | `open_browser`, `idle_watchdog`, `alarm_loop`, `shutdown` |
| `main.py` | `run()`: 다른 채널 실행 검사 → `init_db` → 서버 bind(실패 = 이미 실행 중) → 백업 · 트레이 · 스레드 시작 → `serve_forever` | `run` |
| `appwin.py` · `tray.py` · `popup.py` · `secret.py` | **윈도우 전용**(ctypes): 크롬/엣지 앱 창 · 트레이 아이콘 · 오른쪽 아래 알림 창 · DPAPI | — |

### 2.2 실행 흐름 (`rnotes/main.py:run`)

1. 콘솔 출력 안전화 (창 없는 exe 대비).
2. `other_channel_running()`: 정식(8791)↔베타(8792) 중 다른 쪽이 켜져 있으면 알리고 종료 (같은 DB 공유 때문). `REDMINE_NOTES_PORT` 를 지정하면 검사 안 함.
3. `init_db()` (업그레이드 전 자동 백업 → 스키마 보강 → 기본값 넣기). 메모/위키 사진 정리.
4. `Server(("127.0.0.1", PORT), Handler)` bind. 실패하면 "이미 실행 중" → 실행 중인 서버에 `/api/second-launch` 를 보내고 종료.
5. 일일 백업 · 트레이 · 알림 창 · 브라우저(앱 창) 열기.
6. 데몬 스레드: `alarm_loop`, `autosync_loop`, `gitbackup_loop`, `update_loop`, (`IDLE_QUIT_SEC>0` 이면) `idle_watchdog`.
7. `httpd.serve_forever()` (ThreadingHTTPServer: 요청마다 스레드).

모듈 import 시점 부작용 주의: `config.py` 를 import 하면 **즉시** `bootstrap()` 이 돌아 홈/데이터 폴더를 만들고 설정을 읽는다. 시험 · 스크립트에서는 import 전에 `REDMINE_NOTES_HOME` 을 임시 폴더로 지정할 것.

### 2.3 공유 상태

- `config.conn` — 레드마인 `url`, `key`, `dev_field`(개발담당자 사용자 지정 필드 ID, 기본 `"18"`), `key_problem`.
- `config.STATE` — `served`, `me_id`/`me_name`(내 레드마인 사용자), `newer_db`(DB 가 더 새 버전에서 만들어짐), `last_ping`/`last_active`(화면 생존 신호), `started`.
- `config.RUN` — `tray`, `popup` 객체.
- DB 연결은 공유하지 않는다: 매번 `with db() as c:` 로 새로 연다 (`timeout=30`, `row_factory=sqlite3.Row`).

---

## 3. 데이터 모델 (SQLite `notes.db`, `storage.init_db`)

| 표 | 내용 | 비고 |
|---|---|---|
| `notes` | 일감 1건 = 1행. 레드마인 사본(`subject, project, tracker, rm_status, author, assignee, updated_on, description, desc_raw, journals(JSON), changes(JSON), roles`) + 내 기록(`requirement, action, code_change, reason, work_status, starred, rec_mode`) | PK `issue_id` |
| `terms` | 주제 사전 용어 (`term`, `aliases`, `description`) | |
| `links` | 일감 간 관계 (`src, dst, kind`) | |
| `skipped` | 권한 없음/삭제로 못 받는 일감 (재시도 방지) | |
| `settings` | 키-값 설정. 화면에서 쓰는 키는 `config.SETTING_KEYS` 에 있어야 `/api/settings` POST 로 저장됨. 내부 키: `app_version`, `cmd_vars_seeded`, `downloads` 등 | |
| `progress` | 일감별 날짜별 진행 기록 | |
| `todos` | 노트별 할 일 체크리스트 (`archived_at` = 보관) | |
| `annotations` | 원문 꾸미기(형광펜 · 밑줄 · 메모). 레드마인 원문은 건드리지 않음 | |
| `code_notes` | 코드 이력에서 이름별 내 설명 | |
| `write_log` | 앱이 레드마인에 쓴 기록 | |
| `write_requests` | PUT 전 의도 기록 (`state`, `context` — 토큰/바이너리 없음) | |
| `sticky`, `sticky_alarm` | 포스트잇 메모(하루 = 보드 한 장), 메모 알림 확인/미루기 | 사진은 파일(`memo_img/`), 백업에 안 들어감 |
| `wiki`, `wiki_img`, `wiki_versions` | 업무 위키 문서(나무), 사진(BLOB, 백업에 들어감), 변경 이력(문서당 최근 20) | |
| `trouble` | 트러블슈팅(증상/원인/해결/참고) | |
| `queries`, `query_versions` | 코드/쿼리 보관함과 버전 메모 | |
| `commands`, `cmd_vars` | 명령어(단축어 → 댓글 문구), 명령어 변수(상수/함수). 기본 변수는 `DEFAULT_CMD_VARS` 를 판(번호)마다 한 번만 넣음 | |

파일:
- `HOME_DIR` (`%APPDATA%\RedmineNotes2`): `config.json`(URL · 암호화된 API 키 · 개발담당자 필드), `location.json`(데이터 위치 포인터), `gitbackup.json`.
- `DATA_DIR` (기본 = `HOME_DIR`, 설정에서 옮길 수 있음): `notes.db`, `backups/`(자동 14개 + 업그레이드 전 5개), `fonts/`, `memo_img/`.

---

## 4. HTTP API (`rnotes/http_handler.py`)

모든 응답은 JSON(`send_json`), 오류는 `{"error": "..."}` + 상태 코드. POST 본문은 JSON(댓글 쓰기 `/api/rm/write` 만 multipart 가능, 최대 80MB). 처리 중 예외는 500 + 메시지로 화면에 보인다. 경로 추가 = `do_GET`/`do_POST`/`do_DELETE` 의 `elif u.path == ...` 사슬에 한 줄.

| 분류 | GET | POST | DELETE |
|---|---|---|---|
| 화면 | `/`, `/static/<css·js>`, `/fonts/<파일>` | | |
| 앱 · 설정 | `/api/config`, `/api/settings`, `/api/fonts`, `/api/holidays` | `/api/setup`(URL·키 저장), `/api/settings`, `/api/datadir`, `/api/fonts`, `/api/ping`, `/api/quit`, `/api/second-launch`, `/api/open-external`, `/api/attention`, `/api/popup/test` | `/api/fonts/<이름>` |
| 노트 | `/api/notes`, `/api/links`, `/api/progress`, `/api/annot`, `/api/skipped`, `/api/terms`, `/api/todos`, `/api/codenotes`, `/api/open-req` | `/api/note`, `/api/progress`, `/api/annot`, `/api/recmode`, `/api/star`, `/api/todo`, `/api/codenote`, `/api/terms` | `/api/terms/<id>`, `/api/annot/<id>`, `/api/progress/<id>`, `/api/todo/<id>` |
| 레드마인 읽기 | `/api/rm/statuses`, `/api/rm/search`, `/api/rm/peek`, `/api/rm/projects`, `/api/rm/members`, `/api/rm/deploy`, `/api/rm/deploy/state`, `/api/rm/img`, `/api/rm/attachments`, `/api/rm/attachment`, `/api/rm/preview` | `/api/sync`(기간 가져오기), `/api/fetch`(번호로 가져오기), `/api/rm/refresh`(1건 다시 읽기) | |
| 레드마인 쓰기 | `/api/write/log` | `/api/rm/write`, `/api/rm/write/recover` | |
| 자동 가져오기 · 알림 | `/api/autosync`, `/api/alarms/due` | `/api/alarms/ack` | |
| 메모 | `/api/sticky`, `/api/sticky/calendar`, `/api/sticky/days`, `/api/sticky/pinned`, `/api/sticky/range`, `/api/sticky/search`, `/api/memo/img/<이름>` | `/api/sticky`, `/api/memo/img` | `/api/sticky/<id>` |
| 보관함 | `/api/queries`, `/api/queries/versions`, `/api/commands`, `/api/cmdvars` | `/api/queries`, `/api/queries/{use,pin,restore,import}`, `/api/commands`, `/api/commands/order`, `/api/cmdvars` | `/api/queries/<id>`, `/api/commands/<id>`, `/api/cmdvars/<id>` |
| 위키 | `/api/wiki`, `/api/wiki/<id>/versions`, `/api/wiki/img/<이름>` | `/api/wiki`, `/api/wiki/{move,lock,unlock,unlock-remove,seen,restore-version,undo-delete}`, `/api/wiki/img` | `/api/wiki/<id>?mode=all\|lift` |
| 트러블슈팅 | `/api/trouble` | `/api/trouble` | `/api/trouble/<id>` |
| 백업 | `/api/backups`, `/api/backup/download`, `/api/gitbackup`, `/api/gitbackup/history`, `/api/gitbackup/download` | `/api/backup/now`, `/api/restore`, `/api/gitbackup/*` | `/api/backups/<이름>` |
| 업데이트 · 다운로드 | `/api/update`, `/api/dl` | `/api/update/{check,download,apply}`, `/api/dl/{save,open,reveal,forget,folder,pick}` | |

위키 잠금: 화면이 잠금을 연 열쇠를 `X-Wiki-Keys` 머리글로 보낸다. 잠긴 문서 접근은 403 + `{"code": "locked"}`.

---

## 5. 화면 (`web/`)

### 5.1 구조 규칙

- **모듈 시스템 없음**: `web/js/*.js` 는 모두 `<script>` 로 불러와 **한 전역 범위**를 공유한다. 다른 파일의 함수/변수를 이름으로 바로 부른다.
- 그래서 **`web/index.html` 의 `<script>` 순서가 의존 순서**다. `core.js` 가 맨 처음(공용 도구 · 전역 상태), **`boot.js` 가 항상 맨 마지막**(초기화 실행).
- 새 JS 파일 = `web/js/` 에 만들고 `index.html` 의 알맞은 자리(쓰는 것보다 뒤, `boot.js` 보다 앞)에 `<script>` 추가. 새 CSS = `web/css/` + `<link>` (`v2.css` 는 맨 마지막 유지).
- 서버는 `/static/` 아래 `.css` · `.js` 만 내준다 (`STATIC_TYPES`). 다른 확장자는 404.
- 전역 이름 충돌에 주의: 새 최상위 이름은 기능 접두어를 붙인다 (예: 위키 `wk*`, 트러블슈팅 `tr*`, 보관함 `qv*`, 달력 `sbc*`).

### 5.2 핵심 전역 (`web/js/core.js`)

- 도구: `$`(querySelector), `esc`(HTML 이스케이프 — innerHTML 에 넣는 사용자/레드마인 문자열은 **반드시** `esc`), `api(path, opts)`(fetch + JSON + 오류 시 throw, `e.status`/`e.code`), `post(path, body)`, `toast(text, ms)`, `fmt(date)`, `kb(bytes)`, `V2()`(새 디자인인지).
- 데이터: `all`(노트 목록), `links`, `terms`, `skipped`, `todos`, `cfg`(`/api/config`), `S`(서버 설정값), `ui`(화면 설정).
- 화면 상태: `nav`(왼쪽 메뉴: today · history · mine · summary · graph · code · memo · deploy · trouble · wiki · queries · commands …), `view`, `cur`(지금 연 노트), `role`, `st`, `cat`, `sel`.
- 분류 규칙: `catOf`(프로젝트 이름 앞 `[BC]`/`[DR]` → BC/DR/기타), `stOf`(레드마인 상태 → 완료/중단/대기/진행, `DONE`/`HOLD`/`WAIT` 목록).
- **화면 설정 `ui`**: `localStorage["rnui2"]` + 서버 설정 `ui_prefs2` 에 함께 저장(`saveUI()`, 400ms 지연). 새 화면 옵션은 `ui.<키>` 로 추가하면 자동으로 저장/복원된다.
- **서버 설정 `S`**: `/api/settings`. 새 키는 반드시 `rnotes/config.py` 의 `SETTING_KEYS` 에도 추가 (없으면 저장이 조용히 무시됨).

### 5.3 JS 파일 지도 (불러오는 순서대로)

| 파일 | 역할 |
|---|---|
| `core.js` | 공용 도구 · 상수 · 전역 상태 · 테마 목록(`THEMES`) · `ui` 저장 |
| `layout.js` | 목록/사전 칸 너비 · 숨김 · 좁은 화면 처리 |
| `list.js` | 가운데 목록(오늘 · 이력 · 좁은 목록 `renderStrip`), 필터 · 정렬 · 즐겨찾기 |
| `nav.js` | 왼쪽 메뉴 → 화면 이동(`setNav`, `NAVVIEW`) |
| `codefmt.js` | 코드 언어 추정 · 색칠 · 정리 (자체 구현) |
| `editor.js` | 노트 기록 편집기 · 코드 표기 렌더(`renderMd`) |
| `comment_editor.js` | 댓글 HTML 시각 편집기 · `CommentCodec`(허용 목록 정제) |
| `note.js` | 노트(일감 1건) 화면 · 1건 새로 읽기(`refreshOne`) |
| `annot.js` | 원문 꾸미기(형광펜 · 밑줄 · 메모) |
| `tabs.js` | 크롬식 탭 (노트 · 화면) |
| `commands.js` | 명령어(단축어) 버튼 · `#{변수}` 치환(함수는 Worker 에서 실행) |
| `write.js` | 레드마인 쓰기 UI (댓글 · 파일 · 상태 · 담당자, 미확정 복구) |
| `common.js` | 공용 부품 (펼침 화살표, UTC → 로컬 시각 등) |
| `record.js` | 노트 기록 저장 (버튼 · Ctrl+S · 이동 전 자동 저장) |
| `noteside.js` / `notelayout.js` | 노트 옆 칸(할 일 · 진행 기록) / 노트 블록 배치(`ui.nl`) |
| `code.js` | 코드 이력 (테이블 · 파일 · 함수 이름 추적) |
| `summary.js` | 기간 요약 · DR 도우미 |
| `dict.js` | 주제(용어) 사전 |
| `sync.js` | 가져오기(`doSync`) · 자동 가져오기 결과 반영 |
| `settings.js` | 설정 창 (계정 · 글꼴 · 테마 · 디자인 · 백업/복원 · 알림 · 업데이트) |
| `update.js` | 앱 업데이트 UI |
| `graph.js` | 용어 · 일감 관계 그래프 (자체 물리 시뮬레이션) |
| `todo.js` | 할 일 체크리스트 |
| `misc.js` | 뒤로/앞으로 가기 기록 등 |
| `patchnote.js` | 새 버전 안내 카드(`PATCH_CARDS`) · 도움말(`HELP_GROUPS`) |
| `memo.js` | 포스트잇 코르크보드 |
| `search.js` | 화면 확대 막기 · 검색 |
| `trouble.js` | 트러블슈팅 화면 |
| `wiki.js` / `wikimap.js` | 업무 위키 (열 보기 + 편집기) / 위키 마인드맵 |
| `queries.js` | 보관함: 코드/쿼리 |
| `deploy.js` | 배포요청 |
| `calendar-alarm.js` | 왼쪽 아래 달력 · 메모 알림 |
| `v2.js` | 새 디자인일 때 이모지 → 선 아이콘 교체 |
| `downloads.js` | 앱 안 다운로드 가로채기 · 목록 레이어 |
| `ctxmenu.js` | 앱 우클릭 메뉴 |
| `boot.js` | **마지막**. `boot()`: 설정 · 데이터 읽기 → 렌더 → 주기 작업 시작 |

### 5.4 디자인 · 테마

- 디자인 2종: 기존(기본) / 새 디자인 `v2` (`ui.design === "v2"` → `<html data-design="v2">`). **새 디자인 전용 스타일은 `web/css/v2.css` 의 `html[data-design=v2]` 아래에만** 둔다. 기존 디자인을 깨지 않는다.
- 테마는 `core.js` 의 `THEMES` + `web/css/theme.css` 의 CSS 변수. 색은 하드코딩하지 말고 테마 변수를 쓴다.

---

## 6. 주요 기능 흐름

- **가져오기(sync)**: 화면 `doSync(from,to)` → `POST /api/sync` → `redmine.sync`: 내 역할(담당자 · 개발담당자 · 관람자)별로 기간 안에 수정된 일감 목록을 받고, 바뀐 것만 상세 조회해 `upsert_issue` → 연관 일감(`fetch_linked`, 최대 `LINKED_LIMIT=300`). 권한 없음은 `skipped` 에.
- **자동 가져오기**: `autosync.autosync_loop` 가 설정 간격(`auto_sync_min`)마다 영업일 업무 시간에만 실행. 화면은 `/api/autosync` 를 30초마다 확인.
- **레드마인 쓰기**: `write.js` → (필요 시 `GET /api/rm/preview` 로 변경 전/후 확인) → `POST /api/rm/write`(multipart: `data` JSON + `files`) → `rm_write.do_write`: 일감별 잠금 → 필드 허용 목록 · 형식 검증 → 파일 업로드(토큰은 메모리) → `write_requests.begin` → PUT → 결과 기록. 불분명하면 `needs_review` 로 돌려주고 사용자가 `/api/rm/write/recover` 로 "등록됨 / 미등록" 확인.
- **알림**: 메모 알림은 서버 `alarm_loop`(`REDMINE_NOTES_ALARM_TICK`, 기본 20초) + 화면 `/api/alarms/due` 15초 주기. 창을 안 보고 있으면 `attention.notify`(반짝임 · 윈도우 알림 · 오른쪽 아래 알림 창).
- **수명**: 화면이 `/api/ping` 을 주기적으로 보냄. `IDLE_QUIT_SEC`(기본 600초) 동안 신호가 없으면 스스로 종료 (자동 가져오기가 켜져 있으면 안 꺼짐).
- **업데이트**: `updater.loop` 하루 한 번 확인 → 화면에서 받기/적용. 베타는 가장 새 베타(Pre-release)를 `BUILD` 커밋으로 비교.

---

## 7. 개발 · 실행 · 시험

### 7.1 실행

```bash
# 실제 데이터와 섞이지 않게 임시 홈을 쓴다
REDMINE_NOTES_HOME=/tmp/rn-dev REDMINE_NOTES_IDLE_SEC=0 python main.py nobrowser
# → http://127.0.0.1:8791
```

가짜 레드마인으로 화면 확인: `python tests/start_ui_test.py main.py` (출력되는 `READY http://127.0.0.1:<포트>` 를 연다).

### 7.2 환경 변수

| 이름 | 기본 | 뜻 |
|---|---|---|
| `REDMINE_NOTES_HOME` | `%APPDATA%\RedmineNotes2` | 설정 · 데이터 위치 (개발 · 시험에서는 꼭 임시 폴더로) |
| `REDMINE_NOTES_PORT` | 8791(정식)/8792(베타) | 서버 포트. 지정하면 다른 채널 실행 검사를 안 함 |
| `REDMINE_NOTES_IDLE_SEC` | 600 | 화면 신호가 끊긴 뒤 자동 종료까지 초 (0 = 끄지 않음) |
| `REDMINE_NOTES_ALIVE_SEC` | 90 | 이 안에 신호가 있으면 "창이 열려 있음" |
| `REDMINE_NOTES_NO_APPWIN` | — | `1` 이면 브라우저/앱 창을 열지 않음 |
| `REDMINE_NOTES_ALARM_TICK` | 20 | 알림 확인 간격(초) |
| `REDMINE_NOTES_CHANNEL` / `REDMINE_NOTES_BUILD` | `channel.py` 값 | 채널 · 빌드 커밋 덮어쓰기 (시험용) |
| `REDMINE_NOTES_GITHUB_API` / `REDMINE_NOTES_UPDATE_API` | `https://api.github.com` | 가짜 깃허브 주소 (시험용) |
| `REDMINE_NOTES_UPDATE_DRYRUN` | — | `1` 이면 업데이트 적용 시 실제로 끄거나 바꾸지 않음 |
| `REDMINE_NOTES_UPDATE_MODE` | 자동 | `installer` · `exe` · `source` 강제 |
| `REDMINE_NOTES_WRITE_ALLOW` | — | 쓰기 허용 일감 번호 제한(쉼표). 개발 · 시험 전용 |
| `REDMINE_NOTES_LEGACY_HOME` | — | 1.x 데이터 가져오기 원본 위치 (시험용) |
| 명령행 `nobrowser` | — | 창을 열지 않음 · 대화상자 없음 |

### 7.3 시험 (모두 저장소 루트에서)

| 명령 | 범위 | 필요 |
|---|---|---|
| `python tests/run_isolated.py` | 로직 시험 묶음 (alarm · autosync · gitbackup · update · attention · beta · queries · commands · wiki). 소스 사본 · 임시 홈 · 루프백 전용. 하나만: `python tests/run_isolated.py wiki` | Python |
| `python tests/test_release.py main.py` | 가져오기 · 검색 · 배포요청 (가짜 레드마인으로 앱을 띄워 HTTP 로 검사) | Python |
| `python tests/test_write.py main.py` | 레드마인 쓰기 API | Python |
| `python tests/test_write_safety.py` | 리다이렉트 차단 · 첨부/저널 검증 · 미확정 요청 · 동시 쓰기 | Python |
| `python tests/test_comment_features.py` | 댓글 서식 · 이미지 업로드 · 첨부 조회 · HTML 보안 (내부에서 `node tests/test_comment_flow.js` 도 실행) | Python + Node |
| `node tests/test_write_ui.js` · `node tests/test_attachment_ui.js` · `node tests/test_comment_editor.js` | 화면 JS 를 DOM 대역(`tests/dom_stub.js`)에서 검사 | Node |
| `python tests/test_comment_browser.py` | 실제 Chromium 검사 (권한이 없으면 SKIP) | Chromium |
| `python tests/test_exe.py dist/RedmineNotes2.exe` · `python tests/test_popup.py . <폴더>` | 빌드한 exe · 윈도우 알림 창 (CI, Windows) | Windows |

통과 판정은 각 시험의 마지막 줄: `ALL PASS (...)` / `OK` / `<이름>: OK n FAIL 0` / `SOME FAILED`.

**현재 상태 (2026-12-07, Linux · Python 3.13 · Node 22 에서 확인)**: 위 표의 Python/Node 시험은 모두 통과하고, **`test_release.py` 1건만 실패** — `FAIL 최근 30일 배포요청 목록`. 원인은 코드가 아니라 시험 데이터: `tests/fake_rm_write.py` 의 일감 `updated_on` 이 `2026-10-06` 으로 고정돼 있어, 오늘이 그 날짜 + 30일을 넘으면 `?days=30` 필터에서 빠진다. 고칠 때는 가짜 데이터의 날짜를 오늘 기준으로 만들면 된다.

### 7.4 시험을 새로 쓸 때

- HTTP 통합 시험은 `tests/isolated_env.py` 의 `isolated_env()` 로 임시 홈 · 가짜 키 · 루프백 전용 가드(`sys.addaudithook`)를 쓰고, 가짜 레드마인 `tests/fake_rm_write.py` / 가짜 깃허브 `tests/fake_github.py` 를 띄운다.
- 로직 시험은 전역 `ok = fail = 0` 과 작은 검사 함수(`t(이름, 조건)` 등, HTTP 시험은 `chk(이름, 조건, 값)`)로 PASS/FAIL 을 세고 마지막에 요약을 출력하는 기존 패턴을 따른다. `run_isolated.py` 에 넣으려면 `TESTS` 튜플에 이름을 추가하고(파일명 `tests/test_<이름>.py`), 시험 파일은 전역 `fail` 개수를 남긴다 (`run_isolated` 가 `fail` 이 0 이 아니면 실패로 본다).
- 화면 JS 시험은 Node + `tests/dom_stub.js` (네트워크 없음).

---

## 8. 자주 하는 작업 레시피

### 8.1 새 기능 추가 (서버 + 화면)
1. `rnotes/<기능>.py` 작성 (저장소 함수 → 로직). `from .storage import db` 등 **위쪽 모듈만** import.
2. 표가 필요하면 `storage.init_db()` 에 `CREATE TABLE IF NOT EXISTS ...` 추가 (기존 표 칼럼 추가는 `PRAGMA table_info` 확인 후 `ALTER TABLE ... ADD COLUMN`, 버전 주석 달기).
3. `http_handler.py` 맨 위 import 에 추가하고 `do_GET`/`do_POST`/`do_DELETE` 사슬에 경로 연결 (로직은 모듈에, 핸들러에는 연결만).
4. `web/js/<기능>.js` 작성 → `web/index.html` 에 `<script>` 추가 (`boot.js` 앞). 왼쪽 메뉴 화면이면 `nav.js` 의 `NAVVIEW` 와 메뉴 항목도.
5. 스타일은 `web/css/<기능>.css` (+ `<link>`), 새 디자인 전용은 `v2.css` 의 `html[data-design=v2]` 아래.
6. 시험 추가 (7.4).
7. 버전 · 기록 (8.4).

### 8.2 새 설정값 추가
- 서버 저장 설정: `config.SETTING_KEYS` 에 키 추가 → 화면에서 `post("/api/settings", {키: 값})`, 읽기는 `S.<키>` (`loadSettings`).
- 화면 전용 설정: `ui.<키>` 에 넣고 `saveUI()`.

### 8.3 레드마인 쓰기를 건드릴 때
- `WRITE_FIELDS` 에 필드를 늘리기 전에 1번 규칙(2항)을 다시 읽는다. 늘려야 한다면 `tests/test_write.py`, `tests/test_write_safety.py`, `tests/test_write_ui.js` 를 함께 고치고 모두 통과시킨다.
- 오류 메시지에 API 키/토큰이 나오지 않게 `rm_write.redact` / `explain_write` 를 거친다.

### 8.4 버전 올리기 · 기록 (기능을 바꿀 때마다)
1. `rnotes/config.py` 의 `APP_VERSION` 올림 (SemVer 식 `주.부.수`: 기능 = 부 번호, 고침 = 수 번호). DB 에 기록되어 업그레이드 전 백업 · 낮은 버전 경고에 쓰이므로 **꼭** 올린다.
2. `docs/CHANGELOG.md` 맨 위(제목 줄 아래)에 `## X.Y.Z — 한 줄 요약` + 글머리 목록. 어느 파일/함수/설정 키를 바꿨는지 괄호로 적는 것이 관례.
3. 사용자에게 보일 변화면 `web/js/patchnote.js` 의 `PATCH_CARDS` **맨 앞**에 카드 추가 (`{v, g, ic, t, d}`, `g` 는 `HELP_GROUPS` 주제). 옛 카드는 지우지 않는다(도움말이 됨).
4. README 의 기능/시험/환경 변수 표가 바뀌면 함께 고친다.

### 8.5 커밋 · PR · 릴리스
- 커밋 메시지: 한국어. 관례는 `feat: <요약> (X.Y.Z)` / `fix: ...` / `chore: ...` 또는 `X.Y.Z: <요약>`.
- PR 을 열거나 고치면 CI 가 **베타 채널**로 Windows 빌드 · exe 점검 · 알림 창 시험을 돌린다. PR 이 `main` 에 머지되면 자동으로 베타 릴리스 `v<버전>-beta.<n>` (Pre-release).
- 정식 릴리스는 사람이 `main` 에서 Actions → build → Run workflow 로 만든다 (`v<버전>`, Latest). 에이전트가 임의로 릴리스하지 않는다.

---

## 9. 함정 · 주의

- `config.py` import 부작용 (2.2 끝): 홈 폴더 생성 · 1.x 데이터 복사 · `.env` 가져오기가 import 순간 일어난다. 시험/스크립트는 **import 전에** `REDMINE_NOTES_HOME` 지정.
- 정식/베타는 같은 DB 를 쓰므로 스키마 변경은 하위 호환(추가만)이어야 한다. 낮은 버전 앱이 더 새 DB 를 열면 `STATE["newer_db"]` 로 경고만 한다.
- `Server.allow_reuse_address` 는 윈도우에서 꺼져 있어야 중복 실행 감지가 된다 (주석 참고). 건드리지 말 것.
- 화면 HTML 은 문자열 템플릿 + `innerHTML` 로 그린다. 바깥 문자열(레드마인 제목 · 댓글 · 사용자 입력)은 반드시 `esc()` 또는 해당 기능의 허용 목록 정제를 거친다.
- 레드마인 시각은 UTC(`…Z`)로 저장하고 **보여 줄 때만** 로컬 시각으로 바꾼다 (`common.js` `lDateTime`).
- 상태 버튼이 보내는 레드마인 상태 번호는 설정 `st_dev`/`st_confirm`/`st_done` (기본 11/15/5), 개발담당자 필드 ID 는 `conn.dev_field` (기본 18) — 회사 레드마인에 맞춘 값이다.
- 공휴일 표는 2026~2028년만 내장 (`holidays.py`). 그 밖은 설정 `holiday_extra`.
- `.gitignore` 에 `notes.db`, `config.json`, `gitbackup.json`, `auth.json`, `.env`, `docs/requirements-*.md`(내부 요구 문서) 가 있다. 이런 파일을 만들거나 커밋하지 않는다.
- 윈도우 전용 모듈(`appwin`, `tray`, `popup`, `secret`)은 Linux 에서 import 실패/무시를 전제로 `try` 로 감싸 부른다. 새 호출도 같은 방식으로.

---

## 10. 빠른 찾기 (어디를 보면 되나)

| 하고 싶은 일 | 볼 곳 |
|---|---|
| 앱 버전 | `rnotes/config.py` `APP_VERSION` |
| API 경로 하나의 처리 | `rnotes/http_handler.py` 에서 경로 문자열 검색 |
| 표 구조 | `rnotes/storage.py` `init_db` |
| 레드마인에서 받아 저장하는 칸 | `rnotes/redmine.py` `upsert_issue` |
| 쓰기 허용 필드 · 크기 제한 | `rnotes/rm_write.py` 상단 상수 |
| 댓글 HTML 허용 목록 | `rnotes/comment_format.py` (서버) · `web/js/comment_editor.js` `CommentCodec` (화면) |
| 위키 HTML 허용 목록 | `rnotes/wiki.py` |
| 화면 시작 순서 | `web/index.html` `<script>` 목록 · `web/js/boot.js` |
| 전역 상태 · 공용 도구 | `web/js/core.js` |
| 왼쪽 메뉴 → 화면 | `web/js/nav.js` `NAVVIEW`, `setNav` |
| 새 버전 안내 카드 | `web/js/patchnote.js` `PATCH_CARDS` |
| CI · 릴리스 | `.github/workflows/build.yml` |
