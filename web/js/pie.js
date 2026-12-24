/* ---------- 바로가기 패널 (2.52): 마우스 휠 버튼을 꾹 누르고 있는 동안 그 자리에 둥글게 뜬다 ----------
   꾹 누르면(ui.pieHold ms) 열리고, 칸 위에서 떼면 그 칸을 실행한다. 가운데(닫기)나 바깥에서 떼면 아무것도 하지 않고 닫힌다.
   ui.pieHold=0(누르자마자)이면 단축키로 연 것처럼 떠 있는다: 떼도 닫히지 않고, 칸을 눌러 고른다. 휠을 다시 누르거나 바깥 · 가운데를 누르면 닫힌다.
   열리기 전에 떼면(짧은 클릭) 그 버튼이 원래 하던 일(새 탭 · 탭 닫기 · 자동 스크롤 · 뒤로 …)을 한다.
   여는 버튼은 고를 수 있다: ui.pieMouse=["M1","Ctrl+M3"] (M1 휠 · M2 오른쪽 · M3 뒤로 · M4 앞으로, 빈 배열 = 마우스로는 안 엶).
   단축키(기본 Alt+Q)로 열면 떠 있고, 누르기 · 숫자 1~8 · 방향키+Enter 로 고른다. Esc 는 언제나 닫기.
   칸은 2~8개 (ui.pie=[{t:"nav"|"act"|"note", k, l}], l 은 직접 지은 이름). 휠 버튼으로는 패널을 띄우지 않을 자리를 고를 수 있다(ui.pieKeep) */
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
const pie={el:null,list:[],hold:false,sel:-1,deg:0,cx:0,cy:0,x0:0,y0:0,moved:false,eat:false,btn:1,wait:null};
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
  const id=+x.k;if(pieNote(x)){openNote(id);$("#center").scrollTop=0;return}      // 이미 열어 둔 탭이어도 맨 위부터
  if(!await askC(`#${id} 노트가 이 PC에 없어요. 레드마인에서 열까요?`,{ok:"레드마인에서 열기"}))return;
  openExternal(`${cfg.url}/issues/${id}`);
}
function pieOpenKey(){if(pie.el){pieClose();return}const p=ctxLastPt||[innerWidth/2,innerHeight/2];pieShow(p[0],p[1],false)}

/* 마우스 버튼: 창의 '캡처' 단계에서 먼저 받는다. 누르는 순간에는 아무것도 막지 않아 원래 동작(윈도우 자동 스크롤 등)이 평소처럼 시작되고,
   꾹 누른 것이 확인되면 그때 자동 스크롤을 끄고(pieNative) 패널로 바꾼다. 그 전에 떼거나 끌기 시작하면(끌어서 스크롤) 패널은 뜨지 않는다 */
const PIE_DRAG=15;      // 브라우저의 자동 스크롤이 움직이기 시작하는 거리
const PIE_BTN={M1:"휠 버튼",M2:"오른쪽 버튼",M3:"뒤로 버튼",M4:"앞으로 버튼"},PIE_BIT={1:4,2:2,3:8,4:16};
const PIE_HOLD=300,PIE_HOLDS=[[0,"누르자마자 (떠 있기)"],[200,"짧게 (0.2초)"],[300,"보통 (0.3초)"],[500,"길게 (0.5초)"]];
const pieMice=()=>Array.isArray(ui.pieMouse)?ui.pieMouse:["M1"];
const pieHold=()=>PIE_HOLDS.some(([v])=>v===ui.pieHold)?ui.pieHold:PIE_HOLD;
const pieHoldOf=c=>c==="M2"?pieHold()||PIE_HOLD:pieHold();      // 오른쪽 버튼만 쓸 때는 늘 꾹 눌러야 열린다 (우클릭 메뉴를 잃지 않게)
const pieCombo=e=>e.metaKey||!PIE_BTN["M"+e.button]?"":(e.ctrlKey?"Ctrl+":"")+(e.altKey?"Alt+":"")+(e.shiftKey?"Shift+":"")+"M"+e.button;
const pieStop=e=>{e.preventDefault();e.stopImmediatePropagation()};
const pieMine=e=>{const c=pieCombo(e);return !!c&&pieMice().includes(c)&&!appBusy()&&!ctxRec&&!(e.button===1&&pieKeeps(pieZone(e.target)))};
/* 이미 시작된 브라우저 자동 스크롤 끄기. 화면(JS)에서 끄는 명령은 없고 '아무 키나 누르면' 끝나므로, 서버가 아무 기능 없는 키(F24)를 한 번 눌러 준다 → 스크롤 · 커서 모양이 모두 원래대로.
   그 전까지는 창 전체를 덮은 패널 때문에 스크롤되지 않는다. 키를 못 보냈을 때도 멀리(PIE_FAR) 옮겼다 떼면 브라우저가 스스로 끝내고, 제자리에서 뗐으면 pieNoScroll 로 스크롤만이라도 막는다 */
const PIE_FAR=20;
const pieNative=()=>post("/api/wheel-stop",{}).then(r=>!!r.ok,()=>false);
function pieNoScroll(t){      // 스크롤되는 칸의 배치를 한 번 새로 만들어 자동 스크롤이 놓치게 한다 (스크롤 위치 · 글은 그대로. 커서 모양은 다음 클릭까지 남는다)
  let box=null;for(let e=t&&t.closest?t:t&&t.parentElement;e&&e!==document.body&&e!==document.documentElement;e=e.parentElement){
    const s=getComputedStyle(e);if(/auto|scroll/.test(s.overflowY+s.overflowX)&&(e.scrollHeight>e.clientHeight||e.scrollWidth>e.clientWidth))box=e}
  if(!box)return;
  const was=box.style.display;box.style.display=getComputedStyle(box).display==="flow-root"?"block":"flow-root";void box.offsetWidth;box.style.display=was;void box.offsetWidth;
}
function pieFocus(){      // 휠 버튼을 누르면 브라우저가 글 칸의 포커스를 푼다: 패널로 바뀌면 쓰던 자리로 돌려놓는다
  const a=document.activeElement,s=getSelection(),r=a&&a.isContentEditable&&s.rangeCount?s.getRangeAt(0).cloneRange():null;
  return ()=>{if(!a||a===document.body||!a.isConnected||document.activeElement===a)return;a.focus({preventScroll:true});if(r){s.removeAllRanges();s.addRange(r)}};
}
const pieUnwait=()=>{if(pie.wait){clearTimeout(pie.wait);pie.wait=null}};
addEventListener("pointerdown",e=>{if(pie.el||(e.pointerType==="mouse"&&!pieHoldOf(pieCombo(e))&&pieMine(e)))e.stopImmediatePropagation()},true);      // 바깥을 누르면 닫히는 창(댓글 팝업 등)이 닫히지 않게
addEventListener("mousedown",e=>{
  pie.eat=false;pieUnwait();
  if(pie.el){      // 이미 떠 있을 때(단축키로 연 것, 또는 버튼을 누른 채 다른 버튼)
    pieStop(e);pie.eat=true;
    if(pie.hold||e.button!==0){pieClose();return}
    const i=pieAt(e.clientX,e.clientY);i>=0?piePick(i):pieClose();return;
  }
  if(!pieMine(e))return;
  pie.btn=e.button;pie.seen=pie.far=false;pie.left=null;pie.scr=[e.screenX,e.screenY];pie.at=pie.from=[e.clientX,e.clientY];
  const ms=pieHoldOf(pieCombo(e)),back=pieFocus(),t=e.target,show=()=>{pie.wait=null;if(appBusy())return;pie.eat=true;if(ms){if(pie.btn===1){const ok=pieNative();pie.left=()=>ok.then(k=>{if(!k)pieNoScroll(t)})}back()}document.querySelectorAll(".popmenu").forEach(m=>m.remove());pieShow(pie.at[0],pie.at[1],!!ms)};
  if(ms)pie.wait=setTimeout(show,ms);else{pieStop(e);show()}
},true);
addEventListener("mousemove",e=>{
  const has=!!(e.buttons&PIE_BIT[pie.btn]);if(has)pie.seen=true;
  const off=!has&&(pie.btn<3||pie.seen);      // 뒤로 · 앞으로 버튼은 누르고 있어도 알려 주지 않는 마우스가 있다
  if(pie.scr&&Math.max(Math.abs(e.screenX-pie.scr[0]),Math.abs(e.screenY-pie.scr[1]))>PIE_FAR)pie.far=true;
  if(pie.wait){pie.at=[e.clientX,e.clientY];if(off||pie.btn===1&&Math.hypot(pie.at[0]-pie.from[0],pie.at[1]-pie.from[1])>PIE_DRAG)pieUnwait();return}
  if(!pie.el)return;
  if(pie.hold&&off){pieClose();return}      // 창 밖에서 떼어 놓친 경우: 실행하지 않고 닫는다
  pieMove(e.clientX,e.clientY);
},true);
addEventListener("mouseup",e=>{
  if(e.button===pie.btn&&pie.left){if(!pie.far)pie.left();pie.left=null}
  if(e.button===pie.btn)pieUnwait();      // 열리기 전에 뗐다 = 짧은 클릭: 그대로 흘려보내 원래 동작을 하게 한다
  if(pie.eat)pieStop(e);
  if(!pie.el||!pie.hold||e.button!==pie.btn)return;
  pieMove(e.clientX,e.clientY);pie.sel>=0?piePick(pie.sel):pieClose();
},true);
["click","auxclick","contextmenu"].forEach(t=>addEventListener(t,e=>{if(pie.eat&&(e.detail!==0||e.button===2)||pie.el)pieStop(e)},true));      // 떼면서 따라오는 클릭은 버린다 (키보드로 누른 클릭은 detail 0)
addEventListener("wheel",e=>{if(pie.el)pieStop(e)},{capture:true,passive:false});
["blur","resize"].forEach(t=>addEventListener(t,()=>{pieUnwait();pieClose()}));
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
  <h5 class="pie-h5">여는 방법</h5><div class="hk-list"><div id="pieMouseRow"></div><div id="pieKeyRow"></div></div>
  <div class="srow"><span class="sl">누르는 시간</span><div class="sc"><select id="pieHoldSel" aria-label="패널이 열릴 때까지 누르는 시간">${PIE_HOLDS.map(([v,l])=>`<option value="${v}" ${pieHold()===v?"selected":""}>${l}</option>`).join("")}</select><span class="hint" id="pieHoldTip"></span></div></div>
  <div class="srow"><span class="sl">휠 버튼을 누른 곳</span><div class="sc pie-zones">${PIE_ZONES.map(([z,l,old])=>`<label><span>${l}</span><select data-pz="${z}"><option value="">패널 띄우기</option><option value="keep" ${pieKeeps(z)?"selected":""}>늘 ${old}</option></select></label>`).join("")}
    <span class="hint">패널이 아예 안 떠야 하는 곳만 바꾸세요.</span></div></div>`;
function pieSetPaint(){
  const box=$("#pieRows");if(!box)return;
  pieMousePaint();
  const l=pieList(),save=v=>{pieSave(v);pieSetPaint()},full=l.length>=PIE_MAX;
  box.innerHTML=l.map((x,i)=>`<div class="pie-row" data-pr="${i}"><button type="button" class="pie-h" title="끌어서 순서 바꾸기 (Alt+↑ ↓)" aria-label="${esc(pieLabel(x))} 순서 바꾸기">⠿</button><b>${i+1}</b>${pieIcon(x)}<span class="pie-b" title="${esc(pieBase(x))}">${esc(pieBase(x))}</span><input type="text" data-pl="${i}" maxlength="20" value="${esc(x.l||"")}" placeholder="이름 바꾸기" aria-label="${esc(pieBase(x))} 보일 이름"><button type="button" class="icon" data-px="${i}" title="${l.length<=PIE_MIN?`${PIE_MIN}개보다 적게 둘 수 없어요`:"빼기"}" aria-label="${esc(pieLabel(x))} 빼기" ${l.length<=PIE_MIN?"disabled":""}>✕</button></div>`).join("");
  $("#pieN").textContent=`${l.length}개 · ${PIE_MIN}~${PIE_MAX}개까지`;
  $("#piePrev").innerHTML=pieHtml(l);
  $("#pieAdd").disabled=$("#pieQ").disabled=full;$("#pieQ").placeholder=full?`${PIE_MAX}개를 다 채웠어요`:"＋ 노트 추가: 일감 번호 · 제목";
  box.querySelectorAll("[data-px]").forEach(b=>b.onclick=()=>save(l.filter((_,j)=>j!==+b.dataset.px)));
  box.querySelectorAll("[data-pl]").forEach(b=>b.onchange=()=>{const v=b.value.trim(),j=+b.dataset.pl;save(l.map((x,k)=>{if(k!==j)return x;const y={...x};if(v)y.l=v;else delete y.l;return y}))});
  if(!box._sort){box._sort=true;dragSort(box,{sel:".pie-row",handle:".pie-h",skip:"input",drop:(r,rows)=>{const c=pieList();pieSave(rows.map(x=>c[+x.dataset.pr]));pieSetPaint()},again:()=>[...box.querySelectorAll(".pie-row")]})}
  $("#pieAdd").onchange=e=>{const [t,k]=e.target.value.split(":");e.target.value="";if(t)pieAdd({t,k})};
  const q=$("#pieQ"),hits=()=>{const v=q.value.trim().toLowerCase().replace(/^#/,""),h=$("#pieHits");if(!v||q.disabled){h.innerHTML="";return}
    const f=gsFind("note",v).filter(x=>!x.body).slice(0,6);
    h.innerHTML=f.map(x=>`<button type="button" data-ph="${x.id}">#${x.id} ${esc(x.n.subject)}</button>`).join("")||`<span class="meta">이 PC에 있는 노트에서 찾지 못했어요</span>`;
    h.querySelectorAll("[data-ph]").forEach(b=>b.onclick=()=>{q.value="";h.innerHTML="";pieAdd({t:"note",k:+b.dataset.ph})})};
  q.oninput=hits;q.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();const b=$("#pieHits [data-ph]");if(b)b.click()}};if(full)hits();
  $("#pieReset").onclick=async()=>{if(!await askC("바로가기 패널을 기본 구성으로 되돌릴까요?"))return;pieSave(null);pieSetPaint()};
  $("#modal").querySelectorAll("[data-pz]").forEach(s=>s.onchange=()=>{const k=new Set(ui.pieKeep||[]);s.value?k.add(s.dataset.pz):k.delete(s.dataset.pz);ui.pieKeep=[...k];saveUI()});
}
const pieMouseName=c=>c.split("+").map(k=>`<kbd>${esc(PIE_BTN[k]||k)}</kbd>`).join("");
function pieMousePaint(){      // 마우스로 열기: 단축키 목록과 같은 모양 (＋ 더하기 · ✕ 빼기 · ↺ 기본으로)
  const el=$("#pieMouseRow"),l=pieMice(),mine=l.join()!=="M1",put=v=>{if(v.join()==="M1")delete ui.pieMouse;else ui.pieMouse=v;saveUI();pieMousePaint()};
  el.innerHTML=`<div class="hk-row"><span class="hk-l">마우스로 열기</span><span class="hk-ks">${l.map(c=>`<span class="hk-k">${pieMouseName(c)}<button type="button" data-pmx="${c}" title="이 버튼 빼기" aria-label="이 버튼 빼기">${actIc(HK_IC.x)}</button></span>`).join("")||`<span class="hk-none">없음</span>`}</span>
    <span class="hk-bs">${mine?hkBtn("data-pmback","back","기본으로 되돌리기 (휠 버튼)"):""}${hkBtn("data-pmadd","add","마우스 버튼 추가")}</span></div>`;
  el.querySelectorAll("[data-pmx]").forEach(b=>b.onclick=()=>put(l.filter(c=>c!==b.dataset.pmx)));
  const back=el.querySelector("[data-pmback]");if(back)back.onclick=()=>put(["M1"]);
  el.querySelector("[data-pmadd]").onclick=e=>pieMouseRecord(e.currentTarget,c=>{if(l.includes(c))toast("이미 있는 버튼이에요",2000);else put([...l,c])},pieMousePaint);
  const h=$("#pieHoldSel"),tip=()=>{$("#pieHoldTip").textContent=pieHold()?"더 짧게 누르거나 누른 채 끌면 원래 동작이에요 (자동 스크롤 · 새 탭 · 탭 닫기)":"손을 떼도 떠 있어요. 칸을 클릭하면 실행되고, 한 번 더 누르거나 바깥을 클릭하면 닫혀요. 휠의 원래 동작(자동 스크롤 등)은 Ctrl 을 누른 채로만 돼요"};
  h.onchange=()=>{ui.pieHold=+h.value;saveUI();tip()};tip();
}
function pieMouseRecord(btn,save,after){      // 다음에 누르는 마우스 버튼을 받는다. Esc 나 왼쪽 버튼 = 취소
  if(ctxRec)return;ctxRec=true;btn.classList.add("rec");btn.textContent="마우스 버튼을 누르세요… (Esc 취소)";
  const stop=()=>{ctxRec=false;removeEventListener("mousedown",on,true);removeEventListener("keydown",key,true);removeEventListener("popstate",nav,true);after()};
  const nav=()=>{stop();toast("이 마우스는 버튼 대신 ‘뒤로 가기’ 명령을 보내고 있어요. 마우스 프로그램에서 이 버튼을 기본(일반 버튼)으로 바꿔 주세요",7000)};
  const key=async e=>{
    if(e.key==="Escape"){pieStop(e);stop();return}
    const c=keyCombo(e);if(!["Alt+Left","Alt+Right","BrowserBack","BrowserForward"].includes(c))return;      // 마우스 프로그램이 뒤로 · 앞으로 버튼을 키로 바꿔 보내는 경우
    pieStop(e);stop();const chk=keyCheck(c,"app:pie"),nm=/Left|Back/.test(c)?"뒤로":"앞으로";if(chk.block&&!chk.own){toast(chk.block,4000);return}
    if(!await wdlg({title:`${nm} 버튼이 키보드 신호로 들어와요`,ok:"이 버튼으로 열기",cancel:"취소",focusNo:true,body:`이 마우스는 ${nm} 버튼을 누르면 <b>${esc(c)}</b> 키를 보내요. 누르고 있는 것을 알 수 없어서, <b>한 번 누르면 패널이 열리고 칸을 클릭</b>하는 방식으로 쓸 수 있어요.${chk.own?`<br><span class="meta">‘${nm}’ 단축키에서는 이 키가 빠져요.</span>`:""}`}))return;
    if(chk.own)keyRow(chk.own).del(c);keyRow("app:pie").add(c);keySetPaint();keyTitles();
  };
  const on=e=>{const c=pieCombo(e);if(!c){if(e.button===0){if(e.ctrlKey||e.altKey||e.shiftKey)toast("왼쪽 버튼은 쓸 수 없어요",2500);stop()}return}
    pieStop(e);pie.eat=true;stop();save(c)};
  addEventListener("mousedown",on,true);addEventListener("keydown",key,true);addEventListener("popstate",nav,true);
}
const pieSave=v=>{if(v)ui.pie=v;else delete ui.pie;saveUI();pieMarks()};
/* 패널에 넣은 노트의 표시: 목록 줄 · 노트 위쪽 · 탭에 자리를 늘 그려 두고, 패널이 바뀌면 화면을 다시 그리지 않고 켜고 끈다 */
const pieNo=id=>pieList().findIndex(x=>x.t==="note"&&+x.k===+id)+1;      // 몇 번째 칸인지 (없으면 0)
const pieMarkTip=i=>i?`바로가기 패널 ${i}번 칸에 있어요`:"";
const pieMark1=id=>{const i=pieNo(id);return `<span class="piemark" data-piemark="${id}" role="img" title="${pieMarkTip(i)}" aria-label="${pieMarkTip(i)}"${i?"":" hidden"}>${actIc('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>')}</span>`};
function pieMarks(){document.querySelectorAll("[data-piemark]").forEach(e=>{const i=pieNo(e.dataset.piemark);e.hidden=!i;e.title=pieMarkTip(i);e.setAttribute("aria-label",pieMarkTip(i))})}
const pieHas=x=>pieList().some(y=>y.t===x.t&&String(y.k)===String(x.k));
function pieAdd(x){      // 설정 · 우클릭 메뉴에서 칸 더하기
  const l=pieList();
  if(pieHas(x)){toast("이미 패널에 있어요",2000);return false}
  if(l.length>=PIE_MAX){toast(`바로가기 패널은 ${PIE_MAX}개까지예요 — 설정 → 바로가기 패널에서 하나를 빼 주세요`,4000);return false}
  pieSave([...l,x]);pieSetPaint();return true;
}
/* 우클릭 메뉴 · 탭 메뉴: 넣기 / 빼기. 자리가 다 찼으면 바꿀 칸을 고르게 한다 */
const pieToggleName=x=>pieHas(x)?"바로가기 패널에서 빼기":"바로가기 패널에 추가";
async function pieToggle(x){
  const l=pieList(),nm=pieShort(x);
  if(pieHas(x)){
    if(l.length<=PIE_MIN){toast(`바로가기 패널은 ${PIE_MIN}개보다 적게 둘 수 없어요`,3000);return}
    pieSave(l.filter(y=>!(y.t===x.t&&String(y.k)===String(x.k))));toast(`${nm} 을(를) 바로가기 패널에서 뺐어요`,2400);return;
  }
  if(l.length<PIE_MAX){if(pieAdd(x))toast(`${nm} 을(를) 바로가기 패널에 넣었어요`,2400);return}
  const r=await wdlg({title:"어느 칸과 바꿀까요?",ok:"바꾸기",body:`바로가기 패널 ${PIE_MAX}칸이 다 찼어요. <b>${esc(pieBase(x))}</b> 을(를) 넣을 칸을 골라 주세요.<div class="pie-swap">${l.map((y,i)=>`<label><input type="radio" name="pieSwap" value="${i}" ${i===l.length-1?"checked":""}>${pieIcon(y)}<span>${esc(pieLabel(y))}</span></label>`).join("")}</div>`,
    collect:()=>({i:+$('#wdlg [name="pieSwap"]:checked').value})});
  if(!r)return;pieSave(l.map((y,i)=>i===r.i?x:y));toast(`${pieShort(l[r.i])} 대신 ${nm} 을(를) 넣었어요`,2600);
}
