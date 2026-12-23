/* ---------- 목록에서 쓰는 도구 ---------- */
const rangeKeyOf=()=>view==="graph"?"graph":view==="summary"?"summary":"note";
const searching=()=>!!$("#q").value.trim();     // 검색 중이면 기간·필터와 상관없이 전체 데이터를 본다
function dictPool(){const [f,t]=searching()&&rangeKeyOf()!=="graph"?["",""]:rangeOf(rangeKeyOf());return all.filter(n=>(!f||n._d>=f)&&(!t||n._d<=t)&&inScope(n))}     // 용어 사전 숫자: 이 기간 기준, 관람·참조 일감은 뺀다
function summaryNotes(){
  const q=$("#q").value.trim().toLowerCase(),[f,t]=q?["",""]:rangeOf("summary");
  return scoped(all.filter(n=>notDeploy(n)&&(!f||n._d>=f)&&(!t||n._d<=t)&&qmatch(n,q)));       // 요약에 포함되는 일감 (범위 스위치를 따름)
}
function scopeBox(){
  const k=rangeKeyOf();
  const tip=k==="graph"?"그래프에 그릴 일감의 기간 (수정일 기준)":"요약할 일감의 기간 (수정일 기준)";
  return `<div class="scopebox"><div class="sb-row"><span class="lb" title="${tip}">기간</span>${rangeCtl(k,"sb")}</div><div class="sb-row">${scopeChecks()}</div>${k==="summary"&&searching()?`<div class="meta sb-note">검색 중에는 기간과 상관없이 전체에서 찾습니다</div>`:""}</div>`;
}
function wireScope(){wireRangeCtl(rangeKeyOf(),"sb",()=>renderAll())}
const graphNotes=()=>gModel?gModel.nodes.filter(n=>n.type==="i").map(n=>n.n):[];     // 그래프에 그려진 일감 (그리는 순서 그대로)
function graphListInfo(){
  if(!gModel)return "그래프가 그려지면 여기에 표시됩니다";
  const how=graphMode==="focus"?`선택한 용어 ${selTerms().map(t=>esc(t.term)).join(selSym())}`:gModel.hub?`중심 ${esc(gModel.hub.term)} 주변`:"전체 한꺼번에";
  return `${how} · 기간 ${esc(rangeText("graph"))}`;
}
let listSig="";
function setList(html,sig){      // 목록을 다시 그려도 스크롤이 맨 위로 튀지 않게 한다 (필터가 바뀐 때만 맨 위로)
  const L=$("#list"),keep=L.scrollTop;
  L.innerHTML=html;L.scrollTop=sig===listSig?keep:0;listSig=sig;
}
const byUpdDesc=(a,b)=>b.updated_on.localeCompare(a.updated_on);
const WD=["일","월","화","수","목","금","토"];
/* 비슷한 과거 건: 이 노트와 같은 주제(용어)를 가진 다른 내 일감. 흔한 용어는 변별력이 낮아 드문 용어 2개를 기준으로 한다. */
let _tc=null,_tk="";
const termCnt=()=>{const k=all.length+"|"+terms.map(t=>t.id+":"+t.term+":"+(t.aliases||"")).join(",");if(_tc&&_tk===k)return _tc;_tk=k;return _tc=new Map(terms.map(t=>[t.id,all.filter(x=>isMy(x)&&has(x,t)).length]))};
function simInfo(n){
  const ts=terms.filter(t=>has(n,t));if(!ts.length)return {ts:[],list:[]};
  const tc=termCnt(),pick=[...ts].sort((a,b)=>tc.get(a.id)-tc.get(b.id)).slice(0,2);
  return {ts:pick,list:all.filter(x=>x.issue_id!==n.issue_id&&isMy(x)&&pick.every(t=>has(x,t)))};
}
function openSimilar(n){
  if(!n)return;const {ts}=simInfo(n);if(!ts.length)return;
  sel=ts.map(t=>t.id);selMode="and";Object.assign(hist,{cat:"전체",per:"all",flag:"",more:60,pop:false});
  $("#q").value="";setNav("history",{keepSel:true});
}
/* 목록 한 줄: 제목 · #번호 · 구분 · 태그만 (상태 · 며칠 전 수정 · 비슷한 과거는 노트 본문에서). 제목은 줄 전체 너비, 번호 · 제목 복사와 ☆ 즐겨찾기는 아랫줄 오른쪽 */
const CP_NO='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/></svg>',CP_T='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>';
function nrow(n,o={}){
  const s=stOf(n),c=catOf(n),tier=tierOf(n),drAdded=drManualHas(n.issue_id);
  const canAddDr=drManualMode()&&c==="DR"&&notDeploy(n);
  const tag=tier==="assigned"?`<span class="tg">내 앞으로</span>`:tier==="watch"?`<span class="tg ghost">관람</span>`:tier==="added"?`<span class="tg ghost">추가됨</span>`:tier==="ref"?`<span class="tg ghost">참조</span>`:"";
  return `<div class="nrow s-${s} ${n.issue_id===cur?"sel":""}${isUnseen(n)?" unseen":""}${drAdded?" drmanual":""}" data-id="${n.issue_id}" role="button" tabindex="0"${o.drag?' draggable="true" title="끌어서 순서를 바꿀 수 있어요"':""}>
    <div class="rb"><div class="rt">${title(n.subject)}</div>
    <div class="rm"><span>#${n.issue_id}</span>${c!=="기타"?`<span class="cat ${c} mini" title="${esc(n.project)}">${c}</span>`:""}${tag}${todoBadge(n)}<span class="ract">${o.thide?`<button type="button" class="rhide" data-thide="${n.issue_id}" data-back="${o.thide==="back"?1:""}" title="${o.thide==="back"?"오늘 화면에 다시 넣어요":"오늘 화면에서 빼요 · 노트는 그대로이고, 레드마인에서 새 활동이 생기면 다시 보여요"}">${o.thide==="back"?"↩ 되돌리기":"✕ 빼기"}</button>`:""}${o.hide?`<button type="button" class="rhide" data-whide="${n.issue_id}" title="${o.hide==="back"?"지켜보는 중 목록에 다시 넣어요":"지켜보는 중 목록에서 숨겨요 (새 활동이 생기면 다시 보여요)"}">${o.hide==="back"?"↩ 되돌리기":"✕ 숨기기"}</button>`:""}${canAddDr?`<button type="button" class="rcp dradd" data-dradd="${n.issue_id}" title="${drAdded?"DR 모아보기에서 빼기":"DR 모아보기에 추가"}" aria-label="${drAdded?"DR 모아보기에서 빼기":"DR 모아보기에 추가"}">${drAdded?"−":"＋"}</button>`:""}<button type="button" class="rcp" data-cpno="${n.issue_id}" title="‘#${n.issue_id}’ 복사" aria-label="번호 복사">${CP_NO}</button><button type="button" class="rcp" data-cpt="${n.issue_id}" title="제목 복사" aria-label="제목 복사">${CP_T}</button><button type="button" class="rstar ${n.starred?"on":""}" data-star-id="${n.issue_id}" title="${n.starred?"즐겨찾기 해제":"즐겨찾기: 오늘 화면 ★ 즐겨찾기에 모이고, 목록에서도 맨 위에 둬요"}" aria-label="${n.starred?"즐겨찾기 해제":"즐겨찾기"}">${n.starred?"★":"☆"}</button></span></div></div></div>`;
}
function wireRows(root){
  root.querySelectorAll(".nrow").forEach(r=>{
    r.onclick=e=>{
      if(nav==="graph"&&view==="graph"){if(e.detail>1)return;graphPin(+r.dataset.id);return}     // 그래프 그림이 보일 때: 한 번 = 강조 고정/해제, 더블클릭 = 노트 열기
      openNote(+r.dataset.id,tabOpt(e))};
    r.onmousedown=e=>{if(e.button===1)e.preventDefault()};      // 휠 클릭 = 새 탭 (자동 스크롤이 켜지지 않게)
    r.onauxclick=e=>{if(e.button===1&&!(nav==="graph"&&view==="graph")){e.preventDefault();openNote(+r.dataset.id,{bg:true})}};
    r.ondblclick=()=>{if(nav==="graph"&&view==="graph")openNote(+r.dataset.id)};
    r.onmouseenter=r.onfocus=()=>graphHover(+r.dataset.id);r.onmouseleave=r.onblur=()=>graphHover(0);
    r.onkeydown=e=>{if(e.target===r&&(e.key==="Enter"||e.key===" ")){e.preventDefault();openNote(+r.dataset.id)}};     // 줄 안 단추(복사 · ☆)에서 누른 Enter 는 그 단추만
  });
  root.querySelectorAll("[data-cpno]").forEach(b=>b.onclick=e=>{e.stopPropagation();copyText("#"+b.dataset.cpno,`#${b.dataset.cpno} 복사했어요`)});
  root.querySelectorAll("[data-cpt]").forEach(b=>b.onclick=e=>{e.stopPropagation();const n=all.find(x=>x.issue_id===+b.dataset.cpt);if(n)copyText(n.subject,"제목을 복사했어요")});
  root.querySelectorAll("[data-dradd]").forEach(b=>b.onclick=e=>{
    e.stopPropagation();const id=+b.dataset.dradd,added=drManualToggle(id),row=b.closest(".nrow");
    if(view==="summary"){renderCenter();return}
    b.textContent=added?"−":"＋";b.title=added?"DR 모아보기에서 빼기":"DR 모아보기에 추가";
    b.setAttribute("aria-label",b.title);row?.classList.toggle("drmanual",added);
  });
  wireStars(root);
}
/* ---------- 오늘 '지금 할 일' 정렬: 기본 · 최신순(레드마인 수정일) · 등록순(일감 번호) · 내 순서(끌어서). 즐겨찾기(★)한 것은 항상 맨 위 ---------- */
const TSORT=[["default","기본","내 작업 먼저, 오래 둔 것부터"],["new","최신순","레드마인 수정일이 최근인 것부터"],["reg","등록순","먼저 등록된 것부터 (일감 번호 순)"],["manual","내 순서","끌어서 정한 순서"]];
const tSort=()=>TSORT.some(x=>x[0]===ui.todaySort)?ui.todaySort:"default";
function sortNow(list){
  const m=tSort(),l=[...list];
  if(m==="new")l.sort((a,b)=>b.updated_on.localeCompare(a.updated_on)||b.issue_id-a.issue_id);
  else if(m==="reg")l.sort((a,b)=>a.issue_id-b.issue_id);
  else if(m==="manual"){const pos=new Map((ui.todayOrder||[]).map((id,i)=>[id,i]));const k=n=>pos.has(n.issue_id)?pos.get(n.issue_id):1e9+n.issue_id;l.sort((a,b)=>k(a)-k(b))}   // 새로 들어온 일감은 맨 아래
  else l.sort((a,b)=>(tierOf(a)==="work"?0:1)-(tierOf(b)==="work"?0:1)||a.updated_on.localeCompare(b.updated_on));
  return l.sort((a,b)=>(b.starred?1:0)-(a.starred?1:0));     // 즐겨찾기는 항상 맨 위 (안정 정렬이라 위 순서는 유지)
}
/* 구역마다 따로 고르는 정렬 (최근 바뀐 것 · 참고 · 지켜보는 중). 최신순(기본) / 등록순, 즐겨찾기(★)는 각 구역 맨 위 */
const secSort=k=>((ui.secSort||{})[k]==="reg")?"reg":"new";
function sortSec(k,list){
  const l=[...list];
  if(secSort(k)==="reg")l.sort((a,b)=>a.issue_id-b.issue_id);else l.sort(byUpdDesc);
  return l.sort((a,b)=>(b.starred?1:0)-(a.starred?1:0));
}
const SECSORT=[["new","최신순"],["reg","등록순"]];
const sortBtn=(k,l,tip)=>`<button type="button" class="sortbtn" data-sort="${k}" title="정렬 바꾸기${tip||""}" aria-haspopup="menu">${l} ▾</button>`;     // 구역 머리줄 오른쪽 (펼쳤을 때만)
const secSortBtn=k=>secOpen(k)?sortBtn(k,SECSORT.find(x=>x[0]===secSort(k))[1]):"";
function sortMenu(b){
  const k=b.dataset.sort,isNowSec=k==="now",now=isNowSec?tSort():secSort(k);
  popMenu(b,(isNowSec?TSORT:SECSORT).map(([v,l,t])=>[`${v===now?"✓ ":"    "}${l}${t?` — ${t}`:""}`,()=>{if(isNowSec)ui.todaySort=v;else ui.secSort={...(ui.secSort||{}),[k]:v};saveUI();renderList()}]));
}
let nowShownIds=[];     // 지금 할 일에 보이는 순서 (좁은 목록도 같은 순서로 끌어서 바꾼다)
function wireNowDrag(root,shownIds,sel=".nrow"){   // 끌어서 놓으면 '내 순서'로 바뀌고 이 PC에 저장 (레드마인에는 쓰지 않는다). 즐겨찾기/일반 경계는 넘지 못한다
  let dragId=null;const byId=id=>all.find(x=>x.issue_id===id);
  const clear=()=>root.querySelectorAll(sel).forEach(x=>x.classList.remove("dragging","dropa","dropb"));
  root.querySelectorAll(sel+'[draggable="true"]').forEach(r=>{
    const id=+r.dataset.id;
    r.addEventListener("dragstart",e=>{dragId=id;const t=$("#lsTip");if(t)t.style.display="none";e.dataTransfer.effectAllowed="move";try{e.dataTransfer.setData("text/plain",String(id))}catch(_){}r.classList.add("dragging")});
    r.addEventListener("dragend",()=>{dragId=null;clear()});
    r.addEventListener("dragover",e=>{
      if(dragId==null||dragId===id||r.getAttribute("draggable")!=="true")return;
      if(!!byId(dragId).starred!==!!byId(id).starred)return;       // 즐겨찾기와 일반은 섞이지 않는다
      e.preventDefault();e.dataTransfer.dropEffect="move";
      const rc=r.getBoundingClientRect(),after=e.clientY>rc.top+rc.height/2;
      root.querySelectorAll(sel).forEach(x=>x.classList.remove("dropa","dropb"));r.classList.add(after?"dropa":"dropb");
    });
    r.addEventListener("drop",e=>{
      if(dragId==null||dragId===id||!!byId(dragId).starred!==!!byId(id).starred)return;
      e.preventDefault();
      const rc=r.getBoundingClientRect(),after=e.clientY>rc.top+rc.height/2,mv=dragId;dragId=null;clear();
      const order=shownIds.filter(x=>x!==mv),at=order.indexOf(id)+(after?1:0);order.splice(at,0,mv);
      const rest=(ui.todayOrder||[]).filter(x=>!order.includes(x));
      ui.todayOrder=[...order,...rest];ui.todaySort="manual";saveUI();renderList();
      toast("순서를 바꿨어요 (내 순서)",1600);
    });
  });
}
const firstSyncBox=()=>`<div class="empty2"><b>아직 가져온 일감이 없어요</b>내가 담당자·개발담당자·관람자인 일감을 레드마인에서 가져옵니다. 과거 이력까지 보려면 <b style="display:inline">최근 1년</b>을 권장해요.<div class="row"><button class="primary" id="firstSync">최근 1년 가져오기</button></div></div>`;
function wireFirstSync(){const b=$("#firstSync");if(b)b.onclick=()=>{const [f,t]=presetDates("365d");doSync(f,t,false)}}

/* ---------- 지켜보는 중 정리: 직접 숨기기 + N일 변화 없으면 자동으로 빼기 ----------
   숨김은 '숨길 때의 수정일'을 같이 저장해서, 그 뒤 레드마인에서 일감이 바뀌면(수정일이 달라지면) 저절로 다시 보인다. ☆ 즐겨찾기한 것은 자동 정리에서 제외. */
const watchHidden=()=>{try{return JSON.parse(S.watch_hidden||"{}")||{}}catch(e){return {}}};
const watchAutoDays=()=>{const v=parseInt(S.watch_auto_days,10);return Number.isFinite(v)&&v>=0?v:14};      // 0 = 자동 정리 끔
function watchState(n){
  if(n.starred)return "show";
  const h=watchHidden()[n.issue_id];if(h&&h===n.updated_on)return "manual";
  const d=watchAutoDays();if(d&&ageDays(n)>=d)return "auto";
  return "show";
}
async function watchHide(id,undo){
  const n=all.find(x=>x.issue_id===id);if(!n)return;
  const map=watchHidden(),had=map[id];
  if(undo)delete map[id];else map[id]=n.updated_on;
  const ids=new Set(all.map(x=>x.issue_id));Object.keys(map).forEach(k=>{if(!ids.has(+k))delete map[k]});
  try{await saveS("watch_hidden",JSON.stringify(map))}catch(e){toast("저장하지 못했어요: "+e.message,4000);return}
  renderList();
  if(!undo)toastUndo(`#${id} 을(를) 지켜보는 중에서 숨겼어요`,()=>watchHide(id,true),5000);
}
/* ---------- 오늘 화면에서 빼기 (2.45): 지금 할 일 · 최근 바뀐 것 · 내가 개발 담당 줄의 ✕ (우클릭 메뉴 · 단축키로도) ----------
   지켜보는 중 숨기기와 같은 방식: 뺄 때의 수정일을 저장(today_hidden)해 두고, 레드마인에서 일감이 바뀌면 저절로 다시 보인다. 노트는 지우지 않는다. */
const todayHidden=()=>{try{return JSON.parse(S.today_hidden||"{}")||{}}catch(e){return {}}};
const todayHid=n=>{const h=todayHidden()[n.issue_id];return !!h&&h===n.updated_on};
async function todayHide(id,undo){
  const n=all.find(x=>x.issue_id===id);if(!n)return;
  const map=todayHidden();
  if(undo)delete map[id];else map[id]=n.updated_on;
  const ids=new Set(all.map(x=>x.issue_id));Object.keys(map).forEach(k=>{const x=all.find(y=>y.issue_id===+k);if(!ids.has(+k)||(x&&x.updated_on!==map[k]))delete map[k]});     // 지워졌거나 이미 다시 보이는 것은 정리
  try{await saveS("today_hidden",JSON.stringify(map))}catch(e){toast("저장하지 못했어요: "+e.message,4000);return}
  renderList();renderNav();
  if(!undo)toastUndo(`#${id} 을(를) 오늘 화면에서 뺐어요`,()=>todayHide(id,true),5000);
}
/* ---------- 안 본 일감 강조: 새로 왔거나 레드마인에서 바뀌었는데 아직 열어 보지 않은 일감은 줄 배경을 칠한다 ----------
   일감별로 '마지막으로 열어 본 수정일'을 저장(rm_seen)하고, 지금 수정일과 다르면 안 본 것. 처음 켤 때는 그때까지의 일감을 모두 본 것으로 친다(_base).
   노트를 열면(열어 둔 채 새로 읽거나 레드마인에 올려도) 본 것으로 바뀐다. */
let seenMap=null,seenOpen=null,seenT;
function seenGet(){
  if(!seenMap){try{seenMap=JSON.parse(S.rm_seen||"null")}catch(e){}if(!seenMap||typeof seenMap!=="object")seenMap={};if(!seenMap.ids||typeof seenMap.ids!=="object")seenMap.ids={}}
  if(!seenMap._base&&all.length){seenMap._base=all.reduce((m,n)=>n.updated_on>m?n.updated_on:m,"");seenSave()}      // 처음(또는 첫 가져오기 직후): 지금까지 받은 것은 본 것으로
  return seenMap;
}
function seenSave(){clearTimeout(seenT);seenT=setTimeout(()=>saveS("rm_seen",JSON.stringify(seenMap)).catch(()=>{}),800)}
function isUnseen(n){
  const m=seenGet(),v=m.ids[n.issue_id];
  return v?v!==n.updated_on:!!m._base&&n.updated_on>m._base;
}
function markSeen(n){
  if(!n||!isUnseen(n))return;
  const m=seenGet(),ids=new Set(all.map(x=>x.issue_id));
  m.ids[n.issue_id]=n.updated_on;Object.keys(m.ids).forEach(k=>{if(!ids.has(+k))delete m.ids[k]});
  seenSave();
  document.querySelectorAll(`.nrow.unseen[data-id="${n.issue_id}"]`).forEach(r=>r.classList.remove("unseen"));     // 목록은 노트보다 먼저 그려지므로 그 줄만 바로 지운다
}
/* 오늘 화면의 구역은 모두 접고 펼 수 있고, 마지막 상태를 기억한다 (처음에는 즐겨찾기 · 지금 할 일 · 내 할 일만 펼침) */
const TODAY_DEF={star:true,now:true,todo:true,recent:false,dev:false,watch:false,mine:false,added:false,whid:false};
const secOpen=k=>{const o=ui.todayOpen||{};return k in o?!!o[k]:!!TODAY_DEF[k]};
const secToggle=k=>{ui.todayOpen={...(ui.todayOpen||{}),[k]:!secOpen(k)};saveUI()};
/* ---------- 오늘: 열면 바로 보이는 화면. 무엇을 보일지는 보기 설정(todayview.js)이 정한다 ---------- */
function renderToday(){
  const d=new Date(),dt=`${d.getMonth()+1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일`;
  if(!all.length){setList(`<div class="pane-title">오늘</div><div class="pane-sub">${dt}</div>${firstSyncBox()}`,"today-empty");wireFirstSync();return}
  const P=todayPlan(),nowAll=P.now,now=sortNow(nowAll.filter(n=>!todayHid(n))),nowHid=nowAll.filter(todayHid).sort(byUpdDesc);     // 기본: 내 작업 먼저, 그 안에서는 오래 둔 것부터 (정렬은 위의 선택에 따름, 즐겨찾기는 맨 위)
  const star=sortSec("star",P.star);     // ★ 즐겨찾기: 기본은 상태 · 역할과 상관없이 모두
  const starUp=tvWho("star")==="sep"&&secOpen("star"),inStar=new Set(P.star.map(n=>n.issue_id)),once=l=>starUp?l.filter(n=>!inStar.has(n.issue_id)):l,nowRows=once(now);     // 즐겨찾기 구역이 펼쳐져 있으면 아래 구역에는 다시 넣지 않는다 (접어 두면 아래 구역에서 보인다)
  const recentAll=once(P.recent).sort(byUpdDesc);
  const recent=sortSec("recent",recentAll.filter(n=>!todayHid(n)).slice(0,tvVal("recMax"))),recentHid=recentAll.filter(todayHid);     // 기간 안에서 가장 최근 몇 건을 고른 뒤 정렬
  const part=k=>{const l=once(P[k]);return {k,show:sortSec(k,l.filter(n=>!todayHid(n))),hid:l.filter(todayHid).sort(byUpdDesc)}};
  const hidBox=(k,l)=>l.length?`<div class="whid" data-thtog="${k}">${secOpen("th_"+k)?"▾":"▸"} 뺀 ${l.length}개 ${secOpen("th_"+k)?"접기":"보기"}</div>`+(secOpen("th_"+k)?l.map(n=>nrow(n,{thide:"back"})).join("")+`<div class="meta whint">↩ 로 되돌려요. 레드마인에서 새 활동이 생기면 저절로 다시 보여요.</div>`:""):"";
  const watchAll=once(P.watch);
  const watch=sortSec("watch",watchAll.filter(n=>watchState(n)==="show")),wHid=watchAll.filter(n=>watchState(n)!=="show").sort(byUpdDesc);
  const arcN=todos.filter(t=>t.archived_at).length;
  const openT=todos.filter(t=>!t.done&&!t.archived_at).map(t=>({t,n:all.find(x=>x.issue_id===t.issue_id)})).filter(o=>o.n),memoT=tdItems().filter(o=>o.s&&!o.done),openN=openT.length+memoT.length;
  /* 구역 하나 = 접는 머리줄(▸ 제목 · 개수 · 설명) + 본문 */
  const sec=(key,label,sub,count,inner,extra="")=>`<div class="lsec foldr" data-tfold="${key}" role="button" tabindex="0" aria-expanded="${secOpen(key)}">${chev(secOpen(key))}<b>${label}</b><span class="lcnt">${count}</span>${sub?`<small class="lsub">${sub}</small>`:""}<span class="sp"></span>${extra}</div>${secOpen(key)?`<div class="lbody">${inner}</div>`:""}`;
  const watchInner=()=>watch.map(n=>nrow(n,{hide:true})).join("")
    +(wHid.length?`<div class="whid" data-whidtog>${secOpen("whid")?"▾":"▸"} 숨긴 ${wHid.length}개 ${secOpen("whid")?"접기":"보기"}</div>`+(secOpen("whid")?wHid.map(n=>nrow(n,{hide:watchState(n)==="manual"?"back":""})).join("")+`<div class="meta whint">직접 숨긴 것은 ↩ 로 되돌리고, ${watchAutoDays()}일 변화가 없어 자동으로 빠진 것은 ☆ 즐겨찾기하면 다시 보여요. 새 활동이 생기면 저절로 다시 나타나요.</div>`:""):"");
  if(cur==null&&now.length&&!todayFull())cur=now[0].issue_id;     // 손 대지 않아도 가장 먼저 할 일이 오른쪽에 열려 있다 (새 디자인의 넓은 목록에서는 열지 않는다)
  const nowInner=(nowRows.length?nowRows.map(n=>nrow(n,{drag:true,thide:true})).join(""):`<div class="okbox">${now.length?"모두 위의 즐겨찾기에 있어요":"지금 할 일이 없어요"+(tvIsDef()?"":` · <a data-tvopen>보기 설정</a>에서 고른 조건이에요`)}</div>`)+hidBox("now",nowHid);
  const todoInner=openT.slice(0,8).map(o=>`<div class="trow" data-tid="${o.t.id}"><input type="checkbox" title="완료"><span class="tx">${esc(o.t.text)}</span><a data-open="${o.n.issue_id}" title="${esc(o.n.subject)}">#${o.n.issue_id}</a></div>`).concat(memoT.map(o=>`<div class="trow" data-mid="${o.s.id}" data-k="${o.k}"><input type="checkbox" title="완료"><span class="tx">${esc(o.text)}</span><a data-mday="${o.s.day}" title="이 메모가 있는 보드로">메모 ${o.s.day.slice(5)}</a></div>`)).slice(0,10).join("")+(openN>10?`<div class="meta" style="padding:2px 12px"><a data-tdall>외 ${openN-Math.min(8,openT.length)-Math.min(memoT.length,10-Math.min(8,openT.length))}건 더 보기</a></div>`:"")||`<div class="meta" style="padding:4px 12px">남은 할 일이 없어요</div>`;
  const partSec=(k,l)=>{const p=part(k);return p.show.length||p.hid.length?sec(k,l,"",p.show.length,p.show.map(n=>nrow(n,{thide:true})).join("")+hidBox(k,p.hid),secSortBtn(k)):""};
  setList(`<div class="pane-title tv-title">오늘<button type="button" data-tvopen title="오늘 화면에 보일 일감 고르기" aria-haspopup="dialog">보기 설정</button></div><div class="pane-sub">${dt} · 지금 할 일 ${now.length}건</div>
    ${star.length?sec("star","즐겨찾기","",star.length,star.map(n=>nrow(n)).join(""),secSortBtn("star")):""}
    ${sec("now","지금 할 일",now.length>nowRows.length?`즐겨찾기 ${now.length-nowRows.length}건은 위에`:"",nowRows.length,nowInner,nowRows.length&&secOpen("now")?sortBtn("now",TSORT.find(x=>x[0]===tSort())[1]," · 줄을 끌어서 순서를 바꿀 수도 있어요"):"")}
    ${tvWho("todo")==="sep"&&(openN||arcN)?sec("todo","내 할 일","",openN,todoInner,`<a class="tarc" data-tdall title="포스트잇과 노트의 할 일을 한곳에서 봐요">모두 보기</a>`+(arcN?`<a class="tarc" data-tarc title="완료해서 보관한 체크리스트 보기">보관함 ${arcN}</a>`:"")):""}
    ${(recent.length||recentHid.length)?sec("recent","최근 바뀐 것",`${tvVal("recDays")}일 이내`,recent.length,recent.map(n=>nrow(n,{thide:true})).join("")+hidBox("recent",recentHid),secSortBtn("recent")):""}
    ${partSec("dev","참고 · 내가 개발 담당")}
    ${(watch.length||wHid.length)?sec("watch","지켜보는 중","",watch.length,watchInner(),secSortBtn("watch")):""}
    ${partSec("mine","내가 등록한 일감")}${partSec("added","직접 추가한 일감")}`,"today");
  document.querySelectorAll("#list [data-tvopen]").forEach(b=>b.onclick=openTodayView);
  wireRows($("#list"));
  nowShownIds=nowRows.map(n=>n.issue_id);wireNowDrag($("#list"),nowShownIds);
  document.querySelectorAll("#list [data-sort]").forEach(b=>{b.onclick=e=>{e.stopPropagation();sortMenu(b)};b.onkeydown=e=>e.stopPropagation()});     // 머리줄(접기)의 클릭 · Enter 로 넘어가지 않게
  document.querySelectorAll("#list [data-tarc]").forEach(a=>a.onclick=e=>{e.stopPropagation();openTodoArchive()});
  document.querySelectorAll("#list [data-tdall]").forEach(a=>a.onclick=e=>{e.stopPropagation();setNav("todo")});
  document.querySelectorAll("#list [data-thtog]").forEach(f=>f.onclick=()=>{secToggle("th_"+f.dataset.thtog);renderList()});
  document.querySelectorAll("#list [data-thide]").forEach(b=>b.onclick=e=>{e.stopPropagation();todayHide(+b.dataset.thide,!!b.dataset.back)});
  document.querySelectorAll("#list [data-whidtog]").forEach(f=>f.onclick=()=>{secToggle("whid");renderList()});
  document.querySelectorAll("#list [data-whide]").forEach(b=>b.onclick=e=>{e.stopPropagation();watchHide(+b.dataset.whide,b.dataset.whide&&b.textContent.includes("되돌리기"))});
  document.querySelectorAll("#list [data-tfold]").forEach(f=>{const go=()=>{secToggle(f.dataset.tfold);renderList()};f.onclick=go;f.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();go()}}});
  document.querySelectorAll("#list .trow[data-mid]").forEach(r=>{
    r.querySelector("input").onchange=async e=>{const o=tdItems().find(x=>x.s&&x.s.id===+r.dataset.mid&&x.k===+r.dataset.k);if(o&&await tdCheck(o,e.target.checked))renderList();else e.target.checked=false};
    r.querySelector("[data-mday]").onclick=()=>sbcGo(r.querySelector("[data-mday]").dataset.mday)});
  document.querySelectorAll("#list .trow[data-tid]").forEach(r=>{
    const id=+r.dataset.tid;
    r.querySelector("input").onchange=async e=>{
      try{const x=await post("/api/todo",{id,done:e.target.checked});Object.assign(todos.find(t=>t.id===id)||{},x);buildTodoMap();renderList();renderNav();updTodoFloat()}
      catch(err){toast("저장하지 못했습니다: "+err.message,4000);e.target.checked=!e.target.checked}};
    r.querySelector("[data-open]").onclick=()=>openNote(+r.querySelector("[data-open]").dataset.open);
  });
}

/* ---------- 이력: 내가 한 일 전체를 월별로 (기본은 내 일: 담당자 · 개발담당자) ---------- */
const HFLAG={"":"전체 이력",active:"현안만",star:"즐겨찾기",stale:"오래 대기",need:"기록 필요"};
const HPER={all:"전체 기간","365d":"최근 1년","90d":"최근 3개월","30d":"최근 30일"};
function histBase(q){
  if(q)return all.filter(n=>notDeploy(n)&&qmatch(n,q));       // 검색: 관람·참조·전체 기간·모든 필터를 무시하고 전체에서 찾는다 (배포요청 일감만은 빼고)
  let l=all.filter(inScope);
  if(hist.cat!=="전체")l=l.filter(n=>catOf(n)===hist.cat);
  if(hist.per!=="all"){const f=presetDates(hist.per)[0];l=l.filter(n=>n._d>=f)}
  if(hist.flag==="active")l=l.filter(isNow);else if(hist.flag==="star")l=l.filter(n=>n.starred);
  else if(hist.flag==="stale")l=l.filter(isStale);else if(hist.flag==="need")l=l.filter(needsRec);
  return l;
}
const histActive=()=>[hist.cat!=="전체",hist.per!=="all",!!hist.flag,scopeW(),scopeR()].filter(Boolean).length;
function renderHistory(){
  const q=$("#q").value.trim().toLowerCase(),base=histBase(q),list=base.filter(hasSel).sort(byUpdDesc);
  const groups=new Map();list.forEach(n=>{const k=n._d.slice(0,7);(groups.get(k)||groups.set(k,[]).get(k)).push(n)});
  let shown=0,html="";
  for(const [k,arr] of groups){
    if(shown>=hist.more)break;
    const part=arr.slice(0,hist.more-shown);shown+=part.length;
    html+=`<div class="mon">${k.slice(0,4)}년 ${+k.slice(5)}월<span>${arr.length}건</span></div>`+part.map(n=>nrow(n)).join("");
  }
  const rest=list.length-shown,fa=histActive();
  const sub=q?`‘${esc($("#q").value.trim())}’ 검색 결과 ${list.length}건 · 모든 조건과 상관없이 전체에서 찾았어요`:`내 일 ${list.length}건${fa?` · 필터 ${fa}개 적용 중`:""}`;
  const empty=!list.length?(!all.length?firstSyncBox():`<div class="empty2"><b>${q?"검색 결과가 없어요":"조건에 맞는 이력이 없어요"}</b>${q?"다른 단어로 찾아보거나, ‘본문·댓글까지 검색’을 켜 보세요.":(fa||sel.length?"필터나 주제를 풀어 보세요.":"레드마인에서 가져오면 여기에 쌓여요.")}${!q&&(fa||sel.length)?`<div class="row"><button id="hreset2">필터 초기화</button></div>`:""}${q?`<div class="row"><button type="button" id="hgs" title="내 노트에 없는 일감 · 위키 · 보관함 · 트러블슈팅까지 (Ctrl+Shift+F)">통합 검색에서 찾기 (레드마인 전체 포함)</button></div>`:""}</div>`):"";
  const copyRow="";
  setList(`<div class="pane-title">이력</div><div class="pane-sub">${sub}</div>${copyRow}${html}${rest>0?`<div class="row" style="justify-content:center;margin:14px 0"><button id="hmore">더 보기 (${rest}건 남음)</button></div>`:""}${empty}`,
    ["hist",q,sel.join(),selMode,hist.cat,hist.per,hist.flag,scopeW(),scopeR()].join("|"));
  wireRows($("#list"));wireFirstSync();
  if($("#hmore"))$("#hmore").onclick=()=>{hist.more+=60;renderList()};
  if($("#hreset2"))$("#hreset2").onclick=resetHist;
  if($("#hgs"))$("#hgs").onclick=()=>gsOpen($("#q").value.trim());
}
function resetHist(){Object.assign(hist,{cat:"전체",per:"all",flag:"",more:60,pop:false});sel=[];renderAll()}
function topicChips(base){
  const rows=terms.map(t=>({t,c:base.filter(n=>has(n,t)).length}));
  const top=rows.filter(o=>o.c>0&&!sel.includes(o.t.id)).sort((a,b)=>b.c-a.c).slice(0,10);
  const picked=sel.map(id=>rows.find(o=>o.t.id===id)).filter(Boolean);
  return [...picked,...top].map(o=>`<span class="tp ${sel.includes(o.t.id)?"on":""}" data-tp="${o.t.id}" title="${esc(o.t.description||"")}">${esc(o.t.term)}<small>${o.c}</small></span>`).join("");
}
/* 목록 위쪽(검색창 아래): 이력은 '필터' 버튼과 주제 칩, 적용 중인 필터 칩을 보여 준다 */
function renderHead(){
  const show=nav==="today"||nav==="history"||nav==="summary";
  $("#listhead").style.display=show?"":"none";
  $("#qclr").hidden=!$("#q").value;
  $("#q").placeholder=rmOn&&(nav==="today"||nav==="history")?"레드마인 전체 검색 (제목 · 번호)":ui.qscope==="all"?"검색 (제목 + 내용)":"검색 (제목 · 번호)";
  const rmm=rmOn&&(nav==="today"||nav==="history");$("#listhead").classList.toggle("rmmode",rmm);
  if(rmm){rmFilters();return}   // 레드마인 전체 검색 중에는 내 노트용 필터 대신 검색용 필터(프로젝트·기간·완료 빼기)를 검색창 위에 보여 준다
  const q=$("#q").value.trim().toLowerCase();      // (주의: 변수 이름을 안 만들면 화면의 #q 요소가 대신 잡혀서 항상 '참'이 된다)
  let x="";
  if(nav==="history"){
    const fa=histActive();
    const chips=[hist.cat!=="전체"&&["cat",`구분 ${hist.cat}`],hist.per!=="all"&&["per",HPER[hist.per]],hist.flag&&["flag",HFLAG[hist.flag]],scopeW()&&["watch","관람 포함"],scopeR()&&["ref","참조 포함"]].filter(Boolean);
    x=`<div class="fbar"><button type="button" class="fb ${hist.pop||fa?"on":""}" id="fbtn">필터${fa?` ${fa}`:""} ▾</button>${q?"":chips.map(([k,l])=>`<span class="fchip" data-fc="${k}" title="눌러서 해제">${esc(l)} ✕</span>`).join("")}</div>`
      +(hist.pop&&!q?`<div class="fpop">
        <div class="fp-row"><span>구분</span><div class="seg">${["전체","BC","DR","기타"].map(c=>`<button data-h="cat:${c}" class="${hist.cat===c?"on":""}">${c}</button>`).join("")}</div></div>
        <div class="fp-row"><span>기간</span><div class="seg">${Object.entries(HPER).map(([k,l])=>`<button data-h="per:${k}" class="${hist.per===k?"on":""}">${l}</button>`).join("")}</div></div>
        <div class="fp-row"><span>보기</span><div class="seg">${Object.entries(HFLAG).map(([k,l])=>`<button data-h="flag:${k}" class="${hist.flag===k?"on":""}">${l}</button>`).join("")}</div></div>
        <div class="fp-row"><span>범위</span>${scopeChecks()}<span class="meta">(참조 = 연결돼서 받은 것 · 그래프·사전·요약과 같이 적용)</span></div>
        <div class="fp-foot"><button id="hreset">초기화</button><button class="primary" id="hclose">닫기</button></div></div>`:"")
      +((!isNarrow()&&!ui.hr)?"":`<div class="tpc">${topicChips(histBase(q))}</div>`);   // 오른쪽에 용어 사전이 떠 있으면 같은 칩을 또 보여 주지 않는다
  }
  if(q&&(nav==="history"||nav==="today"))x+=`<label class="qs"><input type="checkbox" id="qall" ${ui.qscope==="all"?"checked":""}> 본문·댓글까지 검색</label>`;
  $("#lhx").innerHTML=x;
  if($("#qall"))$("#qall").onchange=e=>{ui.qscope=e.target.checked?"all":"title";saveUI();renderAll()};
  if($("#fbtn"))$("#fbtn").onclick=()=>{hist.pop=!hist.pop;renderHead()};
  document.querySelectorAll("#lhx [data-h]").forEach(b=>b.onclick=()=>{const [k,v]=b.dataset.h.split(":");hist[k]=v;hist.more=60;renderAll()});
  document.querySelectorAll("#lhx [data-fc]").forEach(c=>c.onclick=()=>{const k=c.dataset.fc;if(k==="watch"||k==="ref"){ui[k==="watch"?"incWatch":"incRef"]=false;saveUI()}else hist[k]=k==="cat"?"전체":k==="per"?"all":"";hist.more=60;renderAll()});
  document.querySelectorAll("#lhx [data-tp]").forEach(c=>c.onclick=()=>toggleTerm(terms.find(t=>t.id==c.dataset.tp)));
  if($("#hreset"))$("#hreset").onclick=resetHist;
  if($("#hclose"))$("#hclose").onclick=()=>{hist.pop=false;renderHead()};
}
/* ---------- 요약 · 그래프 옆 목록 ---------- */
function renderSideList(){
  const inGraph=nav==="graph",v=inGraph?graphNotes():summaryNotes();
  const head=inGraph?`<div class="pane-title">그래프</div><div class="pane-sub">표시된 일감 ${v.length}건 · ${graphListInfo()}</div>`
    :`<div class="pane-title">요약</div><div class="pane-sub">내 일감 ${v.length}건 · ${esc(searching()?"전체 기간":rangeText("summary"))}</div>`;
  setList(scopeBox()+head+(v.length?v.map(n=>nrow(n)).join(""):`<div class="empty2"><b>${inGraph?"그래프에 표시된 일감이 없어요":"이 기간에 수정된 일감이 없어요"}</b>${inGraph?"기간을 넓히거나 ‘완료 포함’을 켜 보세요.":"기간을 바꿔 보세요."}</div>`),
    [nav,rangeText("graph"),rangeText("summary"),graphMode,gHub,sel.join(),$("#q").value,scopeW(),scopeR()].join("|"));
  wireRows($("#list"));wireScope();listMarkSel();
}
/* ---------- 좁은 목록 (2.27 아이콘 줄 → 2.44 제목 목록): 노트를 연 동안 오늘 · 이력 목록을 좁게 접는다 ----------
   업무 위키의 열 목록처럼 한 줄에 제목, 아래 작은 줄에 구분 · #번호 · 상태. 펼친 목록의 구역(즐겨찾기 · 지금 할 일 · 내 할 일 …)을 그대로 따른다.
   ↑ ↓ (Home · End)로 줄을 옮기고 Enter 로 연다. 마우스를 올리면 전체 제목. » 로 넓은 목록, « 로 다시 접는다 (기억함) */
const LSTRIP_MIN=160,lstripMax=()=>Math.max(LSTRIP_MIN,Math.min(420,Math.round(innerWidth*.34)));
const lstripW=()=>ui.sw?Math.max(LSTRIP_MIN,Math.min(lstripMax(),ui.sw)):innerWidth<1100?172:innerWidth<1366?204:236;     // 경계를 끌어 정한 폭(ui.sw)이 먼저, 없으면 창이 좁을수록 노트 폭을 먼저 지킨다
const listStripAble=()=>view==="note"&&cur!=null&&!!curNote()&&(nav==="today"||nav==="history")&&!todayFull()&&!rmOn&&!searching();
const listStrip=()=>listStripAble()&&!ui.listFull;
function setListFull(full){ui.listFull=full;saveUI();applyUI();renderList();if(view==="graph")renderGraph()}
function renderStrip(){
  const L=$("#list"),groups=[];let g=null;
  const grp=l=>{g={l,items:[]};groups.push(g);return g};
  L.querySelectorAll(".lsec,.mon,.nrow[data-id],.trow,.whid[data-thtog]").forEach(el=>{
    if(el.classList.contains("lsec")||el.classList.contains("mon")){grp((el.querySelector("b")||el.firstChild||{}).textContent||"");return}
    if(!g)grp("");
    if(el.dataset.thtog){g.items.push({tog:el.dataset.thtog,text:el.textContent.trim()});return}     // 오늘에서 뺀 n개 보기 · 접기 (펼친 목록과 같이)
    if(el.classList.contains("trow")){const a=el.querySelector("[data-open]");if(a)g.items.push({todo:true,tid:+el.dataset.tid,id:+a.dataset.open,text:el.querySelector(".tx")?.textContent||""});return}
    const id=+el.dataset.id,th=el.querySelector(`[data-thide="${id}"]`);
    if(!groups.some(x=>x.items.some(o=>!o.todo&&o.id===id)))g.items.push({id,drag:el.getAttribute("draggable")==="true",thide:th?(th.dataset.back?"back":true):false});
  });
  if(cur!=null&&!groups.some(x=>x.items.some(o=>!o.todo&&o.id===cur)))groups.unshift({l:"지금 보는 노트",items:[{id:cur}]});     // 목록(펼친 구역)에 없는 노트를 열었어도 보이게
  const row=o=>{
    if(o.tog)return `<div class="ls-hid" data-thtog="${o.tog}" role="button" tabindex="-1">${esc(o.text)}</div>`;
    const n=all.find(x=>x.issue_id===o.id);if(!n)return "";
    const c=catOf(n),s=stOf(n),sel=!o.todo&&n.issue_id===cur;
    if(o.todo)return `<div class="ls-row ls-todo" data-id="${n.issue_id}" data-tip="${esc(o.text)}" role="option" tabindex="-1" aria-selected="false"><span class="ls-t"><span class="ls-ck" aria-hidden="true"></span>${esc(o.text)}</span><span class="ls-m">#${n.issue_id} ${esc(n.subject)}</span></div>`;
    const x=o.thide?`<button type="button" class="ls-x" data-thide="${n.issue_id}" data-back="${o.thide==="back"?1:""}" tabindex="-1" title="${o.thide==="back"?"오늘 화면에 되돌리기":"오늘 화면에서 빼기 (Delete) · 노트는 그대로, 레드마인에서 바뀌면 다시 보여요"}" aria-label="${o.thide==="back"?"오늘 화면에 되돌리기":"오늘 화면에서 빼기"}">${o.thide==="back"?"↩":"✕"}</button>`:"";
    return `<div class="ls-row s-${s}${sel?" sel":""}${isUnseen(n)?" unseen":""}${o.thide==="back"?" ls-back":""}" data-id="${n.issue_id}" role="option" tabindex="${sel?0:-1}" aria-selected="${sel}"${o.drag?' draggable="true"':""}><span class="ls-t">${n.starred?'<span class="ls-star" title="즐겨찾기">★</span>':""}${esc(n.subject)}</span><span class="ls-m"><span class="c ${c==="기타"?"etc":c}">${c}</span><span class="no">#${n.issue_id}</span><span class="st">${s}</span>${isUnseen(n)?'<span class="dot" title="안 본 변경"></span>':""}</span>${x}</div>`};
  const body=groups.filter(x=>x.items.length).map(x=>`${x.l?`<div class="ls-lab"><span>${esc(x.l)}</span><span class="ls-cnt">${x.items.filter(o=>!o.tog&&o.thide!=="back").length}</span></div>`:""}${x.items.map(row).join("")}`).join("");
  L.innerHTML=`<div class="lstrip"><div class="ls-head"><b>${nav==="today"?"오늘":"이력"}</b>${nav==="today"?`<button type="button" class="ls-btn ls-tv" data-tvopen title="오늘 화면에 보일 일감 고르기" aria-label="보기 설정"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/></svg></button>`:""}<button type="button" class="ls-btn" id="lsFull" title="목록 넓게 펼치기" aria-label="목록 넓게 펼치기">»</button></div>
    <div class="ls-body" role="listbox" aria-label="업무 목록">${body||'<div class="ls-empty">목록이 없어요</div>'}</div></div>`;
  $("#lsFull").onclick=()=>setListFull(true);L.querySelectorAll("[data-tvopen]").forEach(b=>b.onclick=openTodayView);
  L.querySelectorAll(".ls-x").forEach(b=>{b.onmousedown=e=>e.stopPropagation();b.onclick=e=>{e.stopPropagation();todayHide(+b.dataset.thide,!!b.dataset.back)}});
  L.querySelectorAll(".ls-hid").forEach(h=>h.onclick=()=>{secToggle("th_"+h.dataset.thtog);renderList()});
  let tip=$("#lsTip");if(!tip){tip=document.createElement("div");tip.id="lsTip";tip.className="ls-tip";document.body.appendChild(tip)}
  const rows=[...L.querySelectorAll(".ls-row")];
  if(rows.length&&!rows.some(r=>r.tabIndex===0))rows[0].tabIndex=0;
  const move=(r,to)=>{const t=rows[Math.max(0,Math.min(rows.length-1,to))];if(!t||t===r)return;r.tabIndex=-1;t.tabIndex=0;t.focus();t.scrollIntoView({block:"nearest"})};
  rows.forEach((el,i)=>{
    const id=+el.dataset.id,n=all.find(x=>x.issue_id===id);
    el.onclick=e=>openNote(id,tabOpt(e));
    el.onmousedown=e=>{if(e.button===1)e.preventDefault()};
    el.onauxclick=e=>{if(e.button===1){e.preventDefault();openNote(id,{bg:true})}};
    el.onkeydown=e=>{
      if(e.key==="Enter"||e.key===" "){e.preventDefault();openNote(id);return}
      if(e.key==="Delete"){const b=el.querySelector(".ls-x");if(b){e.preventDefault();todayHide(id,!!b.dataset.back)}return}     // Delete = 오늘에서 빼기 (뺀 줄이면 되돌리기)
      const to={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:rows.length-1,PageDown:i+8,PageUp:i-8}[e.key];
      if(to!=null){e.preventDefault();move(el,to)}
    };
    el.onmouseenter=el.onfocus=()=>{tip.innerHTML=el.dataset.tip?`${esc(el.dataset.tip)}<small>#${id} ${esc(n.subject)}</small>`:`${esc(n.subject)}<small>#${id} · ${stOf(n)}${el.draggable?" · 끌어서 순서 바꾸기":""}</small>`;tip.style.display="block";const r=el.getBoundingClientRect();
      tip.style.left=(r.right+10)+"px";tip.style.top=Math.max(8,Math.min(innerHeight-tip.offsetHeight-8,r.top+r.height/2-tip.offsetHeight/2))+"px"};
    el.onmouseleave=el.onblur=()=>{tip.style.display="none"};
  });
  wireNowDrag(L,nowShownIds,".ls-row");     // 지금 할 일은 좁은 목록에서도 잡고 위아래로 끌어 순서를 바꾼다
  const s=L.querySelector(".ls-row.sel");if(s)s.scrollIntoView({block:"nearest"});
}
function renderList(){
  const t=$("#lsTip");if(t)t.style.display="none";
  renderListInner();
  if(listStrip())renderStrip();
  else if(listStripAble()&&$("#list")){     // 펼친 목록 위에: 다시 아이콘으로 접기
    $("#list").insertAdjacentHTML("afterbegin",`<div class="lexp"><button type="button" class="mini" id="lsStrip" title="노트를 보는 동안 목록을 좁은 목록으로 접어요 (제목은 그대로 보여요)">« 좁게 접기</button></div>`);
    $("#lsStrip").onclick=()=>setListFull(false);
  }
}
function renderListInner(){
  if(rmOn&&(nav==="today"||nav==="history"))return renderRmSearch();
  if(nav==="today")return renderToday();
  if(nav==="history")return renderHistory();
  if(nav==="graph"||nav==="summary")return renderSideList();
  $("#list").innerHTML="";
}
