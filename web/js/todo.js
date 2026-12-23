/* ---------- 할 일 체크리스트: 노트 옆 칸(noteside.js)의 '☑ 할 일'. 완료한 항목은 지우지 않고 '보관'한다 ---------- */
function buildTodoMap(){todoMap={};todos.forEach(t=>{if(t.archived_at)return;const m=todoMap[t.issue_id]||(todoMap[t.issue_id]=[0,0]);m[1]++;if(!t.done)m[0]++})}
const todoBadge=n=>{const m=todoMap[n.issue_id];return m&&m[0]?`<span class="todobadge" title="남은 할 일 ${m[0]}건 (전체 ${m[1]}건)">☑ ${m[0]}</span>`:""};
let todoArcOpen=false;      // 이 노트의 보관함을 펼쳐 봤는지
function refreshJumpTodo(){nsCounts()}   // (예전 이름) 남은 할 일 수 → 노트 옆 칸 단추의 숫자
function updTodoFloat(){nsCounts();if($("#todoWrap"))renderTodo()}   // (예전 이름: 여러 곳에서 부른다) 노트 옆 칸의 할 일을 다시 그린다
function renderTodo(){
  const w=$("#todoWrap");if(!w||!curNote())return;
  const mine=todos.filter(t=>t.issue_id===cur),list=mine.filter(t=>!t.archived_at),arc=mine.filter(t=>t.archived_at).sort((a,b)=>(b.archived_at||"").localeCompare(a.archived_at||"")),done=list.filter(t=>t.done).length;
  const typed=($("#todoNew")||{}).value||"";
  w.innerHTML=`<div class="fhd"><small>${list.length?`${done}/${list.length} 완료`:"이 노트의 체크리스트"}</small><span class="sp"></span>${done?`<button type="button" class="mini" id="todoArcBtn" title="완료한 항목을 보관함으로 옮겨요 (지워지지 않아요)">완료 ${done}개 보관</button>`:""}${arc.length?`<button type="button" class="mini" id="todoArcView">${todoArcOpen?"보관함 닫기":`보관함 ${arc.length}`}</button>`:""}</div>
    ${list.length?`<div class="todo-bar"><i style="width:${Math.round(done/list.length*100)}%"></i></div>`:""}
    <div class="todo-list">${list.map(t=>`<div class="todo-i ${t.done?"done":""}" data-tid="${t.id}"><input type="checkbox" ${t.done?"checked":""}><span class="tx" title="눌러서 수정">${esc(t.text)}</span><button type="button" class="x" title="삭제">✕</button></div>`).join("")||`<div class="meta" style="padding:6px 2px">할 일을 적어 보세요</div>`}</div>
    ${todoArcOpen&&arc.length?`<div class="todo-arc"><div class="meta" style="margin-bottom:4px">보관한 항목 (${arc.length})</div>${arc.map(t=>`<div class="todo-i done" data-aid="${t.id}"><span class="tx">${esc(t.text)}</span><span class="meta">${esc((t.archived_at||"").slice(5,10))} 보관</span><button type="button" class="mini" data-ar="restore">↩ 되돌리기</button><button type="button" class="x" data-ar="del" title="영구 삭제">✕</button></div>`).join("")}</div>`:""}
    <div class="todo-add"><input id="todoNew" placeholder="할 일 추가 (Enter)" maxlength="200" value="${esc(typed)}"></div>`;
  const after=()=>{buildTodoMap();refreshJumpTodo();updTodoFloat();if(view==="note")renderList()};
  if($("#todoArcBtn"))$("#todoArcBtn").onclick=async()=>{
    try{const r=await post("/api/todo",{issue_id:cur,archive_done:true});todos.forEach(t=>{if(t.issue_id===cur&&t.done&&!t.archived_at)t.archived_at=r.archived_at});toast(`완료한 ${r.n}개를 보관함으로 옮겼어요`,2400);after()}
    catch(e){toast("보관하지 못했어요: "+e.message,5000)}};
  if($("#todoArcView"))$("#todoArcView").onclick=()=>{todoArcOpen=!todoArcOpen;renderTodo()};
  w.querySelectorAll(".todo-arc [data-aid]").forEach(row=>{
    const id=+row.dataset.aid,t=todos.find(x=>x.id===id);
    row.querySelector('[data-ar="restore"]').onclick=async()=>{try{const r=await post("/api/todo",{id,archived:false});Object.assign(t,r);after()}catch(e){toast("되돌리지 못했어요: "+e.message,5000)}};
    row.querySelector('[data-ar="del"]').onclick=async()=>{if(!await askC("보관한 이 항목을 영구 삭제할까요?\n되돌릴 수 없어요.",{ok:"삭제"}))return;try{await api(`/api/todo/${id}`,{method:"DELETE"});todos=todos.filter(x=>x.id!==id);after()}catch(e){toast("지우지 못했어요: "+e.message,5000)}};
  });
  w.querySelectorAll(".todo-list .todo-i").forEach(row=>{
    const id=+row.dataset.tid,t=todos.find(x=>x.id===id);
    row.querySelector("input").onchange=async e=>{
      try{const r=await post("/api/todo",{id,done:e.target.checked});Object.assign(t,r);after()}catch(err){toast("저장하지 못했습니다: "+err.message,5000);e.target.checked=!e.target.checked}};
    row.querySelector(".x").onclick=async()=>{
      try{await api(`/api/todo/${id}`,{method:"DELETE"});todos=todos.filter(x=>x.id!==id);after()}catch(err){toast("지우지 못했습니다: "+err.message,5000)}};
    row.querySelector(".tx").onclick=()=>{   // 글자를 누르면 그 자리에서 수정
      const inp=document.createElement("input");inp.className="tx-edit";inp.value=t.text;inp.maxLength=200;
      row.querySelector(".tx").replaceWith(inp);inp.focus();inp.select();
      let fin=false;
      const commit=async save=>{
        if(fin)return;fin=true;
        const v=inp.value.trim();
        if(save&&v&&v!==t.text){try{const r=await post("/api/todo",{id,text:v});Object.assign(t,r)}catch(err){toast("저장하지 못했습니다: "+err.message,5000)}}
        renderTodo();
      };
      inp.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing&&e.keyCode!==229){e.preventDefault();commit(true)}else if(e.key==="Escape"){e.stopPropagation();commit(false)}};
      inp.onblur=()=>commit(true);
    };
  });
  dragSort(w.querySelector(".todo-list"),{sel:".todo-i",skip:"input,button",again:()=>w.querySelectorAll(".todo-list .todo-i"),drop:(r,rows)=>tdOrder({id:cur},rows.map(x=>+x.dataset.tid))});
  const add=$("#todoNew");
  add.onkeydown=async e=>{
    if(e.key!=="Enter"||e.isComposing||e.keyCode===229)return;
    e.preventDefault();const v=add.value.trim();if(!v)return;
    try{const r=await post("/api/todo",{issue_id:cur,text:v});todos.push(r);add.value="";after();$("#todoNew").focus()}
    catch(err){toast("추가하지 못했습니다: "+err.message,5000)}
  };
}
/* 전체 보관함: 모든 노트에서 보관한 체크리스트를 한 곳에서 (되돌리기 · 영구 삭제 · 노트 열기) */
function openTodoArchive(){
  const arc=()=>todos.filter(t=>t.archived_at).sort((a,b)=>(b.archived_at||"").localeCompare(a.archived_at||""));
  const draw=()=>{
    const by=new Map();arc().forEach(t=>{if(!by.has(t.issue_id))by.set(t.issue_id,[]);by.get(t.issue_id).push(t)});
    $("#tarcBody").innerHTML=[...by].map(([iid,l])=>{const n=all.find(x=>x.issue_id===iid);
      return `<div class="tarc-g"><a class="tarc-t" data-tuo="${iid}">#${iid} ${esc(n?n.subject:"(저장되지 않은 일감)")}</a>${l.map(t=>`<div class="tarc-i" data-tid="${t.id}"><span class="meta">${esc((t.archived_at||"").slice(0,10))}</span><span class="tx">${esc(t.text)}</span><button type="button" class="mini" data-tu="restore">↩ 되돌리기</button><button type="button" class="mini" data-tu="del">✕ 삭제</button></div>`).join("")}</div>`}).join("")||`<div class="meta" style="padding:8px 0">보관한 체크리스트가 없어요.</div>`;
  };
  wdlg({title:"보관한 체크리스트",wide:true,cancel:"",ok:"닫기",body:`<div id="tarcBody" class="tarc-body"></div>`});
  draw();
  $("#tarcBody").onclick=async e=>{
    const o=e.target.closest("[data-tuo]");if(o){$("#wyes").click();openNote(+o.dataset.tuo);return}
    const b=e.target.closest("[data-tu]");if(!b)return;
    const id=+b.closest("[data-tid]").dataset.tid,t=todos.find(x=>x.id===id);if(!t)return;
    try{
      if(b.dataset.tu==="restore"){const r=await post("/api/todo",{id,archived:false});Object.assign(t,r)}
      else{if(!await askC("영구 삭제할까요? 되돌릴 수 없어요.",{ok:"삭제"}))return;await api(`/api/todo/${id}`,{method:"DELETE"});todos=todos.filter(x=>x.id!==id)}
      buildTodoMap();draw();renderList();
    }catch(err){toast("처리하지 못했어요: "+err.message,5000)}
  };
}

/* ---------- 할 일 모아보기 (2.48): 포스트잇의 체크 항목 + 노트의 할 일을 한 화면에서 보고 체크한다 ----------
   원본은 그대로 제자리에 있다: 노트 할 일은 todos 표, 메모는 포스트잇 글의 '[ ] ' 줄. 여기서 체크하면 그 자리의 것도 바뀐다. */
let tdJust=new Set();      // 방금 체크한 것: 바로 사라지면 잘못 눌렀을 때 못 찾으니, 이 화면을 떠날 때까지 줄 그은 채로 남겨 둔다
const tdKey=o=>o.s?`m${o.s.id}:${o.text}`:`n${o.t.id}`;
function tdChecks(text){const out=[];(text||"").split(/(```[\s\S]*?```)/).forEach((seg,i)=>{if(i%2)return;seg.split("\n").forEach(l=>{const m=l.match(/^([ \t]*)\[( |x|X)\][ \t]?(.*)$/);if(m)out.push({k:out.length,done:m[2]!==" ",text:m[3]})})});return out}
function tdItems(){
  return [...todos.filter(t=>!t.archived_at).map(t=>({t,id:t.issue_id,text:t.text,done:!!t.done})),
    ...(stkTodos||[]).flatMap(s=>tdChecks(s.text).filter(c=>c.text.trim()).map(c=>({s,k:c.k,text:c.text,done:c.done})))];
}
const tdOpenN=()=>tdItems().filter(o=>!o.done).length;
let tdSeq=0;
async function tdReload(){const my=++tdSeq;try{const r=await api("/api/sticky/todos");if(my!==tdSeq)return;stkTodos=r;renderNav();if(view==="todo"&&!$(".td-e"))drawTodoHub()}catch(e){console.warn("할 일",e)}}
function tdPut(r){const i=stkTodos.findIndex(x=>x.id===r.id);if(i<0)stkTodos.unshift(r);else Object.assign(stkTodos[i],r);const m=memoList.find(x=>x.id===r.id);if(m)m.text=r.text}
async function tdCheck(o,done){
  try{
    if(o.s)tdPut(await post("/api/sticky/check",{id:o.s.id,k:o.k,text:o.text,done}));
    else{Object.assign(o.t,await post("/api/todo",{id:o.t.id,done}));buildTodoMap()}
    renderNav();return true;
  }catch(e){toast("저장하지 못했어요: "+e.message,4500);if(o.s)tdReload();return false}
}
/* 할 일 화면에서 바로 고치기: 글자 자리에 입력칸. Enter · 다른 곳 누르기 = 저장, Esc · 빈칸 = 그대로. 다시 그리지 않아서, 고치다가 다른 줄을 바로 눌러도 된다 */
function tdEdit(o,sp){
  const inp=document.createElement("input");inp.type="text";inp.className="td-e";inp.maxLength=o.s?500:200;inp.value=o.text;inp.setAttribute("aria-label","할 일 고치기");sp.replaceWith(inp);inp.focus();
  let fin=false;const end=async save=>{
    if(fin)return;fin=true;const v=inp.value.trim().replace(/\s+/g," "),was=o.text,kept=tdJust.has(tdKey(o));inp.replaceWith(sp);if(!save||!v||v===was)return;sp.textContent=v;
    try{if(o.s)tdPut(await post("/api/sticky/check",{id:o.s.id,k:o.k,text:was,set:v}));else Object.assign(o.t,await post("/api/todo",{id:o.t.id,text:v}));o.text=v;if(kept)tdJust.add(tdKey(o))}
    catch(e){sp.textContent=was;toast("저장하지 못했어요: "+e.message,4500);if(o.s)tdReload()}};
  inp.onblur=()=>end(true);inp.onkeydown=e=>{if(e.isComposing||e.keyCode===229)return;if(e.key==="Enter"){e.preventDefault();end(true)}else if(e.key==="Escape"){e.preventDefault();e.stopPropagation();end(false)}};
}
async function tdDel(o){      // 지우기: 묻지 않고 지우되 되돌리기를 보여 준다
  const re=()=>{buildTodoMap();renderNav();if(view==="todo")drawTodoHub()};let back;
  try{
    if(o.s){const id=o.s.id,old=o.s.text,r=await post("/api/sticky/check",{id,k:o.k,text:o.text,del:true}),now=r.text;tdPut(r);back=async()=>tdPut(await post("/api/sticky/check",{id,was:now,restore:old}))}
    else{const t={...o.t},ids=todos.filter(x=>x.issue_id===t.issue_id&&!x.archived_at).map(x=>x.id),at=todos.findIndex(x=>x.id===t.id);await api(`/api/todo/${t.id}`,{method:"DELETE"});todos=todos.filter(x=>x.id!==t.id);
      back=async()=>{let n=await post("/api/todo",{issue_id:t.issue_id,text:t.text});if(t.done)n=await post("/api/todo",{id:n.id,done:true});todos.splice(at,0,n);await post("/api/todo",{issue_id:t.issue_id,order:ids.map(i=>i===t.id?n.id:i)})}}
  }catch(e){toast("지우지 못했어요: "+e.message,4500);if(o.s)tdReload();return}
  re();toastUndo("할 일을 지웠어요",async()=>{try{await back()}catch(e){toast("되돌리지 못했어요: "+e.message,4500)}re()},6000);
}
/* 순서 바꾸기 (2.51): 원래 자리에 저장한다. where {s} 메모 · {id} 노트, vis = 화면에 보이는 것의 새 순서 (메모는 체크 줄 번호, 노트는 항목 id) */
async function tdOrder(where,vis){
  try{
    if(where.s){const s=where.s,all_=tdChecks(s.text).map(c=>c.k);tdPut(await post("/api/sticky/check",{id:s.id,was:s.text,order:sortMerge(all_,vis)}))}
    else{
      const mine=todos.filter(t=>t.issue_id===where.id&&!t.archived_at),ids=sortMerge(mine.map(t=>t.id),vis),q=ids.map(i=>mine.find(t=>t.id===i));
      await post("/api/todo",{issue_id:where.id,order:ids});const set=new Set(ids);todos=todos.map(t=>set.has(t.id)?q.shift():t);
    }
  }catch(e){toast("순서를 저장하지 못했어요: "+e.message,4500);if(where.s)await tdReload()}
  if(view==="todo")drawTodoHub();else if(view==="note"){if(!where.s)updTodoFloat();renderList()}
}
/* 묶음(메모 한 장 · 노트 하나)과 그 순서: 끌어서 정한 순서(ui.tdOrd)가 먼저, 없으면 오늘 메모 → 앞으로의 메모 → 노트 → 지난 메모. 정한 뒤 새로 생긴 묶음은 맨 위 */
function tdGroups(){
  const G=new Map(),day=todayStr();tdItems().forEach(o=>{const k=o.s?"m"+o.s.id:"n"+o.id;(G.get(k)||G.set(k,{k,s:o.s,id:o.id,items:[]}).get(k)).items.push(o)});
  const ord=g=>g.s?(tdCovers(g.s,day)?0:g.s.day>day?1:3):2,upd=g=>g.s?g.s.day:(all.find(n=>n.issue_id===g.id)||{}).updated_on||"",pos=new Map((ui.tdOrd||[]).map((k,i)=>[k,i])),at=g=>pos.has(g.k)?pos.get(g.k):-1;
  return [...G.values()].sort((a,b)=>at(a)-at(b)||ord(a)-ord(b)||upd(b).localeCompare(upd(a)));
}
const tdCovers=(s,d)=>s.day===d||!!s.until&&s.day<=d&&s.until>=d;
async function tdAdd(text,where){      // where: {s} 포스트잇 · {id} 노트 · 없으면 오늘의 할 일 포스트잇 (없으면 만든다)
  const day=todayStr();
  if(where&&where.id){todos.push(await post("/api/todo",{issue_id:where.id,text}));buildTodoMap()}
  else{
    const s=where&&where.s||stkTodos.find(x=>x.kind==="todo"&&tdCovers(x,day));
    if(s)tdPut(await post("/api/sticky/check",{id:s.id,add:text}));
    else{const L=await api("/api/sticky?day="+day),p=freeSpot(230,200,L,860,480);tdPut(await post("/api/sticky",{day,kind:"todo",text:"[ ] "+text,color:"blue",x:p.x,y:p.y,w:230,h:200}))}
  }
  renderNav();
}
async function renderTodoHub(){tdJust=new Set();drawTodoHub();await stkFlush();await tdReload()}
const TD_NOTE=`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M9 12h6M9 16h6"/></svg>`;
const TD_ST=[["open","남은 것"],["done","끝난 것"],["all","전체"]],TD_SRC=[["all","모두"],["memo","메모"],["note","노트"]];
function drawTodoHub(){
  const c=$("#center");if(view!=="todo")return;
  const keep={y:c.scrollTop,id:document.activeElement&&document.activeElement.dataset?document.activeElement.dataset.tdin:"",v:Object.fromEntries([...c.querySelectorAll("[data-tdin]")].map(i=>[i.dataset.tdin,i.value]))};
  const st=TD_ST.some(([k])=>k===ui.tdSt)?ui.tdSt:"open",src=TD_SRC.some(([k])=>k===ui.tdSrc)?ui.tdSrc:"all",I=tdItems(),day=todayStr(),inSrc=o=>src==="all"||(src==="memo")===!!o.s;
  const cnt={open:0,done:0,all:0};I.filter(inSrc).forEach(o=>{cnt.all++;cnt[o.done?"done":"open"]++});
  const show=o=>st==="all"||(st==="done")===o.done||tdJust.has(tdKey(o));
  const L=tdGroups().filter(g=>inSrc(g)).map(g=>({...g,rows:g.items.filter(show)})).filter(g=>g.rows.length),flat=L.flatMap(g=>g.rows);
  let i=0;
  const head=g=>{const d=g.items.filter(o=>o.done).length,n=g.s?null:all.find(x=>x.issue_id===g.id);
    const t=g.s?`<button type="button" class="tdg-t" data-tdm="${g.s.day}" title="이 메모가 있는 보드로"><i class="pn-c" style="background:${STK[g.s.color]||STK.yellow}"></i><span>${esc(g.s.kind==="todo"&&tdList(g.s.text).title||(tdCovers(g.s,day)?"오늘 메모":pinDay(g.s.day)+" 메모"))}</span>${g.s.kind==="todo"&&tdList(g.s.text).title?`<small>${tdCovers(g.s,day)?"오늘":esc(pinDay(g.s.day))}</small>`:""}</button>`
      :`<button type="button" class="tdg-t" data-tdn="${g.id}" title="이 노트 열기" ${n?"":"disabled"}>${TD_NOTE}<span>${n?title(n.subject):"내 노트에 없는 일감"}</span><small>#${g.id}</small></button>`;
    return `<div class="tdg-h">${t}<button type="button" class="tdg-a" data-tda="${g.k}" title="여기에 할 일 추가" aria-label="여기에 할 일 추가">＋</button><span class="sp"></span>${d&&st!=="done"?`<small>완료 ${d}</small>`:""}</div>`};
  c.innerHTML=`<div class="dp-h"><h2>할 일</h2><span class="meta">메모와 노트에 적은 할 일이 모두 모여요. 체크 · 고치기 · 순서 바꾸기가 원래 자리에도 반영돼요</span></div>
    <div class="tdbar"><span class="seg" role="group" aria-label="상태">${TD_ST.map(([k,l])=>`<button type="button" data-tdst="${k}" class="${k===st?"on":""}" aria-pressed="${k===st}">${l} <small>${cnt[k]}</small></button>`).join("")}</span>
      <span class="seg" role="group" aria-label="어디에 적은 것">${TD_SRC.map(([k,l])=>`<button type="button" data-tdsrc="${k}" class="${k===src?"on":""}" aria-pressed="${k===src}">${l}</button>`).join("")}</span><span class="sp"></span>
      ${(ui.tdOrd||[]).length?`<button type="button" id="tdOrd0" title="끌어서 정한 묶음 순서를 지우고 날짜 순서로 되돌려요">묶음 순서 되돌리기</button>`:""}<button type="button" id="tdNew">할 일 메모 만들기</button>${todos.some(t=>t.archived_at)?`<button type="button" id="tdArc" title="노트에서 완료해 보관한 할 일">보관함</button>`:""}</div>
    <div class="tdnew"><span aria-hidden="true">＋</span><input type="text" class="tdadd" data-tdin="new" placeholder="오늘 할 일 추가" title="Enter 를 누르면 오늘의 할 일 메모에 적혀요" maxlength="300" aria-label="할 일 추가" autocomplete="off"></div>
    <div id="tdList">${L.map(g=>`<section class="tdsec" data-tdg="${g.k}">${head(g)}${g.rows.map(o=>`<div class="tdr${o.done?" done":""}" data-o="${o.s?o.k:o.t.id}"><input type="checkbox" data-tdi="${i++}" ${o.done?"checked":""} aria-label="${esc(o.text)}"><span title="눌러서 고치기">${esc(o.text)}</span><button type="button" class="tdr-x" title="지우기" aria-label="지우기">✕</button></div>`).join("")}<input type="text" class="tdadd in" data-tdin="${g.k}" ${keep.id===g.k||keep.v[g.k]?"":"hidden"} placeholder="할 일 추가" maxlength="${g.s?300:200}" aria-label="여기에 할 일 추가" autocomplete="off"></section>`).join("")
      ||`<div class="empty tdempty">${st==="done"?"끝난 할 일이 아직 없어요.":cnt.all?"남은 할 일이 없어요.":"할 일이 아직 없어요. 위 칸에 적거나, 메모의 <b>할 일 메모</b> · 노트의 <b>할 일</b>에 적으면 여기에 모여요."}</div>`}</div>`;
  c.scrollTop=keep.y;
  c.querySelectorAll("[data-tdin]").forEach(x=>{if(keep.v[x.dataset.tdin])x.value=keep.v[x.dataset.tdin];if(keep.id&&x.dataset.tdin===keep.id)x.focus({preventScroll:true})});
  c.querySelectorAll("[data-tdst]").forEach(b=>b.onclick=()=>{ui.tdSt=b.dataset.tdst;tdJust=new Set();saveUI();drawTodoHub()});
  c.querySelectorAll("[data-tdsrc]").forEach(b=>b.onclick=()=>{ui.tdSrc=b.dataset.tdsrc;saveUI();drawTodoHub()});
  c.querySelectorAll("[data-tdi]").forEach(b=>b.onchange=async()=>{const o=flat[+b.dataset.tdi],on=b.checked;b.disabled=true;tdJust.add(tdKey(o));if(await tdCheck(o,on)){const at=b.dataset.tdi;drawTodoHub();const x=c.querySelector(`[data-tdi="${at}"]`);if(x)x.focus({preventScroll:true})}else if(b.isConnected){b.checked=!on;b.disabled=false}});
  c.querySelectorAll("[data-tdm]").forEach(b=>b.onclick=()=>sbcGo(b.dataset.tdm));
  c.querySelectorAll("[data-tdn]").forEach(b=>b.onclick=()=>openNote(+b.dataset.tdn));
  c.querySelectorAll(".tdr").forEach(r=>{const o=flat[+r.querySelector("[data-tdi]").dataset.tdi],sp=r.querySelector("span");sp.onclick=()=>tdEdit(o,sp);r.querySelector(".tdr-x").onclick=()=>tdDel(o)});
  c.querySelectorAll("[data-tdin]").forEach(x=>x.onkeydown=async e=>{
    if(e.key!=="Enter"||e.isComposing)return;e.preventDefault();const v=x.value.trim(),k=x.dataset.tdin;if(!v||x.readOnly)return;x.readOnly=true;
    try{await tdAdd(v,k==="new"?null:k[0]==="m"?{s:{id:+k.slice(1)}}:{id:+k.slice(1)});x.value="";drawTodoHub()}catch(err){toast("더하지 못했어요: "+err.message,4500)}finally{x.readOnly=false}});
  c.querySelectorAll("[data-tda]").forEach(b=>b.onclick=()=>{const x=c.querySelector(`[data-tdin="${b.dataset.tda}"]`);x.hidden=false;x.focus()});
  c.querySelectorAll(".tdadd.in").forEach(x=>x.onblur=()=>{if(!x.value.trim()&&!x.readOnly)x.hidden=true});
  c.querySelectorAll(".tdsec").forEach(sec=>{const g=L.find(x=>x.k===sec.dataset.tdg);
    dragSort(sec,{sel:".tdr",skip:"input,button",again:()=>c.querySelectorAll(`[data-tdg="${g.k}"] .tdr`),drop:(r,rows)=>tdOrder(g,rows.map(x=>+x.dataset.o))})});
  const list=$("#tdList");if(list)dragSort(list,{sel:".tdsec",handle:".tdg-h",skip:".tdg-a,input",again:()=>c.querySelectorAll(".tdsec"),drop:(r,rows)=>{ui.tdOrd=sortMerge(tdGroups().map(g=>g.k),rows.map(x=>x.dataset.tdg));saveUI();drawTodoHub()}});
  if($("#tdOrd0"))$("#tdOrd0").onclick=()=>{const was=ui.tdOrd;delete ui.tdOrd;saveUI();drawTodoHub();toastUndo("묶음 순서를 되돌렸어요",()=>{ui.tdOrd=was;saveUI();if(view==="todo")drawTodoHub()},5000)};
  $("#tdNew").onclick=()=>newSticky({kind:"todo"});
  if($("#tdArc"))$("#tdArc").onclick=()=>openTodoArchive();
}
