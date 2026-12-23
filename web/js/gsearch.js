/* ---------- 통합 검색 (2.45): Ctrl+Shift+F 로 어디서든 여는 팝업 (IntelliJ 의 Find in Files 처럼) ----------
   한 곳에서 내 노트(제목 · 번호 · 본문 · 댓글 · 내 기록) · 레드마인 전체(제목 · 번호) · 메모(포스트잇) · 업무 위키 · 보관함(코드 · 쿼리) · 트러블슈팅을 찾는다.
   왼쪽은 결과 목록, 오른쪽은 고른 항목 미리보기 (찾은 말이 나오는 대목을 형광으로). ↑↓ 고르기 · Enter 열기 · Shift+Enter 새 탭 · Tab 다음 탭 · Esc 닫기.
   레드마인은 서버에 묻는 검색이라 입력할 때마다 찾지 않는다: 레드마인 탭에서 Enter (또는 '레드마인 전체에서 찾기' 줄)로 찾는다. 번호만 치면 바로 찾는다.
   더 많은 조건(팀 태그 · 프로젝트 고르기 · 더 보기)이 필요하면 '목록에서 크게 보기'로 왼쪽 목록의 레드마인 전체 검색 화면을 연다. */
const GS_TABS=[["all","전체"],["note","내 노트"],["rm","레드마인"],["memo","메모"],["wiki","위키"],["vault","보관함"],["trouble","트러블슈팅"]];
const GS_TY={note:"노트",rm:"레드마인",memo:"메모",wiki:"위키",vault:"보관함",trouble:"트러블슈팅"};
const GS_ALL_LIM={note:8,rm:8,memo:5,wiki:5,vault:5,trouble:5};      // 전체 탭에서 종류마다 보여 줄 개수 (나머지는 그 탭에서)
const gs={open:false,tab:"all",q:"",sel:0,list:[],peek:{},peekT:null,numT:null,rm:{q:"",sig:"",items:[],total:0,loading:false,err:"",seq:0,ctl:null}};
const gsQ=()=>gs.q.trim().toLowerCase().replace(/^#(?=\d)/,"");
const gsPlain=h=>String(h||"").replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|h\d|tr|pre)>/gi,"\n").replace(/<[^>]+>/g," ")
  .replace(/&nbsp;/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,"&");
function gsHl(t,q){      // 글자를 안전하게 옮기고 찾은 말만 <mark>
  t=String(t||"");if(!q)return esc(t);
  const lo=t.toLowerCase();let out="",i=0,j;
  while((j=lo.indexOf(q,i))>=0){out+=esc(t.slice(i,j))+"<mark>"+esc(t.slice(j,j+q.length))+"</mark>";i=j+q.length}
  return out+esc(t.slice(i));
}
function gsSnips(fields,q,max=4){      // [[이름, 글]] 에서 찾은 말 앞뒤 대목
  const out=[];if(!q)return out;
  for(const [l,raw] of fields){
    if(out.length>=max)break;
    const t=gsPlain(raw).replace(/\s+/g," "),j=t.toLowerCase().indexOf(q);if(j<0)continue;
    const a=Math.max(0,j-50),b=Math.min(t.length,j+q.length+110);
    out.push({l,h:(a?"…":"")+gsHl(t.slice(a,b),q)+(b<t.length?"…":"")});
  }
  return out;
}
const gsHead=(fields,len=420)=>{for(const [l,raw] of fields){const t=gsPlain(raw).trim();if(t)return {l,h:esc(t.length>len?t.slice(0,len)+"…":t)}}return null};
const gsNoteFields=n=>[["설명",n.description],["요구사항",n.requirement],["처리 내용",n.action],["수정한 코드",n.code_change],["이유",n.reason],
  ...(n._pg||[]).map(p=>["진행 기록",p.text]),...(annBy.get(n.issue_id)||[]).map(a=>["형광펜 메모",a.memo]),...(n.journals||[]).map(j=>[`댓글 · ${(j.user&&j.user.name)||""}`,j.notes])];
const gsTrFields=t=>[["증상",t.symptom],["원인",t.cause],["해결",t.solution],["참고",t.notes]];
const gsVaultFields=x=>[["목적",x.purpose],["코드",x.sql],["위치",(x.code_locs||[]).join("\n")]];

/* 메모 (2.48): 열 때마다 새로 읽는다. 제목이 없으니 첫 줄을 제목처럼 보이고, 첫 줄에 없는 말이면 그 줄을 보인다 */
let gsMemos=[];
const gsMemoLines=s=>(s.text||"").split("\n").map(l=>l.replace(/^\s*(\[[ xX]\]|[-•]|#(?=\s))\s*/,"").trim()).filter(l=>l&&!l.startsWith("```"));
const gsMemoTitle=(s,q)=>{const L=gsMemoLines(s);return (q&&L.find(l=>l.toLowerCase().includes(q)))||L[0]||"(빈 메모)"};
async function gsMemoLoad(){try{await stkFlush();gsMemos=await api("/api/sticky/all")}catch(e){console.warn("메모 검색",e)}}
async function gsMemoGo(s){      // 그 날 보드로 가서 그 포스트잇을 맨 위로 올려 잠깐 표시한다
  sbcGo(s.day);await memoReady;const el=document.querySelector(`#cork .stk[data-id="${s.id}"]`);if(!el){toast("그 메모를 찾지 못했어요 — 지워졌을 수 있어요",3000);return}
  el.style.zIndex=200001;el.classList.add("found");el.scrollIntoView({block:"nearest"});setTimeout(()=>{el.classList.remove("found");el._place&&el._place()},2600);
}

/* ---------- 찾기 ---------- */
function gsFind(kind,q){      // 종류 하나의 결과 (점수 순)
  if(kind==="note"){
    if(!q)return [...all].sort((a,b)=>(b.updated_on||"").localeCompare(a.updated_on||"")).slice(0,15).map(n=>({k:"note",id:n.issue_id,n,recent:true}));
    const byNo=/^\d+$/.test(q)?all.find(n=>String(n.issue_id)===q):null;
    const t=all.filter(n=>n!==byNo&&n._t.includes(q)).sort((a,b)=>(b.updated_on||"").localeCompare(a.updated_on||""));
    const h=all.filter(n=>n!==byNo&&!n._t.includes(q)&&n._h.includes(q)).sort((a,b)=>(b.updated_on||"").localeCompare(a.updated_on||""));
    return [...(byNo?[byNo]:[]),...t,...h].slice(0,80).map(n=>({k:"note",id:n.issue_id,n,body:!n._t.includes(q)}));
  }
  if(kind==="memo"){
    if(!q)return [];
    return gsMemos.filter(s=>s.text.toLowerCase().includes(q)).slice(0,60).map(s=>({k:"memo",id:s.id,s}));
  }
  if(kind==="wiki"){
    if(!q)return [];
    return wikis.filter(w=>(w.title||"").toLowerCase().includes(q)||(!wkShut(w)&&gsPlain(w.body).toLowerCase().includes(q)))
      .sort((a,b)=>((b.title||"").toLowerCase().includes(q)-(a.title||"").toLowerCase().includes(q))||(b.updated_at||"").localeCompare(a.updated_at||"")).slice(0,60)
      .map(w=>({k:"wiki",id:w.id,w,body:!(w.title||"").toLowerCase().includes(q)}));
  }
  if(kind==="vault"){
    if(!q)return [];
    const txt=x=>[x.title,x.purpose,x.sql,(x.tags||[]).join(" "),(x.code_locs||[]).join(" ")].join("\n").toLowerCase();
    return queries.filter(x=>txt(x).includes(q)).sort((a,b)=>((b.title||"").toLowerCase().includes(q)-(a.title||"").toLowerCase().includes(q))).slice(0,60)
      .map(x=>({k:"vault",id:x.id,x,body:!(x.title||"").toLowerCase().includes(q)}));
  }
  if(kind==="trouble"){
    if(!q)return [];
    return troubles.filter(t=>trText(t).includes(q)).sort((a,b)=>((b.title||"").toLowerCase().includes(q)-(a.title||"").toLowerCase().includes(q))).slice(0,60)
      .map(t=>({k:"trouble",id:t.id,t,body:!(t.title||"").toLowerCase().includes(q)}));
  }
  if(kind==="rm"){
    const R=gs.rm,out=[];if(!q)return out;
    if(gsRmStale())out.push({k:"rmgo"});
    else{
      if(R.err)out.push({k:"rmmsg",msg:"검색하지 못했어요: "+R.err});
      else if(!R.items.length&&!R.loading)out.push({k:"rmmsg",msg:`제목에 ‘${R.q}’ 가 들어간 일감이 없어요`});
    }
    if(!gsRmStale())R.items.forEach(i=>out.push({k:"rm",id:i.id,i}));
    if(!gsRmStale()&&R.items.length&&R.items.length<R.total)out.push({k:"rmmore"});
    return out;
  }
  return [];
}
const gsRmSig=()=>[gs.q.trim(),rmS.project||"",rmDays(),rmS.open?1:0].join("|");
const gsRmStale=()=>!!gs.q.trim()&&gs.rm.sig!==gsRmSig();
function gsBuild(){
  const q=gsQ(),L=[];
  if(gs.tab!=="all"){gsFind(gs.tab,q).forEach(x=>L.push(x));return L}
  const kinds=["note","memo","wiki","vault","trouble","rm"];
  for(const k of kinds){
    const r=gsFind(k,q);if(!r.length)continue;
    const real=r.filter(x=>x.k===k).length;
    L.push({hd:true,tab:k,label:k==="note"&&!q?"최근 바뀐 내 노트":GS_TY[k]==="노트"?"내 노트":GS_TY[k],cnt:k==="rm"?(gsRmStale()?"":gs.rm.total):real});
    r.slice(0,GS_ALL_LIM[k]+(k==="rm"?1:0)).filter(x=>x.k!=="rmmore").forEach(x=>L.push(x));
    if(real>GS_ALL_LIM[k])L.push({k:"tabmore",tab:k,n:k==="rm"?gs.rm.total-GS_ALL_LIM[k]:real-GS_ALL_LIM[k]});
  }
  return L;
}
const gsSelectable=x=>x&&!x.hd&&x.k!=="rmmsg";

/* ---------- 그리기 ---------- */
function gsRow(x,i){
  const on=i===gs.sel?" on":"",q=gsQ();
  if(x.hd)return `<div class="gs-hd" data-gtab="${x.tab}" title="${esc(x.label)} 탭에서 모두 보기">${esc(x.label)}${x.cnt!==""?`<small>${x.cnt}</small>`:""}</div>`;
  const it=(ty,t,s,cls="")=>`<div class="gs-it${on}${cls}" data-gi="${i}" role="option" aria-selected="${!!on}"><span class="gs-ty">${ty}</span><span class="gs-t">${t}</span>${s?`<span class="gs-s">${s}</span>`:""}</div>`;
  if(x.k==="note"){const n=x.n;return it(`#${n.issue_id}`,gsHl(n.subject,q),`${esc(stOf(n))}${x.body?' · <span class="gs-b">내용</span>':""}`)}
  if(x.k==="rm"){const i2=x.i,have=all.some(n=>n.issue_id===i2.id);return it(`#${i2.id}`,gsHl(i2.subject,q),`${esc(i2.status||"")}${have?' · <span class="gs-b">내 노트</span>':""}`)}
  if(x.k==="memo")return it(x.s.kind==="todo"?"할 일":"메모",gsHl(gsMemoTitle(x.s,q),q),esc(x.s.day));
  if(x.k==="wiki"){const tr=wkTrail(x.id).slice(0,-1).map(y=>y.title).join(" › ");return it("위키",gsHl(x.w.title,q),`${esc(tr||"최상위")}${x.body?' · <span class="gs-b">내용</span>':""}`)}
  if(x.k==="vault")return it(qvIsQuery(x.x)?"쿼리":"코드",gsHl(x.x.title||"(제목 없음)",q),x.body?'<span class="gs-b">내용</span>':"");
  if(x.k==="trouble")return it("트러블",gsHl(x.t.title,q),`${esc(x.t.status||"")}${x.body?' · <span class="gs-b">내용</span>':""}`);
  if(x.k==="rmgo")return it("🔎",`레드마인 전체에서 ‘${esc(gs.q.trim())}’ 찾기`,"Enter"," gs-act");
  if(x.k==="rmmore")return it("…",`더 보기 (${gs.rm.total-gs.rm.items.length}건 남음)`,""," gs-act");
  if(x.k==="tabmore")return it("…",`${GS_TY[x.tab]==="노트"?"내 노트":GS_TY[x.tab]} ${x.n}건 더 보기`,""," gs-act");
  if(x.k==="rmmsg")return `<div class="gs-msg">${esc(x.msg)}</div>`;
  return "";
}
function gsCounts(){      // 탭 옆 숫자 (레드마인은 찾은 뒤에만)
  const q=gsQ(),c={};
  if(!q)return c;
  ["note","memo","wiki","vault","trouble"].forEach(k=>c[k]=gsFind(k,q).length);
  c.rm=gsRmStale()?"":gs.rm.loading?"…":gs.rm.total;
  c.all="";
  return c;
}
function gsDraw(){
  const box=$("#gs");if(!box)return;
  gs.list=gsBuild();
  if(!gsSelectable(gs.list[gs.sel])){const i=gs.list.findIndex(gsSelectable);gs.sel=i<0?0:i}
  const c=gsCounts();
  box.querySelector(".gs-tabs").innerHTML=GS_TABS.map(([k,l])=>`<button type="button" role="tab" data-gtab="${k}" class="${gs.tab===k?"on":""}" aria-selected="${gs.tab===k}">${l}${c[k]!==undefined&&c[k]!==""?`<small>${c[k]}</small>`:""}</button>`).join("");
  gsFilters();
  const L=box.querySelector(".gs-list");
  L.innerHTML=gs.list.map(gsRow).join("")||`<div class="gs-msg">${gsQ()?"찾는 게 없어요":"찾을 말을 적어요 · 일감 제목 · 번호 · 본문 · 댓글 · 메모 · 위키 · 보관함 · 트러블슈팅"}</div>`;
  const on=L.querySelector(".gs-it.on");if(on)on.scrollIntoView({block:"nearest"});
  gsPreview();
  gsFoot();
}
function gsFilters(){      // 레드마인 탭에서만: 프로젝트 · 기간 · 완료 빼기 · 크게 보기 (왼쪽 목록의 레드마인 전체 검색과 같은 설정을 쓴다)
  const f=$("#gs .gs-fil");if(!f)return;
  if(gs.tab!=="rm"){f.hidden=true;f.innerHTML="";return}
  if(!rmS._init){rmS._init=1;rmS.project=String(ui.rmProject||"")}
  if(!rmS.projects){rmS.projects=[];api("/api/rm/projects").then(l=>{rmS.projects=l;if(gs.open)gsDraw()}).catch(()=>{})}
  const favs=rmFavs().map(String),act=String(rmS.project||""),byId=new Map((rmS.projects||[]).map(p=>[String(p.id),p]));
  const ids=[...favs];if(act&&!ids.includes(act))ids.push(act);
  f.hidden=false;
  f.innerHTML=`<select id="gsProj" title="프로젝트 (자주 쓰는 프로젝트는 '목록에서 크게 보기'의 ＋ 로 고쳐요)"><option value="">모든 프로젝트</option>${ids.map(id=>{const p=byId.get(id);return p?`<option value="${esc(id)}" ${act===id?"selected":""}>${esc(projShort(p.name))}</option>`:""}).join("")}</select>
    <div class="seg" title="최근 이 기간 안에 바뀐 일감만 찾아요. 짧을수록 빨라요">${RMPER.map(([k,l])=>`<button type="button" data-gper="${k}" class="${rmDays()===k?"on":""}">${l}</button>`).join("")}</div>
    <label class="meta"><input type="checkbox" id="gsOpen" ${rmS.open?"checked":""}> 완료 빼기</label><span class="sp"></span>
    <button type="button" id="gsBig" title="왼쪽 목록에서 레드마인 전체 검색을 크게 열어요 (팀 태그 · 프로젝트 고르기 · 내용 펼쳐 읽기)">목록에서 크게 보기</button>`;
  const re=()=>{gsDraw();$("#gsQ").focus()};
  f.querySelector("#gsProj").onchange=e=>{rmS.project=e.target.value;ui.rmProject=rmS.project;saveUI();rmFilSig="";re()};
  f.querySelectorAll("[data-gper]").forEach(b=>b.onclick=()=>{ui.rmDays=b.dataset.gper;saveUI();rmFilSig="";re()});
  f.querySelector("#gsOpen").onchange=e=>{rmS.open=e.target.checked;rmFilSig="";re()};
  f.querySelector("#gsBig").onclick=gsBig;
}
function gsFoot(){
  const x=gs.list[gs.sel],f=$("#gs .gs-foot");if(!f)return;
  const act=!x?"":x.k==="note"?"Enter 열기 · Shift+Enter 새 탭":x.k==="rm"?(all.some(n=>n.issue_id===x.id)?"Enter 열기":"Enter 노트에 추가하고 열기"):x.k==="rmgo"?"Enter 레드마인에서 찾기":x.k==="vault"?"Enter 코드 보기":"Enter 열기";
  f.innerHTML=`<span>↑↓ 고르기</span>${act?`<span>${act}</span>`:""}<span>Tab 다음 탭</span><span>Esc 닫기</span>${gs.tab==="rm"&&gsRmStale()?'<span class="gs-hint">레드마인은 Enter 로 찾아요</span>':""}`;
}
function gsPreview(){
  const P=$("#gs .gs-prev");if(!P)return;
  const x=gs.list[gs.sel],q=gsQ();
  if(!gsSelectable(x)){P.innerHTML=`<div class="gs-pempty">고른 항목의 내용이 여기 보여요</div>`;return}
  const snipH=l=>l.map(s=>`<div class="gs-sn"><b>${esc(s.l)}</b><div>${s.h}</div></div>`).join("");
  const btn=(a,l,p)=>`<button type="button" data-gact="${a}"${p?' class="primary"':""}>${l}</button>`;
  let h="";
  if(x.k==="note"){
    const n=x.n,sn=gsSnips(gsNoteFields(n),q),hd=sn.length?null:gsHead(gsNoteFields(n)),c=catOf(n);
    h=`<div class="gs-pt">${title(n.subject)}</div><div class="gs-pm">#${n.issue_id}${c!=="기타"?` · ${c}`:""} · ${esc(stOf(n))} · ${esc(n.project||"")}${(n.roles||"").trim()?` · ${esc(rolesOf(n).filter(Boolean).join(", "))}`:""} · ${esc(lDay(n.updated_on))} 수정</div>
      <div class="gs-pa">${btn("open","열기",1)}${btn("tab","새 탭에서")}${cfg.url?btn("web","레드마인에서 ↗"):""}</div>
      ${sn.length?snipH(sn):hd?snipH([hd]):`<div class="gs-pempty">본문이 없어요</div>`}`;
  }else if(x.k==="rm"){
    const i=x.i,have=all.some(n=>n.issue_id===i.id),p=gs.peek[i.id];
    let body=`<div class="gs-pempty">내용을 불러오는 중…</div>`;
    if(p&&p.err)body=`<div class="gs-pempty">읽지 못했어요: ${esc(p.err)}</div>`;
    else if(p&&p.data){const d=p.data;body=`<div class="gs-pm">${esc(d.author)} 작성${d.assigned?` · 담당 ${esc(d.assigned)}`:""}</div><div class="gs-rich">${richHtml(d.desc_raw)||'<span class="meta">(본문 없음)</span>'}</div>
      <div class="gs-pm">${d.journal_total?`댓글 ${d.journal_total}개 중 최근 ${d.journals.length}개`:"댓글 없음"}</div>${d.journals.map(j=>`<div class="gs-cm"><div class="gs-pm">${esc(j.user.name)} · ${dTime(j.created_on)}</div>${cmBody(j)}</div>`).join("")}`}
    h=`<div class="gs-pt">${title(i.subject)}</div><div class="gs-pm">#${i.id} · ${esc(i.project||"")} · ${esc(i.status||"")}${i.assigned?` · 담당 ${esc(i.assigned)}`:""} · ${esc(lDay(i.updated_on))} 수정</div>
      <div class="gs-pa">${have?btn("open","열기",1)+'<span class="meta">이미 내 노트에 있어요</span>':btn("add","＋ 노트에 추가",1)}${cfg.url?btn("web","레드마인에서 ↗"):""}</div>${body}`;
    gsPeek(i.id);
  }else if(x.k==="memo"){
    const s=x.s,ck=tdChecks(s.text);
    h=`<div class="gs-pt">${esc(gsMemoTitle(s))}</div><div class="gs-pm">${s.kind==="todo"?"할 일 포스트잇":"메모"} · ${esc(dayLabel(s.day))}${s.until?` ~ ${esc(s.until)}`:""}${ck.length?` · ${ck.filter(c=>c.done).length}/${ck.length} 완료`:""}${(s.imgs||[]).length?` · 사진 ${s.imgs.length}장`:""}</div>
      <div class="gs-pa">${btn("open","보드에서 열기",1)}</div><div class="gs-sn"><div>${gsHl(s.text.replace(/^(\s*)\[ \] ?/gm,"$1☐ ").replace(/^(\s*)\[[xX]\] ?/gm,"$1☑ "),q)}</div></div>`;
  }else if(x.k==="wiki"){
    const w=x.w,shut=wkShut(w),f=[["본문",w.body]],sn=shut?[]:gsSnips(f,q),hd=shut||sn.length?null:gsHead(f,700);
    h=`<div class="gs-pt">${esc(w.title)}</div><div class="gs-pm">업무 위키 · ${esc(wkTrail(w.id).slice(0,-1).map(y=>y.title).join(" › ")||"최상위")}${w.updated_at?` · ${esc(lDay(w.updated_at))} 수정`:""}</div>
      <div class="gs-pa">${btn("open","위키에서 열기",1)}</div>${shut?`<div class="gs-pempty">잠긴 주제예요. 위키에서 암호를 넣어 열면 내용까지 찾아요</div>`:sn.length?snipH(sn):hd?snipH([hd]):`<div class="gs-pempty">본문이 없어요</div>`}`;
  }else if(x.k==="vault"){
    const v=x.x,sn=gsSnips(gsVaultFields(v),q,3);
    h=`<div class="gs-pt">${esc(v.title||"(제목 없음)")}</div><div class="gs-pm">보관함 · ${qvIsQuery(v)?"쿼리":"코드"}${(v.tags||[]).length?` · ${esc(v.tags.join(", "))}`:""}</div>
      <div class="gs-pa">${btn("open","코드 보기",1)}</div>${(v.purpose||"").trim()?`<div class="gs-sn"><b>목적</b><div>${gsHl(v.purpose,q)}</div></div>`:""}
      <pre class="cf-pre gs-code">${hlHtml(String(v.sql||"").split("\n").slice(0,40).join("\n"),qvLangOf(v))}</pre>${sn.filter(s=>s.l==="위치").length?snipH(sn.filter(s=>s.l==="위치")):""}`;
  }else if(x.k==="trouble"){
    const t=x.t,sn=gsSnips(gsTrFields(t),q),hd=sn.length?null:gsHead(gsTrFields(t));
    h=`<div class="gs-pt">${esc(t.title)}</div><div class="gs-pm">트러블슈팅 · ${esc(t.status||"")}${(t.tags||[]).length?` · ${esc(t.tags.join(", "))}`:""}</div>
      <div class="gs-pa">${btn("open","열기",1)}</div>${sn.length?snipH(sn):hd?snipH([hd]):`<div class="gs-pempty">내용이 없어요</div>`}`;
  }else if(x.k==="rmgo"){
    h=`<div class="gs-pt">레드마인 전체 검색</div><div class="gs-sn"><div>레드마인 서버에서 <b>제목 · 번호</b>로 찾아요 (최근 ${rmDays()==="0"?"전체 기간":RMPER.find(r=>r[0]===rmDays())?.[1]||""}${rmS.open?" · 완료 빼고":""}).<br>본문 · 댓글은 레드마인 API 가 지원하지 않아서 웹 검색으로 넘겨요.</div></div>
      <div class="gs-pa">${btn("rmgo","찾기 (Enter)",1)}${cfg.url?btn("rmweb","레드마인 웹에서 내용까지 ↗"):""}</div>`;
  }else if(x.k==="rmmore"||x.k==="tabmore"){
    h=`<div class="gs-pempty">Enter 를 누르거나 줄을 두 번 누르면 ${x.k==="rmmore"?"더 받아 와요":"그 탭으로 가요"}</div>`;
  }
  P.innerHTML=h;
  P.querySelectorAll("[data-gact]").forEach(b=>b.onclick=()=>gsDo(x,b.dataset.gact));
}
function gsPeek(id){      // 레드마인 일감 미리보기: 고르고 잠깐 머물면 읽어 온다 (읽기만)
  const p=gs.peek[id];if(p&&(p.data||p.loading||p.err))return;
  clearTimeout(gs.peekT);
  gs.peekT=setTimeout(async()=>{
    const cur2=gs.list[gs.sel];if(!gs.open||!cur2||cur2.k!=="rm"||cur2.id!==id)return;
    const o=gs.peek[id]={loading:true};
    try{o.data=await api(`/api/rm/peek?id=${id}`)}catch(e){o.err=e.message}
    o.loading=false;const now=gs.list[gs.sel];if(gs.open&&now&&now.k==="rm"&&now.id===id)gsPreview();
  },220);
}

/* ---------- 레드마인 검색 ---------- */
async function gsRmRun(more){
  const q=gs.q.trim();if(!q)return;
  const R=gs.rm;if(R.ctl){R.ctl.abort();R.ctl=null}
  const my=++R.seq,ctl=R.ctl=new AbortController();
  R.loading=true;R.err="";R.sig=gsRmSig();if(!more){R.items=[];R.total=0;R.q=q}gsDraw();
  try{
    const r=await api(`/api/rm/search?q=${encodeURIComponent(q)}&project=${encodeURIComponent(rmS.project||"")}&open=${rmS.open?1:0}&days=${rmDays()}&offset=${more?R.items.length:0}`,{signal:ctl.signal});
    if(my!==R.seq)return;
    R.q=q;R.total=r.total;R.items=more?R.items.concat(r.issues):r.issues;
  }catch(e){if(my!==R.seq||e.name==="AbortError")return;R.err=e.message}
  R.ctl=null;R.loading=false;if(gs.open)gsDraw();
}
function gsBig(){      // 왼쪽 목록의 레드마인 전체 검색으로 (더 많은 조건)
  const q=gs.q.trim();gsClose();
  rmOn=true;$("#q").value=q;rmFilSig="";
  if(nav!=="today"&&nav!=="history"){nav="history";view="note"}
  renderAll();if(q)rmRun(false);$("#q").focus();
}

/* ---------- 고르기 · 열기 ---------- */
async function gsDo(x,a){
  if(!x)return;
  if(x.hd||x.k==="tabmore"){gsSetTab(x.tab);return}
  if(x.k==="rmgo"||a==="rmgo"){gsRmRun(false);return}
  if(x.k==="rmmore"){gsRmRun(true);return}
  if(a==="rmweb"){openExternal(`${cfg.url}/search?q=${encodeURIComponent(gs.q.trim())}&issues=1`);return}
  if(a==="web"){openExternal(`${cfg.url}/issues/${x.id}`);return}
  if(x.k==="note"){gsClose();openNote(x.id,a==="tab"?{bg:true}:{});return}
  if(x.k==="rm"){
    if(all.some(n=>n.issue_id===x.id)){gsClose();openNote(x.id);return}
    const b=$('#gs [data-gact="add"]');if(b){b.disabled=true;b.textContent="추가하는 중…"}
    try{const r=await post("/api/fetch",{ids:[x.id],role:"추가됨"});await loadAll();
      if(r.got.includes(x.id)){gsClose();toast(`#${x.id} 을(를) 노트에 추가했어요 ✓`,2500);openNote(x.id)}
      else{toast(`#${x.id} 를 가져오지 못했어요: ${(r.failed[0]||{}).reason||"알 수 없음"}`,6000);if(gs.open)gsDraw()}}
    catch(e){toast("추가하지 못했어요: "+e.message,6000);if(gs.open)gsDraw()}
    return}
  if(x.k==="memo"){gsClose();gsMemoGo(x.s);return}
  if(x.k==="wiki"){gsClose();openWiki(x.id);return}
  if(x.k==="vault"){gsClose();qvPopup(x.id);return}
  if(x.k==="trouble"){gsClose();openTrouble(x.id);return}
}
function gsSetTab(t){gs.tab=t;gs.sel=0;gsDraw();$("#gsQ").focus()}
function gsMove(d){
  const L=gs.list;if(!L.some(gsSelectable))return;
  let i=gs.sel;for(let k=0;k<L.length;k++){i=(i+d+L.length)%L.length;if(gsSelectable(L[i]))break}
  gs.sel=i;
  const box=$("#gs .gs-list");box.querySelectorAll(".gs-it").forEach(e=>{const on=+e.dataset.gi===i;e.classList.toggle("on",on);e.setAttribute("aria-selected",on)});
  const on=box.querySelector(".gs-it.on");if(on)on.scrollIntoView({block:"nearest"});
  gsPreview();gsFoot();
}
function gsKey(e){
  if(e.isComposing||e.keyCode===229)return;
  if(["Escape","ArrowDown","ArrowUp","PageDown","PageUp","Tab","Enter"].includes(e.key))e.stopPropagation();      // 팝업이 쓰는 키는 뒤쪽 화면 단축키로 넘기지 않는다
  if(e.key==="Escape"){e.preventDefault();gsClose();return}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();gsMove(e.key==="ArrowDown"?1:-1);return}
  if(e.key==="PageDown"||e.key==="PageUp"){e.preventDefault();for(let k=0;k<8;k++)gsMove(e.key==="PageDown"?1:-1);return}
  if(e.key==="Tab"){e.preventDefault();const i=GS_TABS.findIndex(t=>t[0]===gs.tab);gsSetTab(GS_TABS[(i+(e.shiftKey?-1:1)+GS_TABS.length)%GS_TABS.length][0]);return}
  if(e.key==="Enter"){
    e.preventDefault();
    if(gs.tab==="rm"&&gsRmStale()){gsRmRun(false);return}       // 레드마인 탭: Enter = 지금 조건으로 찾기
    const x=gs.list[gs.sel];
    if(!gsSelectable(x)){if(gsRmStale())gsRmRun(false);return}  // 내 쪽에서 찾은 게 없으면 레드마인에서
    gsDo(x,e.shiftKey?"tab":"");
  }
}
function gsOpen(pre){
  if(!$("#gs")){
    const d=document.createElement("div");d.id="gs";d.className="gs-back";
    d.innerHTML=`<div class="gs-box" role="dialog" aria-modal="true" aria-label="통합 검색">
      <div class="gs-top"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
        <input id="gsQ" placeholder="통합 검색 — 일감 제목 · 번호 · 본문 · 댓글 · 메모 · 위키 · 보관함 · 트러블슈팅" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="gsList">
        <kbd class="gs-kbd">Ctrl+Shift+F</kbd><button type="button" class="icon gs-x" title="닫기 (Esc)" aria-label="닫기">✕</button></div>
      <div class="gs-tabs" role="tablist"></div><div class="gs-fil" hidden></div>
      <div class="gs-main"><div class="gs-list" id="gsList" role="listbox"></div><div class="gs-prev"></div></div>
      <div class="gs-foot"></div></div>`;
    document.body.appendChild(d);
    d.onmousedown=e=>{if(e.target===d){e.preventDefault();gsClose()}};      // 바깥(어두운 곳)을 누르면 닫기
    d.querySelector(".gs-x").onclick=gsClose;
    const inp=d.querySelector("#gsQ");
    inp.oninput=()=>{gs.q=inp.value;gs.sel=0;gsDraw();
      clearTimeout(gs.numT);if(/^#?\d{2,8}$/.test(gs.q.trim()))gs.numT=setTimeout(()=>{if(gs.open&&gsRmStale()&&/^#?\d{2,8}$/.test(gs.q.trim()))gsRmRun(false)},350)};     // 번호만 치면 레드마인에서도 바로 (가볍다)
    inp.onkeydown=gsKey;
    d.querySelector(".gs-tabs").onclick=e=>{const b=e.target.closest("[data-gtab]");if(b)gsSetTab(b.dataset.gtab)};
    const L=d.querySelector(".gs-list");
    L.onclick=e=>{const h=e.target.closest(".gs-hd");if(h){gsSetTab(h.dataset.gtab);return}
      const r=e.target.closest("[data-gi]");if(!r)return;const i=+r.dataset.gi;
      if(i===gs.sel&&e.detail>1)return;gs.sel=i;gsMove(0);
      const x=gs.list[i];if(x&&(x.k==="rmgo"||x.k==="rmmore"||x.k==="tabmore"))gsDo(x);$("#gsQ").focus()};
    L.ondblclick=e=>{const r=e.target.closest("[data-gi]");if(r)gsDo(gs.list[+r.dataset.gi])};
    L.onmousedown=e=>{if(e.target.closest("[data-gi],.gs-hd"))e.preventDefault()};      // 눌러도 입력칸 포커스를 잃지 않게
  }
  gs.open=true;$("#gs").classList.add("show");
  const inp=$("#gsQ");
  if(pre!=null&&pre!==""){gs.q=pre;inp.value=pre;gs.sel=0}else inp.value=gs.q;
  document.querySelectorAll(".popmenu").forEach(m=>m.remove());
  Promise.all([wkLoad(),qvLoad(),trLoad(),gsMemoLoad()]).then(()=>{if(gs.open)gsDraw()});      // 위키 · 보관함 · 트러블슈팅은 처음 한 번, 메모는 열 때마다 읽는다
  gsDraw();inp.focus();inp.select();
}
function gsClose(){
  const d=$("#gs");if(d)d.classList.remove("show");
  gs.open=false;clearTimeout(gs.peekT);clearTimeout(gs.numT);
}
const gsSelText=()=>{const t=String(ctxSel()||"").trim();return t&&t.length<=60&&!t.includes("\n")?t:""};
addEventListener("keydown",e=>{      // Ctrl+Shift+F: 어디서든 (설정의 단축키 지정 중에는 빼고)
  if(e.repeat||(typeof ctxRec!=="undefined"&&ctxRec))return;
  if(!((e.ctrlKey||e.metaKey)&&e.shiftKey&&!e.altKey&&e.code==="KeyF"))return;
  e.preventDefault();e.stopPropagation();
  if(gs.open){const sel=gsSelText();if(sel){$("#gsQ").value=gs.q=sel;gs.sel=0;gsDraw()}$("#gsQ").focus();$("#gsQ").select();return}
  gsOpen(gsSelText());
},true);
if($("#gsBtn"))$("#gsBtn").onclick=()=>gsOpen($("#q").value.trim());      // 왼쪽 검색창 옆 '통합': 적어 둔 말 그대로 연다
