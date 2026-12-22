/* ---------- 배포요청: 하루 한 건인 배포요청 일감을 바로 열고, 내가 쓴 배포요청(요청서 본문 · 댓글)을 모아 보고, 오늘 날짜로 초안을 만든다 ----------
   배포요청 일감은 평소 노트와 똑같이 저장·표시되고(구분 '배포요청'), 댓글도 평소 댓글 쓰기로 쓴다.
   만들기(2.48)는 초안까지만: 댓글 칸에 넣거나 레드마인의 새 일감 화면을 채워서 열고, 올리기 · 등록은 늘 사람이 누른다. */
const deployDate=n=>((n.subject||"").match(/(\d{4}-\d{2}-\d{2})/)||[])[1]||"";
const isDeployNote=n=>rolesOf(n).includes("배포요청")||(/배포\s*요청/.test(n.subject||"")&&authoredByMe(n));      // 내가 쓴 배포요청서는 다른 경로로 받은 것도 모은다
const myDeployBody=n=>authoredByMe(n)&&!!(n.desc_raw||n.description||"").trim();   // 내가 쓴 배포요청서: 본문(revision · 커밋 메시지 등)도 모음에 넣는다
function deployEntries(){
  const out=[];
  all.filter(isDeployNote).forEach(n=>{
    const cms=myComments(n),day=deployDate(n);
    if(myDeployBody(n))out.push({n,j:{raw:n.desc_raw||n.description,notes:n.description,created_on:""},body:true,date:day||(cms[0]?lDay(cms[0].created_on):lDay(n.updated_on)),t:""});   // 같은 날 안에서는 댓글보다 먼저 쓴 것이라 맨 아래
    cms.forEach(j=>out.push({n,j,date:day||lDay(j.created_on),t:j.created_on||""}));
  });
  return out.sort((a,b)=>b.date.localeCompare(a.date)||b.t.localeCompare(a.t));
}
const DP_KINDS=[["all","전체"],["body","요청서 본문"],["cm","댓글"]];
const dpKind=()=>DP_KINDS.some(([k])=>k===ui.dpKind)?ui.dpKind:"all";
/* ---- 배포요청 만들기 (2.48): 날짜 · 일감 · 반영대상을 양식에 채운다 ---- */
const DP_TPL="- 요청 사유: {일감}\n- 반영대상: {반영대상}";
const dpTpl=()=>typeof ui.dpTpl==="string"&&ui.dpTpl.trim()?ui.dpTpl:DP_TPL;
const dpMk={open:false,date:"",ids:null,target:null,text:null,tplOpen:false,found:undefined,seq:0};      // text: 직접 고친 글 (null 이면 양식대로)
const dpTouched=(n,d)=>(n._pg||[]).some(p=>p.day===d);
function dpCands(d){      // 고를 일감: 그날 진행 기록을 쓴 것 → 진행 중인 내 일감 (최근에 바뀐 순)
  const L=all.filter(n=>!isDeployNote(n)&&(dpTouched(n,d)||(isMy(n)&&isActive(n)))).sort((a,b)=>dpTouched(b,d)-dpTouched(a,d)||byUpdDesc(a,b)),pick=new Set(dpMk.ids||[]);
  const extra=[...pick].filter(i=>!L.some(n=>n.issue_id===i)).map(i=>all.find(n=>n.issue_id===i)).filter(Boolean);
  return [...extra,...L].slice(0,40);
}
function dpFill(){
  const L=(dpMk.ids||[]).map(i=>all.find(n=>n.issue_id===i)).filter(Boolean).map(n=>`#${n.issue_id} ${n.subject}`);
  const v={"날짜":dpMk.date,"일감":L.length>1?"\n"+L.map(x=>"  "+x).join("\n"):L[0]||"","반영대상":(dpMk.target||"").trim()};
  return dpTpl().replace(/\{(날짜|일감|반영대상)\}/g,(_,k)=>v[k]).replace(/[ \t]+$/gm,"");
}
const dpText=()=>dpMk.text!=null?dpMk.text:dpFill();
function dpStart(date,text){
  dpMk.open=true;dpMk.date=date||todayStr();dpMk.text=text!=null?text:null;dpMk.found=undefined;dpMk.tplOpen=false;
  dpMk.target=ui.dpTarget||"";dpMk.ids=all.filter(n=>!isDeployNote(n)&&dpTouched(n,dpMk.date)).map(n=>n.issue_id).slice(0,10);
  drawDpMake();dpLookup();
  const c=$("#dpMake");if(c)c.scrollIntoView({block:"nearest"});
}
async function dpLookup(){      // 그 날 배포요청 일감이 있는지 (읽기만)
  const my=++dpMk.seq,d=dpMk.date;dpMk.found=undefined;dpFoundPaint();
  let r;try{const l=await api("/api/rm/deploy?date="+d);r=l.length?l[0]:null}catch(e){r={error:e.message}}
  if(my!==dpMk.seq)return;dpMk.found=r;dpFoundPaint();
}
function dpFoundPaint(){
  const m=$("#dpFound"),put=$("#dpPut"),nw=$("#dpNew");if(!m)return;const f=dpMk.found;
  put.hidden=f===null;nw.hidden=f!==null;put.disabled=!f||!!f.error;      // 있으면 댓글로, 없으면 레드마인 새 일감 화면으로
  m.innerHTML=f===undefined?"그 날 배포요청 일감을 찾는 중…":f===null?`<b>${esc(dpMk.date)}</b> 배포요청 일감이 아직 없어요. 새 일감 화면을 제목과 내용이 채워진 채로 열어 드려요.`
    :f.error?`배포요청 일감을 찾지 못했어요 (${esc(f.error)}). 글은 복사해서 쓸 수 있어요.`:`<b>#${f.id}</b> ${esc(f.subject)} · 댓글 칸에 넣은 뒤 확인하고 <b>올리기</b>를 누르세요.`;
}
function drawDpMake(){
  const box=$("#dpMake");if(!box)return;
  if(!dpMk.open){box.hidden=true;box.innerHTML="";return}
  box.hidden=false;const pick=new Set(dpMk.ids),C=dpCands(dpMk.date);
  box.innerHTML=`<div class="fhd"><span>배포요청 만들기</span><small>초안만 만들어요 · 올리기는 직접</small><span class="sp"></span><button type="button" class="mini" id="dpX">닫기</button></div>
    <div class="dpf"><label for="dpMD">날짜</label><div><input type="date" id="dpMD" value="${esc(dpMk.date)}"></div>
      <span class="dpl">일감</span><div class="dpis" role="group" aria-label="배포할 일감">${C.map(n=>`<label class="dpi"><input type="checkbox" data-dpi="${n.issue_id}" ${pick.has(n.issue_id)?"checked":""}><span class="no">#${n.issue_id}</span><span class="tt">${title(n.subject)}</span>${dpTouched(n,dpMk.date)?`<small>${dpMk.date===todayStr()?"오늘":"그날"} 기록</small>`:""}</label>`).join("")||`<span class="meta">고를 일감이 없어요. 아래 글에 직접 적어 주세요.</span>`}</div>
      <label for="dpMT">반영대상</label><div><input type="text" id="dpMT" value="${esc(dpMk.target)}" placeholder="예: B/O" autocomplete="off"></div>
      <label for="dpTx">내용</label><div><textarea id="dpTx" rows="6" spellcheck="false">${esc(dpText())}</textarea>
        <div class="dpmini"><button type="button" class="mini" id="dpRe" ${dpMk.text==null?"hidden":""}>양식대로 다시 채우기</button><button type="button" class="mini" id="dpTplB" aria-expanded="${dpMk.tplOpen}">양식 고치기</button></div>
        <div id="dpTplX" ${dpMk.tplOpen?"":"hidden"}><textarea id="dpTplT" rows="4" spellcheck="false" aria-label="배포요청 양식">${esc(dpTpl())}</textarea>
          <div class="dpmini"><button type="button" class="mini" id="dpTplS">양식 저장</button><button type="button" class="mini" id="dpTplR">처음 양식으로</button><span class="meta"><code class="ic">{날짜}</code> <code class="ic">{일감}</code> <code class="ic">{반영대상}</code> 자리에 값이 들어가요</span></div></div></div></div>
    <div class="dpgo"><button type="button" class="primary" id="dpPut">댓글 칸에 넣기</button><button type="button" class="primary" id="dpNew" hidden>레드마인 새 일감 화면 열기 ↗</button><button type="button" id="dpCp">글 복사</button><span class="meta" id="dpFound" aria-live="polite"></span></div>`;
  dpFoundPaint();
  const tx=$("#dpTx"),refill=()=>{if(dpMk.text==null)tx.value=dpFill()};
  const edited=()=>{$("#dpRe").hidden=dpMk.text==null};
  $("#dpX").onclick=()=>{dpMk.open=false;drawDpMake()};
  $("#dpMD").onchange=e=>{if(!e.target.value)return;dpMk.date=e.target.value;if(dpMk.text==null)dpMk.ids=all.filter(n=>!isDeployNote(n)&&dpTouched(n,dpMk.date)).map(n=>n.issue_id).slice(0,10);drawDpMake();dpLookup()};
  box.querySelectorAll("[data-dpi]").forEach(c=>c.onchange=()=>{const id=+c.dataset.dpi;dpMk.ids=c.checked?[...dpMk.ids,id]:dpMk.ids.filter(x=>x!==id);refill();if(dpMk.text!=null)toast("직접 고친 글이라 그대로 두었어요 — ‘양식대로 다시 채우기’를 누르면 바뀌어요",3500)});
  $("#dpMT").oninput=e=>{dpMk.target=e.target.value;refill()};
  $("#dpMT").onchange=()=>{ui.dpTarget=dpMk.target.trim();saveUI()};
  tx.oninput=()=>{dpMk.text=tx.value;edited()};
  $("#dpRe").onclick=()=>{dpMk.text=null;tx.value=dpFill();edited()};
  $("#dpTplB").onclick=()=>{dpMk.tplOpen=!dpMk.tplOpen;$("#dpTplX").hidden=!dpMk.tplOpen;$("#dpTplB").setAttribute("aria-expanded",dpMk.tplOpen)};
  const setTpl=v=>{ui.dpTpl=v;saveUI();dpMk.text=null;tx.value=dpFill();$("#dpTplT").value=dpTpl();edited();toast("양식을 바꿨어요 ✓",1800)};
  $("#dpTplS").onclick=()=>setTpl($("#dpTplT").value);$("#dpTplR").onclick=()=>setTpl("");
  $("#dpCp").onclick=()=>copyText(dpText(),"배포요청 글을 복사했어요");
  $("#dpPut").onclick=()=>dpPutDraft();
  $("#dpNew").onclick=()=>{
    const q=new URLSearchParams({"issue[subject]":`[운영서버 배포요청 / ${dpMk.date}]`,"issue[description]":commentTextHTML(dpText())});
    openExternal(`${cfg.url}/projects/${cfg.deployProject||"request-2021"}/issues/new?${q}`);
  };
}
async function dpPutDraft(){      // 그 날 배포요청을 열고 댓글 초안에 넣는다 (올리지는 않는다). 쓰던 초안이 있으면 그 아래에 붙인다
  const f=dpMk.found,b=$("#dpPut"),text=dpText();if(!f||f.error)return;
  if(!text.trim()){toast("넣을 내용이 없어요",2200);return}
  b.disabled=true;b.textContent="여는 중…";
  try{
    const r=await post("/api/fetch",{ids:[f.id],role:"배포요청"});await loadAll();
    if(!r.got.includes(f.id))throw new Error((r.failed[0]||{}).reason||"가져오지 못했어요");
    const html=cmFormatOf(f.id)==="html",old=draftOf(f.id),add=html?commentTextHTML(text):text;
    setDraft(f.id,old.trim()?old+(html?"":"\n\n")+add:add);dpMk.open=false;dpMk.text=null;
    openNote(f.id);toggleCm(true);toast(old.trim()?"쓰던 댓글 아래에 넣었어요 — 확인하고 올리기를 누르세요":"댓글 칸에 넣었어요 — 확인하고 올리기를 누르세요",4500);
  }catch(e){toast("넣지 못했어요: "+e.message,6000);if($("#dpPut")){$("#dpPut").textContent="댓글 칸에 넣기";dpFoundPaint()}}
}
/* 오늘 배포요청 알림: 오늘 날짜의 배포요청 일감이 있으면 메뉴에 로켓. 설정에서 끔 / 켬 / 자동.
   켬 = 앱을 켤 때와 창으로 돌아올 때 확인, 자동 = 거기에 더해 10분마다 확인하고 바뀌면 알려 줌. (읽기만 하고 아무것도 쓰지 않는다)
   모양은 댓글 흐름으로 정한다 (실제 이력: '상태 완료'는 요청이 없는 날에도 찍히고, 완료 뒤에도 요청이 계속 와서 상태로는 알 수 없다):
     🚀 대기 중 = 마지막 구분선(절취선) 뒤에 배포 요청 댓글이 남아 있음 · 착륙한 로켓 = 요청이 모두 구분선 앞 · 흐린 🚀 = 일감만 있고 요청이 아직 없음 */
const dpAl={id:0,date:"",at:0,first:true,state:"",pending:0,requests:0};
const DP_LAND_SVG=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 21.2h19"/><path d="M8.2 21.2l1.7-3.2M15.8 21.2l-1.7-3.2"/><path d="M12 2.8c2.9 2.4 3.9 5.8 3.9 9.6V18H8.1v-5.6c0-3.8 1-7.2 3.9-9.6z"/><circle cx="12" cy="9.6" r="1.5"/><path d="M8.1 14.2L5.2 17.4h2.9M15.9 14.2l2.9 3.2h-2.9"/></svg>`;
function dpIcon(sm){
  if(!dpAl.id||dpMode()==="off")return "";
  const c=sm?" sm":"",id=dpAl.id;
  if(dpAl.state==="landed")return `<span class="dpdot landed${c}" data-dpal title="오늘 요청은 모두 배포됐어요 — 로켓이 착륙했어요 (#${id}) · 누르면 열어요">${DP_LAND_SVG}</span>`;
  if(dpAl.state==="idle")return `<span class="dpdot idle${c}" data-dpal title="오늘 배포요청 일감이 있어요 (#${id}) · 아직 올라온 요청은 없어요 · 누르면 열어요">${NAVICON.deploy}</span>`;
  return `<span class="dpdot${c}" data-dpal title="${dpAl.pending?`오늘 배포 요청이 ${dpAl.pending}건 대기 중이에요`:"오늘 배포요청이 있어요"} (#${id}) · 누르면 열어요">${NAVICON.deploy}</span>`;
}
const dpMode=()=>["off","on","auto"].includes(ui.depAlert)?ui.depAlert:"auto";
async function checkDeployAlert(force){
  const t=todayStr();
  if(dpMode()==="off"){if(dpAl.id){dpAl.id=0;renderNav()}return}
  if(!force&&dpAl.date===t&&Date.now()-dpAl.at<5*60*1000)return;
  dpAl.at=Date.now();
  try{
    const list=await api("/api/rm/deploy?date="+t),id=list.length?list[0].id:0,prev=dpAl.id?dpAl.state:"",first=dpAl.first;
    let st=null;if(id){try{st=await api("/api/rm/deploy/state?id="+id)}catch(e){}}      // 상태를 못 읽으면 기본 로켓 모양
    dpAl.date=t;dpAl.id=id;dpAl.first=false;dpAl.state=st?st.state:"";dpAl.pending=st?st.pending||0:0;dpAl.requests=st?st.requests||0:0;renderNav();
    if(first||!id||dpMode()!=="auto")return;
    const now=dpAl.state;      // 자동 모드에서만, 모양이 바뀌었을 때 알려 준다
    if(now==="pending"&&(prev===""||prev==="idle")){toast(`오늘 배포 요청이 올라왔어요 🚀 (${dpAl.pending}건 대기) — 메뉴의 🚀 를 누르면 열려요`,6000);attn("🚀 오늘 배포 요청이 올라왔어요",`${dpAl.pending}건 대기 중이에요`)}
    else if(now==="pending"&&prev==="landed"){toast(`배포 뒤에 요청이 더 올라왔어요 (${dpAl.pending}건) — 로켓이 다시 떴어요 🚀`,6000);attn("🚀 배포 뒤에 요청이 더 올라왔어요",`${dpAl.pending}건 대기 중이에요`)}
    else if(now==="landed"&&prev==="pending"){toast("오늘 요청이 모두 배포됐어요 — 로켓이 착륙했어요",5000);attn("오늘 배포 요청이 모두 배포됐어요","로켓이 착륙했어요")}
  }catch(e){}      // 연결이 안 되면 조용히 넘어간다 (이전 표시 유지)
}
let dpTimer=null;
function startDeployAlert(){
  checkDeployAlert(true);
  clearInterval(dpTimer);dpTimer=setInterval(()=>{if(dpMode()==="auto"&&!document.hidden)checkDeployAlert(true)},10*60*1000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&dpMode()!=="off")checkDeployAlert(false)});
}
async function openDeploy(date){
  const msg=$("#dpMsg");if(msg)msg.textContent="찾는 중…";
  try{
    const list=await api("/api/rm/deploy?date="+date);
    if(!list.length){if(msg)msg.innerHTML=`<b>${date}</b> 배포요청이 아직 없어요. <b>배포요청 만들기</b>로 초안을 만들 수 있어요.`;else toast(`${date} 배포요청이 아직 없어요`,3000);return}
    const id=list[0].id;
    const r=await post("/api/fetch",{ids:[id],role:"배포요청"});await loadAll();
    if(r.got.includes(id)){toast(`${date} 배포요청(#${id})을 열었어요`,2200);openNote(id)}else if(msg)msg.textContent="가져오지 못했어요: "+((r.failed[0]||{}).reason||"알 수 없음");
  }catch(e){if(msg)msg.textContent="찾지 못했어요: "+e.message;else toast("배포요청을 찾지 못했어요: "+e.message,5000)}
}
async function renderDeploy(){
  const c=$("#center"),t=todayStr(),ents=deployEntries(),have=new Set(all.map(n=>n.issue_id)),k=dpKind(),cnt={all:ents.length,body:ents.filter(e=>e.body).length};cnt.cm=cnt.all-cnt.body;
  const L=k==="all"?ents:ents.filter(e=>!!e.body===(k==="body"));
  c.innerHTML=`<div class="dp-h"><h2>배포요청</h2><span class="meta">하루에 한 건인 배포요청 일감을 열고, 내가 쓴 요청서와 댓글을 모아 봅니다</span></div>
   <div class="card dpcard"><div class="row" style="margin:0"><button type="button" class="primary" id="dpMk">오늘 배포요청 만들기</button><button type="button" id="dpToday">오늘 배포요청 열기</button><span class="meta">다른 날</span><input type="date" id="dpDate" value="${t}" aria-label="열어 볼 날짜"><button type="button" id="dpGo">이 날 열기</button></div>
     <div class="meta" id="dpMsg" style="margin-top:8px">열면 내 노트로 저장되고 댓글을 쓸 수 있어요. 댓글에 적은 <b>#번호</b> 중 내 노트에 있는 일감에는 진행 기록이 자동으로 남아요.</div></div>
   <div class="card dpmake" id="dpMake" hidden></div>
   <div class="card"><div class="fhd"><span>내가 쓴 배포요청</span><small>날짜순</small><span class="seg" id="dpKind" role="group" aria-label="보여 줄 것">${DP_KINDS.map(([v,l])=>`<button type="button" data-dpk="${v}" class="${v===k?"on":""}" aria-pressed="${v===k}">${l} <small>${cnt[v]}</small></button>`).join("")}</span><span class="sp"></span><button type="button" class="mini" id="dpBack" title="최근 30일의 배포요청 일감을 한꺼번에 가져와서 내가 쓴 요청서와 댓글을 모읍니다">지난 30일 가져오기</button></div>
     ${L.map((e,i)=>{const nums=[...new Set([...remoteText(e.j.raw!=null?e.j.raw:e.j.notes).matchAll(/#(\d{3,8})/g)].map(m=>+m[1]))];
       return `<div class="dpent"><div class="dph"><b>${esc(e.date||"?")}</b><span class="tag${e.body?" 담당자":""}">${e.body?"요청서 본문":"댓글"}</span><span class="meta">${e.body?"":dTime(e.j.created_on)+" · "}${title(e.n.subject).replace(/<[^>]+>/g,"")} (#${e.n.issue_id})</span><span class="sp"></span><button type="button" class="mini" data-dpre="${i}" title="이 글을 오늘 배포요청 초안으로 가져와요">이 글로 만들기</button><button type="button" class="mini" data-dpopen="${e.n.issue_id}">열기</button></div>
         <div class="bubble dpb">${cmBody(e.j)}</div>
         ${nums.length?`<div class="chips">${nums.map(x=>have.has(x)?`<span class="chip" data-dpn="${x}" title="내 노트 열기">#${x}</span>`:`<span class="chip ghost" data-dpadd="${x}" title="가져오기">#${x} ＋</span>`).join("")}</div>`:""}</div>`}).join("")
       ||`<div class="meta" style="padding:8px 0">${ents.length?`${DP_KINDS.find(x=>x[0]===k)[1]}은 아직 없어요.`:`아직 내가 쓴 배포요청이 없어요. 위에서 만들거나, <b>지난 30일 가져오기</b>를 눌러 보세요.`}</div>`}</div>`;
  drawDpMake();if(dpMk.open&&dpMk.found===undefined)dpLookup();
  $("#dpMk").onclick=()=>dpStart(todayStr());
  c.querySelectorAll("[data-dpk]").forEach(b=>b.onclick=()=>{ui.dpKind=b.dataset.dpk;saveUI();const y=c.scrollTop;renderDeploy();c.scrollTop=y});
  c.querySelectorAll("[data-dpre]").forEach(b=>b.onclick=()=>{const e=L[+b.dataset.dpre],old=e.date;dpStart(todayStr(),remoteText(e.j.raw!=null?e.j.raw:e.j.notes).split(old||"\0").join(todayStr()));toast("지난 글을 가져왔어요 — 일감 번호와 내용을 오늘 것으로 고쳐 주세요",3500)});
  $("#dpToday").onclick=()=>openDeploy(todayStr());
  $("#dpGo").onclick=()=>{const d=$("#dpDate").value;if(d)openDeploy(d)};
  $("#dpBack").onclick=async()=>{
    const b=$("#dpBack");b.disabled=true;b.textContent="가져오는 중…";
    try{const list=await api("/api/rm/deploy?days=30");
      if(!list.length){toast("최근 30일에 배포요청 일감이 없어요",3000)}
      else{const r=await post("/api/fetch",{ids:list.map(x=>x.id),role:"배포요청"});await loadAll();toast(`배포요청 ${r.got.length}건을 가져왔어요 ✓`,3000)}}
    catch(e){toast("가져오지 못했어요: "+e.message,6000)}
    if(view==="deploy")renderDeploy();
  };
  c.querySelectorAll("[data-dpopen]").forEach(b=>b.onclick=()=>openNote(+b.dataset.dpopen));
  c.querySelectorAll("[data-dpn]").forEach(x=>x.onclick=()=>openNote(+x.dataset.dpn));
  c.querySelectorAll("[data-dpadd]").forEach(x=>x.onclick=async()=>{const id=+x.dataset.dpadd;try{const r=await post("/api/fetch",{ids:[id],role:"추가됨"});await loadAll();if(r.got.includes(id))openNote(id);else toast("가져오지 못했어요",3000)}catch(e){toast(e.message,4000)}});
  wireCp(c);fillAttImgs(c);
}
async function autoDeployProgress(n,text){   // 배포요청 댓글을 올리면, 그 글에 적은 #번호 중 내 노트에 있는 일감의 진행 기록에 한 줄을 남긴다
  if(ui.autoDeployPg===false||!rolesOf(n).includes("배포요청"))return;
  const ids=[...new Set([...(text||"").matchAll(/#(\d{3,8})/g)].map(m=>+m[1]))].filter(i=>i!==n.issue_id&&all.some(x=>x.issue_id===i));
  if(!ids.length)return;
  const t=todayStr(),line=`배포 요청 ${deployDate(n)||t} (${(n.subject||"").replace(/^\[|\]$/g,"")} #${n.issue_id})`;let k=0;
  for(const i of ids){const x=all.find(y=>y.issue_id===i);if((x._pg||[]).some(p=>p.day===t&&p.text===line))continue;
    try{await post("/api/progress",{id:null,issue_id:i,day:t,text:line});k++}catch(e){}}
  if(k){await loadProgress();all.forEach(prep);buildTokens();const c=$("#center"),y=c.scrollTop;renderAll();c.scrollTop=y;toast(`진행 기록 ${k}건을 남겼어요 (배포 요청)`,3000)}
}
/* 종료: Ctrl+Q 또는 설정의 '프로그램 종료'. 창·서버·트레이를 모두 닫는다. 닫기 전에 한 번 묻는다. */
async function confirmQuit(){
  if($("#wdlg.show"))return;
  try{flushEdits()}catch(e){}                                         // 저장 안 한 노트 변경이 있으면 먼저 저장
  let drafts=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("rncm:")&&(localStorage.getItem(k)||"").trim())drafts++}}catch(e){}
  const ok=await wdlg({title:"프로그램을 종료할까요?",ok:"종료",cancel:"취소",focusNo:true,
    body:`창과 서버, 알림 영역 아이콘까지 <b>모두 닫힙니다.</b><br>쓰던 노트는 저장되어 있고, 다시 실행하면 이어서 쓸 수 있어요.${drafts?`<br><b>아직 올리지 않은 댓글 ${drafts}개</b>는 이 PC에 남아 있다가 다음에 다시 보여요.`:""}`});
  if(ok)quitApp();
}
document.addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&(e.code==="KeyQ"||(e.key||"").toLowerCase()==="q")){e.preventDefault();confirmQuit()}
});
async function quitApp(){
  try{await post("/api/quit",{})}catch(e){}
  document.body.innerHTML=`<div style="max-width:420px;margin:20vh auto;text-align:center;font:16px/1.7 system-ui,sans-serif">프로그램을 종료했습니다.<br>이 창은 닫아도 됩니다.<br><span style="opacity:.6;font-size:.9em">다시 쓰려면 프로그램을 실행하세요.</span></div>`;
}
