/* ---------- 큰 달력 (2.54): 왼쪽 아래 달력의 날짜를 누르면 가운데에 크게 열린다 ----------
   왼쪽 = 한 달 (날마다 무엇이 몇 건인지), 오른쪽 = 고른 날에 있었던 일. 새로 저장하는 것은 없고, 이미 있는 기록을 날짜로 다시 모아 보여 준다.
   보는 달 · 메모 · 공휴일은 왼쪽 아래 달력(sbc)과 같은 것을 쓴다 → 어느 쪽에서 달을 넘겨도 같이 바뀐다.
   레드마인 시각은 UTC 라서 이 PC 의 날짜로 바꿔 센다. 메모는 적은 날이 아니라 보드의 날짜(기간이면 그 기간 내내) */
let calDay=null,calMemo={day:"",list:[]},calSeq=0;
const CAL_CATS=[["recv","받은 일감"],["memo","메모"],["rec","내 기록"],["todo","끝낸 할 일"],["cm","댓글"],["st","변경"]];
const calOff=k=>(ui.calHide||[]).includes(k);
const calSame=(a,b)=>!!a&&!!b&&String(a).replace(/\s/g,"")===String(b).replace(/\s/g,"");      // "홍 길동" 과 "홍길동" 은 같은 사람 (레드마인 응답마다 띄어쓰기가 다르다)
const calMe=name=>calSame(name,cfg.meName);
const calCut=(s,n=160)=>{const t=(s||"").replace(/```\w*/g," ").replace(/\s+/g," ").trim();return t.length>n?t.slice(0,n)+"…":t};
function calAt(v){const d=v&&v!=="-"?new Date(v):null;return d&&!isNaN(d)?[fmt(d),`${z(d.getHours())}:${z(d.getMinutes())}`]:null}

/* 받은 일감: 담당자 · 개발담당자가 내가 된 순간들. 처음부터 나였으면 레드마인에 등록된 때 */
function calRecv(n){
  const out=[];
  ["담당자","개발담당자"].forEach(role=>{
    const ch=(n.changes||[]).flatMap(c=>c.items.filter(i=>i.label===role).map(i=>({at:c.created_on,by:c.user,old:i.old,nw:i.new})));
    if(ch.length?calMe(ch[0].old):rolesOf(n).includes(role))out.push({at:n.created_on,by:n.author,role,born:true});
    ch.forEach(c=>{if(calMe(c.nw)&&!calMe(c.old))out.push({at:c.at,by:c.by,role})});
  });
  return out;
}
/* from ~ to 사이에 있었던 일 (메모는 따로: sbc.items / calMemo). {d 날짜, t 시각, c 종류, h 제목, x 내용, go 누르면} */
function calEvents(from,to){
  const out=[],add=(at,c,e)=>{if(at&&at[0]>=from&&at[0]<=to)out.push({d:at[0],t:at[1],c,...e})};
  const loc=v=>v?[v.slice(0,10),v.slice(11,16)]:null;      // 앱이 적은 시각은 이미 이 PC 의 시각
  const noteT=n=>`<span class="meta">#${n.issue_id}</span> ${esc(n.subject)}`,byId=new Map(all.map(n=>[n.issue_id,n]));
  const idT=id=>byId.has(id)?noteT(byId.get(id)):`<span class="meta">#${id}</span>`;
  all.forEach(n=>{
    const open=()=>openNote(n.issue_id),dep=tierOf(n)==="deploy",mine=isMy(n);
    if(!dep){
      const got=new Map();
      calRecv(n).forEach(r=>{const at=calAt(r.at);if(!at)return;const g=got.get(at[0]);if(g){if(!g.role.includes(r.role))g.role.push(r.role)}else got.set(at[0],{at,by:r.by,born:r.born,role:[r.role]})});
      got.forEach(g=>add(g.at,"recv",{h:noteT(n),x:`${g.born?"새 일감":"나에게 넘어옴"} · ${g.role.join(" · ")}${g.by?` · ${g.born?"등록 ":""}${calMe(g.by)?"나":g.by}`:""}`,go:open}));
      const born=calAt(n.created_on);
      if(born&&authoredByMe(n)&&!got.has(born[0]))add(born,"st",{h:noteT(n),x:"내가 등록한 일감",go:open});
    }
    (n.journals||[]).forEach(j=>{
      const me=!!(j.user&&cfg.meId&&j.user.id===cfg.meId);
      if(!me&&!inScope(n))return;      // 남의 댓글은 내 일감(+ 포함해서 보기로 한 관람 · 참조)만
      add(calAt(j.created_on),"cm",{h:noteT(n),x:`${me?dep?"내 배포요청":"나":(j.user||{}).name||""}: ${calCut(j.notes)}`,me,go:()=>calOpenCm(n,j.created_on)});
    });
    if(!dep)(n.changes||[]).forEach(c=>{
      const me=calMe(c.user);if(!me&&!mine)return;
      const it=c.items.filter(i=>["상태","담당자","개발담당자","완료기한"].includes(i.label)&&!(i.label.endsWith("담당자")&&calMe(i.new)));      // 내가 담당이 된 것은 '받은 일감'에 있다
      if(it.length)add(calAt(c.created_on),"st",{h:noteT(n),x:`${me?"나":c.user}: ${it.map(i=>`${i.label} ${i.old||"없음"} → ${i.new||"없음"}`).join(" · ")}`,me,go:()=>calOpenCm(n,c.created_on)});
    });
    (n._pg||[]).forEach(p=>add([p.day,(p.created_at||"").slice(0,10)===p.day?(p.created_at||"").slice(11,16):""],"rec",{h:noteT(n),x:`진행 기록: ${calCut(p.text)}`,go:open}));
    (annBy.get(n.issue_id)||[]).filter(a=>(a.memo||"").trim()).forEach(a=>add(loc(a.created_at),"rec",{h:noteT(n),x:`원문에 단 메모: ${calCut(a.memo)}`,go:open}));
  });
  todos.filter(t=>t.done&&t.done_at).forEach(t=>add(loc(t.done_at),"todo",{h:esc(t.text),x:"",sub:idT(t.issue_id),go:()=>openNote(t.issue_id)}));
  troubles.forEach(t=>add(t.day?[t.day,(t.created_at||"").slice(0,10)===t.day?t.created_at.slice(11,16):""]:loc(t.created_at),"rec",{h:esc(t.title),x:`트러블슈팅 · ${t.status}`,go:()=>openTrouble(t.id)}));
  wikis.filter(w=>!wkShut(w)).forEach(w=>{
    const a=loc(w.created_at),b=loc(w.updated_at),go=()=>openWiki(w.id),h=esc(w.title||"(제목 없음)");
    add(a,"rec",{h,x:"업무 위키 · 새 문서",go});if(b&&a&&b[0]!==a[0])add(b,"rec",{h,x:"업무 위키 · 마지막으로 고침",go})});
  queries.forEach(q=>add(loc(q.created_at),"rec",{h:esc(q.title||"(제목 없음)"),x:"보관함에 저장",go:()=>qvPopup(q.id)}));
  return out.sort((a,b)=>a.d.localeCompare(b.d)||(a.t||"99").localeCompare(b.t||"99"));
}
function calOpenCm(n,at){      // 노트를 열고 그 댓글 · 변경 자리로
  openNote(n.issue_id);
  const el=[...document.querySelectorAll("#sec-cm [data-cmt]")].find(e=>e.dataset.cmt===at);if(!el)return;
  const card=$("#sec-cm");if(card.classList.contains("collapsed"))setCf(n,card,true);
  setTimeout(()=>{if(!el.isConnected)return;el.scrollIntoView({block:"center"});el.classList.add("cal-hit");setTimeout(()=>el.classList.remove("cal-hit"),2200)},120);
}

/* ---------- 화면 ---------- */
function calGo(ds){      // 그 날을 큰 달력으로
  calDay=ds;sbc.y=+ds.slice(0,4);sbc.m=+ds.slice(5,7)-1;
  if(nav==="cal"&&view==="cal"){calDraw();sbcDraw();sbcLoad()}else{setNav("cal");toTop()}
}
function calMonth(k){const d=new Date(sbc.y,sbc.m+k,1);sbc.y=d.getFullYear();sbc.m=d.getMonth();sbcLoad()}
function renderCal(){
  if(!calDay)calDay=todayStr();
  if(!sbc.y){sbc.y=+calDay.slice(0,4);sbc.m=+calDay.slice(5,7)-1}
  $("#center").innerHTML=`<div class="calw"><div class="calm" id="calM"></div><aside class="cald" id="calD" aria-label="고른 날에 있었던 일"></aside></div>`;
  calDraw();
  stkFlush().then(sbcLoad);      // 방금 쓰던 메모까지 저장한 뒤 읽는다
  Promise.all([trLoad(),wkLoad(),qvLoad()]).then(()=>calDraw());
}
function calDraw(reload){
  const box=$("#calM");if(view!=="cal"||!box)return;
  const mo=`${sbc.y}-${z(sbc.m+1)}`,last=new Date(sbc.y,sbc.m+1,0).getDate(),first=new Date(sbc.y,sbc.m,1).getDay(),t=todayStr();
  const cnt=new Map(),sum={},inc=(d,c)=>{const e=cnt.get(d)||{};e[c]=(e[c]||0)+1;cnt.set(d,e)};
  calEvents(mo+"-01",`${mo}-${z(last)}`).forEach(e=>{inc(e.d,e.c);sum[e.c]=(sum[e.c]||0)+1});
  sbcMap().forEach((e,d)=>{const x=cnt.get(d)||{};x.memo=e.n;x.bell=e.bell;cnt.set(d,x)});
  sum.memo=sbc.items.length;
  const foc=document.activeElement&&box.contains(document.activeElement)?document.activeElement:null,fk=foc&&(foc.dataset.cvd?`[data-cvd="${foc.dataset.cvd}"]`:foc.dataset.cv?`[data-cv="${foc.dataset.cv}"]`:foc.dataset.cvf?`[data-cvf="${foc.dataset.cvf}"]`:"");
  let cells="<i></i>".repeat(first);
  for(let d=1;d<=last;d++){
    const ds=`${mo}-${z(d)}`,e=cnt.get(ds)||{},w=(first+d-1)%7,on=CAL_CATS.filter(([k])=>e[k]&&!calOff(k));
    cells+=`<button type="button" class="calc ${ds===t?"today":""} ${ds===calDay?"sel":""} ${isHoliday(ds)||w===0?"off":w===6?"sat":""}" data-cvd="${ds}" aria-pressed="${ds===calDay}" aria-label="${d}일${on.map(([k,l])=>`, ${l} ${e[k]}건`).join("")}"><b>${d}</b><span class="calc-l">${on.map(([k,l])=>`<span class="cv-${k}"><i></i><em>${l}</em>${e[k]}${k==="memo"&&e.bell?" 🔔":""}</span>`).join("")}</span></button>`;
  }
  const noDay=all.some(n=>isMy(n)&&!n.created_on);
  box.innerHTML=`<div class="calh"><h2>${sbc.y}년 ${sbc.m+1}월</h2><button type="button" data-cv="-1" title="이전 달" aria-label="이전 달">◀</button><button type="button" data-cv="0">오늘</button><button type="button" data-cv="1" title="다음 달" aria-label="다음 달">▶</button></div>
    <div class="calf" role="group" aria-label="달력에 보일 것">${CAL_CATS.map(([k,l])=>`<button type="button" class="cv-${k} ${calOff(k)?"":"on"}" data-cvf="${k}" aria-pressed="${!calOff(k)}" title="눌러서 ${calOff(k)?"보이기":"숨기기"}"><i></i>${l}<small>${sum[k]||0}</small></button>`).join("")}</div>
    <div class="calwd">${WD2.map(x=>`<span>${x}</span>`).join("")}</div><div class="calg">${cells}</div>
    ${noDay?`<p class="meta">예전에 받은 일감 일부는 등록된 날짜를 아직 몰라요. <b>가져오기</b>를 한 번 하면 ‘받은 일감’이 채워져요.</p>`:""}`;
  box.querySelectorAll("[data-cv]").forEach(b=>b.onclick=()=>{const k=+b.dataset.cv;if(k)calMonth(k);else calGo(todayStr())});
  box.querySelectorAll("[data-cvf]").forEach(b=>b.onclick=()=>{const k=b.dataset.cvf,h=ui.calHide||[];ui.calHide=h.includes(k)?h.filter(x=>x!==k):[...h,k];saveUI();calDraw()});
  box.querySelectorAll("[data-cvd]").forEach(b=>{b.onclick=()=>calPick(b.dataset.cvd);
    b.onkeydown=e=>{const k={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];if(!k||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();
      const ds=shiftDay(b.dataset.cvd,k);if(ds.startsWith(mo))calPick(ds);else calGo(ds);const x=$(`#calM [data-cvd="${ds}"]`);if(x)x.focus()}});
  if(fk){const x=box.querySelector(fk);if(x)x.focus({preventScroll:true})}
  if(reload||calMemo.day!==calDay)calLoadDay();
  calDetail();
}
function calPick(ds){calDay=ds;calDraw();sbcDraw()}
async function calLoadDay(){
  const my=++calSeq,day=calDay;let list=[];
  try{list=await api("/api/sticky?day="+day)}catch(e){toast("메모를 읽지 못했어요: "+e.message,4000)}
  if(my!==calSeq)return;
  calMemo={day,list};calDetail();
}
function calDetail(){
  const box=$("#calD");if(view!=="cal"||!box)return;
  const same=box.dataset.day===calDay,top=box.scrollTop,ready=calMemo.day===calDay;
  const chk=s=>s.replace(/^(\s*)\[ \]/gm,"$1☐").replace(/^(\s*)\[[xX]\]/gm,"$1☑").replace(/```\w*\n?/g,"").trim();
  const ev=[...calEvents(calDay,calDay),...(ready?calMemo.list:[]).map(s=>({c:"memo",t:"",memo:s,
    x:chk(s.text||"")||((s.imgs||[]).length?"":"(빈 메모)"),sub:[s.remind_time?"🔔 "+s.remind_time:"",s.until?`${s.day.slice(5)} ~ ${s.until.slice(5)}`:"",(s.imgs||[]).length?`사진 ${s.imgs.length}장`:""].filter(Boolean).join(" · "),go:()=>gsMemoGo(s)}))];
  const show=ev.filter(e=>!calOff(e.c)),hid=ev.length-show.length,flat=[];
  const row=e=>{flat.push(e);return `<button type="button" class="cale${e.memo?" m":""}" data-cve="${flat.length-1}"${e.memo?` style="--sc:${STK[e.memo.color]||STK.yellow}"`:""}>${e.t?`<time>${e.t}</time>`:""}<span class="cale-b">${e.h?`<span class="h">${e.h}</span>`:""}${e.x?`<span class="x">${esc(e.x)}</span>`:""}${e.sub?`<span class="meta">${e.sub}</span>`:""}</span></button>`};
  box.innerHTML=`<div class="cald-h"><h3>${+calDay.slice(5,7)}월 ${+calDay.slice(8)}일 <small>${WD2[new Date(calDay+"T00:00:00").getDay()]}요일${calDay===todayStr()?" · 오늘":""}${isHoliday(calDay)?" · 공휴일":""}</small></h3>
      <span><button type="button" class="mini" id="calNew" title="이 날 보드에 새 메모를 만들어요">＋ 메모</button><button type="button" class="mini" id="calBoard" title="이 날의 메모 보드로 가요">메모 보드</button></span></div>
    ${CAL_CATS.map(([k,l])=>{const L=show.filter(e=>e.c===k);return L.length?`<section><h4 class="cv-${k}"><i></i>${l} <small>${L.length}</small></h4>${L.map(row).join("")}</section>`:""}).join("")||(ready?`<div class="empty">${hid?"":"이 날은 기록이 없어요."}</div>`:"")}
    ${hid?`<p class="meta">숨긴 종류에 ${hid}건이 더 있어요. 달력 위의 단추로 켤 수 있어요.</p>`:""}`;
  box.dataset.day=calDay;box.scrollTop=same?top:0;
  box.querySelectorAll("[data-cve]").forEach(b=>b.onclick=()=>flat[+b.dataset.cve].go());
  $("#calBoard").onclick=()=>sbcGo(calDay);$("#calNew").onclick=()=>newSticky({from:calDay});
}
