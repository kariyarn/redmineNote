/* ---------- 앱 단축키 (2.52): 설정 → 단축키에서 바꾼다 ----------
   모든 앱 단축키는 KEY_ACTS 한 곳에 모으고, 각 화면의 키 처리는 keyHit("이름",e) 로만 묻는다. 새 단축키를 만들 때도 여기에 한 줄 더한다.
   한 기능에 키를 여러 개 둘 수 있다. 저장: ui.keys={이름:["Ctrl+K"]} (빈 배열 = 끔, 없으면 기본). 글 쓸 때의 키(Ctrl+B · Ctrl+Enter …)와 번호 이동(Ctrl+1~9 · Alt+1~8)은 바꾸지 않는다(FIXED_KEYS). */
const KEY_NAME={ArrowLeft:"Left",ArrowRight:"Right",ArrowUp:"Up",ArrowDown:"Down",Escape:"Esc",Delete:"Delete",Backspace:"Backspace",Enter:"Enter",Tab:"Tab",Space:"Space",
  PageUp:"PageUp",PageDown:"PageDown",Home:"Home",End:"End",Insert:"Insert",Minus:"-",Equal:"=",Comma:",",Period:".",Slash:"/",NumpadDivide:"/",Semicolon:";",Quote:"'",BracketLeft:"[",BracketRight:"]",Backslash:"\\",Backquote:"`",BrowserBack:"BrowserBack",BrowserForward:"BrowserForward"};
function keyCombo(e){      // 눌린 키 → "Ctrl+Alt+Shift+K" (자판 배열 · 한/영 상태와 상관없이 e.code 로, 없을 때만 e.key)
  const c=e.code||"";let k=/^Key[A-Z]$/.test(c)?c.slice(3):/^Digit\d$/.test(c)?c.slice(5):/^Numpad\d$/.test(c)?c.slice(6):/^F\d{1,2}$/.test(c)?c:KEY_NAME[c]||"";
  if(!k&&!c){const q=e.key||"";k=/^[a-z0-9]$/i.test(q)?q.toUpperCase():/^F\d{1,2}$/.test(q)||q==="/"?q:KEY_NAME[q]||""}
  if(!k)return "";
  return [e.ctrlKey||e.metaKey?"Ctrl":"",e.altKey?"Alt":"",e.shiftKey?"Shift":"",k].filter(Boolean).join("+");
}
/* 화면으로 가기 · 앱 기능: 단축키와 바로가기 패널(pie.js)이 같이 쓴다. [이름, 보일 이름, 아이콘, 할 일] */
const APP_SCREENS=[["today","오늘"],["history","이력"],["mine","내 기록"],["todo","할 일"],["memo","메모"],["cal","달력"],["deploy","배포요청"],["trouble","트러블슈팅"],["wiki","업무 위키"],["summary","요약"],["graph","그래프"],["code","코드 이력"],["vaultCode","보관함 · 코드"],["vaultQuery","보관함 · 쿼리"],["vaultCommands","보관함 · 명령어"]];
const actIc=d=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const APP_ACTS=[
  ["reload","새로 고침",'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',()=>appReload()],
  ["gsearch","통합 검색",'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',()=>gsOpen(gsSelText())],
  ["sync","레드마인 가져오기",'<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 19h16"/>',()=>$("#sync").click()],
  ["memoNew","새 메모",'<path d="M5 4h14v10l-6 6H5z"/><path d="M12 8v6M9 11h6"/>',()=>newSticky()],
  ["memoTodo","새 할 일 메모",'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>',()=>newSticky({kind:"todo"})],
  ["pins","고정한 메모",'<path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/>',()=>openPins()],
  ["downloads","다운로드 목록",'<path d="M12 4v10M8 10l4 4 4-4"/><path d="M4 15v4h16v-4"/>',()=>$("#dlpanel.show")?dlClose():dlOpen()],
  ["dict","주제 사전 열기 · 닫기",'<path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',()=>toggleDict()],
  ["back","뒤로",'<path d="M19 12H5M11 6l-6 6 6 6"/>',()=>goBack()],
  ["forward","앞으로",'<path d="M5 12h14M13 6l6 6-6 6"/>',()=>goForward()],
  ["tabClose","지금 탭 닫기",'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M10 10l4 4M14 10l-4 4"/>',()=>tabCloseNow()],
  ["settings","설정",'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',()=>openSettings()],
  ["quit","프로그램 종료 (물어보고)",'<path d="M12 4v8"/><path d="M7 7a7 7 0 1 0 10 0"/>',()=>confirmQuit()],
  ["quitNow","프로그램 바로 닫기",'<path d="M12 4v8"/><path d="M7 7a7 7 0 1 0 10 0"/>',()=>quitNow()],
];
const appAct=k=>APP_ACTS.find(x=>x[0]===k);
/* 단축키 목록: {이름, 보일 이름, 묶음, 기본 키들, plain: 글자 하나만으로도 되는 것(글을 쓰지 않을 때만 듣는다), run: 여기서 바로 실행할 것(없으면 그 화면의 처리기가 keyHit 로 받는다)} */
const KEY_GROUPS=[["app","앱"],["tab","탭 · 이동"],["note","노트"],["memo","메모"],["go","화면으로 바로 가기"]];
const KEY_ACTS=[
  {id:"pie",l:"바로가기 패널 열기",g:"app",d:["Alt+Q"],run:()=>pieOpenKey()},
  {id:"gsearch",l:"통합 검색",g:"app",d:["Ctrl+Shift+F"]},
  {id:"search",l:"목록 검색칸으로",g:"app",d:["/"],plain:true},
  {id:"downloads",l:"다운로드 목록",g:"app",d:["Ctrl+J"]},
  {id:"sync",l:"레드마인 가져오기",g:"app",d:[],run:appAct("sync")[3]},
  {id:"settings",l:"설정 열기",g:"app",d:[],run:appAct("settings")[3]},
  {id:"quit",l:"프로그램 종료 (물어보고)",g:"app",d:["Ctrl+Q"]},
  {id:"quitNow",l:"프로그램 바로 닫기",g:"app",d:[],run:appAct("quitNow")[3]},
  {id:"tabClose",l:"지금 탭 닫기",g:"tab",d:["Ctrl+W","Ctrl+F4","Alt+W"]},
  {id:"tabNext",l:"다음 탭",g:"tab",d:["Ctrl+Tab","Ctrl+PageDown","Alt+PageDown"]},
  {id:"tabPrev",l:"이전 탭",g:"tab",d:["Ctrl+Shift+Tab","Ctrl+PageUp","Alt+PageUp"]},
  {id:"back",l:"뒤로",g:"tab",d:["Alt+Left"]},
  {id:"forward",l:"앞으로",g:"tab",d:["Alt+Right"]},
  {id:"save",l:"지금 편집 중인 것 저장",g:"note",d:["Ctrl+S"]},
  {id:"comment",l:"댓글 창 열기",g:"note",d:["C"],plain:true},
  {id:"memoNew",l:"새 포스트잇",g:"memo",d:["Ctrl+N","Alt+N"]},
  {id:"memoTodo",l:"새 할 일 메모",g:"memo",d:[],run:appAct("memoTodo")[3]},
  {id:"pins",l:"고정한 메모 보기",g:"memo",d:[],run:appAct("pins")[3]},
  {id:"memoGrid",l:"메모 배치: 정렬",g:"memo",d:["Alt+T"]},
  {id:"memoSpread",l:"메모 배치: 스프레드",g:"memo",d:["Alt+S","Alt+D"]},
  {id:"memoRandom",l:"메모 배치: 랜덤",g:"memo",d:["Alt+R"]},
  ...APP_SCREENS.map(([k,l])=>({id:"go:"+k,l,g:"go",d:[],run:()=>{setNav(k);toTop()}})),
];
const keyAct=id=>KEY_ACTS.find(a=>a.id===id);
const keyCustom=id=>!!ui.keys&&Array.isArray(ui.keys[id]);
function keysOf(id){      // 지금 듣는 키들. 기본 키 가운데 우클릭 메뉴 단축키로 먼저 쓰던 것은 양보한다
  if(keyCustom(id))return ui.keys[id];
  const used=Object.values(ui.ctxKeys||{});return keyAct(id).d.filter(k=>!used.includes(k));
}
const keyText=id=>keysOf(id)[0]||"";
const keyTip=(id,sep=" 또는 ")=>{const k=keysOf(id);return k.length?` (${k.slice(0,2).join(sep)})`:""};      // 단추 설명에 붙이는 " (Ctrl+N 또는 Alt+N)"
const keyHit=(id,e)=>{if(typeof ctxRec!=="undefined"&&ctxRec)return false;const c=keyCombo(e);return !!c&&keysOf(id).includes(c)};
/* 바꿀 수 없는 키: 글 쓰기 · 번호 이동 · 브라우저 */
const FIXED_KEYS=Object.assign({
  "Ctrl+Enter":"올리기 · 저장","Ctrl+0":"화면 배율 100%","Ctrl+=":"화면 확대","Ctrl+-":"화면 축소","N":"메모 화면의 새 포스트잇",
  "Ctrl+Z":"되돌리기(글 쓸 때)","Ctrl+Y":"다시 하기(글 쓸 때)","Ctrl+Shift+Z":"다시 하기(글 쓸 때)","Ctrl+X":"잘라내기(글 쓸 때)","Ctrl+C":"복사(글 쓸 때)",
  "Ctrl+V":"붙여넣기(글 쓸 때)","Ctrl+A":"모두 선택(글 쓸 때)","Ctrl+B":"굵게(편집기)","Ctrl+I":"기울임(편집기)","Ctrl+U":"밑줄(편집기)",
  "F5":"새로 고침","Ctrl+R":"새로 고침","Ctrl+Shift+H":"위키 형광펜","Ctrl+Shift+.":"위키 글자 크게","Ctrl+Shift+,":"위키 글자 작게",
  "Ctrl+Alt+0":"위키 본문","Ctrl+Alt+1":"위키 제목","Ctrl+Alt+2":"위키 제목","Ctrl+Alt+3":"위키 제목","Alt+Up":"할 일 순서 바꾸기","Alt+Down":"할 일 순서 바꾸기",
  "F12":"개발자 도구(막아 둠)","Ctrl+Shift+I":"개발자 도구(막아 둠)","Ctrl+Shift+J":"개발자 도구(막아 둠)","Ctrl+Shift+C":"개발자 도구(막아 둠)"},
  Object.fromEntries([1,2,3,4,5,6,7,8,9].map(n=>[`Ctrl+${n}`,"탭 이동"])),Object.fromEntries([1,2,3,4,5,6,7,8].map(n=>[`Alt+${n}`,"노트 안 이동"])));
/* 윈도우 · 입력기 · 브라우저가 먼저 가져가서 앱에 오지 않거나, 앱이 막아도 원래 동작이 같이 일어나는 키 (주의 문구) */
const RESERVED_KEYS={
  "Alt+F4":"윈도우: 창이 닫혀요","Alt+Tab":"윈도우: 창 전환","Alt+Shift+Tab":"윈도우: 창 전환","Alt+Esc":"윈도우: 창 전환","Ctrl+Esc":"윈도우: 시작 메뉴",
  "Ctrl+Shift+Esc":"윈도우: 작업 관리자","Ctrl+Alt+Delete":"윈도우: 보안 화면","Alt+Space":"윈도우: 창 메뉴(최소화 · 최대화)","Ctrl+Alt+Tab":"윈도우: 창 전환",
  "Ctrl+Space":"입력기: 한/영 · 한자 전환으로 쓰는 PC가 있어요","Shift+Space":"입력기: 한/영 전환으로 쓰는 PC가 있어요","Alt+Shift":"입력기: 자판 전환",
  "Ctrl+Alt+Up":"그래픽 드라이버: 화면 회전","Ctrl+Alt+Down":"그래픽 드라이버: 화면 회전","Ctrl+Alt+Left":"그래픽 드라이버: 화면 회전","Ctrl+Alt+Right":"그래픽 드라이버: 화면 회전",
  "F10":"창 메뉴로 포커스가 옮겨 가요","F11":"브라우저: 전체 화면","Ctrl+T":"브라우저: 새 탭(새 창이 열려요)","Ctrl+Shift+T":"브라우저: 닫은 탭 다시 열기","Ctrl+Shift+N":"브라우저: 시크릿 창",
  "Ctrl+Shift+W":"브라우저: 창 닫기","Ctrl+Shift+Q":"브라우저: 종료","Ctrl+Shift+Delete":"브라우저: 인터넷 사용 기록 삭제","Ctrl+Shift+B":"브라우저: 북마크 바",
  "Ctrl+Shift+O":"브라우저: 북마크 관리자","Ctrl+H":"브라우저: 방문 기록","Ctrl+Shift+M":"브라우저: 프로필 전환"};
/* 단축키를 쓸 수 있는지: {block: 이유, own: 이미 쓰는 쪽(옮겨 올 수 있음)}(쓸 수 없음) · {warn: 이유}(써도 되지만 안 될 수 있음) · {}(괜찮음). self 는 "app:이름" 또는 "ctx:항목" */
function keyCheck(combo,self,plain){
  if(!combo)return {block:"키를 알아보지 못했어요"};
  const parts=combo.split("+"),key=parts[parts.length-1],mods=parts.slice(0,-1),bare=!/^F\d{1,2}$/.test(key)&&!mods.some(m=>m==="Ctrl"||m==="Alt");
  if(["Esc","Tab","Enter","Backspace","Delete"].includes(key)&&bare)return {block:"이 키는 단축키로 쓸 수 없어요"};
  if(bare&&!(plain&&!mods.length&&/^[A-Z/]$/.test(key)))return {block:"글을 쓸 때와 겹치지 않게 Ctrl 이나 Alt 를 함께 누르거나, F1 ~ F12 를 써 주세요"};
  const a=KEY_ACTS.find(x=>"app:"+x.id!==self&&keysOf(x.id).includes(combo));
  if(a)return {block:`‘${a.l}’ 에 이미 쓰고 있어요`,own:"app:"+a.id};
  const c=CTX_ITEMS.find(([k])=>"ctx:"+k!==self&&ctxKeyOf(k)===combo);
  if(c)return {block:`우클릭 메뉴의 ‘${c[1]}’ 에 이미 쓰고 있어요`,own:"ctx:"+c[0]};
  if(FIXED_KEYS[combo])return {block:`바꿀 수 없는 키예요 (${FIXED_KEYS[combo]})`};
  if(RESERVED_KEYS[combo])return {warn:`${RESERVED_KEYS[combo]} — 이 PC에서 앱까지 오지 않거나 원래 동작이 같이 일어날 수 있어요`};
  if(mods.includes("Ctrl")&&mods.includes("Alt"))return {warn:"Ctrl+Alt 조합은 일부 PC에서 다른 프로그램 · 그래픽 드라이버 · 자판(AltGr)이 먼저 쓸 수 있어요"};
  return {};
}
const appBusy=()=>!!$("#wdlg.show")||$("#modal").classList.contains("show")||!!$("#setup.show");      // 확인 창 · 설정 · 첫 설정이 떠 있는 동안
/* 다른 키로 바꿔서 비게 된 키가 브라우저 동작(창 닫기 · 새 창 · 페이지 저장 …)을 부르지 않게 막는다 */
const KEY_GUARD=["Ctrl+W","Ctrl+F4","Ctrl+N","Ctrl+S","Ctrl+J"];
window.addEventListener("keydown",e=>{
  const c=keyCombo(e);if(!c)return;
  if(KEY_GUARD.includes(c))e.preventDefault();
  if(e.repeat||e.isComposing||appBusy()||(typeof ctxRec!=="undefined"&&ctxRec)||pie.el||document.querySelector(".ctxmenu"))return;
  const a=KEY_ACTS.find(x=>x.run&&keysOf(x.id).includes(c));if(!a)return;
  e.preventDefault();e.stopImmediatePropagation();a.run();
},true);

/* ---------- 새로 고침 · 바로 닫기: 쓰던 것을 먼저 저장하고, 저장하지 못했으면 멈춘다 ---------- */
async function appReload(){if(await flushEdits()===false)return;await stkFlush();await wkFlush();location.reload()}
async function quitNow(){
  if($("#wdlg.show"))return;
  if(await flushEdits()===false)return;
  await stkFlush();await wkFlush();
  const left=[];      // 저절로 저장되지 않는 것이 남아 있으면 닫지 않고 물어본다
  if([...pgDraft.values()].some(t=>(t||"").trim()))left.push("추가하지 않은 진행 기록");
  if([...cmFiles.values()].some(l=>l.length))left.push("올리지 않은 댓글 첨부 파일");
  if(qvEd&&qvDirty()||trEd&&trDirty()||anyDirty())left.push("저장하지 않은 보관함 · 트러블슈팅 편집");
  if(wkDirty)left.push("저장하지 못한 업무 위키");
  if(left.length)return confirmQuit(left);
  quitApp();
}

/* ---------- 설정 → 단축키: 옵시디언의 단축키 설정처럼 한 목록에서 찾고, ＋ 로 더하고, 키의 ✕ 로 빼고, ↺ 로 되돌린다 ----------
   우클릭 메뉴 항목의 '바로 실행' 키(ui.ctxKeys, 항목마다 하나)도 같은 목록에 나온다. 패널을 여는 키는 설정 → 바로가기 패널에 따로 둔다 */
const hk={q:"",f:"all",key:""};
const HK_F=[["all","모두"],["on","단축키 있음"],["off","단축키 없음"],["mine","내가 바꾼 것"]];
const HK_IC={key:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8"/>',add:'<path d="M12 5v14M5 12h14"/>',back:'<path d="M4 11a8 8 0 1 1 2.3 5.7"/><path d="M4 4v7h7"/>',x:'<path d="M7 7l10 10M17 7L7 17"/>'};
function keyRow(self){      // 목록 한 줄: 앱 단축키와 우클릭 메뉴 항목을 같은 모양으로
  const [t,id]=[self.slice(0,3),self.slice(4)];
  if(t==="app"){
    const a=keyAct(id),keys=keysOf(id),put=v=>{const m={...(ui.keys||{})};if(!v||v.length===a.d.length&&a.d.every(k=>v.includes(k)))delete m[id];else m[id]=v;ui.keys=m;saveUI()};
    return {self,l:a.l,g:a.g,keys,fixed:[],mine:keyCustom(id),plain:a.plain,def:a.d,add:k=>put([...keysOf(id),k]),del:k=>put(keysOf(id).filter(x=>x!==k)),reset:()=>put(null)};
  }
  const v=ctxKeyOf(id),put=k=>{const m={...(ui.ctxKeys||{})};if(k)m[id]=k;else delete m[id];ui.ctxKeys=m;saveUI()};
  return {self,l:CTX_ITEMS.find(x=>x[0]===id)[1],g:"ctx",keys:v?[v]:[],fixed:id!=="downloads"&&CTX_DEFKEY[id]?[CTX_DEFKEY[id]]:[],mine:!!v,def:[],one:true,add:put,del:()=>put(""),reset:()=>put("")};
}
const HK_GROUPS=[...KEY_GROUPS,["ctx","우클릭 메뉴 항목"]];
const keyRowsAll=()=>[...KEY_ACTS.filter(a=>a.id!=="pie").map(a=>keyRow("app:"+a.id)),...CTX_ITEMS.filter(([k])=>!["downloads","memoPins"].includes(k)||ctxKeyOf(k)).map(([k])=>keyRow("ctx:"+k))];      // 앱 단축키에 똑같은 것이 있는 항목은 두 번 보이지 않게
const keyShow=k=>k.split("+").map(x=>`<kbd>${esc(x)}</kbd>`).join("");
const hkBtn=(attr,ic,title)=>`<button type="button" class="hk-b" ${attr} title="${esc(title)}" aria-label="${esc(title)}">${actIc(HK_IC[ic])}</button>`;
const keyRowHtml=r=>`<div class="hk-row" data-hk="${r.self}"><span class="hk-l">${esc(r.l)}</span><span class="hk-ks">${r.fixed.map(k=>`<span class="hk-k fix" title="바꿀 수 없는 키예요">${keyShow(k)}</span>`).join("")}${r.keys.map(k=>{const w=RESERVED_KEYS[k];
    return `<span class="hk-k${w?" warn":""}"${w?` title="${esc(w)} — 이 PC에서 안 될 수 있어요"`:""}>${keyShow(k)}<button type="button" data-hkx="${esc(k)}" title="이 키 빼기" aria-label="${esc(`${r.l} ${k} 빼기`)}">${actIc(HK_IC.x)}</button></span>`}).join("")}${r.keys.length+r.fixed.length?"":`<span class="hk-none">없음</span>`}</span>
  <span class="hk-bs">${r.mine?hkBtn("data-hkback","back",r.def.length?`기본으로 되돌리기 (${r.def.join(" · ")})`:"지정한 키 지우기"):""}${hkBtn("data-hkadd","add",r.one&&r.keys.length?"다른 키로 바꾸기":"단축키 추가")}</span></div>`;
const keySetHtml=()=>`<div class="hk-bar"><input type="search" id="hkQ" value="${esc(hk.q)}" placeholder="기능 이름이나 키로 찾기" aria-label="단축키 찾기" autocomplete="off">
    <button type="button" id="hkKey" class="hk-find" title="키를 눌러서 어디에 쓰는지 찾기">${actIc(HK_IC.key)}<span>키로 찾기</span></button>
    <select id="hkF" aria-label="보일 단축키">${HK_F.map(([k,l])=>`<option value="${k}" ${hk.f===k?"selected":""}>${l}</option>`).join("")}</select></div>
  <div class="hk-cap"><span id="hkN"></span><button type="button" class="mini" id="keyReset">모두 기본으로</button></div>
  <div id="keyRows" class="hk-list"></div>
  <span class="hint">글 쓸 때의 키(Ctrl+B · Ctrl+Enter …)와 번호로 가는 키(Ctrl+1~9 · Alt+1~8)는 바꿀 수 없어요. 바로가기 패널을 여는 키는 <b>바로가기 패널</b> 탭에 있어요.</span>`;
function keySetPaint(){
  const one=$("#pieKeyRow");if(one){one.innerHTML=keyRowHtml({...keyRow("app:pie"),l:"키로 열기"});keyRowsWire(one)}
  const el=$("#keyRows");if(!el)return;
  const all0=keyRowsAll(),q=hk.q.trim().toLowerCase().replace(/\s*\+\s*/g,"+");
  const list=all0.filter(r=>{const ks=[...r.keys,...r.fixed];
    return (hk.f==="all"||(hk.f==="mine"?r.mine:hk.f==="on"?ks.length:!ks.length))&&(!hk.key||ks.includes(hk.key))&&(!q||r.l.toLowerCase().includes(q)||ks.some(k=>k.toLowerCase().includes(q)))});
  el.innerHTML=HK_GROUPS.map(([g,gl])=>{const l=list.filter(r=>r.g===g);return l.length?`<div class="hk-g">${gl}</div>`+l.map(keyRowHtml).join(""):""}).join("")
    ||`<div class="hk-empty">${hk.key?(keysOf("pie").includes(hk.key)?`${esc(hk.key)} 은(는) 바로가기 패널을 여는 키예요`:FIXED_KEYS[hk.key]?`${esc(hk.key)} 은(는) 바꿀 수 없는 키예요 — ${esc(FIXED_KEYS[hk.key])}`:`${esc(hk.key)} 은(는) 아직 아무 데도 쓰지 않아요`):"맞는 단축키가 없어요"}</div>`;
  $("#hkN").textContent=list.length===all0.length?`기능 ${all0.length}개`:`기능 ${all0.length}개 중 ${list.length}개`;
  const kb=$("#hkKey");kb.classList.remove("rec");kb.classList.toggle("on",!!hk.key);kb.innerHTML=`${actIc(HK_IC[hk.key?"x":"key"])}<span>${esc(hk.key||"키로 찾기")}</span>`;
  $("#hkQ").oninput=e=>{hk.q=e.target.value;keySetPaint()};
  $("#hkF").onchange=e=>{hk.f=e.target.value;keySetPaint()};
  kb.onclick=()=>{if(hk.key){hk.key="";keySetPaint();return}keyRecord(kb,{check:()=>({}),save:k=>{hk.key=k},done:keySetPaint,quiet:true})};
  $("#keyReset").onclick=async()=>{const keep=ui.keys&&ui.keys.pie;
    if(!Object.keys(ui.keys||{}).some(k=>k!=="pie")&&!Object.keys(ui.ctxKeys||{}).length){toast("모두 기본 그대로예요",1800);return}
    if(!await askC("단축키를 모두 기본으로 되돌릴까요?\n우클릭 메뉴 항목에 지정한 키도 지워져요. 바로가기 패널을 여는 키는 그대로예요."))return;
    ui.keys=keep?{pie:keep}:{};ui.ctxKeys={};saveUI();keySetPaint();keyTitles();toast("단축키를 기본으로 되돌렸어요",2200)};
  keyRowsWire(el);
}
function keyRowsWire(el){
  const draw=()=>{keySetPaint();keyTitles()};
  el.querySelectorAll("[data-hk]").forEach(d=>{const self=d.dataset.hk,r=keyRow(self);
    d.querySelectorAll("[data-hkx]").forEach(b=>b.onclick=()=>{r.del(b.dataset.hkx);draw()});
    const back=d.querySelector("[data-hkback]");if(back)back.onclick=()=>{const bad=r.def.map(k=>keyCheck(k,self,r.plain).block).find(Boolean);if(bad){toast(`기본 키로 되돌릴 수 없어요: ${bad}`,4500);return}r.reset();draw()};
    d.querySelector("[data-hkadd]").onclick=e=>keyRecord(e.currentTarget,{label:r.l,check:c=>r.keys.includes(c)?{block:"이미 이 기능에 있는 키예요"}:keyCheck(c,self,r.plain),done:draw,
      save:(c,own)=>{if(own)keyRow(own).del(c);keyRow(self).add(c)}})});
}
function keyTitles(){      // 늘 떠 있는 단추의 설명 (다른 곳은 그릴 때 keyTip 으로 붙인다)
  const d=$("#btnDl"),g=$("#gsBtn");
  if(d)d.title="다운로드 목록"+keyTip("downloads");
  if(g)g.title="통합 검색: 내 노트 · 레드마인 전체 · 위키 · 보관함 · 트러블슈팅"+keyTip("gsearch");
}
