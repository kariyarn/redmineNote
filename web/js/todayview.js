/* ---------- 오늘 화면 보기 설정 (2.50): 어떤 일감을 어디에 보일지 저마다 정한다 ----------
   ui.tv 에 '기본과 다른 것'만 저장한다. 비어 있으면 예전과 똑같다. 오늘 화면과 왼쪽 메뉴의 숫자만 따르고, 이력 · 요약의 '현안'은 바뀌지 않는다.
     who  {종류: "now" 지금 할 일 · "sep" 따로 · "off" 숨김}
     st   {레드마인 상태 이름: true | false}   (적지 않은 상태 = 대기 · 진행 · 최종확인요청이면 보임. 그래서 나중에 새 상태가 생겨도 빠지지 않는다)
     keep {star · unseen · todo: 상태와 상관없이 보이기}   doneDays 끝난 일감을 보이는 날수(0 = 제한 없음)   confMine 최종확인요청은 내가 담당일 때만
     recDays · recMax 최근 바뀐 것   xp · xt 뺀 프로젝트 · 종류
     base "wait" = 적지 않은 상태는 접수 쪽(대기)만 보임 (바로 고르기 ‘접수된 것만’) */
const CONF="최종확인요청";
const TV_WHO=[      // [키, 이름, 설명, 고를 수 있는 자리, 기본]
  ["me","담당자가 나","",["now","off"],"now"],
  ["dev","개발담당자만 나","담당은 다른 사람",["now","sep","off"],"sep"],
  ["watch","관람자가 나","지켜보는 일감",["now","sep","off"],"sep"],
  ["star","즐겨찾기","",["now","sep","off"],"sep"],
  ["mine","내가 등록한 일감","",["now","sep","off"],"off"],
  ["added","직접 추가한 일감","검색에서 추가",["now","sep","off"],"off"],
  ["recent","최근 바뀐 내 일감","끝난 것도 포함",["sep","off"],"sep"],
  ["todo","할 일 체크리스트","노트 · 메모",["sep","off"],"sep"]];
const TV_DEF={keep:{star:true,unseen:false,todo:false},doneDays:7,confMine:true,recDays:3,recMax:6};
const tvc=()=>ui.tv&&typeof ui.tv==="object"?ui.tv:{};
const tvWho=k=>{const w=TV_WHO.find(x=>x[0]===k),v=(tvc().who||{})[k];return w[3].includes(v)?v:w[4]};
const tvKeep=k=>{const v=(tvc().keep||{})[k];return v==null?TV_DEF.keep[k]:!!v};
const tvVal=k=>{const v=tvc()[k];return v==null?TV_DEF[k]:v};
const tvStDef=s=>{const g=stOf({rm_status:s});return tvc().base==="wait"?g==="대기":g==="대기"||g==="진행"||s===CONF};
const tvSt=s=>{const v=(tvc().st||{})[s];return v==null?tvStDef(s):!!v};
const tvEnded=s=>s!==CONF&&["완료","중단"].includes(stOf({rm_status:s}));
const tvScope=n=>notDeploy(n)&&!(tvc().xp||[]).includes(n.project||"")&&!(tvc().xt||[]).includes(n.tracker||"");      // 배포요청 · 뺀 프로젝트 · 뺀 종류가 아닌 것
/* 이 일감이 어떤 종류인지 (여러 개일 수 있다) */
function tvKinds(n){
  const t=tierOf(n),k=[];
  if(t==="work"||t==="assigned")k.push("me");else if(t==="dev"||t==="watch"||t==="added")k.push(t);
  if(authoredByMe(n))k.push("mine");
  return k;
}
function tvStatusOk(n,mine){
  if(tvKeep("unseen")&&isUnseen(n))return true;
  if(tvKeep("todo")&&(todoMap[n.issue_id]||[0])[0]>0)return true;
  const s=n.rm_status;if(!tvSt(s))return false;
  if(s===CONF)return mine||!tvVal("confMine");
  return !(tvEnded(s)&&tvVal("doneDays")>0&&ageDays(n)>=tvVal("doneDays"));
}
/* 오늘 화면의 구역별 일감. 여러 종류에 들면 '지금 할 일'이 먼저, 그다음은 아래 순서 (한 일감은 한 구역에만. 즐겨찾기 구역 · 최근 바뀐 것은 따로 센다) */
function todayPlan(){
  const P={star:[],now:[],recent:[],dev:[],watch:[],mine:[],added:[]},sw=tvWho("star");
  all.forEach(n=>{
    if(!notDeploy(n)){if(n.starred&&sw==="sep"&&tvKeep("star"))P.star.push(n);return}      // 배포요청은 즐겨찾기한 것만 (예전과 같게)
    const ks=tvKinds(n),mine=ks.includes("me"),sc=tvScope(n),ok=tvStatusOk(n,mine);
    const st=n.starred&&(tvKeep("star")||(sc&&ok));      // 즐겨찾기는 일부러 고른 것이라 뺀 프로젝트여도 보인다
    if(st&&sw==="sep")P.star.push(n);
    if(st&&sw==="now"){P.now.push(n);return}
    if(!sc)return;
    if(ok){
      if(ks.some(k=>tvWho(k)==="now"&&!(k==="watch"&&watchState(n)==="auto"))){P.now.push(n);return}
      const k=["dev","watch","mine","added"].find(x=>ks.includes(x)&&tvWho(x)==="sep");if(k)P[k].push(n);
    }
    if(tvWho("recent")==="sep"&&ks.some(k=>(k==="me"||k==="dev")&&tvWho(k)!=="off")&&ageDays(n)<=tvVal("recDays"))P.recent.push(n);
  });
  return P;
}
const tvClean=o=>{const r={};Object.keys(o).sort().forEach(k=>{const v=o[k];if(v==null||(Array.isArray(v)&&!v.length)||(typeof v==="object"&&!Array.isArray(v)&&!Object.keys(v).length))return;r[k]=typeof v==="object"&&!Array.isArray(v)?tvClean(v):v});return r};
const tvSame=(a,b)=>JSON.stringify(tvClean(a||{}))===JSON.stringify(tvClean(b||{}));
const tvIsDef=()=>tvSame(tvc(),{});
/* 바로 고르기: 하나를 고른 뒤 아래에서 더 바꿔도 된다 */
const TV_PRE=[["기본",()=>({})],
  ["내 담당만",()=>({who:{dev:"off",watch:"off",recent:"off"}})],
  ["접수된 것만",()=>({who:{dev:"off",watch:"off",recent:"off"},base:"wait"})],
  ["관련된 것 모두",()=>({who:{dev:"now",watch:"now",mine:"now",added:"now"},confMine:false})]];
function tvStatuses(){      // 고를 상태: 내 노트에 있는 것 + 레드마인에서 읽은 것 (못 읽었으면 내 노트 것만)
  const s=new Set([...all.filter(notDeploy).map(n=>n.rm_status),...(typeof rmStatuses!=="undefined"&&rmStatuses||[]).map(x=>x.name),...Object.keys(tvc().st||{})].filter(Boolean));
  return [...s];
}
function tvSet(fn){const o=JSON.parse(JSON.stringify(tvc()));fn(o);ui.tv=tvClean(o);saveUI();renderList();renderNav();if($("#tvDlg"))drawTv()}
function tvClose(){const d=$("#tvDlg");if(!d)return;d.remove();removeEventListener("keydown",tvKey,true);document.removeEventListener("mousedown",tvOut,true)}
function tvKey(e){if(e.key==="Escape"&&!e.isComposing&&!$("#wdlg.show")){e.preventDefault();e.stopPropagation();tvClose()}}
function tvOut(e){if(!e.target.closest("#tvDlg,#toast,[data-tvopen]"))tvClose()}
function openTodayView(){
  if($("#tvDlg")){tvClose();return}
  const d=document.createElement("div");d.id="tvDlg";d.setAttribute("role","dialog");d.setAttribute("aria-label","오늘 화면 보기 설정");
  document.body.appendChild(d);addEventListener("keydown",tvKey,true);document.addEventListener("mousedown",tvOut,true);drawTv();d.querySelector(".tv-x").focus({preventScroll:true});
  loadStatuses().then(()=>{if($("#tvDlg"))drawTv()});      // 내 노트에 아직 없는 상태도 고를 수 있게 (연결이 안 되면 그대로)
}
function drawTv(){
  const d=$("#tvDlg"),old=d.querySelector(".tv-b"),y=old?old.scrollTop:0,ae=document.activeElement,fk=ae&&d.contains(ae)?ae.dataset.f:"",more=ui.tvMore;
  const P=todayPlan(),pre=TV_PRE.findIndex(p=>tvSame(p[1](),tvc()));
  const related=all.filter(n=>tvScope(n)&&(n.starred&&tvWho("star")!=="off"||tvKinds(n).some(k=>tvWho(k)!=="off"))),cnt={};related.forEach(n=>cnt[n.rm_status]=(cnt[n.rm_status]||0)+1);
  const S_=tvStatuses(),G=["대기","진행","완료","중단"].map(g=>[g,S_.filter(s=>stOf({rm_status:s})===g).sort((a,b)=>(cnt[b]||0)-(cnt[a]||0)||a.localeCompare(b))]).filter(x=>x[1].length);
  const ended=S_.some(s=>tvEnded(s)&&tvSt(s)),uniq=f=>[...new Set(all.filter(notDeploy).map(f).filter(Boolean))].sort((a,b)=>a.localeCompare(b)),pr=uniq(n=>n.project),tr=uniq(n=>n.tracker);
  const ck=(f,on,l,x="")=>`<label class="tv-c"><input type="checkbox" data-f="${esc(f)}" ${on?"checked":""}>${esc(l)}${x}</label>`,num=(f,v,max)=>`<input type="number" class="num" data-f="${f}" min="0" max="${max}" value="${v}">`;
  d.innerHTML=`<div class="tv-h"><b>오늘 화면 보기 설정</b><button type="button" class="icon tv-x" data-f="x" title="닫기 (Esc)" aria-label="닫기">✕</button></div>
  <div class="tv-b">
    <div class="tv-pre" role="group" aria-label="바로 고르기">${TV_PRE.map((p,i)=>`<button type="button" data-f="pre:${i}" class="${i===pre?"on":""}" aria-pressed="${i===pre}">${p[0]}</button>`).join("")}</div>
    <h4>어떤 일감을</h4>
    <table class="tv-t"><thead><tr><th></th><th>지금 할 일</th><th>따로</th><th>숨김</th></tr></thead><tbody>${TV_WHO.map(([k,l,h,opt])=>`<tr><th>${l}${h?`<small>${h}</small>`:""}</th>${["now","sep","off"].map(v=>`<td>${opt.includes(v)?`<label><input type="radio" name="tv_${k}" data-f="who:${k}:${v}" ${tvWho(k)===v?"checked":""} aria-label="${l}: ${{now:"지금 할 일에",sep:"따로",off:"숨김"}[v]}"></label>`:""}</td>`).join("")}</tr>`).join("")}</tbody></table>
    <h4>어떤 상태일 때</h4>
    ${G.map(([g,l])=>{const on=l.filter(tvSt).length;return `<div class="tv-g"><button type="button" data-f="grp:${g}" title="${on===l.length?"모두 끄기":"모두 켜기"}">${g}</button><div>${l.map(s=>ck("st:"+s,tvSt(s),s,cnt[s]?`<small>${cnt[s]}</small>`:"")).join("")}</div></div>`}).join("")||`<p class="tv-n">일감을 가져오면 상태가 나와요.</p>`}
    ${ended?`<p class="tv-l">완료 · 중단은 최근 ${num("doneDays",tvVal("doneDays"),3650)}일 안에 바뀐 것만 <small>0 = 모두</small></p>`:""}
    <h4>상태와 상관없이 보이기</h4>
    <div class="tv-k">${ck("keep:star",tvKeep("star"),"즐겨찾기한 일감")}${ck("keep:unseen",tvKeep("unseen"),"아직 안 본 변경이 있는 일감")}${ck("keep:todo",tvKeep("todo"),"할 일이 남은 일감")}</div>
    <button type="button" class="tv-m" data-f="more" aria-expanded="${!!more}">${chev(!!more)} 더 자세히</button>
    ${more?`<div class="tv-k">${ck("confMine",tvVal("confMine"),CONF+"은 내가 담당자일 때만")}</div>
      <p class="tv-l">관람 일감은 ${num("watch",watchAutoDays(),365)}일 동안 변화가 없으면 숨김 <small>0 = 끔</small></p>
      <p class="tv-l">최근 바뀐 일감은 ${num("recDays",tvVal("recDays"),90)}일 안에서 ${num("recMax",tvVal("recMax"),100)}건까지</p>
      ${pr.length>1?`<h5>프로젝트</h5><div class="tv-k">${pr.map(p=>ck("xp:"+p,!(tvc().xp||[]).includes(p),p)).join("")}</div>`:""}
      ${tr.length>1?`<h5>종류</h5><div class="tv-k">${tr.map(p=>ck("xt:"+p,!(tvc().xt||[]).includes(p),p)).join("")}</div>`:""}`:""}
  </div>
  <div class="tv-f"><span>지금 할 일 <b>${P.now.filter(n=>!todayHid(n)).length}</b>건</span><span class="sp"></span>${tvIsDef()?"":`<button type="button" data-f="reset">기본값으로</button>`}</div>`;
  d.querySelector(".tv-b").scrollTop=y;
  if(fk){const x=[...d.querySelectorAll("[data-f]")].find(e=>e.dataset.f===fk);if(x)x.focus({preventScroll:true})}
  d.querySelector(".tv-x").onclick=tvClose;
  const setSt=(o,s,on)=>{o.st=o.st||{};if(on===tvStDef(s))delete o.st[s];else o.st[s]=on};
  d.querySelectorAll("[data-f]").forEach(e=>{
    const f=e.dataset.f,i=f.indexOf(":"),k=i<0?f:f.slice(0,i),v=i<0?"":f.slice(i+1);
    if(k==="pre")e.onclick=()=>tvSet(o=>{Object.keys(o).forEach(x=>{if(!["xp","xt"].includes(x)||!+v)delete o[x]});Object.assign(o,TV_PRE[+v][1]())});
    else if(k==="reset")e.onclick=()=>{const was=ui.tv;tvSet(o=>Object.keys(o).forEach(x=>delete o[x]));toastUndo("기본값으로 되돌렸어요",()=>{ui.tv=was;tvSet(()=>{})},5000)};
    else if(k==="more")e.onclick=()=>{ui.tvMore=!ui.tvMore;saveUI();drawTv()};
    else if(k==="grp")e.onclick=()=>{const l=G.find(g=>g[0]===v)[1],on=!l.every(tvSt);tvSet(o=>l.forEach(s=>setSt(o,s,on)))};
    else if(k==="who")e.onchange=()=>{const [w,p]=v.split(":"),def=TV_WHO.find(x=>x[0]===w)[4];tvSet(o=>{o.who=o.who||{};if(p===def)delete o.who[w];else o.who[w]=p})};
    else if(k==="st")e.onchange=()=>tvSet(o=>setSt(o,v,e.checked));
    else if(k==="keep")e.onchange=()=>tvSet(o=>{o.keep=o.keep||{};if(e.checked===TV_DEF.keep[v])delete o.keep[v];else o.keep[v]=e.checked});
    else if(k==="confMine")e.onchange=()=>tvSet(o=>{if(e.checked)delete o.confMine;else o.confMine=false});
    else if(k==="xp"||k==="xt")e.onchange=()=>tvSet(o=>{const s=new Set(o[k]||[]);if(e.checked)s.delete(v);else s.add(v);o[k]=[...s]});
    else if(e.type==="number")e.onchange=async()=>{const n=Math.max(k==="recMax"?1:0,Math.min(+e.max,parseInt(e.value,10)||0));
      if(k==="watch"){try{await saveS("watch_auto_days",n)}catch(err){toast("저장하지 못했어요: "+err.message,4000)}renderList();renderNav();drawTv()}
      else tvSet(o=>{if(n===TV_DEF[k])delete o[k];else o[k]=n})};
  });
}
