/* ---------- 목록·사전 너비 / 숨김 ---------- */
const NAVW=216,NAV_COLLAPSED_W=56;
/* 주제 사전: 기본으로 보인다. 창이 좁으면(1560px 미만) 가운데가 찌그러지지 않게, 칸 대신 오른쪽에 겹쳐서 연다(열 때만). */
const isNarrow=()=>innerWidth<1560;
let dictOv=false;
const dictVisible=()=>isNarrow()?dictOv:!ui.hr;
function toggleDict(){
  if(todayFull()){todayWide=false;if(isNarrow())dictOv=true;else{ui.hr=false;saveUI()}renderAll();return}   // 새 디자인의 넓은 오늘 목록에서는 사전 칸이 숨어 있으니, 누르면 나란히 보기로 바꾸고 연다
  if(isNarrow())dictOv=!dictOv;else{ui.hr=!ui.hr;saveUI()}applyUI();renderDict();renderHead();renderNav();if(view==="graph")renderGraph()}
document.addEventListener("click",e=>{if(dictOv&&isNarrow()&&!e.target.closest("#dict,[data-act=dict],#gopenDict,.tp,.hbar")){dictOv=false;applyUI();renderNav()}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&dictOv){dictOv=false;applyUI();renderNav()}});
/* 노트 크게 보기: 왼쪽 메뉴 · 목록(2단)과 오른쪽 사전 칸을 숨기고 노트 본문을 창 폭에 맞춰 넓게 (노트 위쪽 이동 바의 ☐ 단추). 노트 화면에서만 */
const noteMax=()=>!!ui.noteMax&&view==="note"&&cur!=null&&!todayFull();   // 새 디자인의 넓은 오늘 목록(노트 칸이 숨음)일 때는 최대화하지 않는다 — 둘이 겹치면 모든 칸이 숨어 빈 화면이 됐다
const maxBtnHtml=()=>`<button type="button" id="jmax" class="jmax" title="${ui.noteMax?"왼쪽 메뉴 · 목록을 다시 보여요":"왼쪽 메뉴 · 목록을 숨기고 노트를 창 가득 넓게 봐요"}" aria-pressed="${!!ui.noteMax}">${ui.noteMax?"원래대로":"최대화"}</button>`;
function toggleNoteMax(){
  ui.noteMax=!ui.noteMax;saveUI();applyUI();
  const b=$("#jmax");if(b){b.outerHTML=maxBtnHtml();$("#jmax").onclick=toggleNoteMax}
  if(view==="graph")renderGraph();
}
function applyUI(){
  const vault=nav.startsWith("vault"),max=noteMax();
  $("#nav").style.display=max||(typeof wkFullOn==="function"&&wkFullOn())?"none":"";$("#nav").classList.toggle("nav-collapsed",!!ui.navCollapsed);$("#center").classList.toggle("nmax",max);     // 업무 위키 전체 화면도 왼쪽 메뉴를 숨긴다
  const hideL=max||ui.hl||nav==="mine"||nav==="code"||nav==="memo"||nav==="cal"||nav==="todo"||nav==="deploy"||nav==="trouble"||nav==="wiki"||nav==="queries"||nav==="commands"||vault;      // 내 기록·보관함은 가운데 화면만 넓게 쓴다
  const col=!max&&!isNarrow()&&!ui.hr&&nav!=="memo"&&nav!=="cal"&&nav!=="todo"&&nav!=="deploy"&&nav!=="trouble"&&nav!=="wiki"&&nav!=="queries"&&nav!=="commands"&&!vault;      // 넓은 창: 사전을 오른쪽 칸으로. 좁은 창: 칸을 만들지 않고 필요할 때만 겹쳐서 연다
  const strip=!hideL&&listStrip();     // 노트를 연 동안 목록은 좁은 목록으로 (노트 폭을 지킨다)
  $("#main").style.gridTemplateColumns=`${hideL?0:strip?lstripW():ui.lw}px ${hideL?0:6}px minmax(0,1fr) ${col?6:0}px ${col?ui.rw:0}px`;
  $("#listpane").style.display=hideL?"none":"";$("#s1").style.display=hideL?"none":"";$("#s1").title=strip?"끌어서 좁은 목록 폭 조절 · 두 번 누르면 기본 폭":"";     // 좁은 목록도 경계를 끌어 폭을 바꾼다 (예전엔 손잡이만 보이고 반응이 없었다)
  $("#listpane").classList.toggle("strip",strip);
  $("#dict").style.display=!max&&dictVisible()&&nav!=="memo"&&nav!=="cal"&&nav!=="todo"&&nav!=="deploy"&&nav!=="trouble"&&nav!=="wiki"&&nav!=="queries"&&nav!=="commands"&&!vault?"":"none";$("#s2").style.display=col?"":"none";
  $("#dict").classList.toggle("ov",isNarrow()&&dictOv);
  const wide=todayFull();   // 새 디자인의 오늘: 목록만 넓게 (노트 · 사전 칸은 일감을 고르면 보인다)
  $("#listpane").classList.toggle("v2wide",wide);
  $("#center").style.display=wide?"none":"";if(wide)$("#s1").style.display="none";     // 위에서 정한 경계 표시를 덮어쓰지 않는다 (예전엔 목록을 숨긴 화면 · 좁은 목록에서도 손잡이가 보였다)
  if(wide){$("#main").style.gridTemplateColumns="minmax(0,1fr) 0 0 0 0";$("#dict").style.display=$("#s2").style.display="none"}
  if($("#cmfab"))placeCm();     // 사전 칸을 접고 펴거나 칸 너비를 바꾸면 💬 단추도 가운데 칸 오른쪽을 따라간다
  nsCenter();                   // 칸 폭이 바뀌면 노트를 다시 창 가운데로
}
function dragSplit(id,fn){   // 2.29.1: 포인터를 손잡이에 붙잡아(setPointerCapture) 끄는 동안 다른 칸 위로 지나가도 놓치지 않는다
  const el=$(id);
  el.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();el.setPointerCapture(e.pointerId);el.classList.add("drag");document.body.style.userSelect="none";
    el.onpointermove=ev=>{fn(ev.clientX);applyUI()};
    el.onpointerup=el.onpointercancel=()=>{el.onpointermove=el.onpointerup=el.onpointercancel=null;el.classList.remove("drag");document.body.style.userSelect="";saveUI();if(view==="graph")renderGraph()}};
}
dragSplit("#s1",x=>{const w=x-(ui.navCollapsed?NAV_COLLAPSED_W:NAVW);if(listStrip())ui.sw=Math.max(LSTRIP_MIN,Math.min(lstripMax(),w));else ui.lw=Math.max(260,Math.min(640,w))});
$("#s1").ondblclick=()=>{if(!listStrip()||!ui.sw)return;delete ui.sw;saveUI();applyUI()};     // 좁은 목록 폭을 기본(창 너비에 맞춤)으로
dragSplit("#s2",x=>ui.rw=Math.max(220,Math.min(600,innerWidth-x)));

/* ---------- 렌더 ---------- */
function renderAll(){applyUI();renderNav();renderHead();if(view!=="graph")renderList();renderCenter();renderTabBar();renderDict();navRecord()}   // 그래프 화면의 목록은 그래프를 그린 뒤에 만든다
const IC=(d)=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const NAVICON={
  today:IC('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>'),
  history:IC('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  mine:IC('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>'),
  summary:IC('<path d="M5 20V10M12 20V4M19 20v-7"/>'),
  graph:IC('<circle cx="6" cy="7" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="12" cy="18" r="2.2"/><path d="M7.8 8.2l3 7.8M16.5 7.8l-3.6 8.2M8 7.2l8-1"/>'),
  code:IC('<circle cx="12" cy="12" r="3.2"/><path d="M3 12h5.8M15.2 12H21"/>'),     // 코드 이력: 커밋 모양 (보관함 · 코드의 <> 와 겹치지 않게)
  dict:IC('<path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>'),
  memo:IC('<path d="M5 4h14v10l-6 6H5z"/><path d="M13 20v-6h6"/>'),
  cal:IC('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
  todo:IC('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>'),
  deploy:IC('<path d="M12 15l-3-3a15 15 0 0 1 9-8.5 2 2 0 0 1 1.5 1.5A15 15 0 0 1 12 15z"/><path d="M9 12H5l2-4h4M12 15v4l4-2v-4"/><path d="M5.5 16.5c-1 1-1.5 3-1.5 3.5.5 0 2.5-.5 3.5-1.5"/>'),     // 배포요청: 로켓 (내 기록의 연필과 겹치지 않게)
  queries:IC('<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>'),
  commands:IC('<path d="M4 7h16M4 12h10M4 17h7"/><path d="M18 14v6M15 17h6"/>'),
  wiki:IC('<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="16" rx="1"/><path d="M17 8h4M17 12h4M17 16h4"/>'),
  trouble:IC('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.6-.6-.6-2.6z"/>'),
};
Object.assign(NAVICON,{vaultCode:IC('<path d="M9 8l-5 4 5 4M15 8l5 4-5 4"/>'),vaultQuery:NAVICON.queries,vaultCommands:NAVICON.commands});
const toTop=()=>{const c=$("#center"),l=$("#list");if(c)c.scrollTop=0;if(l)l.scrollTop=0;window.scrollTo(0,0)};
/* 왼쪽 메뉴: 자주 쓰는 3개(오늘 · 이력 · 내 기록)만 앞에 두고, 나머지는 '더 보기'에 접어 둔다 */
/* 메뉴에 보일 항목: 설정 → 화면에서 끈 것(ui.navHide)은 숨긴다. '오늘'과 지금 보는 화면은 늘 보인다 */
const NAV_OPT=[["history","이력"],["mine","내 기록"],["todo","할 일"],["memo","메모"],["deploy","배포요청"],["trouble","트러블슈팅"],["wiki","업무 위키"],["dict","주제 사전"],["summary","요약"],["graph","그래프"],["code","코드 이력"],["vault","보관함"]];
const VAULTS=[["vaultCode","코드"],["vaultQuery","쿼리"],["vaultCommands","명령어"]];     // 보관함은 메뉴 하나 + 화면 안의 탭 (2.47)
const inVault=()=>nav==="queries"||nav==="commands"||nav.startsWith("vault");
const vaultLast=()=>VAULTS.some(([k])=>k===ui.vaultTab)?ui.vaultTab:"vaultCode";     // 마지막에 보던 탭으로 연다
const navHid=k=>{const h=ui.navHide||[];return h.includes(k)||k==="vault"&&VAULTS.every(([v])=>h.includes(v))};     // 예전에 세 항목을 모두 껐으면 보관함도 끈 것으로 본다
const navShown=id=>id==="today"||id===nav||(id==="vault"&&inVault())||!navHid(id);
const vaultTabs=k=>`<div class="seg vaultseg" role="group" aria-label="보관함 종류">${VAULTS.map(([v,l])=>`<button type="button" data-vtab="${v}" class="${v===k?"on":""}" aria-pressed="${v===k}">${l}</button>`).join("")}</div>`;
function wireVaultTabs(){
  if(nav.startsWith("vault")&&ui.vaultTab!==nav){ui.vaultTab=nav;saveUI()}
  document.querySelectorAll("#center [data-vtab]").forEach(b=>b.onclick=async()=>{
    if(b.dataset.vtab===nav)return;
    if(((qvEd&&qvDirty())||anyDirty())&&!await askC("쓰던 내용이 저장되지 않았어요. 버리고 이동할까요?"))return;
    qvEd=false;qvDraft=cmdDraft=varDraft=null;setNav(b.dataset.vtab)});
}
function renderNav(){
  const nowN=todayPlan().now.filter(n=>!todayHid(n)).length;     // 오늘 화면에서 뺀 것은 세지 않는다
  const mk=(id,label,cnt,ex)=>!navShown(id)?"":`<button class="nv-item ${nav===id?"on":""}" data-nav="${id}" title="${label}" aria-label="${label}">${NAVICON[id]}<span>${label}</span>${ex||""}${cnt?`<span class="cnt">${cnt}</span>`:""}</button>`;
  const dpIc=dpIcon(false);
  const vaultNav=()=>navShown("vault")?`<button class="nv-item ${inVault()?"on":""}" data-nav="${vaultLast()}" title="보관함 · 코드 · 쿼리 · 명령어" aria-label="보관함">${NAVICON.queries}<span>보관함</span></button>`:"";
  const more=ui.navMore||["summary","graph","code","deploy","trouble","wiki","queries","commands","vaultCode","vaultQuery","vaultCommands"].includes(nav);
  const aN=alr.list.length,nN=ui.memoSeenDay!==todayStr()?alr.notice.length:0;
  const memoEx=(aN?`<span class="nvb bell" data-nvb="al" title="울린 메모 알림 ${aN}개 — 누르면 알림 창을 다시 열어요">🔔${aN}</span>`:"")+(nN?`<span class="nvb" data-nvb="nt" title="오늘 볼 메모 ${nN}개 (미리 적어 둔 것) — 누르면 오늘 보드로">📝${nN}</span>`:"");
  const dictBtn=!navShown("dict")?"":`<button class="nv-item ${dictVisible()&&!todayFull()?"on":""}" data-act="dict" title="용어(주제) 사전을 오른쪽에 열고 닫습니다">${NAVICON.dict}<span>주제 사전</span></button>`;
  if(V2()){   // 새 디자인: 하는 일 기준 4묶음. 묶음 제목을 누르면 접히고(저장), 지금 보는 화면이 든 묶음은 항상 펼친다. 접힌 묶음은 제목 옆에 숫자 · 🔔 · 🚀 만 보여 준다
    const fold=ui.navFold||{};
    const g=(k,t,ids,items,ex)=>{if(!items)return "";const here=ids.includes(nav),open=!fold[k]||here||!!ui.navCollapsed;   // 메뉴를 접었을 때는 묶음 접기와 상관없이 아이콘을 모두 보인다
      return `<button type="button" class="nv-grp ${open?"":"shut"}" data-grp="${k}" data-short="${({work:"일",tools:"도",vault:"보",anal:"분"})[k]}" ${here?"data-here":""} title="${t} · ${open?"접기":"펼치기"}${here&&fold[k]?" (지금 보는 화면이 있어서 펼쳐 둠)":""}" aria-label="${t} · ${open?"접기":"펼치기"}"><span>${t}</span>${open?"":`<span class="nv-gx">${ex||""}</span>`}${chev(open&&!fold[k])}</button>`+(open?items:"")};
    $("#navitems").innerHTML=g("work","일감",["today","history","mine","deploy"],mk("today","오늘",nowN)+mk("history","이력")+dictBtn+mk("mine","내 기록")+mk("deploy","배포요청",0,dpIc),(nowN?`<span class="cnt">${nowN}</span>`:"")+dpIc)
      +g("tools","내 도구",["todo","memo","trouble","wiki","vaultCode","vaultQuery","vaultCommands","queries","commands"],mk("todo","할 일",tdOpenN())+mk("memo","메모",0,memoEx)+mk("trouble","트러블슈팅")+mk("wiki","업무 위키",typeof wkNavN==="function"?wkNavN():0)+vaultNav(),memoEx)
      +g("anal","분석",["summary","graph","code"],mk("summary","요약")+mk("graph","그래프")+mk("code","코드 이력"));
    document.querySelectorAll("#nav [data-grp]").forEach(b=>b.onclick=()=>{
      const k=b.dataset.grp,shut=!(ui.navFold||{})[k];ui.navFold={...(ui.navFold||{}),[k]:shut};saveUI();renderNav();
      if(b.hasAttribute("data-here"))toast(shut?"지금 보는 화면이 이 묶음에 있어서 펼쳐 둬요. 다른 화면으로 가면 접혀요":"이 묶음을 늘 펼쳐 둬요",2600)});
  }else
  {const moreItems=mk("summary","요약")+mk("graph","그래프")+mk("code","코드 이력")+mk("deploy","배포요청",0,dpIc)+mk("trouble","트러블슈팅")+mk("wiki","업무 위키",typeof wkNavN==="function"?wkNavN():0)+vaultNav()+dictBtn;
  $("#navitems").innerHTML=mk("today","오늘",nowN)+mk("history","이력")+mk("mine","내 기록")+mk("todo","할 일",tdOpenN())+mk("memo","메모",0,memoEx)
    +(moreItems?`<div class="nv-sec" id="navmore" role="button" tabindex="0" aria-label="더 보기 메뉴 ${more?"접기":"펼치기"}" data-short="⋯"><span>더 보기${!more&&dpIc&&navShown("deploy")?" "+dpIcon(true):""}</span>${chev(more)}</div>`+(more?moreItems:""):"")}
  document.querySelectorAll("#nav [data-nav]").forEach(b=>{const k=b.dataset.nav,nt=e=>{const o=tabOpt(e);if((o.bg||o.newTab)&&TAB_SCREENS.includes(k)){e.preventDefault();tabOpenNew(k,o);return true}};
    b.onclick=e=>{if(nt(e))return;setNav(k);toTop();setTimeout(toTop,60)};     // 이미 그 화면이어도 맨 위로 · 휠 클릭 / Ctrl+클릭 = 새 탭
    b.onmousedown=e=>{if(e.button===1)e.preventDefault()};b.onauxclick=e=>{if(e.button===1)nt(e)}});
  document.querySelectorAll("#nav [data-nvb]").forEach(i=>i.onclick=e=>{e.stopPropagation();if(i.dataset.nvb==="al"){alr.hide.clear();alDraw()}else sbcGo(todayStr())});
  sbcDraw();
  if($("#navmore")){const toggleMore=()=>{ui.navMore=!more;saveUI();renderNav()};$("#navmore").onclick=toggleMore;$("#navmore").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();toggleMore()}}}
  const navToggle=$("#navToggle");
  if(navToggle){navToggle.setAttribute("aria-label",ui.navCollapsed?"왼쪽 메뉴 펼치기":"왼쪽 메뉴 접기");navToggle.title=navToggle.getAttribute("aria-label");navToggle.setAttribute("aria-expanded",String(!ui.navCollapsed));navToggle.onclick=()=>{ui.navCollapsed=!ui.navCollapsed;saveUI();applyUI();renderNav();window.dispatchEvent(new Event("resize"))}}   // 메뉴 폭이 바뀌면 메모 보드 · 그래프도 넓이를 다시 잰다
  document.querySelectorAll("#nav [data-dpal]").forEach(i=>i.onclick=e=>{e.stopPropagation();openDeploy(todayStr())});
  const d=document.querySelector("#nav [data-act=dict]");
  if(d)d.onclick=toggleDict;
  if(ui.calOpen===undefined&&typeof sbcDraw==="function")sbcDraw();     // 메뉴 길이가 바뀌면 달력을 펼 자리가 있는지 다시 본다
  navFade();
}
/* 메뉴가 길어 스크롤될 때: 위 · 아래에 더 있다는 그림자 (2.44) */
function navFade(){
  const ni=$("#navitems");if(!ni)return;
  ni.classList.toggle("more-down",ni.scrollTop+ni.clientHeight<ni.scrollHeight-2);
  ni.classList.toggle("more-up",ni.scrollTop>2);
  if(!ni.__fade){ni.__fade=1;ni.addEventListener("scroll",navFade,{passive:true});addEventListener("resize",navFade)}
}
const renderTabs=()=>renderNav();     // (설정 창 등 예전 호출 호환)
/* ---------- 오래 대기 / 즐겨찾기 ---------- */
const staleDays=()=>Math.max(1,parseInt(S.stale_days,10)||7);
const ageDays=n=>Math.max(0,Math.floor((Date.now()-new Date(n.updated_on).getTime())/864e5));
const isStale=n=>{const s=stOf(n);return (s==="대기"||(S.stale_progress==="1"&&s==="진행"))&&ageDays(n)>=staleDays()};   // 마지막 수정일 기준
const staleBadge=n=>{if(!isStale(n))return"";const a=ageDays(n);return `<span class="stale ${a>=staleDays()*2?"hi":""}" title="${stOf(n)} 상태로 마지막 수정 후 ${a}일 지났습니다 (기준 ${staleDays()}일)">⏳ ${a}일</span>`};
const starBtn=n=>`<button class="star ${n.starred?"on":""}" data-star-id="${n.issue_id}" title="${n.starred?"즐겨찾기 해제":"즐겨찾기 (오늘 화면 ★ 즐겨찾기에 모이고, 목록 맨 위에 둬요)"}" aria-label="${n.starred?"즐겨찾기 해제":"즐겨찾기"}">${n.starred?"★":"☆"}</button>`;
async function toggleStar(id){
  const n=all.find(x=>x.issue_id===id);if(!n)return;
  const v=n.starred?0:1;await post("/api/star",{issue_id:id,starred:v});n.starred=v;renderAll();
}
function wireStars(root){root.querySelectorAll("[data-star-id]").forEach(b=>b.onclick=e=>{e.stopPropagation();toggleStar(+b.dataset.starId)})}

/* ---------- 사람(역할)에 따른 분류 ----------
   내 작업      = 담당자 + 개발담당자 둘 다 나인 것 (확정된 내가 할 일)
   내 앞으로    = 담당자만 나인 것 (내 앞으로 온 것)
   개발 담당    = 개발담당자만 나인 것 (내가 했거나 할 수도 있는 것: 이력·참고)
   관람         = 관람자만 나인 것 (중요도 낮음)
   참조         = 연결돼서 따로 받은 것 (기본으로 숨김)
   배포요청     = 배포요청 화면에서 연 일감. 담당자 등 다른 역할이 붙어도 배포요청 화면에서만 보인다 */
const tierOf=n=>{const r=rolesOf(n),a=r.includes("담당자"),d=r.includes("개발담당자"),w=r.includes("관람자");return r.includes("배포요청")?"deploy":a&&d?"work":a?"assigned":d?"dev":w?"watch":r.includes("추가됨")?"added":"ref"};   // added: 검색에서 내가 직접 추가한 일감 (이력에 보이고, 현안에는 안 들어감)
const notDeploy=n=>tierOf(n)!=="deploy";      // 배포요청 일감은 배포요청 화면에서만 (오늘 · 이력 · 검색 · 요약 · 그래프 · 용어 사전 · 코드 이력 · 내 기록에서는 뺀다)
const isActive=n=>{const s=stOf(n);return s==="대기"||s==="진행"};
const isMy=n=>{const t=tierOf(n);return t==="work"||t==="assigned"||t==="dev"};
/* ---- 화면 전체가 함께 쓰는 두 가지 규칙 (이력 · 용어 사전 · 그래프 · 요약) ----
   범위: 기본은 내 일(담당자 · 개발담당자). '관람 / 참조 포함' 스위치는 한 곳에 저장되고, 어느 화면에서 바꿔도 모든 화면에 같이 적용된다.
   현안: 지금 담당자가 나이고 상태가 대기 · 진행인 일감. 기간과 상관없이 (오래된 건도). */
const scopeW=()=>!!ui.incWatch,scopeR=()=>!!ui.incRef;
const inScope=n=>{const t=tierOf(n);return t==="watch"?scopeW():t==="ref"?scopeR():t!=="deploy"};
const isNow=n=>{const t=tierOf(n);return (t==="work"||t==="assigned")&&(isActive(n)||n.rm_status==="최종확인요청")};   // 최종확인요청인데 담당자가 나 = 요청자가 다시 돌려보낸 것이라 할 일로 본다 (#12)
const scopeText=()=>"내 일"+(scopeW()?" + 관람":"")+(scopeR()?" + 참조":"");
const scopeChecks=()=>`<span class="scpx" title="이력 · 용어 사전 · 그래프 · 요약이 같은 설정을 함께 씁니다"><span class="meta">포함</span><label><input type="checkbox" data-scp="incWatch" ${scopeW()?"checked":""}> 관람</label><label><input type="checkbox" data-scp="incRef" ${scopeR()?"checked":""}> 참조</label></span>`;
document.addEventListener("change",e=>{const k=e.target&&e.target.dataset&&e.target.dataset.scp;if(!k)return;ui[k]=e.target.checked;saveUI();hist.more=60;renderAll()});
const myOnly=l=>l.filter(isMy);
const scoped=l=>l.filter(inScope);
window.addEventListener("resize",()=>{clearTimeout(window.__lsRz);window.__lsRz=setTimeout(()=>{if(typeof listStrip==="function"&&listStrip())applyUI()},150)});     // 좁은 목록 폭은 창 크기를 따른다
