/* ---------- 노트 옆 칸 (2.27): 노트 오른쪽에 ☑ 할 일 · 📝 진행 기록 (2.29 부터는 배치에서 옆 칸에 놓은 블록) ----------
   주제 사전 칸과 따로, 노트에만 붙어 있다 (노트를 열면 같이 보이고 다른 화면으로 가면 같이 사라진다).
   - 위의 단추로 블록을 각각 잠깐 숨기고 다시 보인다. 모두 숨기면 얇은 띠(아이콘)만 남고 노트가 넓어진다
   - 노트와 옆 칸 사이의 손잡이를 끌어서 너비를 나눠 갖는다 (더블클릭 = 기본 너비). 정한 것은 화면 설정(ui)에 기억한다 */
const NS_W=280;
const nsOn=k=>(ui.ns||{})[k]!==false;      // 기본은 모두 보임
const nsKeys=()=>[...document.querySelectorAll("#noteside [data-nsb]")].map(b=>b.dataset.nsb);
const nsRail=ks=>ks.length>0&&ks.every(k=>!nsOn(k));   // 옆 칸 블록을 모두 잠깐 숨기면 얇은 띠(단추만)
const nsW=()=>Math.max(220,Math.min(600,ui.nsW||NS_W));
const nsPill=(k,cnt)=>`<button type="button" class="ns-pill ${nsOn(k)?"on":""}" data-ns="${k}" title="${NL[k].name} ${nsOn(k)?"숨기기":"보이기"}">${NL[k].ic}<span class="l"> ${NL[k].name}</span><i ${cnt?"":"hidden"}>${cnt||""}</i></button>`;
function nsScrollLatestComment(){
  const side=$("#noteside"),card=side&&side.querySelector("#sec-cm");
  if(!card||card.classList.contains("collapsed"))return;
  const comments=card.querySelectorAll(".tl .cm[data-cmt]"),latest=comments[comments.length-1];
  if(!latest)return;
  side.scrollTop=Math.max(0,side.scrollTop+latest.getBoundingClientRect().bottom-side.getBoundingClientRect().bottom+12);
}
const nsScrollLatestCommentLater=()=>setTimeout(nsScrollLatestComment,60);
/* 2.29: 옆 칸에는 배치(notelayout.js)에서 옆 칸에 놓은 블록이 차례로 들어가고, 위의 단추도 그 블록마다 생긴다 */
function nsHtml(n,keys,B){
  if(!keys.length)return "";
  return `<div class="ns-split" id="nsSplit" title="끌어서 노트 · 옆 칸 너비 나누기 (더블클릭: 기본 너비)"></div>
  <aside class="noteside" id="noteside" aria-label="노트 옆 칸">
    <div class="ns-top">${keys.map(k=>nsPill(k,nsCnt(n,k))).join("")}</div>
    ${keys.map(k=>`<section class="ns-b" data-nsb="${k}" ${nsOn(k)?"":"hidden"}>${B[k]}</section>`).join("")}
  </aside>`;
}
/* 할 일 · 진행 기록 블록 (본문에도 옆 칸에도 놓을 수 있다). 할 일 내용은 todo.js, 진행 기록 목록은 record.js 가 그린다 */
const todoBlock=n=>cf(n,"todo","☑ 할 일","","","",`<div class="todoplain" id="todoWrap"></div>`,nlOpen("todo",todos.some(t=>t.issue_id===n.issue_id&&!t.archived_at)));
const pgBlock=n=>cf(n,"pg","📝 진행 기록",`<small id="pgcnt"></small>`,"","",`<div class="ns-new">
        <div class="row2"><button type="button" class="nchip" id="pgtoday">📅 오늘</button><button type="button" class="nchip" id="pgyest">어제</button><input type="date" id="pgday" class="nday" title="다른 날짜"><span class="meta" id="pgrel"></span></div>
        <div class="rte" id="pgtext" data-ph="어디까지 했는지 (Ctrl+Enter 로 추가)"></div>
        <div class="row3"><span class="meta">코드는 \`\`\` + Enter</span><span class="sp"></span><button type="button" class="mini primary" id="pgadd">기록 추가</button></div>
      </div>
      <div id="pglist" class="ns-tl"></div>`,nlOpen("pg",(n._pg||[]).length));
function nsCnt(n,k){   // 단추의 숫자
  if(k==="todo")return todos.filter(t=>t.issue_id===n.issue_id&&!t.archived_at&&!t.done).length;
  if(k==="pg")return (n._pg||[]).length;
  if(k==="cm")return n.journals.length;
  if(k==="rel")return neighbors(n.issue_id).length;
  if(k==="att")return (attCache.get(n.issue_id+"|"+n.updated_on)||[]).length;
  return 0;
}
function nsCounts(){   // 단추의 숫자 (남은 할 일 · 진행 기록 수 …) · 진행 기록 머리글의 건수
  const n=curNote();if(!n)return;
  nsKeys().forEach(k=>{const i=document.querySelector(`#noteside [data-ns="${k}"] i`),v=nsCnt(n,k);if(i){i.textContent=v||"";i.hidden=!v}});
  const pg=n._pg||[],c=$("#pgcnt");if(c)c.textContent=pg.length?`${pg.length}건 · ${new Set(pg.map(p=>p.day)).size}일`:"";
}
function nsSet(k,on){   // 옆 칸 블록 하나를 잠깐 숨기기 / 다시 보이기 (화면 설정에 기억)
  const side=$("#noteside"),b=side&&side.querySelector(`[data-ns="${k}"]`);if(!b)return;
  ui.ns={...(ui.ns||{}),[k]:on};saveUI();
  b.classList.toggle("on",on);b.title=`${NL[k].name} ${on?"숨기기":"보이기"}`;
  side.querySelector(`[data-nsb="${k}"]`).hidden=!on;side.closest(".notewrap").classList.toggle("rail",nsRail(nsKeys()));
}
const nsShow=k=>{if(!nsOn(k))nsSet(k,true)};
/* 본문과 옆 칸의 스크롤은 따로 (2.47): 옆 칸 내용이 짧거나 끝까지 내렸을 때 휠이 본문으로 넘어가 같이 움직이던 것을 막는다.
   안쪽에 더 굴릴 칸(입력칸 · 코드 상자 · 옆 칸 자신)이 있으면 그대로 둔다. 모두 숨긴 얇은 띠에서는 본문을 굴린다 */
function nsWheel(e){
  const side=e.currentTarget;
  if(e.ctrlKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY)||side.closest(".notewrap").classList.contains("rail"))return;
  for(let el=e.target;el&&el!==side.parentElement;el=el.parentElement){
    const oy=getComputedStyle(el).overflowY;
    if((oy==="auto"||oy==="scroll")&&(e.deltaY<0?el.scrollTop>0:el.scrollTop+el.clientHeight<el.scrollHeight-1))return;
  }
  e.preventDefault();
}
/* 같은 노트를 다시 그릴 때(댓글 올리기 · 새로 읽기 …) 옆 칸에서 보던 자리를 지킨다. 배치가 바뀌었으면 처음부터 */
let nsKept=null;
const nsKeyOf=n=>n.issue_id+"|"+nlGet().side.join();
function nsKeep(){const s=$("#noteside");nsKept=s&&s.scrollTop>0&&s.dataset.key?{k:s.dataset.key,y:s.scrollTop}:null}
function nsFit(){const c=$("#center");if(c&&c.clientHeight)c.style.setProperty("--ch",c.clientHeight+"px")}     // 옆 칸 높이 = 가운데 칸 높이 (위쪽 탭 줄이 있으면 그만큼 짧다)
if(window.ResizeObserver)new ResizeObserver(nsFit).observe($("#center"));
function nsCenter(){   // 노트를 창 전체의 가운데에: 창 중심과 노트 칸(.notewrap) 중심의 차이를 CSS 에 넘긴다 (왼쪽 메뉴 · 목록, 오른쪽 사전 칸 폭이 달라도)
  const w=document.querySelector("#center .notewrap");if(!w)return;
  const r=w.getBoundingClientRect();if(!r.width)return;
  w.classList.toggle("grp",!w.classList.contains("noside")&&!$("#list").offsetWidth);      // 왼쪽 목록이 없으면(할 일 · 메모 · 위키에서 연 노트) 본문 + 옆 칸을 한 덩어리로 가운데에 (2.51.1)
  w.style.setProperty("--cx",Math.round(innerWidth/2-(r.left+r.width/2))+"px");
}
window.addEventListener("resize",nsCenter);
function wireNs(n){
  const side=$("#noteside"),wrap=side&&side.closest(".notewrap");if(!side){nsCenter();return}      // 옆 칸이 없어도 노트는 가운데에
  side.addEventListener("wheel",nsWheel,{passive:false});side.dataset.key=nsKeyOf(n);
  side.querySelectorAll("[data-ns]").forEach(b=>b.onclick=()=>{
    const k=b.dataset.ns,on=!nsOn(k);nsSet(k,on);
    if(on){const f=k==="cm"?composerInput(side.querySelector("#sec-write")):side.querySelector({todo:"#todoNew",pg:"#pgtext .tb"}[k]||"_");if(f)f.focus()}
  });
  const sp=$("#nsSplit");
  sp.addEventListener("pointerdown",e=>{
    if(e.button!==0||wrap.classList.contains("rail"))return;e.preventDefault();sp.classList.add("drag");document.body.style.userSelect="none";
    const r=wrap.getBoundingClientRect(),n=wrap.querySelector(".notemain").offsetWidth,w0=side.offsetWidth,x0=e.clientX,grp=wrap.classList.contains("grp");
    const mv=ev=>{      // 가운데 덩어리일 때는 넓힌 만큼 양쪽으로 나뉘니 두 배로 (손잡이가 마우스를 따라오게), 자리가 다 차면 그대로
      let w=w0+x0-ev.clientX;if(grp){const x=ev.clientX-r.left;w=r.width+n-2*x;if(w>r.width-n-14)w=r.width-x-7}w=Math.round(w);ui.nsW=Math.max(220,Math.min(600,Math.min(w,r.width-420)));wrap.style.setProperty("--nsw",nsW()+"px")};
    const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);sp.classList.remove("drag");document.body.style.userSelect="";saveUI()};
    document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);
  });
  sp.addEventListener("dblclick",()=>{ui.nsW=NS_W;saveUI();wrap.style.setProperty("--nsw",nsW()+"px")});
  nsCounts();nsCenter();
  if(nsKept&&nsKept.k===side.dataset.key){side.scrollTop=nsKept.y;return}
  const comments=side.querySelector("#sec-cm");
  if(comments&&!comments.classList.contains("collapsed"))nsScrollLatestCommentLater();
}
