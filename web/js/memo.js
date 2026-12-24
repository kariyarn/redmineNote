/* ---------- 메모: 포스트잇 코르크보드 ----------
   레드마인·용어 사전·그래프·요약·코드 이력과 별개 (통합 검색에는 나온다). 하루 = 보드 한 장, Ctrl+N 으로 오늘 보드에 새 포스트잇.
   저장은 서버(내 PC의 notes.db 안 별도 표 `sticky`)에 바로바로 자동으로 된다.
   보드는 포스트잇이 놓인 곳을 따라 상하좌우로 늘어난다 (자리는 음수 좌표도 허용). */
const STK_MIN={w:140,h:110};   // 포스트잇 최소 크기 (크기 바꾸기 · 끌어서 만들기 공통)
const STK_GROW=360;              // 글이 길어지면 이 높이까지만 저절로 커진다 (그보다 길면 안에서 스크롤)
const STK={yellow:"#faefb0",pink:"#f8d3df",green:"#d5ebc3",blue:"#cfe3f6",orange:"#f9dcb8",purple:"#e4d8f6"};   // 채도를 낮춘 파스텔
/* 보드 색: 비어 있으면 테마를 따라가고, 고르면 그 색으로 고정. 점·선·안내 글자 색은 바탕 밝기에 맞춰 자동으로 정한다 */
const BOARD_COLORS=[["","테마 따라가기"],["#ffffff","화이트"],["#fbf4e4","크림"],["#e3f2ea","민트"],["#e1eef9","하늘"],["#ebe5f6","라벤더"],["#f8e6ec","핑크"],["#3a3f47","차콜"],["#d6ad74","코르크 갈색"]];
const boardColor=()=>/^#[0-9a-f]{6}$/i.test(ui.memoBoardColor||"")?ui.memoBoardColor.toLowerCase():"";
function applyBoardColor(c=$("#cork")){   // c: 진행 기록 보드(#pgcork)도 같은 색을 쓴다
  if(!c)return;
  ["background-color","border-color","--bdot","--bmaj","--bmin","--bfg"].forEach(k=>c.style.removeProperty(k));
  const col=boardColor();if(!col)return;
  const r=parseInt(col.slice(1,3),16),g=parseInt(col.slice(3,5),16),b=parseInt(col.slice(5,7),16),dark=(.299*r+.587*g+.114*b)/255<.5,ink=dark?"255,255,255":"30,30,30";
  c.style.backgroundColor=col;c.style.borderColor=`color-mix(in srgb,${col} 76%,${dark?"#fff":"#000"})`;
  c.style.setProperty("--bdot",`rgba(${ink},.32)`);c.style.setProperty("--bmaj",`rgba(${ink},.22)`);c.style.setProperty("--bmin",`rgba(${ink},.09)`);
  c.style.setProperty("--bfg",dark?"rgba(255,255,255,.78)":"rgba(40,40,40,.7)");
}
function drawColorPop(){
  const pop=$("#mColorPop");if(!pop)return;const cur=boardColor();
  pop.innerHTML=`<div class="bsw-h"><b>보드 색</b><span class="meta">고르면 바로 바뀌어요 · 모든 날 같은 색</span></div><div class="bsw-g">${BOARD_COLORS.map(([c,n])=>`<button type="button" class="bsw ${cur===c?"on":""}" data-bc="${c}" title="${n}"><i style="background:${c||"linear-gradient(135deg,var(--surface2) 50%,var(--text) 50%)"}"></i><span>${n}</span></button>`).join("")}
    <label class="bsw custom ${cur&&!BOARD_COLORS.some(x=>x[0]===cur)?"on":""}" title="원하는 색을 직접 고르기"><i style="background:${cur||"conic-gradient(#f66,#fd6,#6f9,#6cf,#c6f,#f66)"}"></i><span>직접 고르기</span><input type="color" id="mColorIn" value="${cur||"#e6e9ef"}"></label></div>`;
  pop.querySelectorAll("[data-bc]").forEach(b=>b.onclick=()=>{ui.memoBoardColor=b.dataset.bc;saveUI();applyBoardColor();drawColorPop()});
  $("#mColorIn").oninput=e=>{ui.memoBoardColor=e.target.value;applyBoardColor()};
  $("#mColorIn").onchange=e=>{ui.memoBoardColor=e.target.value;saveUI();applyBoardColor();drawColorPop()};
}
function toggleColorPop(){const pop=$("#mColorPop");if(!pop)return;const on=!pop.classList.contains("show");pop.classList.toggle("show",on);if(on)drawColorPop()}
document.addEventListener("click",e=>{const pop=$("#mColorPop");if(!pop||!pop.classList.contains("show"))return;
  const inside=(e.composedPath?e.composedPath():[]).some(x=>x&&(x===pop||x.id==="mColor"));      // 누른 버튼이 다시 그려져 사라져도, 지나간 경로로 창 안인지 판단한다
  if(!inside)pop.classList.remove("show")});
const memoBoard=()=>["dot","grid","plain","cork"].includes(ui.memoBoard)?ui.memoBoard:"dot";     // 보드 배경: 도트(기본) · 격자 · 코르크
let memoDay=null,memoList=[],memoDays=[],memoZ=1,memoReady=Promise.resolve();
const memoCal={open:false,y:0,m:0,map:new Map()};
const stkQ=new Map(),stkDeb=new Map();
const WD2=["일","월","화","수","목","금","토"];
const dayLabel=d=>{const x=new Date(d+"T00:00:00");return `${d} (${WD2[x.getDay()]})`};
const shiftDay=(d,k)=>{const x=new Date(d+"T00:00:00");x.setDate(x.getDate()+k);return fmt(x)};
const viewW=()=>Math.max(320,($("#center").clientWidth||940)-44),viewH=()=>Math.max(300,($("#center").clientHeight||800)-(($(".memo-h")||{}).offsetHeight||100)-34);   // 지금 보이는 판의 크기
function stkSave(sn,quiet){   // 서버에 저장 (id 가 없으면 새로 만든다). 같은 포스트잇은 줄을 세워서 저장한다
  const body={id:sn.id,day:sn.day,until:sn.until||"",text:sn.text,color:sn.color,x:sn.x,y:sn.y,w:sn.w,h:sn.h,z:sn.z,pinned:sn.pinned?1:0,remind_time:sn.remind_time||"",wake:sn.wake?1:0,alarm_dates:sn.alarm_dates||[],imgs:sn.imgs||[],kind:sn.kind||""};
  const run=(stkQ.get(sn)||Promise.resolve()).catch(()=>{}).then(async()=>{
    try{const r=await post("/api/sticky",{...body,id:sn.id});sn.id=r.id;sn.remind_time=r.remind_time;sn.wake=r.wake;sn.alarm_dates=r.alarm_dates||[];sbcRefresh();if(sn.kind==="todo"||hasChk(sn.text)||stkTodos.some(x=>x.id===sn.id))tdReload()}
    catch(e){if(!quiet)toast("메모를 저장하지 못했어요: "+e.message,6000)}
  });
  stkQ.set(sn,run);return run;
}
function stkLater(sn){clearTimeout(stkDeb.get(sn));stkDeb.set(sn,setTimeout(()=>{stkDeb.delete(sn);stkSave(sn)},500))}
async function stkFlush(){const L=[...stkDeb.keys()];L.forEach(sn=>{clearTimeout(stkDeb.get(sn));stkDeb.delete(sn);if(memoList.includes(sn))stkSave(sn)});await Promise.all([...stkQ.values()].map(p=>p.catch(()=>{})))}      // 아직 저장 전인 글을 지금 저장한다 (할 일 화면이 옛 글을 읽지 않게)
async function loadMemo(){
  [memoList,memoDays]=await Promise.all([api("/api/sticky?day="+memoDay),api("/api/sticky/days")]);
  memoZ=Math.max(1,...memoList.map(x=>x.z||1));
}
function renderMemo(){memoReady=renderMemoInner();return memoReady}   // 그리는 중인지 기다릴 수 있게
async function renderMemoInner(){
  const c=$("#center");if(!memoDay)memoDay=todayStr();
  if(memoDay===todayStr()&&ui.memoSeenDay!==todayStr()){ui.memoSeenDay=todayStr();saveUI();renderNav()}      // 오늘 보드를 열면 '오늘 볼 메모' 표시는 사라진다
  c.innerHTML=`<div class="memo-h">
      <div class="mh-row mh-top">
        <div class="mh-g"><div class="seg"><button type="button" id="mPrev" title="전날">◀</button><button type="button" id="mToday" title="오늘 보드로">오늘</button><button type="button" id="mNext" title="다음 날">▶</button></div>
          <input type="date" id="mDate" value="${memoDay}" title="날짜를 골라 이동">
          <button type="button" id="mCalBtn" aria-label="달력으로 보기" title="달력으로 보기 (메모가 있는 날 표시)">📅<span class="cal-l"> 달력</span></button></div>
        <b class="mday" id="mDay"></b>
        <span class="sp"></span>
        <input type="search" id="mQ" class="mq" placeholder="모든 날짜에서 검색" title="모든 날짜의 메모에서 찾아요">
        ${V2()?`<div class="mh-g v2mm"><button type="button" id="mArrM" title="정렬${keyTip("memoGrid")} · 스프레드${keyTip("memoSpread")} · 랜덤${keyTip("memoRandom")}">정리 ▾</button><button type="button" id="mViewM" title="보드 무늬 · 색상 · 내보내기">보기 ▾</button><button type="button" id="mPinBtn2" title="📌 고정한 포스트잇을 날짜와 상관없이 한눈에 모아 봐요">📌 고정한 메모 <small id="mPinN2">0</small></button>
          <button type="button" id="mNewT2" title="체크리스트 전용 포스트잇 · 왼쪽 메뉴의 ‘할 일’에서 노트의 할 일과 함께 모아 봐요">☑ 할 일</button>
          <button type="button" class="primary" id="mNew2" title="새 포스트잇${keyTip("memoNew")} · 빈 보드를 더블클릭해도 돼요">＋ 새 메모</button><button type="button" id="mNewM" title="할 일 포스트잇 · 기간을 정해서 추가" aria-label="다른 종류의 메모">▾</button></div>`:""}
      </div>
      <div class="mh-row mh-tools">
        <div class="mh-g"><span class="mh-l">배치</span><div class="seg" id="mArr" title="포스트잇이 많을 때 한 번에 배치를 바꿉니다 (겹치지 않게, 📌 고정한 것은 그대로)"><button type="button" data-arr="grid" title="만든 순서대로 왼쪽 위부터 차례로${keyTip("memoGrid")}">정렬</button><button type="button" data-arr="spread" title="보드 전체에 고르게 펼치기${keyTip("memoSpread")}">스프레드</button><button type="button" data-arr="random" title="무작위로 흩뿌리기${keyTip("memoRandom")}">랜덤</button></div></div>
        <div class="mh-g"><span class="mh-l">보드</span><div class="seg" id="mBoard" title="보드 배경"><button type="button" data-bd="dot" class="${memoBoard()==="dot"?"on":""}">도트</button><button type="button" data-bd="grid" class="${memoBoard()==="grid"?"on":""}">격자</button><button type="button" data-bd="plain" class="${memoBoard()==="plain"?"on":""}" title="무늬 없이 바탕색만 (🎨 색상을 따라요)">민무늬</button><button type="button" data-bd="cork" class="${memoBoard()==="cork"?"on":""}">코르크</button></div>
          <button type="button" id="mColor" title="보드 색을 직접 고르기">🎨 색상</button></div>
        <div class="mh-g"><button type="button" id="mPinBtn" title="📌 고정한 포스트잇을 날짜와 상관없이 한눈에 모아 봐요">📌 고정한 메모 <small id="mPinN">0</small></button></div>
        <span class="sp"></span>
        <div class="mh-g"><button type="button" id="mExp" title="날짜 범위를 파일(마크다운/텍스트)로 저장">내보내기</button>
          <button type="button" id="mNewT" title="체크리스트 전용 포스트잇 · 왼쪽 메뉴의 ‘할 일’에서 노트의 할 일과 함께 모아 봐요">☑ 할 일</button>
          <button type="button" id="mNewR" title="기간을 정해서 추가: 그 기간의 매일 보드에 계속 보여요">📅 기간 정해서</button>
          <button type="button" class="primary" id="mNew" title="새 포스트잇${keyTip("memoNew")} · 빈 보드를 더블클릭해도 돼요">＋ 새 포스트잇</button></div>
      </div>
      <div class="memo-cal" id="mCal"></div><div class="mcolor" id="mColorPop"></div>
    </div>
    <div id="mSearch"></div>
    <div class="cork b-${memoBoard()}" id="cork"><div class="cork-empty" id="corkEmpty" hidden><b>이 날의 포스트잇이 없어요</b>빈 곳을 <b>더블클릭</b>하면 새 메모, <b>우클릭</b>하면 할 일 메모도 만들 수 있어요.<br>나만 보는 메모예요 (레드마인에는 올라가지 않아요).</div></div>`;
  try{await loadMemo()}catch(e){toast("메모를 불러오지 못했어요: "+e.message,6000);return}
  if(view!=="memo")return;
  drawMemo();
  $("#mPrev").onclick=()=>gotoMemo(shiftDay(memoDay,-1));$("#mNext").onclick=()=>gotoMemo(shiftDay(memoDay,1));
  $("#mToday").onclick=()=>gotoMemo(todayStr());
  $("#mDate").onchange=e=>{if(e.target.value)gotoMemo(e.target.value)};
  $("#mNew").onclick=()=>newSticky();$("#mExp").onclick=()=>exportMemo();$("#mCalBtn").onclick=()=>toggleCal();
  document.querySelectorAll("#mArr [data-arr]").forEach(b=>b.onclick=()=>arrangeMemo(b.dataset.arr));
  $("#mColor").onclick=e=>{e.stopPropagation();toggleColorPop()};
  $("#mPinBtn").onclick=openPins;loadPins();
  $("#mNewT").onclick=()=>newSticky({from:memoDay,kind:"todo"});
  $("#mNewR").onclick=async()=>{const r=await pickRange({from:todayStr(),to:""},"기간 정해서 새 포스트잇");if(r)newSticky({from:r.from,to:r.to})};
  applyBoardColor();watchCork();
  if(V2()){   // 새 디자인: 아래 도구줄은 숨기고, 같은 버튼을 메뉴에서 대신 누른다 (동작 · 단축키는 그대로)
    const press=s=>()=>{const b=$(s);if(b)b.click()},on=k=>memoBoard()===k?"✓ ":"   ";
    $("#mArrM").onclick=e=>{e.stopPropagation();popMenu(e.currentTarget,[["정렬 "+keyTip("memoGrid"),press('#mArr [data-arr="grid"]')],["스프레드 "+keyTip("memoSpread"),press('#mArr [data-arr="spread"]')],["랜덤 "+keyTip("memoRandom"),press('#mArr [data-arr="random"]')]])};
    $("#mViewM").onclick=e=>{e.stopPropagation();popMenu(e.currentTarget,[[on("dot")+"도트",press('#mBoard [data-bd="dot"]')],[on("grid")+"격자",press('#mBoard [data-bd="grid"]')],[on("plain")+"민무늬",press('#mBoard [data-bd="plain"]')],[on("cork")+"코르크",press('#mBoard [data-bd="cork"]')],
      ["보드 색상…",()=>setTimeout(()=>$("#mColor").click(),0)],["내보내기…",press("#mExp")]])};
    $("#mPinBtn2").onclick=press("#mPinBtn");     // 자주 써서 메뉴에 숨기지 않고 도구줄에 둔다
    $("#mNew2").onclick=()=>newSticky();$("#mNewT2").onclick=press("#mNewT");
    $("#mNewM").onclick=e=>{e.stopPropagation();popMenu(e.currentTarget,[["할 일 포스트잇",press("#mNewT")],["기간 정해서 새 메모…",press("#mNewR")]])};
  }
  document.querySelectorAll("#mBoard [data-bd]").forEach(b=>b.onclick=()=>{ui.memoBoard=b.dataset.bd;saveUI();const c=$("#cork");c.classList.remove("b-dot","b-grid","b-plain","b-cork");c.classList.add("b-"+memoBoard());
    document.querySelectorAll("#mBoard [data-bd]").forEach(x=>x.classList.toggle("on",x===b))});
  let qt;$("#mQ").oninput=e=>{clearTimeout(qt);qt=setTimeout(()=>memoSearch(e.target.value.trim()),250)};
  drawCal();
  $("#cork").addEventListener("dblclick",e=>{      // 빈 보드를 더블클릭하면 그 자리에 새 포스트잇 (포스트잇·팝업 위는 제외)
    const cork=$("#cork");if(e.target!==cork)return;
    e.preventDefault();const r=cork.getBoundingClientRect();
    newSticky({from:memoDay,at:{x:e.clientX-r.left,y:e.clientY-r.top}});
  });
  $("#cork").addEventListener("pointerdown",e=>{   // 빈 보드를 끌면 끈 크기만큼 새 포스트잇 (편집 중일 때는 누르기만 해도 편집이 끝나야 하니 제외)
    const cork=$("#cork");if(e.button!==0||e.target!==cork)return;
    const a=document.activeElement;if(a&&a!==document.body&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))return;
    e.preventDefault();
    const r=cork.getBoundingClientRect(),sx=e.clientX-r.left,sy=e.clientY-r.top;let box=null,rc=null;
    const mv=ev=>{
      const x=Math.max(0,Math.min(r.width,ev.clientX-r.left)),y=Math.max(0,Math.min(r.height,ev.clientY-r.top));
      rc={x:Math.min(sx,x),y:Math.min(sy,y),w:Math.abs(x-sx),h:Math.abs(y-sy)};
      if(!box){if(rc.w<8&&rc.h<8)return;box=document.createElement("div");box.className="cork-sel";cork.appendChild(box)}
      Object.assign(box.style,{left:rc.x+"px",top:rc.y+"px",width:rc.w+"px",height:rc.h+"px"});
      box.classList.toggle("small",rc.w<STK_MIN.w||rc.h<STK_MIN.h);
    };
    const up=()=>{
      document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);document.removeEventListener("pointercancel",up);
      if(!box)return;box.remove();
      if(rc.w>=40&&rc.h>=30)newSticky({from:memoDay,rect:rc});     // 너무 작게 끈 것은 실수로 보고 만들지 않는다 (최소 크기보다 작으면 최소 크기로)
    };
    document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);document.addEventListener("pointercancel",up);
  });
}
const memoOn=()=>nav==="memo"&&view==="memo";      // 메모 보드가 보이는 중 (메모에서 노트를 열면 nav 는 그대로 memo 이고 보드는 없다)
function gotoMemo(d){memoDay=d;memoCal.open=false;if(memoOn())renderMemo();else setNav("memo",{keepDay:true})}
function drawMemo(){
  const cork=$("#cork");if(!cork)return;cork.querySelectorAll(".stk").forEach(e=>e.remove());      // 저장을 기다리는 사이 다른 화면으로 갔으면 그리지 않는다
  memoList.forEach(sn=>{const el=mkSticky(sn);cork.appendChild(el);if(sn.kind==="todo")el._grow()});
  $("#corkEmpty").hidden=memoList.length>0;
  $("#mDay").textContent=`${WD2[new Date(memoDay+"T00:00:00").getDay()]}요일${memoDay===todayStr()?" · 오늘":""} · ${memoList.length}개`;
  fitCork();
}
/* 보드는 크기가 고정이다 (창 크기에 맞춤, 늘어나지 않음). 많이 쓰지 않도록 일부러 그렇게 했고, 가득 차면 겹쳐서 붙는다. */
const inBoard=(sn,bw=viewW()-2,bh=viewH()-2)=>{const w=Math.min(sn.w,bw-16),h=Math.min(sn.h,bh-16);return {w,h,x:Math.max(0,Math.min(Math.round(sn.x),bw-w)),y:Math.max(0,Math.min(Math.round(sn.y),bh-h))}};      // 2 = 보드 테두리
const clampSn=sn=>Object.assign(sn,inBoard(sn));
function fitCork(){
  const cork=$("#cork");if(!cork)return;
  cork._ox=0;cork._oy=0;cork.style.width=viewW()+"px";cork.style.height=viewH()+"px";
  document.querySelectorAll("#cork .stk").forEach(el=>el._place&&el._place());
}
/* 창 · 메뉴 폭 · 탭 줄 · 도구 줄 높이가 바뀌면 보드를 다시 맞춘다. 포스트잇은 보이는 자리만 안으로 당기고 저장된 자리는 그대로 (창을 다시 키우면 제자리로) */
let corkRO=null,corkSz="";
function watchCork(){
  if(!window.ResizeObserver||corkRO)return;
  corkRO=new ResizeObserver(()=>{if(view!=="memo"||!$("#cork"))return;const s=viewW()+"x"+viewH();if(s===corkSz)return;corkSz=s;fitCork()});
  corkRO.observe($("#center"));
}
window.addEventListener("resize",()=>{if(view==="memo"&&$("#cork"))fitCork()});
/* ---- 할 일 메모의 글: 첫 줄 '# 제목'(없어도 됨) + '[ ] 할 일' 줄들. 예전 글 · 그냥 글도 한 줄 = 할 일 하나로 읽는다 ---- */
const tdOne=v=>String(v||"").replace(/\s+/g," ").replace(/```/g,"`").trim();
function tdList(text){
  const out={title:"",items:[]};
  (text||"").split("\n").forEach((l,i)=>{if(!i&&/^#\s/.test(l)){out.title=tdOne(l.slice(1));return}
    const m=l.match(/^\s*\[( |x|X)\]\s?(.*)$/),t=tdOne(m?m[2]:l.replace(/^\s*[-•]\s+/,""));if(t)out.items.push({i:out.items.length,done:!!m&&m[1]!==" ",text:t})});
  return out;
}
const tdText=L=>(L.title?[`# ${L.title}`]:[]).concat(L.items.map(x=>`[${x.done?"x":" "}] ${x.text}`)).join("\n");
const stkDoneOpen=new Set();      // ‘완료’를 펼쳐 둔 메모
function stkKind(sn){      // 일반 메모 ↔ 할 일 메모
  if(sn.kind==="todo"){sn.kind="";sn.text=sn.text.replace(/^# /,"")}
  else{
    if(sn.text.includes("```")){toast("코드 상자가 있는 메모는 할 일 메모로 바꿀 수 없어요",3500);return}
    const L=sn.text.split("\n").filter(l=>l.trim()),mk=l=>/^\s*(\[[ xX]\]|[-•]\s)/.test(l);
    if(L.length>1&&!mk(L[0])&&L.slice(1).some(mk))L[0]="# "+L[0].trim();      // '제목 + 목록' 모양이면 첫 줄을 제목으로
    sn.kind="todo";sn.text=tdText(tdList(L.join("\n")));
  }
  clearTimeout(stkDeb.get(sn));stkDeb.delete(sn);stkSave(sn);drawMemo();
}
/* ---- 포스트잇 한 장 ---- */
const hasChk=t=>t.split(/(```[\s\S]*?```)/).some((seg,i)=>i%2===0&&/^\s*\[[ xX]\]/m.test(seg));
function chkHtml(text){
  let k=0;
  return text.split(/(```[\s\S]*?```)/).map((seg,si)=>si%2?renderMd(seg):seg.split("\n").map(ln=>{
    const m=ln.match(/^(\s*)\[( |x|X)\]\s?(.*)$/);
    const b=!m&&ln.match(/^\s*[-•] (.*)$/);if(b)return `<span class="stk-bl"><i>•</i><span>${esc(b[1])||"&nbsp;"}</span></span>`;      // 불릿 줄 (2.42)
    if(!m)return esc(ln)+"\n";
    const done=m[2]!==" ";return `<label class="chk${done?" done":""}"><input type="checkbox" data-k="${k++}" ${done?"checked":""}><span>${esc(m[3])||"&nbsp;"}</span></label>`;
  }).join("")).join("");
}
function toggleChk(text,k){   // k 번째 체크 줄의 [ ] <-> [x]
  let n=0;
  return text.split(/(```[\s\S]*?```)/).map((seg,si)=>si%2?seg:seg.split("\n").map(ln=>{
    const m=ln.match(/^(\s*)\[( |x|X)\]/);if(!m)return ln;
    return n++===k?m[1]+(m[2]===" "?"[x]":"[ ]")+ln.slice(m[0].length):ln;
  }).join("\n")).join("");
}
function mkSticky(sn){
  const el=document.createElement("div");el.className="stk"+(sn.pinned?" pinned":"")+(sn.kind==="todo"?" todo":"");el.dataset.id=sn.id;
  const place=()=>{const p=inBoard(sn);
    el.style.left=p.x+"px";el.style.top=p.y+"px";el.style.width=p.w+"px";el.style.height=p.h+"px";
    el.style.zIndex=(sn.pinned?100000:0)+(sn.z||1);el.style.setProperty("--sc",STK[sn.color]||STK.yellow)};
  el.innerHTML=`<div class="stk-h"><span class="stk-grab" title="잡고 끌어서 옮기기">⠿</span>${sn.kind==="todo"?`<input type="text" class="stk-tt" placeholder="할 일" maxlength="60" aria-label="할 일 메모 제목" title="눌러서 제목 쓰기 · 왼쪽 메뉴의 ‘할 일’에서 모아 볼 수 있어요" autocomplete="off" spellcheck="false">`:""}${sn.until?`<span class="stk-until" title="노출 기간 ${sn.day} ~ ${sn.until} (📅 로 바꿀 수 있어요)">${sn.day.slice(5)}~${sn.until.slice(5)}</span>`:""}${sn.remind_time?`<span class="stk-until stk-bell" data-a="alarm" title="${sn.until?(sn.alarm_dates&&sn.alarm_dates.length?`고른 ${sn.alarm_dates.length}일에만 `:"기간의 평일 "):""}${sn.remind_time} 에 알려요 (눌러서 바꾸기)">🔔${sn.remind_time}${sn.alarm_dates&&sn.alarm_dates.length?`<small>·${sn.alarm_dates.length}일</small>`:""}</span>`:""}
      <span class="stk-colors">${Object.keys(STK).map(k=>`<i data-c="${k}" style="background:${STK[k]}" title="색 바꾸기"></i>`).join("")}</span><span class="sp"></span>
      <button type="button" data-a="col" class="colb" title="색 바꾸기 (누르면 이 줄에서 색을 골라요)">🎨</button>
      <button type="button" data-a="chk" ${sn.kind==="todo"?"hidden":""} title="체크 항목 추가 (줄 처음에 [ ] 를 쳐도 바로 체크박스가 돼요 · Enter = 다음 항목)">☑</button><button type="button" data-a="bl" class="blb" ${sn.kind==="todo"?"hidden":""} title="불릿 추가 (줄 처음에 - 를 쳐도 돼요 · Enter = 다음 항목)">•</button>
      <button type="button" data-a="pin" class="pinb" title="고정 (맨 위에 두고, 자동 배치에서 움직이지 않아요)">📌</button>
      <button type="button" data-a="range" title="노출 기간 정하기: 시작일~종료일의 매일 보드에 계속 보여요">📅</button><button type="button" data-a="alarm" title="알림 설정: 정한 날짜(기간이면 매일) 그 시각에 알려요 · 메모를 사이드바 달력으로 끌어다 놓아도 돼요">🔔</button>${sn.day!==todayStr()&&!(sn.until&&sn.until>=todayStr()&&sn.day<=todayStr())?`<button type="button" data-a="today" title="오늘 보드로 옮기기">→오늘</button>`:""}<button type="button" data-a="del" title="삭제 (바로 되돌릴 수 있어요)">✕</button></div>
    <div class="stk-imgs"></div><div class="stk-v" hidden></div><div class="rte stk-t" data-ph="메모 (스샷은 Ctrl+V 로 붙여요)"></div>${sn.kind==="todo"?`<label class="stk-ad"><span aria-hidden="true">＋</span><input type="text" class="stk-add" placeholder="할 일 추가" maxlength="300" aria-label="할 일 추가 (Enter)" autocomplete="off"></label>`:""}<div class="stk-rs" title="끌어서 크기 바꾸기"></div>`;
  place();el._sn=sn;el._place=place;
  stkImgs(sn,el);
  el.addEventListener("paste",e=>{const f=clipImg(e.clipboardData);if(!f)return;e.preventDefault();e.stopPropagation();stkAddImg(sn,f,el)},true);   // 사진이 든 붙여넣기만 가로챈다 (글은 편집기가 그대로)
  el.addEventListener("dragover",e=>{if(dropImg(e.dataTransfer,true)){e.preventDefault();e.stopPropagation()}});
  el.addEventListener("drop",e=>{const f=dropImg(e.dataTransfer);if(!f)return;e.preventDefault();e.stopPropagation();stkAddImg(sn,f,el)});
  const ed=el.querySelector(".stk-t"),vw=el.querySelector(".stk-v");edInit(ed,sn.text);
  const todo=sn.kind==="todo";
  /* 할 일 메모 (2.49): 글 편집기를 쓰지 않는다. 한 줄씩 체크 · 고치기 · 지우기. 끝난 것은 아래로 모은다 (저장된 순서는 그대로) */
  const drawTodo=()=>{      // 남은 것 → 추가 칸 → 완료(접어 둔다. 펼친 메모는 앱을 켠 동안 기억)
    const L=tdList(sn.text),d=L.items.filter(x=>x.done),o=L.items.filter(x=>!x.done),tt=el.querySelector(".stk-tt"),row=x=>`<div class="tk${x.done?" done":""}" data-i="${x.i}"><input type="checkbox" ${x.done?"checked":""} aria-label="${esc(x.text)}"><span class="tk-t" title="눌러서 고치기">${esc(x.text)}</span><button type="button" class="tk-x" title="이 줄 지우기" aria-label="지우기">✕</button></div>`,open=stkDoneOpen.has(sn.id);
    if(document.activeElement!==tt)tt.value=L.title;
    ed.hidden=true;vw.hidden=false;const y=vw.scrollTop;vw.querySelector(".tks").innerHTML=o.map(row).join("");
    vw.querySelector(".tkd").innerHTML=d.length?`<button type="button" class="tk-fold" aria-expanded="${open}"><i></i>완료 ${d.length}</button>${open?d.map(row).join(""):""}`:"";vw.scrollTop=y;
  };
  const putTodo=L=>{sn.text=tdText(L);drawTodo();grow();stkLater(sn)};
  const editTodo=t=>{      // 그 줄만 입력칸으로: Enter · 다른 곳 누르기 = 저장, Esc = 그대로, 비우면 지우기
    const i=+t.parentElement.dataset.i,was=tdList(sn.text).items[i].text,inp=document.createElement("input");inp.type="text";inp.className="tk-e";inp.maxLength=300;inp.value=was;t.replaceWith(inp);inp.focus();
    let fin=false;const end=save=>{if(fin)return;fin=true;const L=tdList(sn.text),v=tdOne(inp.value);if(save&&L.items[i]&&v!==was){if(v)L.items[i].text=v;else L.items.splice(i,1);putTodo(L)}else drawTodo()};
    inp.onblur=()=>end(true);inp.onkeydown=e=>{if(e.isComposing)return;if(e.key==="Enter"){e.preventDefault();e.stopPropagation();end(true)}else if(e.key==="Escape"){e.preventDefault();e.stopPropagation();end(false)}};
  };
  if(todo){
    vw.innerHTML='<div class="tks"></div><div class="tkd"></div>';vw.insertBefore(el.querySelector(".stk-ad"),vw.lastChild);
    const tt=el.querySelector(".stk-tt");
    tt.oninput=()=>{const L=tdList(sn.text);L.title=tdOne(tt.value);sn.text=tdText(L);stkLater(sn)};
    tt.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();el.querySelector(".stk-add").focus()}};
  }
  if(todo)dragSort(vw,{sel:".tks .tk",skip:"input,button",again:()=>vw.querySelectorAll(".tks .tk"),drop:(r,rows)=>{      // 남은 할 일의 순서 (2.51)
    const L=tdList(sn.text),ord=sortMerge(L.items.map(x=>x.i),rows.map(x=>+x.dataset.i));L.items=ord.map(i=>L.items[i]);putTodo(L)}});
  const showView=()=>{   // 체크 줄이 있으면, 편집 중이 아닐 때 체크박스로 보여 준다
    if(todo){drawTodo();return}
    if(hasChk(sn.text)){vw.innerHTML=chkHtml(sn.text);vw.hidden=false;ed.hidden=true}else{vw.hidden=true;ed.hidden=false}
  };
  const showEdit=()=>{vw.hidden=true;ed.hidden=false;const tb=ed.querySelector(".tb:last-of-type")||ed.lastElementChild;if(tb&&tb.focus){tb.focus();const g=getSelection();g.selectAllChildren(tb);g.collapseToEnd()}};
  showView();
  vw.addEventListener("click",e=>{
    if(todo){
      if(e.target.closest(".tk-fold")){stkDoneOpen.has(sn.id)?stkDoneOpen.delete(sn.id):stkDoneOpen.add(sn.id);drawTodo();grow();return}
      const r=e.target.closest(".tk");if(!r){if(!e.target.closest("input"))el.querySelector(".stk-add").focus();return}
      const L=tdList(sn.text),i=+r.dataset.i;if(!L.items[i])return;
      if(e.target.matches("input[type=checkbox]")){L.items[i].done=e.target.checked;putTodo(L)}
      else if(e.target.closest(".tk-x")){const before=sn.text;L.items.splice(i,1);putTodo(L);toastUndo("한 줄을 지웠어요",()=>{sn.text=before;stkSave(sn);if(el.isConnected){drawTodo();grow()}else if(view==="memo")renderMemo()},5000)}
      else if(e.target.closest(".tk-t"))editTodo(e.target.closest(".tk-t"));
      return}
    const cb=e.target.closest("input[type=checkbox]");
    if(cb){sn.text=toggleChk(sn.text,+cb.dataset.k);edInit(ed,sn.text);showView();stkLater(sn);return}
    if(e.target.closest(".cbw"))return;e.preventDefault();showEdit();      // 글자를 누르면 고치기만 (체크는 네모를 눌러야 바뀐다)
  });
  el.addEventListener("focusout",e=>{if(!el.contains(e.relatedTarget))setTimeout(()=>{if(todo&&el.contains(document.activeElement))return;showView();if(todo&&el.isConnected)el._grow()},0)});
  const grow=()=>{   // 글 양에 맞춰 높이를 늘리고 줄인다: 처음 크기(또는 직접 바꾼 크기) ~ STK_GROW 사이에서만 (사진이 있는 메모는 그대로)
    if((ed.hidden&&!todo)||el.classList.contains("hasimg"))return;
    if(sn._base==null)sn._base=sn.h;
    const keep=el.style.height,sc=ed.scrollTop;el.style.height="auto";const need=el.offsetHeight;el.style.height=keep;ed.scrollTop=sc;
    const cap=Math.max(sn._base,Math.min(STK_GROW,todo?viewH()-18:viewH()-sn.y-8)),h=Math.round(Math.max(sn._base,Math.min(need,cap)));
    if(h!==sn.h){sn.h=h;place()}
  };
  el._grow=grow;
  ed.addEventListener("focusin",()=>{if(sn._base==null)sn._base=sn.h});
  ed.addEventListener("input",()=>{sn.text=edGet(ed);grow();stkLater(sn)});
  el.addEventListener("keydown",e=>{   // Ctrl+Enter 또는 Esc: 편집을 끝내고 바로 저장 (코드 상자 안에서도 한 번에)
    const enter=e.key==="Enter"&&(e.ctrlKey||e.metaKey),esc=e.key==="Escape"&&!e.isComposing;
    if(!enter&&!esc)return;
    if(todo){if(esc||e.target.matches(".tk-e"))return;e.preventDefault();e.stopPropagation();e.target.blur();return}
    e.preventDefault();e.stopPropagation();
    clearTimeout(stkDeb.get(sn));sn.text=edGet(ed);
    if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
    showView();stkSave(sn).then(()=>{el.classList.remove("saved");void el.offsetWidth;el.classList.add("saved")});
  },true);
  const add=el.querySelector(".stk-add");
  if(add){
    const put=t=>{const L=tdList(sn.text),n=tdList(t).items;if(!n.length)return;L.items.push(...n);add.value="";putTodo(L);add.scrollIntoView({block:"nearest"})};
    add.onkeydown=e=>{if(e.key!=="Enter"||e.isComposing||e.ctrlKey||e.metaKey)return;e.preventDefault();put(add.value)};
    add.onblur=()=>{if(add.value.trim())put(add.value)};      // Enter 를 안 누르고 다른 곳을 눌러도 잃지 않는다
    add.addEventListener("paste",e=>{const t=e.clipboardData&&e.clipboardData.getData("text/plain")||"";if(/\n./.test(t.trim())){e.preventDefault();put((add.value+t))}});      // 여러 줄 붙여넣기 = 할 일 여러 개
  }
  const front=()=>{if(sn.z<memoZ||el.style.zIndex!=String((sn.pinned?100000:0)+memoZ)){sn.z=++memoZ;place();stkLater(sn)}};
  el.addEventListener("pointerdown",front);
  const drag=(handle,onMove,cal)=>{   // 끌기 공통: 움직인 만큼 반영, 놓으면 보드 크기를 다시 맞추고 저장 (cal: 사이드바 달력에 놓을 수 있음)
    handle.addEventListener("pointerdown",e=>{
      if(e.target.closest("button,i,.stk-bell")||e.target===document.activeElement)return;e.preventDefault();
      clampSn(sn);const sx=e.clientX,sy=e.clientY,o={x:sn.x,y:sn.y,w:sn.w,h:sn.h};
      const mv=ev=>{onMove(o,ev.clientX-sx,ev.clientY-sy);place();if(cal)calDragUpdate(el,sn,ev)};
      const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);document.removeEventListener("pointercancel",up);
        const d=cal?calDragEnd():"";if(d){sn.x=o.x;sn.y=o.y;place();calDropMemo(el,sn,d)}else stkSave(sn)};
      document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);document.addEventListener("pointercancel",up);
    });
  };
  drag(el.querySelector(".stk-h"),(o,dx,dy)=>{sn.x=o.x+dx;sn.y=o.y+dy;clampSn(sn)},true);   // 보드 밖으로는 못 나간다 (포인터만 달력으로 나갈 수 있다)
  el.addEventListener("pointerdown",e=>{   // 편집 중이 아닌 포스트잇은 어디를 잡아도 끌어서 옮긴다 (끌지 않고 그냥 누르면 예전처럼 편집이 시작된다)
    if(e.button!==0||e.target.closest(".stk-h,.stk-rs,.stk-ad,.tks .tk:not(:only-child),button,i,input,a"))return;
    if(ed.contains(document.activeElement))return;        // 편집 중에는 글자 선택·커서 이동을 방해하지 않는다
    const intoEd=!!e.target.closest(".stk-t");
    e.preventDefault();
    clampSn(sn);const sx=e.clientX,sy=e.clientY,o={x:sn.x,y:sn.y};let moved=false;
    const mv=ev=>{const dx=ev.clientX-sx,dy=ev.clientY-sy;if(!moved&&Math.hypot(dx,dy)<5)return;moved=true;el.classList.add("moving");sn.x=o.x+dx;sn.y=o.y+dy;clampSn(sn);place();calDragUpdate(el,sn,ev)};
    const up=()=>{
      document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);document.removeEventListener("pointercancel",up);el.classList.remove("moving");
      if(moved){const stop=ev=>{ev.stopPropagation();ev.preventDefault()};el.addEventListener("click",stop,{capture:true,once:true});setTimeout(()=>el.removeEventListener("click",stop,true),0);
        const d=calDragEnd();if(d){sn.x=o.x;sn.y=o.y;place();calDropMemo(el,sn,d)}else stkSave(sn)}
      else if(intoEd&&!ed.hidden)showEdit();};
    document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);document.addEventListener("pointercancel",up);
  });
  drag(el.querySelector(".stk-rs"),(o,dx,dy)=>{sn.w=Math.max(STK_MIN.w,Math.min(viewW()-sn.x-8,Math.round(o.w+dx)));sn.h=Math.max(STK_MIN.h,Math.min(viewH()-sn.y-8,Math.round(o.h+dy)));sn._base=sn.h});   // 직접 바꾼 크기가 저절로 커지기의 새 기준
  el.querySelectorAll(".stk-colors i").forEach(i=>i.onclick=()=>{sn.color=i.dataset.c;place();stkSave(sn);el.classList.remove("pick")});
  el.querySelector('[data-a="col"]').onclick=e=>{e.stopPropagation();el.classList.toggle("pick")};     // 글자를 가리지 않게, 팔레트는 머리줄 안에서만 바뀐다
  el.querySelector('[data-a="pin"]').onclick=()=>{sn.pinned=sn.pinned?0:1;el.classList.toggle("pinned",!!sn.pinned);place();stkSave(sn).then(loadPins);toast(sn.pinned?"📌 고정했어요 (맨 위 · 자동 배치에서 제외)":"고정을 풀었어요",1800)};
  el.querySelector('[data-a="chk"]').onclick=()=>{   // 새 줄에 [ ] 를 넣고 바로 쓰게 한다
    showEdit();document.execCommand("insertText",false,(edGet(ed).trim()?"\n":"")+"[ ] ");sn.text=edGet(ed);stkLater(sn)};
  el.querySelector('[data-a="bl"]').onclick=()=>{showEdit();document.execCommand("insertText",false,(edGet(ed).trim()?"\n":"")+"- ");sn.text=edGet(ed);stkLater(sn)};
  el.querySelector('[data-a="del"]').onclick=async()=>{   // 내용이 있으면 확인 창 한 번 + 삭제 뒤 '되돌리기' (6초). 빈 메모는 바로 삭제
    if(sn.text.trim()||(sn.imgs||[]).length){const pv=sn.text.replace(/\s+/g," ").trim().slice(0,60)||`사진 ${sn.imgs.length}장`;
      if(!await askC(`이 포스트잇을 삭제할까요?\n\n“${pv}${sn.text.trim().length>60?"…":""}”`,{title:"포스트잇 삭제",ok:"삭제"}))return}
    const snap={...sn};
    if(sn.id)await api("/api/sticky/"+sn.id,{method:"DELETE"}).catch(e=>toast("삭제하지 못했어요: "+e.message,5000));
    memoList=memoList.filter(x=>x!==sn);memoDays=await api("/api/sticky/days").catch(()=>memoDays);drawMemo();sbcRefresh();tdReload();
    if(!snap.text.trim()&&!(snap.imgs||[]).length)return;
    toastUndo("포스트잇을 삭제했어요",async()=>{const re={...snap,id:null};memoList.push(re);await stkSave(re,true);memoDays=await api("/api/sticky/days").catch(()=>memoDays);drawMemo()},6000);
  };
  el.querySelector('[data-a="range"]').onclick=async()=>{
    const r=await pickRange({from:sn.day,to:sn.until||""},"포스트잇 노출 기간");if(!r)return;
    clearTimeout(stkDeb.get(sn));sn.day=r.from;sn.until=r.to&&r.to>r.from?r.to:"";
    await stkSave(sn);memoDays=await api("/api/sticky/days").catch(()=>memoDays);await loadMemo();drawMemo();
    toast(sn.until?`${sn.day} ~ ${sn.until} 동안 매일 보여요 ✓`:"그 하루만 보여요 ✓",2400)};
  el.querySelectorAll('[data-a="alarm"]').forEach(b=>b.onclick=()=>memoAlarmDlg(sn));
  const tb=el.querySelector('[data-a="today"]');
  if(tb)tb.onclick=async()=>{sn.day=todayStr();await stkSave(sn);memoList=memoList.filter(x=>x!==sn);memoDays=await api("/api/sticky/days").catch(()=>memoDays);drawMemo();toast("오늘 보드로 옮겼어요 ✓",2000)};
  return el;
}
function toastUndo(msg,fn,ms=6000){   // 되돌리기 단추가 있는 알림
  const e=$("#toast");e.textContent=msg+" ";
  const b=document.createElement("button");b.type="button";b.className="tundo";b.textContent="되돌리기";
  b.onclick=()=>{e.classList.remove("show","act");clearTimeout(tt);fn()};
  e.appendChild(b);e.classList.add("show","act");clearTimeout(tt);tt=setTimeout(()=>e.classList.remove("show","act"),ms);
}
/* ---- 자리 찾기 · 자동 배치 ---- */
function overlapOf(x,y,w,h,o){const ox=Math.min(x+w,o.x+o.w)-Math.max(x,o.x),oy=Math.min(y+h,o.y+o.h)-Math.max(y,o.y);return ox>0&&oy>0?ox*oy:0}
const shuffled=a=>[...a].sort(()=>Math.random()-.5);
/* 새 자리: 보드 안 무작위로 안 겹치는 곳. 보드가 가득 차서 빈 곳이 없으면 가장 덜 겹치는 곳(free:false). */
function freeSpot(W,H,others,vw=viewW(),vh=viewH()){   // vw · vh: 진행 기록 보드처럼 크기가 다른 판
  let best=null,bestA=Infinity;
  for(let k=0;k<500;k++){
    const x=Math.round(8+Math.random()*Math.max(0,vw-W-16)),y=Math.round(8+Math.random()*Math.max(0,vh-H-16));
    let a=0;for(const o of others)a+=overlapOf(x,y,W,H,o);
    if(a===0)return {x,y,free:true};
    if(a<bestA){bestA=a;best={x,y}}
  }
  return {...best,free:false};
}
/* 자동 배치: 정렬(만든 순서대로) · 스프레드(보드 전체에 고르게) · 랜덤. 겹치지 않게 하고, 📌 고정한 것은 그대로 두고 피해서 놓는다. 결과는 모두 저장한다. */
function arrangeMemo(mode){
  const L=memoList;if(L.length<2){toast("포스트잇이 2개 이상일 때 쓸 수 있어요",2200);return}
  const fixed=L.filter(o=>o.pinned),mov=L.filter(o=>!o.pinned);
  if(!mov.length){toast("모두 📌 고정이라 옮길 게 없어요",2200);return}
  const cw=viewW()-16,ch=viewH()-16,gap=22,hit=(x,y,w,h,list)=>list.some(o=>overlapOf(x,y,w,h,o)>0);
  const tight=()=>{   // 칸이 모자라면 보드 전체를 촘촘한 격자로 나눠서 (조금 겹침)
    const n=mov.length,cols=Math.max(1,Math.ceil(Math.sqrt(n*cw/ch))),rows=Math.ceil(n/cols);
    [...mov].sort((a,b)=>(a.id||0)-(b.id||0)).forEach((sn,i)=>{sn.x=8+(i%cols)*Math.max(0,(cw-sn.w)/Math.max(1,cols-1));sn.y=8+Math.floor(i/cols)*Math.max(0,(ch-sn.h)/Math.max(1,rows-1))});
    toast("칸이 모자라 조금 겹쳐서 정렬했어요",2500);
  };
  if(mode==="grid"){
    let x=14,y=20,rowH=0,bottom=0;const pos=[];
    for(const sn of [...mov].sort((a,b)=>(a.id||0)-(b.id||0))){
      for(let g=0;g<3000;g++){
        if(x>14&&x+sn.w>cw){x=14;y+=rowH+gap;rowH=0}
        if(!hit(x,y,sn.w,sn.h,fixed)){pos.push([sn,x,y]);bottom=Math.max(bottom,y+sn.h);x+=sn.w+gap;rowH=Math.max(rowH,sn.h);break}
        x+=40;
      }
    }
    if(bottom>ch+8)tight();else pos.forEach(([sn,px,py])=>{sn.x=px;sn.y=py});
  }else if(mode==="random"){
    const placed=[...fixed];shuffled(mov).forEach(sn=>{const p=freeSpot(sn.w,sn.h,placed);sn.x=p.x;sn.y=p.y;placed.push(sn)});   // 빈틈이 없으면 가장 덜 겹치는 곳
  }else{
    const n=mov.length,maxW=Math.max(...mov.map(o=>o.w)),maxH=Math.max(...mov.map(o=>o.h));
    const cols=Math.max(1,Math.min(Math.ceil(Math.sqrt(n*cw/ch)),Math.floor(cw/(maxW+10)),n)),rows=Math.ceil(n/cols),cellW=cw/cols,cellH=Math.max(ch/rows,maxH+24);
    const placed=[...fixed];
    shuffled(mov).forEach((sn,i)=>{
      const sx=Math.max(0,cellW-sn.w),sy=Math.max(0,cellH-sn.h);
      let x=Math.max(8,Math.round((i%cols)*cellW+sx/2+(Math.random()-.5)*Math.min(sx,40))),y=Math.max(8,Math.round(Math.floor(i/cols)*cellH+sy/2+(Math.random()-.5)*Math.min(sy,40)));
      if(hit(x,y,sn.w,sn.h,placed)){const p=freeSpot(sn.w,sn.h,placed);x=p.x;y=p.y}
      sn.x=x;sn.y=y;placed.push(sn);
    });
  }
  const cork=$("#cork");cork.classList.add("arr");                 // 옮겨 가는 모습이 보이게
  fitCork();mov.forEach(sn=>stkSave(sn,true));
  setTimeout(()=>cork.classList.remove("arr"),600);
  toast({grid:"정렬했어요",spread:"보드 전체에 펼쳤어요",random:"무작위로 흩뿌렸어요"}[mode]+" ✓",1800);
}
/* 노출 기간 고르기: 시작일 ~ 종료일. 그 기간의 모든 날짜 보드에 같은 포스트잇이 보인다 */
async function pickRange(init,title){
  const t=todayStr(),n=new Date(),eow=(()=>{const d=new Date();d.setDate(d.getDate()+(7-d.getDay())%7);return fmt(d)})(),eom=fmt(new Date(n.getFullYear(),n.getMonth()+1,0)),in7=shiftDay(t,6);
  const body=`<div class="rngd"><div class="frow"><label>시작일</label><input type="date" id="rgFrom" value="${init.from}"></div>
    <div class="frow"><label>종료일</label><input type="date" id="rgTo" value="${init.to||""}"><button type="button" class="mini" id="rgNone" title="종료일을 비워서 그 하루만 보이게 해요">하루만</button></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${[["오늘만",t,""],["7일간",t,in7],["이번 주 (~일요일)",t,eow],["이번 달 (~말일)",t,eom]].map(([l,f,e])=>`<button type="button" class="mini" data-rp="${f}|${e}">${l}</button>`).join("")}</div>
    <div class="meta">시작일부터 종료일까지 <b>매일의 보드</b>에 이 포스트잇이 계속 보여요. 같은 포스트잇 하나라서, 한 날에서 글을 고치거나 옮기거나 지우면 다른 날에도 똑같이 바뀌어요.</div></div>`;
  const pr=wdlg({title,body,ok:"적용",collect:()=>({from:$("#rgFrom").value,to:$("#rgTo").value})});
  document.querySelectorAll("#wdlg [data-rp]").forEach(b=>b.onclick=()=>{const [f,e]=b.dataset.rp.split("|");$("#rgFrom").value=f;$("#rgTo").value=e});
  $("#rgNone").onclick=()=>{$("#rgTo").value=""};
  const r=await pr;if(!r)return null;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r.from)){toast("시작일을 골라 주세요",2500);return null}
  if(r.to&&r.to<r.from){toast("종료일이 시작일보다 빨라요",3000);return null}
  return r;
}
async function newSticky(opts={}){
  const target=opts.from||todayStr();
  if(!memoOn()){memoDay=target;setNav("memo",{keepDay:true});await memoReady}      // 어느 화면에서든: 메모 화면의 오늘(또는 시작일) 보드로 이동한 뒤 만든다
  else if(memoDay!==target){memoDay=target;await renderMemo()}
  const rc=opts.rect,W=rc?Math.max(STK_MIN.w,Math.round(rc.w)):Math.min(230,viewW()-24),H=rc?Math.max(STK_MIN.h,Math.round(rc.h)):Math.min(200,viewH()-24),cols=Object.keys(STK),
    pos=rc?{x:rc.x,y:rc.y,free:true}:opts.at?{x:opts.at.x-W/2,y:opts.at.y-18,free:true}:freeSpot(W,H,memoList);   // 끌어서 그린 자리 / 더블클릭한 자리 / 보드 어디든 무작위, 가능하면 겹치지 않는 자리
  const sn={id:null,day:memoDay,until:opts.to&&opts.to>memoDay?opts.to:"",text:"",color:cols[Math.floor(Math.random()*cols.length)],x:pos.x,y:pos.y,w:W,h:H,z:++memoZ,pinned:0,kind:opts.kind||""};
  if(opts.at||rc)clampSn(sn);     // 보드 밖으로 나가지 않게
  memoList.push(sn);if(!pos.free)toast("보드가 가득 찼어요 — 겹쳐서 붙였어요. 정리(정렬)하거나 안 쓰는 메모를 지워 주세요",4200);
  await stkSave(sn,true);                     // 먼저 만들어 id 를 받는다 (빈 칸으로 새로 고침해도 남는다)
  memoDays=await api("/api/sticky/days").catch(()=>memoDays);drawMemo();
  const el=document.querySelector(`#cork .stk[data-id="${sn.id}"]`)||[...document.querySelectorAll("#cork .stk")].pop();
  const tb=el&&(el.querySelector(".stk-add")||el.querySelector(".tb"));if(tb){tb.focus();el.scrollIntoView({block:"nearest",behavior:"smooth"})}
  return sn;
}
/* ---- 사진(스샷) 붙이기 (2.24) ----
   포스트잇에서 Ctrl+V(또는 사진 파일을 끌어다 놓기)하면 사진이 붙고, 보드의 빈 곳에서 하면 새 포스트잇에 붙는다.
   사진은 노트 DB 가 아니라 데이터 폴더의 memo_img/ 에 파일로 저장한다 → 깃허브 백업 · 로컬 백업에는 들어가지 않는다.
   그래서 백업으로 복원하거나 다른 PC 에서는 사진 자리에 '이 PC에 없는 사진'이라고 보인다. 큰 사진은 줄여서(긴 쪽 1920px, webp) 저장한다. */
const IMG_MAXPX=1920;
const clipImg=dt=>{if(!dt)return null;for(const it of dt.items||[])if(it.kind==="file"&&/^image\//.test(it.type))return it.getAsFile();return null};
const dropImg=(dt,peek)=>{if(!dt)return null;if(peek)return [...(dt.items||[])].some(it=>it.kind==="file"&&/^image\//.test(it.type));return [...(dt.files||[])].find(f=>/^image\//.test(f.type))||null};
async function shrinkImg(f){   // 긴 쪽 1920px 넘으면 줄이고 webp 로. 더 커지면 원본 그대로 (gif 는 움직임을 지키려고 그대로)
  if(f.type==="image/gif")return {blob:f};
  try{
    const bm=await createImageBitmap(f),k=Math.min(1,IMG_MAXPX/Math.max(bm.width,bm.height)),w=Math.round(bm.width*k),h=Math.round(bm.height*k);
    const cv=document.createElement("canvas");cv.width=w;cv.height=h;cv.getContext("2d").drawImage(bm,0,0,w,h);bm.close&&bm.close();
    const b=await new Promise(r=>cv.toBlob(r,"image/webp",.86));
    return {blob:b&&b.type==="image/webp"&&(k<1||b.size<f.size)?b:f,w,h};
  }catch(e){return {blob:f}}
}
async function stkAddImg(sn,f,el){
  if(!sn.id)await stkSave(sn,true);
  toast("사진을 붙이는 중…",1500);
  const {blob,w,h}=await shrinkImg(f);
  let r;try{r=await api("/api/memo/img",{method:"POST",headers:{"Content-Type":blob.type||"image/png"},body:blob})}
  catch(e){toast("사진을 붙이지 못했어요: "+e.message,5000);return}
  sn.imgs=[...(sn.imgs||[]).filter(x=>x!==r.name),r.name];
  if(w&&h){   // 사진이 보이게 포스트잇을 키운다 (보드 밖으로는 안 나가게)
    sn.w=Math.max(sn.w,Math.min(420,viewW()-16));
    sn.h=Math.max(sn.h,Math.min(viewH()-16,Math.round((sn.w-20)*h/w)+(edGet(el.querySelector(".stk-t")).trim()?110:70)));
    clampSn(sn);el._place&&el._place();
  }
  stkImgs(sn,el);await stkSave(sn);toast("사진을 붙였어요 ✓ (백업에는 들어가지 않아요)",2200);
}
function stkImgs(sn,el){
  const box=el.querySelector(".stk-imgs");if(!box)return;
  const L=sn.imgs||[];box.hidden=!L.length;el.classList.toggle("hasimg",L.length>0);
  box.innerHTML=L.map(nm=>`<figure class="stk-fig"><img class="stk-im" src="/api/memo/img/${nm}" alt="붙인 사진" title="누르면 크게 봐요" loading="lazy" draggable="false"><button type="button" class="stk-imx" data-rmimg="${nm}" title="이 사진 빼기 (바로 되돌릴 수 있어요)">✕</button></figure>`).join("");
  box.querySelectorAll("img.stk-im").forEach(im=>{
    im.onerror=()=>{const d=document.createElement("div");d.className="stk-imx0";d.title="사진은 백업에 넣지 않아서, 백업으로 복원했거나 다른 PC 에서는 보이지 않아요 (✕ 로 뺄 수 있어요)";d.textContent="🖼 이 PC에 없는 사진이에요";im.replaceWith(d)};   // ✕ 단추는 남겨서 뺄 수 있게
    im.onclick=()=>openLbox(im.src);
  });
  box.querySelectorAll("[data-rmimg]").forEach(b=>b.onclick=e=>{
    e.stopPropagation();const nm=b.dataset.rmimg,before=[...L];
    sn.imgs=L.filter(x=>x!==nm);stkImgs(sn,el);stkSave(sn);
    toastUndo("사진을 뺐어요",()=>{sn.imgs=before;stkImgs(sn,el);stkSave(sn)},6000);
  });
}
document.addEventListener("paste",e=>{   // 메모 보드에서 포스트잇 밖(편집 중이 아닐 때) 붙여넣기 = 사진이 든 새 포스트잇
  if(nav!=="memo"||!$("#cork")||e.defaultPrevented)return;
  const a=document.activeElement;if(a&&a!==document.body&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))return;
  const f=clipImg(e.clipboardData);if(!f)return;e.preventDefault();
  newSticky({from:memoDay}).then(sn=>{const el=sn&&$("#cork").querySelector(`.stk[data-id="${sn.id}"]`);if(el)stkAddImg(sn,f,el)});
});
document.addEventListener("dragover",e=>{if(nav==="memo"&&e.target&&e.target.id==="cork"&&dropImg(e.dataTransfer,true))e.preventDefault()});
document.addEventListener("drop",e=>{   // 빈 보드에 사진 파일을 끌어다 놓으면 그 자리에 새 포스트잇
  if(nav!=="memo"||!e.target||e.target.id!=="cork")return;const f=dropImg(e.dataTransfer);if(!f)return;e.preventDefault();
  const r=e.target.getBoundingClientRect();
  newSticky({from:memoDay,at:{x:e.clientX-r.left,y:e.clientY-r.top}}).then(sn=>{const el=sn&&$("#cork").querySelector(`.stk[data-id="${sn.id}"]`);if(el)stkAddImg(sn,f,el)});
});
/* ---- 달력 · 검색 · 내보내기 ---- */
async function toggleCal(){
  memoCal.open=!memoCal.open;
  if(memoCal.open){
    const [y,m]=memoDay.split("-");memoCal.y=+y;memoCal.m=+m-1;
    try{memoCal.map=new Map((await api("/api/sticky/days?limit=3000")).map(d=>[d.day,d.count]))}catch(e){}
  }
  drawCal();
}
function drawCal(){
  const box=$("#mCal");if(!box)return;
  if(!memoCal.open){box.innerHTML="";box.style.display="none";return}
  const {y,m}=memoCal,first=new Date(y,m,1),last=new Date(y,m+1,0).getDate(),t=todayStr();
  const cells=[];for(let i=0;i<first.getDay();i++)cells.push("<i></i>");
  for(let d=1;d<=last;d++){const ds=`${y}-${z(m+1)}-${z(d)}`,c=memoCal.map.get(ds)||0;
    cells.push(`<button type="button" class="cal-d ${c?"has":""} ${ds===t?"today":""} ${ds===memoDay?"sel":""}" data-cd="${ds}" title="${c?c+"개":"메모 없음"}">${d}${c?`<small>${c}</small>`:""}</button>`)}
  box.style.display="block";
  box.innerHTML=`<div class="cal-h"><button type="button" data-cm="-1">◀</button><b>${y}년 ${m+1}월</b><button type="button" data-cm="1">▶</button><span class="sp"></span><button type="button" data-cm="0">이번 달</button><button type="button" data-cm="x" title="닫기">✕</button></div>
    <div class="cal-w">${WD2.map(w=>`<span>${w}</span>`).join("")}</div><div class="cal-g">${cells.join("")}</div>`;
  box.querySelectorAll("[data-cm]").forEach(b=>b.onclick=()=>{
    const k=b.dataset.cm;if(k==="x"){memoCal.open=false;drawCal();return}
    if(k==="0"){const n=new Date();memoCal.y=n.getFullYear();memoCal.m=n.getMonth()}
    else{const d=new Date(memoCal.y,memoCal.m+ +k,1);memoCal.y=d.getFullYear();memoCal.m=d.getMonth()}
    drawCal()});
  box.querySelectorAll("[data-cd]").forEach(b=>b.onclick=()=>gotoMemo(b.dataset.cd));
}
/* ---- 📌 고정한 메모 (2.49.1): 팝업에 포스트잇 그대로 펼쳐 놓고 날짜와 상관없이 본다. 메모를 누르면 그 날 보드의 그 메모로, 체크는 여기서 바로 ---- */
let memoPins=[],pinQ="",pinJust=new Set();      // pinJust: 방금 여기서 체크한 것 (팝업을 닫을 때까지는 자리에 남긴다)
async function loadPins(){try{memoPins=await api("/api/sticky/pinned")}catch(e){}const n=$("#mPinN"),n2=$("#mPinN2");if(n)n.textContent=memoPins.length;if(n2)n2.textContent=memoPins.length}
function pinsClose(){const d=$("#pinDlg");if(!d)return;d.remove();removeEventListener("keydown",pinsKey,true)}
function pinsKey(e){if(e.key==="Escape"&&!e.isComposing&&!$("#wdlg.show")){e.preventDefault();e.stopPropagation();pinsClose()}}
async function openPins(){
  pinsClose();pinQ="";pinJust=new Set();await stkFlush();await loadPins();pinsClose();
  const d=document.createElement("div");d.id="pinDlg";d.className="gs-back show";
  d.innerHTML=`<div class="pn-box" role="dialog" aria-modal="true" aria-label="고정한 메모"><div class="pn-top"><b>고정한 메모</b><small id="pinCnt"></small><span class="sp"></span><input id="pinQ" placeholder="찾기" autocomplete="off" spellcheck="false" aria-label="고정한 메모에서 찾기"><button type="button" class="icon pn-x" title="닫기 (Esc)" aria-label="닫기">✕</button></div><div class="pn-g" id="pinG"></div></div>`;
  d.querySelector(".pn-box").style.setProperty("--n",Math.max(3,Math.min(4,memoPins.length)));      // 너비: 적어도 세 장 자리, 넷부터 한 줄에 네 장까지만. 높이는 CSS 의 min/max
  document.body.appendChild(d);d.onmousedown=e=>{if(e.target===d){e.preventDefault();pinsClose()}};
  d.querySelector(".pn-x").onclick=pinsClose;const q=d.querySelector("#pinQ");q.oninput=()=>{pinQ=q.value.trim().toLowerCase();drawPins()};
  addEventListener("keydown",pinsKey,true);drawPins();q.focus({preventScroll:true});
}
function pinDay(day){      // 오늘 · 어제 · 12월 21일 · 2025년 12월 21일
  const t=todayStr();if(day===t)return "오늘";const [y,m,d]=day.split("-").map(Number),n=Math.round((new Date(t+"T00:00")-new Date(day+"T00:00"))/864e5);
  return n===1?"어제":n===-1?"내일":`${y===+t.slice(0,4)?"":y+"년 "}${m}월 ${d}일`;
}
function drawPins(){
  const box=$("#pinG");if(!box)return;const L=memoPins.filter(r=>!pinQ||(r.text||"").toLowerCase().includes(pinQ)),y=box.scrollTop;
  $("#pinCnt").textContent=pinQ?`${L.length} / ${memoPins.length}`:memoPins.length||"";
  const todo=r=>{const T=tdList(r.text),cs=tdChecks(r.text),op=cs.filter(c=>!c.done||pinJust.has(r.id+":"+c.k)),dn=cs.filter(c=>!op.includes(c)),open=stkDoneOpen.has(r.id),li=c=>`<label class="tk${c.done?" done":""}"><input type="checkbox" data-pk="${c.k}" ${c.done?"checked":""}><span class="tk-t">${esc(c.text)}</span></label>`;
    return `<b class="pn-tt">${esc(T.title||"할 일")}</b>${op.map(li).join("")}${dn.length?`<button type="button" class="tk-fold" data-pf aria-expanded="${open}"><i></i>완료 ${dn.length}</button>${open?dn.map(li).join(""):""}`:""}`};
  const body=r=>{const t=(r.text||"").trim();return r.kind==="todo"?todo(r):!t?((r.imgs||[]).length?"":"(빈 메모)"):hasChk(t)?chkHtml(r.text):renderMd(t)};
  box.innerHTML=L.map(r=>`<div class="pn${r.kind==="todo"?"":" memo"}" style="--sc:${STK[r.color]||STK.yellow}" data-pid="${r.id}" tabindex="0" role="button" title="누르면 그 날 보드에서 열어요"><div class="pn-b">${(r.imgs||[]).length?`<div class="pn-i">${r.imgs.slice(0,4).map(n=>`<img src="/api/memo/img/${n}" alt="" loading="lazy">`).join("")}</div>`:""}${body(r)}</div><div class="pn-f"><small>${esc(pinDay(r.day))}</small><button type="button" data-pun="${r.id}" title="고정 풀기 (메모는 그대로)">고정 풀기</button></div></div>`).join("")
    ||`<div class="pn-e">${memoPins.length?"찾는 메모가 없어요":"고정한 메모가 없어요.<br>메모를 우클릭해 <b>고정</b>을 누르면 여기에 모여요."}</div>`;
  box.scrollTop=y;
  const row=e=>memoPins.find(r=>r.id===+e.closest("[data-pid]").dataset.pid);
  box.querySelectorAll(".pn").forEach(c=>{const go=()=>{const r=row(c);pinsClose();gsMemoGo(r)};
    c.onclick=e=>{if(!e.target.closest("button,input,label")&&!String(getSelection()))go()};c.onkeydown=e=>{if(e.key==="Enter"&&e.target===c){e.preventDefault();go()}}});
  const upd=r=>{Object.assign(memoPins.find(x=>x.id===r.id)||{},r);tdPut(r);renderNav();if(view==="memo"&&memoList.some(m=>m.id===r.id))drawMemo();drawPins()};
  box.querySelectorAll("[data-pf]").forEach(b=>b.onclick=()=>{const id=row(b).id;stkDoneOpen.has(id)?stkDoneOpen.delete(id):stkDoneOpen.add(id);drawPins()});
  box.querySelectorAll("input[type=checkbox]").forEach(b=>b.onchange=async()=>{      // data-pk: 할 일 메모 · data-k: 보통 메모의 체크 줄
    const r=row(b),k=+(b.dataset.pk??b.dataset.k),c=tdChecks(r.text)[k];if(!c)return;pinJust.add(r.id+":"+k);
    try{upd(await post("/api/sticky/check",{id:r.id,k,text:c.text,done:b.checked}))}catch(err){toast("저장하지 못했어요: "+err.message,4000);await loadPins();drawPins()}});
  box.querySelectorAll("[data-pun]").forEach(x=>x.onclick=async()=>{
    const r=row(x),set=async v=>{const o=memoList.find(m=>m.id===r.id);if(o){o.pinned=v;await stkSave(o,true);if(view==="memo")drawMemo()}else await stkSave({...r,pinned:v},true);await loadPins();drawPins()};
    await set(0);toastUndo("고정을 풀었어요",()=>set(1),5000)});
}
async function memoSearch(q){
  const box=$("#mSearch");if(!box)return;
  if(!q){box.innerHTML="";return}
  let rows=[];try{rows=await api("/api/sticky/search?q="+encodeURIComponent(q))}catch(e){box.innerHTML=`<div class="meta">검색하지 못했어요: ${esc(e.message)}</div>`;return}
  box.innerHTML=`<div class="memo-sr"><div class="meta">‘${esc(q)}’ — ${rows.length}개${rows.length>=100?" (최대 100개)":""} · 눌러서 그 날 보드로</div>${rows.map(r=>`<a class="sr-row" data-sd="${r.day}"><b>${r.day}</b><span>${esc((r.text||"").replace(/\s+/g," ").slice(0,120))}</span></a>`).join("")||`<span class="meta">없어요</span>`}</div>`;
  box.querySelectorAll("[data-sd]").forEach(a=>a.onclick=()=>{$("#mQ").value="";gotoMemo(a.dataset.sd)});
}
async function exportMemo(){
  const t=todayStr();
  const v=await wdlg({title:"메모 내보내기",ok:"내보내기",cancel:"취소",
    collect:()=>({f:$("#exF").value,t:$("#exT").value,k:$("#exK").value}),
    body:`<div class="frow"><label>시작</label><input type="date" id="exF" value="${shiftDay(t,-30)}"></div><div class="frow"><label>끝</label><input type="date" id="exT" value="${t}"></div>
      <div class="frow"><label>형식</label><select id="exK"><option value="md">마크다운 (.md)</option><option value="txt">텍스트 (.txt)</option></select></div>
      <div class="meta">이 기간의 포스트잇을 날짜별로 한 파일에 담아요. (📌 고정한 것은 날짜 안에서 먼저)</div>`});
  if(!v||!v.f||!v.t)return;
  let rows;try{rows=await api(`/api/sticky/range?from=${v.f}&to=${v.t}`)}catch(e){toast("내보내지 못했어요: "+e.message,5000);return}
  rows=rows.filter(r=>(r.text||"").trim()||(r.imgs||[]).length);   // 빈 포스트잇은 내보내지 않는다 (사진은 파일에 담지 않고 장수만 적는다)
  if(!rows.length){toast("이 기간에는 내용이 있는 포스트잇이 없어요",2500);return}
  const md=v.k==="md",byDay=new Map();rows.forEach(r=>{(byDay.get(r.day)||byDay.set(r.day,[]).get(r.day)).push(r)});
  const out=[md?`# 메모 ${v.f} ~ ${v.t}`:`메모 ${v.f} ~ ${v.t}`,""];
  for(const [day,list] of byDay){
    out.push(md?`## ${dayLabel(day)}`:`[${dayLabel(day)}]`,"");
    list.forEach(r=>{
      const lines=((r.pinned?"📌 ":"")+((r.text||"").trim()?r.text:"")+((r.imgs||[]).length?`${(r.text||"").trim()?"\n":""}[사진 ${r.imgs.length}장]`:"")||"(빈 메모)").split("\n");
      if(md)lines.forEach((ln,i)=>out.push((i?"  ":"- ")+ln));else{out.push(...lines,"---")}
      if(md)out.push("");
    });
    out.push("");
  }
  const name=`메모-${v.f}_${v.t}.${md?"md":"txt"}`,a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\uFEFF"+out.join("\r\n")],{type:"text/plain;charset=utf-8"}));a.download=name;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  toast(`${name} 저장했어요 (${rows.length}개)`,3200);
}
window.addEventListener("keydown",e=>{   // window 의 '캡처' 단계: 편집기·입력칸이 키를 먼저 가져가도 새 포스트잇 단축키는 놓치지 않는다
  if($("#wdlg.show")||$("#modal").classList.contains("show")||$("#setup.show"))return;
  if(keyHit("memoNew",e)){e.preventDefault();e.stopPropagation();newSticky();return}
  if(nav==="memo"&&view==="memo"){      // 메모 배치 단축키 (글을 쓰는 중에도)
    const m=keyHit("memoRandom",e)?"random":keyHit("memoSpread",e)?"spread":keyHit("memoGrid",e)?"grid":"";      // Alt+S 를 다른 프로그램이 가로채는 PC 를 위해 Alt+D 도 스프레드 (기본값, keys.js)
    if(m){e.preventDefault();e.stopPropagation();arrangeMemo(m);return}
  }
  if(nav==="memo"&&e.key==="Escape"&&memoCal.open){memoCal.open=false;drawCal();return}
  if(nav==="memo"&&e.code==="KeyN"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!isTyping()){e.preventDefault();newSticky()}   // 보조 키: 입력 중이 아닐 때 N
},true);
