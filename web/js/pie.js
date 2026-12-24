/* ---------- 바로가기 패널 (2.52): 마우스 휠 버튼을 누르고 있는 동안 그 자리에 둥글게 뜬다 ----------
   휠 버튼을 누르면 열리고, 칸 위에서 떼면 그 칸을 실행한다. 가운데(닫기)나 바깥에서 떼면 아무것도 하지 않고 닫힌다.
   단축키(기본 Alt+Q)로 열면 떠 있고, 누르기 · 숫자 1~8 · 방향키+Enter 로 고른다. Esc 는 언제나 닫기.
   칸은 2~8개 (ui.pie=[{t:"nav"|"act"|"note", k, l}], l 은 직접 지은 이름). 휠 클릭이 원래 하던 일(새 탭 · 탭 닫기 · 자동 스크롤)은 자리마다 고르고(ui.pieKeep),
   Ctrl · Shift · Alt 를 누른 채 휠 클릭하면 언제나 원래 동작이다. */
const PIE_MIN=2,PIE_MAX=8,PIE_IN=54,PIE_OUT=164,PIE_R=112,PIE_MOVE=10;
const PIE_DEF=[{t:"nav",k:"today"},{t:"act",k:"gsearch"},{t:"nav",k:"todo"},{t:"act",k:"quitNow"},{t:"nav",k:"memo"},{t:"act",k:"reload"}];
const PIE_ZONES=[["tab","위쪽 탭","탭 닫기",".ntab"],["nav","왼쪽 메뉴","새 탭으로 열기","#nav [data-nav]"],["note","노트 목록 · 노트 링크","새 탭으로 열기",".nrow,.ls-row,[data-open]"],["link","바깥 링크","새 창으로 열기","a[href]"],["blank","그 밖의 모든 곳","자동 스크롤",""]];
const pieKeeps=z=>(ui.pieKeep||[]).includes(z);
const pieZone=t=>{const e=t&&t.closest?t:t&&t.parentElement;return (PIE_ZONES.find(([,,,s])=>s&&e&&e.closest(s))||PIE_ZONES[PIE_ZONES.length-1])[0]};
const pieOk=x=>!!x&&(x.t==="nav"?APP_SCREENS.some(([k])=>k===x.k):x.t==="act"?!!appAct(x.k):x.t==="note"&&+x.k>0);
function pieList(){const l=Array.isArray(ui.pie)?ui.pie.filter(pieOk).slice(0,PIE_MAX):[];return l.length>=PIE_MIN?l:PIE_DEF.map(x=>({...x}))}
const pieNote=x=>all.find(n=>n.issue_id===+x.k);
const pieBase=x=>x.t==="nav"?APP_SCREENS.find(([k])=>k===x.k)[1]:x.t==="act"?appAct(x.k)[1]:(n=>n?`#${x.k} ${n.subject}`:`#${x.k}`)(pieNote(x));
const pieLabel=x=>x.l||(x.t==="act"&&x.k==="quit"?"프로그램 종료":x.t==="act"&&x.k==="dict"?"주제 사전":pieBase(x));
const pieIcon=x=>x.t==="nav"?NAVICON[x.k]:x.t==="act"?actIc(appAct(x.k)[2]):actIc('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>');

/* 둥근 단추를 고리 모양으로 놓는다. 0번이 맨 위, 시계 방향. 고르는 범위는 단추를 가운데에 둔 부채꼴이라 대충 그쪽으로 옮겨도 된다(pieAt) */
const pieShort=x=>x.l||(x.t==="note"?`#${x.k}`:x.t==="act"&&PIE_SHORT[x.k]||pieLabel(x).replace("보관함 · ",""));      // 단추 안의 짧은 이름 (전체 이름은 가운데에)
const PIE_SHORT={quitNow:"바로 닫기",quit:"종료",sync:"가져오기",downloads:"다운로드",memoTodo:"새 할 일",tabClose:"탭 닫기",pins:"고정 메모"};
function pieHtml(list){
  const n=list.length,step=2*Math.PI/n,C=PIE_OUT+8;
  return `<div class="pie-bg"></div>`
    +list.map((x,i)=>`<div class="pie-it" role="menuitem" data-pi="${i}" aria-label="${esc(pieLabel(x))}" style="--x:${(PIE_R*Math.sin(i*step)).toFixed(1)}px;--y:${(-PIE_R*Math.cos(i*step)).toFixed(1)}px;--d:${i*16}ms"><div class="pie-o">${pieIcon(x)}<span>${esc(pieShort(x))}</span></div></div>`).join("")
    +`<div class="pie-dir"></div><div class="pie-c"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg><span></span></div>`;
}
const pie={el:null,list:[],hold:false,sel:-1,deg:0,cx:0,cy:0,x0:0,y0:0,moved:false,eat:false};
function pieShow(x,y,hold){
  pieClose();document.querySelectorAll("#pie").forEach(x=>x.remove());
  pie.list=pieList();Object.assign(pie,{hold,sel:-1,x0:x,y0:y,moved:!hold});
  const R=PIE_OUT+12,fit=(v,max)=>max<R*2?max/2:Math.max(R,Math.min(max-R,v));
  pie.cx=fit(x,innerWidth);pie.cy=fit(y,innerHeight);      // 창 가장자리에서는 잘리지 않게 안쪽으로
  const el=pie.el=document.createElement("div");el.id="pie";el.setAttribute("role","menu");el.setAttribute("aria-label","바로가기 패널");
  el.innerHTML=`<div class="pie-r" style="left:${pie.cx-PIE_OUT-8}px;top:${pie.cy-PIE_OUT-8}px">${pieHtml(pie.list)}</div>`;
  document.body.appendChild(el);pieMark(-1);
}
function pieClose(){const el=pie.el;pie.el=null;pie.sel=-1;if(el){el.classList.add("out");setTimeout(()=>el.remove(),130)}}      // 가운데로 모이며 사라진다
function pieAt(x,y){      // 그 자리의 칸 번호. 가운데와 바깥은 -1
  const dx=x-pie.cx,dy=y-pie.cy,r=Math.hypot(dx,dy);if(r<PIE_IN||r>PIE_OUT)return -1;
  const n=pie.list.length,s=2*Math.PI/n;return Math.floor(((Math.atan2(dx,-dy)+s/2+2*Math.PI)%(2*Math.PI))/s)%n;
}
function pieMark(i){
  pie.sel=i;const el=pie.el;if(!el)return;
  el.querySelectorAll("[data-pi]").forEach((w,j)=>w.classList.toggle("on",j===i));
  const c=el.querySelector(".pie-c"),r=el.querySelector(".pie-dir");c.classList.toggle("has",i>=0);r.classList.toggle("has",i>=0);
  c.querySelector("span").textContent=i>=0?pieLabel(pie.list[i]):"";
  if(i>=0){const to=i*360/pie.list.length;pie.deg+=((to-pie.deg)%360+540)%360-180;r.style.setProperty("--a",pie.deg+"deg")}      // 가운데 고리의 표시가 가까운 쪽으로 돌아간다
}
function pieMove(x,y){
  if(!pie.moved&&Math.hypot(x-pie.x0,y-pie.y0)<PIE_MOVE)return;      // 가장자리에서 열면 처음부터 칸 위일 수 있다: 움직이기 전에는 고르지 않는다
  pie.moved=true;const i=pieAt(x,y);if(i!==pie.sel)pieMark(i);
}
function piePick(i){      // 고른 칸을 잠깐 반짝인 뒤 실행한다
  const x=pie.list[i],el=pie.el;if(!x||!el)return;
  pie.el=null;pie.sel=-1;el.classList.add("go");setTimeout(()=>el.remove(),240);
  setTimeout(()=>Promise.resolve(pieRun(x)).catch(e=>toast("실행하지 못했어요: "+e.message,4000)),110);
}
async function pieRun(x){
  if(x.t!=="act"||!["reload","quit","quitNow"].includes(x.k)){      // 화면을 옮기거나 다른 창을 열기 전에 떠 있던 창을 닫는다
    if(gs.open)gsClose();lbClose();tvClose();pinsClose();
  }
  if(x.t==="act")return appAct(x.k)[3]();
  if(x.t==="nav"){setNav(x.k);toTop();return}
  const id=+x.k;if(pieNote(x)){openNote(id);return}
  if(!await askC(`#${id} 노트가 이 PC에 없어요. 레드마인에서 열까요?`,{ok:"레드마인에서 열기"}))return;
  openExternal(`${cfg.url}/issues/${id}`);
}
function pieOpenKey(){if(pie.el){pieClose();return}const p=ctxLastPt||[innerWidth/2,innerHeight/2];pieShow(p[0],p[1],false)}

/* 휠 버튼: 창의 '캡처' 단계에서 먼저 받아, 그 자리의 원래 동작(새 탭 · 탭 닫기 · 자동 스크롤)이 같이 일어나지 않게 한다 */
const pieStop=e=>{e.preventDefault();e.stopImmediatePropagation()};
const pieMine=e=>e.button===1&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&!e.metaKey&&!appBusy()&&!(typeof ctxRec!=="undefined"&&ctxRec)&&!pieKeeps(pieZone(e.target));
addEventListener("pointerdown",e=>{if(pie.el||(e.pointerType==="mouse"&&pieMine(e)))e.stopImmediatePropagation()},true);      // 바깥을 누르면 닫히는 창(댓글 팝업 등)이 닫히지 않게
addEventListener("mousedown",e=>{
  pie.eat=false;
  if(pie.el){      // 이미 떠 있을 때(단축키로 연 것, 또는 휠을 누른 채 다른 단추)
    pieStop(e);pie.eat=true;
    if(pie.hold||e.button!==0){pieClose();return}
    const i=pieAt(e.clientX,e.clientY);i>=0?piePick(i):pieClose();return;
  }
  if(!pieMine(e))return;
  pieStop(e);pie.eat=true;document.querySelectorAll(".popmenu").forEach(m=>m.remove());pieShow(e.clientX,e.clientY,true);
},true);
addEventListener("mousemove",e=>{
  if(!pie.el)return;
  if(pie.hold&&!(e.buttons&4)){pieClose();return}      // 창 밖에서 떼어 놓친 경우: 실행하지 않고 닫는다
  pieMove(e.clientX,e.clientY);
},true);
addEventListener("mouseup",e=>{
  if(pie.eat)pieStop(e);
  if(!pie.el||!pie.hold||e.button!==1)return;
  pieMove(e.clientX,e.clientY);pie.sel>=0?piePick(pie.sel):pieClose();
},true);
["click","auxclick","contextmenu"].forEach(t=>addEventListener(t,e=>{if(pie.eat&&e.detail!==0||pie.el)pieStop(e)},true));      // 떼면서 따라오는 클릭은 버린다 (키보드로 누른 클릭은 detail 0)
addEventListener("wheel",e=>{if(pie.el)pieStop(e)},{capture:true,passive:false});
addEventListener("blur",pieClose);addEventListener("resize",pieClose);
addEventListener("keydown",e=>{
  if(!pie.el)return;
  if(["Control","Shift","Alt","Meta"].includes(e.key))return;
  pieStop(e);if(e.repeat&&!e.key.startsWith("Arrow"))return;
  if(e.key==="Escape"||keyHit("pie",e)){pieClose();return}
  const d=/^(?:Digit|Numpad)([1-8])$/.exec(e.code||""),n=pie.list.length;
  if(d){if(+d[1]<=n)piePick(+d[1]-1);return}
  if(pie.hold)return;
  if(e.key==="ArrowRight"||e.key==="ArrowDown")pieMark((pie.sel+1)%n);
  else if(e.key==="ArrowLeft"||e.key==="ArrowUp")pieMark((pie.sel<0?n:pie.sel)-1);
  else if((e.key==="Enter"||e.key===" ")&&pie.sel>=0)piePick(pie.sel);
},true);

/* ---------- 설정 → 바로가기 패널 ---------- */
const pieSetHtml=()=>`<div class="pie-set"><div class="pie-ed">
    <div id="pieRows" class="pie-rows"></div>
    <div class="row pie-add"><select id="pieAdd" aria-label="패널에 추가할 화면 · 기능"><option value="">＋ 화면 · 기능 추가</option><optgroup label="화면">${APP_SCREENS.map(([k,l])=>`<option value="nav:${k}">${l}</option>`).join("")}</optgroup><optgroup label="기능">${APP_ACTS.map(([k,l])=>`<option value="act:${k}">${l}</option>`).join("")}</optgroup></select>
      <input type="search" id="pieQ" placeholder="＋ 노트 추가: 일감 번호 · 제목" aria-label="패널에 추가할 노트 찾기" autocomplete="off"></div>
    <div id="pieHits" class="pie-hits"></div>
    <div class="row"><button type="button" class="mini" id="pieReset">기본 구성으로</button><span class="meta" id="pieN"></span></div>
  </div><div class="pie-prev" id="piePrev" aria-hidden="true"></div></div>
  <h5 class="pie-h5">여는 방법</h5><div id="pieKeyRow" class="hk-list"></div>
  <div class="srow"><span class="sl">휠 클릭</span><div class="sc pie-zones">${PIE_ZONES.map(([z,l,old])=>`<label><span>${l}</span><select data-pz="${z}"><option value="">바로가기 패널</option><option value="keep" ${pieKeeps(z)?"selected":""}>${old}</option></select></label>`).join("")}
    <span class="hint">휠 클릭으로 원래 하던 일과 겹치는 곳은 하나씩 고를 수 있어요. 패널로 두어도 <b>Ctrl+휠 클릭</b>은 늘 원래 동작이에요.</span></div></div>`;
function pieSetPaint(){
  const box=$("#pieRows");if(!box)return;
  const l=pieList(),save=v=>{ui.pie=v;saveUI();pieSetPaint()},full=l.length>=PIE_MAX;
  box.innerHTML=l.map((x,i)=>`<div class="pie-row" data-pr="${i}"><button type="button" class="pie-h" title="끌어서 순서 바꾸기 (Alt+↑ ↓)" aria-label="${esc(pieLabel(x))} 순서 바꾸기">⠿</button><b>${i+1}</b>${pieIcon(x)}<span class="pie-b" title="${esc(pieBase(x))}">${esc(pieBase(x))}</span><input type="text" data-pl="${i}" maxlength="20" value="${esc(x.l||"")}" placeholder="이름 바꾸기" aria-label="${esc(pieBase(x))} 보일 이름"><button type="button" class="icon" data-px="${i}" title="${l.length<=PIE_MIN?`${PIE_MIN}개보다 적게 둘 수 없어요`:"빼기"}" aria-label="${esc(pieLabel(x))} 빼기" ${l.length<=PIE_MIN?"disabled":""}>✕</button></div>`).join("");
  $("#pieN").textContent=`${l.length}개 · ${PIE_MIN}~${PIE_MAX}개까지`;
  $("#piePrev").innerHTML=pieHtml(l);
  $("#pieAdd").disabled=$("#pieQ").disabled=full;$("#pieQ").placeholder=full?`${PIE_MAX}개를 다 채웠어요`:"＋ 노트 추가: 일감 번호 · 제목";
  box.querySelectorAll("[data-px]").forEach(b=>b.onclick=()=>save(l.filter((_,j)=>j!==+b.dataset.px)));
  box.querySelectorAll("[data-pl]").forEach(b=>b.onchange=()=>{const v=b.value.trim(),j=+b.dataset.pl;save(l.map((x,k)=>{if(k!==j)return x;const y={...x};if(v)y.l=v;else delete y.l;return y}))});
  if(!box._sort){box._sort=true;dragSort(box,{sel:".pie-row",handle:".pie-h",skip:"input",drop:(r,rows)=>{const c=pieList();ui.pie=rows.map(x=>c[+x.dataset.pr]);saveUI();pieSetPaint()},again:()=>[...box.querySelectorAll(".pie-row")]})}
  $("#pieAdd").onchange=e=>{const [t,k]=e.target.value.split(":");e.target.value="";if(t)pieAdd({t,k})};
  const q=$("#pieQ"),hits=()=>{const v=q.value.trim().toLowerCase().replace(/^#/,""),h=$("#pieHits");if(!v||q.disabled){h.innerHTML="";return}
    const f=gsFind("note",v).filter(x=>!x.body).slice(0,6);
    h.innerHTML=f.map(x=>`<button type="button" data-ph="${x.id}">#${x.id} ${esc(x.n.subject)}</button>`).join("")||`<span class="meta">이 PC에 있는 노트에서 찾지 못했어요</span>`;
    h.querySelectorAll("[data-ph]").forEach(b=>b.onclick=()=>{q.value="";h.innerHTML="";pieAdd({t:"note",k:+b.dataset.ph})})};
  q.oninput=hits;q.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();const b=$("#pieHits [data-ph]");if(b)b.click()}};if(full)hits();
  $("#pieReset").onclick=async()=>{if(!await askC("바로가기 패널을 기본 구성으로 되돌릴까요?"))return;delete ui.pie;saveUI();pieSetPaint()};
  $("#modal").querySelectorAll("[data-pz]").forEach(s=>s.onchange=()=>{const k=new Set(ui.pieKeep||[]);s.value?k.add(s.dataset.pz):k.delete(s.dataset.pz);ui.pieKeep=[...k];saveUI()});
}
const pieHas=x=>pieList().some(y=>y.t===x.t&&String(y.k)===String(x.k));
function pieAdd(x){      // 설정 · 우클릭 메뉴에서 칸 더하기
  const l=pieList();
  if(pieHas(x)){toast("이미 패널에 있어요",2000);return false}
  if(l.length>=PIE_MAX){toast(`바로가기 패널은 ${PIE_MAX}개까지예요 — 설정 → 바로가기 패널에서 하나를 빼 주세요`,4000);return false}
  ui.pie=[...l,x];saveUI();pieSetPaint();return true;
}
