/* ---------- 코드/강조 표기 ( ```전체 코드``` , `일부 코드` ) ---------- */
function renderMd(src){
  const s=esc(softNl(src));      // 예전에 저장된 문단 안 줄바꿈(Shift+Enter) 표시 글자도 줄바꿈으로 보여 준다
  const inline=t=>t.replace(/\n{3,}/g,"\n\n").replace(/`([^`\n]+)`/g,'<code class="ic">$1</code>');   // 빈 줄은 최대 한 줄 (예전에 저장된 겹빈줄도 깔끔하게)
  let out="",last=0,m;const re=/```(?:([A-Za-z0-9_+#.-]*)\n)?([\s\S]*?)```/g;
  while((m=re.exec(s))){
    out+=inline(s.slice(last,m.index));
    const code=m[2].replace(/\n$/,""),raw=unesc(code),lg=normLang(m[1])||detectLang(raw);      // 펜스의 언어 이름이 우선, 없으면 내용으로 추정
    out+=`<div class="cbw"><button class="cp" data-code="${code}">복사</button><span class="cblg" title="언어 (${lg==="text"?"색칠 없음":"자동 추정 또는 ``` 뒤에 적은 이름"})">${esc(langLabel(lg))}</span><pre class="cb"><code>${hlLines(raw,lg).map(l=>`<div class="ln">${l||" "}</div>`).join("")}</code></pre></div>`;
    last=re.lastIndex;
  }
  return out+inline(s.slice(last));
}
const pvClass=()=>`pv sz-${ui.fsz}${ui.wrap?"":" nowrap"}${ui.lnum?" lnum":""}`;
const langKeyOf=label=>(LANGS.find(x=>x[1]===label)||[""])[0];
function wireCp(root){
  root.querySelectorAll(".cp").forEach(b=>{
    b.onclick=()=>{copyText(b.dataset.code,"코드를 복사했어요");b.textContent="복사됨";setTimeout(()=>b.textContent="복사",1000)};
    if((b.dataset.code||"").trim()&&!b.closest(".qv-doc")&&!(b.parentElement.querySelector(".qvs"))){      // 모든 코드 상자에 보관함 저장
      const s=document.createElement("button");s.type="button";s.className="qvs";s.textContent="📚 보관함";s.title="보관함에 저장";
      s.onclick=()=>qvSaveFrom(b.dataset.code,b.parentElement.querySelector(".cblg")?langKeyOf(b.parentElement.querySelector(".cblg").textContent):"");b.after(s)}
  })}

/* ---------- 편집기: 코드 상자 자동 변환 ----------
   저장 형식은 그대로 ``` 와 ` 를 쓰는 글이고, 화면에서만 구분된 상자/코드 모양으로 바뀌어 보인다.
   - ``` (언어명 선택) + Enter  -> 구분된 코드 상자가 열린다
   - ```코드``` 를 통째로 붙여넣기 -> 코드 상자로 바뀐다
   - `글자` 를 입력/붙여넣기     -> 그 자리에서 코드 모양으로 바뀐다
   - 코드 상자 안: ``` 입력 또는 Ctrl+Enter/Esc = 상자 밖으로 나가기, Tab = 들여쓰기 */
const LANG="[A-Za-z0-9_+#.-]*";
const SOFT_BREAK="\uE002";      // 문단 안 줄바꿈(Shift+Enter): 레드마인 댓글에서만 <br /> 로 올린다
const softNl=t=>String(t||"").split(SOFT_BREAK).join("\n");      // 내 기록(진행 기록 · 정리 기록 · 메모 …)에서는 그냥 줄바꿈
function parseSegs(s,open){
  const out=[];let last=0,m;const re=new RegExp("```(?:("+LANG+")\\n)?([\\s\\S]*?)```","g");
  while((m=re.exec(s))){
    let t=s.slice(last,m.index);if(last>0)t=t.replace(/^\n/,"");
    out.push({t:"x",s:t.replace(/\n$/,"")},{t:"c",s:m[2].replace(/\n$/,""),lang:m[1]||""});
    last=re.lastIndex;
  }
  let tail=s.slice(last);if(last>0)tail=tail.replace(/^\n/,"");
  if(open){   // 닫는 ``` 없이 여는 줄(```+Enter)만 있는 경우: 빈 코드 상자를 연다
    const o=new RegExp("(^|\\n)```("+LANG+")\\n").exec(tail);
    if(o){out.push({t:"x",s:tail.slice(0,o.index)},{t:"c",s:"",lang:o[2],focus:true},...parseSegs(tail.slice(o.index+o[0].length),false));return out}
  }
  out.push({t:"x",s:tail});
  return out;
}
function serText(el){   // 글 블록 -> 문자열 (인라인 코드는 ` ` 로 되돌린다)
  let s="";
  el.childNodes.forEach(n=>{
    if(n.nodeType===3)s+=n.data;
    else if(n.nodeName==="CODE")s+="`"+n.textContent+"`";
    else if(n.nodeName==="BR")s+=n.dataset.softBreak!==undefined?SOFT_BREAK:"\n";
    else if(n.nodeType===1&&n.dataset.mk!==undefined)s+=n.dataset.mk;      // 포스트잇 체크 · 불릿 표시 (2.42): 글자로는 [ ] · [x] · - 그대로
    else if(n.nodeName==="DIV"){   // 편집기가 Enter 를 <div> 줄로 만든 경우: 줄 하나 = 줄바꿈 하나 (빈 줄 <div><br></div> 도 빈 줄 하나로)
      if(s&&!s.endsWith("\n"))s+="\n";
      if(n.childNodes.length===1&&n.firstChild.nodeName==="BR"){if(n.nextSibling)s+="\n"}
      else{s+=serText(n);if(n.nextSibling&&!s.endsWith("\n"))s+="\n"}
    }
    else s+=n.textContent;
  });
  return s.replace(/​/g,"");
}
function fillText(el,s){   // 문자열 -> 글 블록 (`글자` 는 코드 모양 요소로)
  el.textContent="";
  s.split(new RegExp("(`[^`\\n]+`|"+SOFT_BREAK+")")).forEach(p=>{
    if(/^`[^`\n]+`$/.test(p)){const c=document.createElement("code");c.className="ic";c.textContent=p.slice(1,-1);el.appendChild(c);el.appendChild(document.createTextNode("​"))}
    else if(p===SOFT_BREAK){const br=document.createElement("br");br.dataset.softBreak="";el.appendChild(br);el.appendChild(document.createTextNode("​"))}
    else if(p)el.appendChild(document.createTextNode(p));
  });
}
/* Enter 로 줄을 띄운 직후: 빈 새 줄은 브라우저가 커서 위치를 재지 못해서 스크롤이 따라오지 않는다 (글자를 쳐야 비로소 따라옴).
   커서 바로 뒤 글자의 위치(없으면 글 블록의 맨 아래)로 커서 줄을 대신 재고, 가장 가까운 스크롤 상자를 그만큼 움직인다. */
function keepCaret(tb){
  const g=getSelection();if(!g.rangeCount||!tb.isConnected)return;
  const r=g.getRangeAt(0);let rc=[...r.getClientRects()].filter(x=>x.height).pop();
  if(!rc){const n=r.startContainer,o=r.startOffset;
    if(n.nodeType===3&&o<n.data.length){const q=document.createRange();q.setStart(n,o);q.setEnd(n,o+1);rc=[...q.getClientRects()].filter(x=>x.height).pop()}}
  if(!rc){const b=tb.getBoundingClientRect(),lh=parseFloat(getComputedStyle(tb).lineHeight)||20;rc={top:b.bottom-lh,bottom:b.bottom}}
  let sc=tb.parentElement;
  while(sc&&sc!==document.body){const oy=getComputedStyle(sc).overflowY;if((oy==="auto"||oy==="scroll")&&sc.scrollHeight>sc.clientHeight)break;sc=sc.parentElement}
  if(!sc||sc===document.body)return;
  const s=sc.getBoundingClientRect();
  if(rc.bottom>s.bottom-4)sc.scrollTop+=rc.bottom-s.bottom+8;
  else if(rc.top<s.top+4)sc.scrollTop-=s.top-rc.top+8;
}
function caretAt(node,off){const r=document.createRange();r.setStart(node,off);r.collapse(true);const g=getSelection();g.removeAllRanges();g.addRange(r)}
function focusTb(tb,end){tb.focus();const r=document.createRange();r.selectNodeContents(tb);r.collapse(!end);const g=getSelection();g.removeAllRanges();g.addRange(r)}
function autoInline(tb){   // 닫는 ` 를 치는 순간 `글자` 를 코드 모양으로 바꾼다
  const g=getSelection();if(!g.rangeCount)return;const node=g.anchorNode;
  if(!node||node.nodeType!==3||!tb.contains(node)||(node.parentElement&&node.parentElement.closest("code")))return;
  const m=/`([^`\n]+)`/.exec(node.data);if(!m)return;
  const code=document.createElement("code");code.className="ic";code.textContent=m[1];
  const before=document.createTextNode(node.data.slice(0,m.index)),after=document.createTextNode("​"+node.data.slice(m.index+m[0].length));
  const p=node.parentNode;p.insertBefore(before,node);p.insertBefore(code,node);p.insertBefore(after,node);p.removeChild(node);
  caretAt(after,1);
}
function mkText(s){
  const d=document.createElement("div");d.className="tb";
  d.contentEditable="plaintext-only";if(d.contentEditable!=="plaintext-only")d.contentEditable="true";
  d.spellcheck=false;fillText(d,s);
  d.addEventListener("keydown",e=>{
    if(e.key==="`"&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.isComposing&&wrapSel(d,e))return;
    if(e.key!=="`")d._bq=null;
    if(mkHost(d)&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(e.key==="Backspace"||e.key==="Enter"&&!e.shiftKey)){
      const L=mkLine(d);
      if(L&&!(L.front&&e.key==="Enter")&&(e.key==="Enter"||L.atHead)){
        e.preventDefault();
        if(e.key==="Backspace"||L.empty){L.span.remove();d.dispatchEvent(new Event("input",{bubbles:true}))}      // 표시만 지운다 (빈 항목에서 Enter = 목록 끝)
        else{document.execCommand("insertText",false,"\n"+(L.span.classList.contains("mk-ck")?"[ ] ":"- "));keepCaret(d)}
        return;
      }
    }
    if(e.key!=="Enter"||e.isComposing)return;
    e.preventDefault();
    if(e.shiftKey){
      const g=getSelection();if(!g.rangeCount||!d.contains(g.anchorNode))return;
      const r=g.getRangeAt(0);r.deleteContents();
      const br=document.createElement("br");br.dataset.softBreak="";
      r.insertNode(br);
      const after=document.createTextNode("​");br.after(after);caretAt(after,1);
      d.dispatchEvent(new Event("input",{bubbles:true}));keepCaret(d);
      return;
    }
    const g=getSelection(),c=g.anchorNode&&g.anchorNode.parentElement&&g.anchorNode.parentElement.closest("code.ic");
    if(c){const nx=c.nextSibling;if(nx&&nx.nodeType===3)caretAt(nx,nx.data.startsWith("​")?1:0)}   // 코드 모양 밖으로 나온 뒤 줄바꿈
    document.execCommand("insertText",false,"\n");keepCaret(d);
  });
  d.addEventListener("paste",e=>{
    e.preventDefault();document.execCommand("insertText",false,(e.clipboardData||window.clipboardData).getData("text/plain"));
  });
  d.addEventListener("input",e=>{if(!e.isComposing)processText(d)});
  d.addEventListener("compositionend",()=>processText(d));
  return d;
}
/* 글자를 끌어서 고른 뒤 ` 를 누르면: 한 번 = 작은 코드(`글자`), 이어서 세 번째(```)까지 누르면 = 큰 코드 상자.
   여러 줄을 골랐으면 작은 코드가 될 수 없으니 바로 큰 코드 상자로 바꾼다. */
const BQ_S="\uE000",BQ_E="\uE001";
function wrapSel(tb,e){
  const g=getSelection();if(!g.rangeCount||g.isCollapsed)return false;
  const r=g.getRangeAt(0),root=tb.parentElement;if(!tb.contains(r.startContainer)||!tb.contains(r.endContainer))return false;
  const inCode=n=>(n.nodeType===3?n.parentElement:n).closest("code.ic"),cs=inCode(r.startContainer),ce=inCode(r.endContainer);
  e.preventDefault();
  if(cs&&cs===ce){      // 이미 작은 코드인 글자를 골라 ` 를 또 누름: 세 번째에서 큰 코드 상자로
    const q=tb._bq&&tb._bq.code===cs?tb._bq:(tb._bq={code:cs,n:1});
    if(++q.n<3)return true;
    tb._bq=null;cs.replaceWith(document.createTextNode(BQ_S+cs.textContent+BQ_E));
  }else{
    if(cs)r.setStartBefore(cs);if(ce)r.setEndAfter(ce);    // 코드 모양에 걸쳐 고르면 그 코드까지 통째로
    const en=r.cloneRange();en.collapse(false);en.insertNode(document.createTextNode(BQ_E));
    r.insertNode(document.createTextNode(BQ_S));
  }
  const s=serText(tb),i=s.indexOf(BQ_S),j=s.indexOf(BQ_E);
  const pre=s.slice(0,i),body=s.slice(i+1,j).replace(/`/g,""),post=s.slice(j+1);
  if(!body.trim()){fillText(tb,pre+body+post);return true}
  if(/\n/.test(body)||cs&&cs===ce){   // 큰 코드 상자: 위아래 줄을 나눠 ``` 로 감싼다
    tb._bq=null;const pre2=pre.replace(/[ \t]+$/,""),post2=post.replace(/^[ \t]+/,"");   // 줄 가운데서 바꾸면 상자 앞뒤에 남는 공백은 버린다
    convertBlock(tb,pre2+(pre2&&!pre2.endsWith("\n")?"\n":"")+"```\n"+body.replace(/^\n+|\n+$/g,"")+"\n```"+(post2&&!post2.startsWith("\n")?"\n":"")+post2);
  }else{                               // 작은 코드: 그 자리에서 코드 모양으로 바꾸고, 고른 상태는 그대로 둔다 (` 를 두 번 더 누르면 큰 상자)
    fillText(tb,pre+"`"+body+"`"+post);
    const code=tb.querySelectorAll("code.ic")[(pre.match(/`[^`\n]+`/g)||[]).length];
    if(code){g.removeAllRanges();const rr=document.createRange();rr.selectNodeContents(code);g.addRange(rr);tb._bq={code,n:1}}
  }
  root.dispatchEvent(new Event("input",{bubbles:true}));   // 저장(자동 저장 · 초안)이 바뀐 글을 알게 한다
  return true;
}
function processText(tb){
  if(!tb.isConnected||!tb.parentElement)return;      // 이미 코드 상자로 바뀌어 사라진 입력칸에 남은 이벤트는 무시
  const s=serText(tb);
  if(/```(?:[A-Za-z0-9_+#.-]*\n)?[\s\S]*?```/.test(s)||new RegExp("(^|\\n)```"+LANG+"\\n").test(s))return convertBlock(tb,s);
  autoInline(tb);decoMarks(tb);
}
function convertBlock(tb,s){
  const root=tb.parentElement,segs=parseSegs(s,true);
  const els=segs.map(g=>g.t==="x"?mkText(g.s):mkCode(g.s,g.lang));
  els.forEach(e=>root.insertBefore(e,tb));tb.remove();
  fixStructure(root);applyFmt(root);
  const fi=segs.findIndex(g=>g.focus);
  if(fi>=0){els[fi].querySelector("textarea").focus();return}
  const lastCode=[...els].reverse().find(e=>e.classList.contains("cbk")),nx=lastCode&&lastCode.nextElementSibling;
  if(nx)focusTb(nx,false);
}
function fixStructure(root){
  const kids=[...root.children];
  for(let i=kids.length-1;i>0;i--){   // 이웃한 글 블록은 하나로 합친다
    if(kids[i].classList.contains("tb")&&kids[i-1].classList.contains("tb")){
      const a=serText(kids[i-1]),b=serText(kids[i]);fillText(kids[i-1],a&&b?a+"\n"+b:a+b);kids[i].remove();
    }
  }
  const k=[...root.children];
  if(!k.length||!k[0].classList.contains("tb"))root.prepend(mkText(""));
  [...root.children].forEach(el=>{if(el.classList.contains("cbk")&&!(el.nextElementSibling&&el.nextElementSibling.classList.contains("tb")))el.after(mkText(""))});
  const first=root.querySelector(".tb");if(first&&root.dataset.ph)first.dataset.ph=root.dataset.ph;
  if(root.classList.contains("stk-t"))root.querySelectorAll(":scope>.tb").forEach(decoMarks);
}
/* ---------- 포스트잇 체크리스트 · 불릿 (2.42) ----------
   저장은 예전 그대로 글자('[ ] ' '[x] ' '- ' 로 시작하는 줄)이고, 편집하는 동안에도 줄 처음의 그 글자를 체크박스 · 불릿 모양으로 바꿔 보여 준다.
   - 체크박스는 편집 중에도 눌러서 켜고 끈다 · Enter = 다음 줄도 같은 항목 · 빈 항목에서 Enter = 목록 끝 · 항목 처음에서 Backspace = 표시만 지우기
   - 포스트잇(.stk-t) 편집기에서만 켠다 (노트 기록 칸은 글자 그대로) */
const MK_RE=/^(\[(?: |x|X)\] |- |• )/;
const mkHost=tb=>!!(tb&&tb.parentElement&&tb.parentElement.classList.contains("stk-t"));
function mkSpan(m){
  const ck=m[0]==="[",on=ck&&/x/i.test(m),s=document.createElement("span");
  s.contentEditable="false";s.className="mk "+(ck?"mk-ck":"mk-bl")+(on?" on":"");s.dataset.mk=ck?(on?"[x] ":"[ ] "):"- ";
  if(ck){s.setAttribute("role","checkbox");s.setAttribute("aria-checked",on);s.title="눌러서 체크 / 해제"}
  return s;
}
function mkLineStart(n,tb){      // n(글 조각 · 표시) 바로 앞이 줄의 처음인가
  const p=n.previousSibling;
  if(!p)return n.parentNode===tb||n.parentNode.nodeName==="DIV";
  if(p.nodeName==="BR"||p.nodeName==="DIV")return true;
  if(p.nodeType===3)return p.data.replace(/\u200b/g,"")===""?mkLineStart(p,tb):p.data.endsWith("\n");
  return false;
}
function decoMarks(tb){
  if(!mkHost(tb)||!tb.isConnected)return;
  const g=getSelection();let cn=null,co=0;
  if(g.rangeCount&&g.isCollapsed&&tb.contains(g.anchorNode)){cn=g.anchorNode;co=g.anchorOffset}
  let moved=false;
  tb.querySelectorAll(".mk").forEach(s=>{if(!mkLineStart(s,tb)){s.replaceWith(document.createTextNode(s.dataset.mk));moved=true}});      // 줄 가운데로 밀린 표시는 글자로
  for(let guard=0;guard<500;guard++){
    let hit=null;
    const w=document.createTreeWalker(tb,NodeFilter.SHOW_TEXT,{acceptNode:x=>x.parentElement&&x.parentElement.closest("code")?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
    for(let t=w.nextNode();t&&!hit;t=w.nextNode()){
      const d=t.data;
      for(let i=0;i<d.length;i++){
        if(i===0?!mkLineStart(t,tb):d[i-1]!=="\n"){const j=d.indexOf("\n",i);if(j<0)break;i=j;continue}
        let k=i;while(d[k]==="\u200b")k++;      // 줄 처음의 보이지 않는 자리 글자는 건너뛴다
        const m=MK_RE.exec(d.slice(k));if(m){hit={t,i:k,m:m[0]};break}
        const j=d.indexOf("\n",i);if(j<0)break;i=j;      // 다음 줄로
      }
    }
    if(!hit)break;
    const {t,i,m}=hit,mid=t.splitText(i),rest=mid.splitText(m.length);
    mid.replaceWith(mkSpan(m));moved=true;
    if(cn===t&&co>=i){cn=rest;co=Math.max(0,co-i-m.length)}
  }
  if(moved&&cn&&cn.isConnected&&document.activeElement===tb){
    if(cn.nodeType===3&&!cn.data){cn.data="\u200b";co=1}
    try{caretAt(cn,Math.min(co,cn.nodeType===3?cn.data.length:cn.childNodes.length))}catch(_){}
  }
}
function mkLine(tb){      // 커서 줄이 체크 · 불릿 항목이면 {span, empty(내용 없음), atHead(표시 바로 뒤)}
  const g=getSelection();if(!g.rangeCount||!g.isCollapsed||!tb.contains(g.anchorNode))return null;
  const cur=g.getRangeAt(0),pre=document.createRange();pre.setStart(tb,0);pre.setEnd(cur.startContainer,cur.startOffset);
  const post=document.createRange();post.setStart(cur.startContainer,cur.startOffset);post.setEnd(tb,tb.childNodes.length);
  const txt=r=>{const d=document.createElement("div");d.appendChild(r.cloneContents());return serText(d)};
  const before=txt(pre),line=before.slice(before.lastIndexOf("\n")+1),after=txt(post).split("\n")[0];
  if(line.replace(/\u200b/g,"")===""){      // 커서가 표시 바로 앞(Home 키 등): Backspace 는 표시만 지운다
    const nx=[...tb.querySelectorAll(".mk")].find(s=>post.intersectsNode(s));
    if(nx&&txt(post).startsWith(nx.dataset.mk))return {span:nx,empty:false,atHead:true,front:true};
  }
  const span=[...tb.querySelectorAll(".mk")].filter(s=>pre.intersectsNode(s)).pop();
  if(!span||!line.startsWith(span.dataset.mk))return null;
  const body=line.slice(span.dataset.mk.length);
  return {span,empty:!body.trim()&&!after.trim(),atHead:body===""};
}
document.addEventListener("mousedown",e=>{      // 편집 중 체크박스 누르기
  const s=e.target.closest&&e.target.closest(".stk-t .tb .mk-ck");if(!s||e.button!==0)return;
  e.preventDefault();e.stopPropagation();
  const on=!s.classList.contains("on");s.classList.toggle("on",on);s.dataset.mk=on?"[x] ":"[ ] ";s.setAttribute("aria-checked",on);
  s.closest(".tb").dispatchEvent(new Event("input",{bubbles:true}));
},true);
function exitBox(box){const nx=box.nextElementSibling;if(nx)focusTb(nx,false)}
function removeBox(box){
  const root=box.parentElement,prev=box.previousElementSibling;box.remove();fixStructure(root);
  focusTb(prev&&prev.isConnected?prev:root.querySelector(".tb"),true);
}
function mkCode(text,lang){
  const box=document.createElement("div");box.className="cbk";box.dataset.lang=lang||"";
  box.innerHTML=`<div class="cbh"><select class="cbl" title="언어 (색칠 · 정리 기준). 자동 = 코드 내용으로 추정">${LANGS.map(([v,l])=>`<option value="${v}">${l}</option>`).join("")}</select><span class="cbd"></span><span class="sp"></span><button type="button" class="mini" data-a="fmt" title="코드를 보기 좋게 정리해요 (미리보기에서 확인하고 적용)">✨ 정리</button><button type="button" class="mini" data-a="qsave" title="보관함에 저장해요">📚 보관함</button><button type="button" class="mini" data-a="copy">복사</button><button type="button" class="mini" data-a="unbox" title="코드 상자를 풀어 일반 글로 되돌립니다">일반 글로</button><button type="button" class="mini danger" data-a="del">삭제</button></div><div class="cbb"><pre class="gut"></pre><div class="cbw2"><pre class="hlo" aria-hidden="true"></pre><textarea class="cbt" spellcheck="false"></textarea></div></div>`;
  box.querySelector(".cbh .sp").style.flex="1";
  const ta=box.querySelector("textarea"),gut=box.querySelector(".gut"),hlo=box.querySelector(".hlo"),sel=box.querySelector(".cbl"),det=box.querySelector(".cbd");
  sel.value=normLang(box.dataset.lang);      // 목록에 없는 이름(예: ```xyz)은 '자동'으로 보이지만 글에는 그대로 남는다
  const eff=()=>normLang(box.dataset.lang)||detectLang(ta.value);
  let hlT=0;
  const paint=()=>{hlo.innerHTML=hlHtml(ta.value,eff())+"\n ";hlo.scrollLeft=ta.scrollLeft};
  const upd=()=>{
    const nw=!(ui.wrap&&!ui.lnum);
    ta.setAttribute("wrap",nw?"off":"soft");box.classList.toggle("nw",nw);   // 줄번호를 켜면 줄이 어긋나지 않게 줄바꿈을 끈다
    ta.style.height="auto";ta.style.height=(ta.scrollHeight+2)+"px";
    const qb=box.querySelector("[data-a=qsave]");if(qb)qb.hidden=!ta.value.trim();
    det.textContent=normLang(box.dataset.lang)||!ta.value.trim()?"":"· "+langLabel(eff());      // 자동일 때만, 내용이 있을 때만 추정한 언어를 보여 준다
    gut.textContent=Array.from({length:ta.value.split("\n").length},(_,i)=>i+1).join("\n");gut.style.height=ta.style.height;
    clearTimeout(hlT);hlT=setTimeout(paint,30);paint();
  };
  box._upd=upd;ta.value=text;
  ta.addEventListener("input",()=>{
    const v=ta.value,mm=new RegExp("^```"+LANG+"\\n([\\s\\S]*?)\\n?```\\s*$").exec(v);
    if(mm)ta.value=mm[1];                                         // 겉의 ``` 까지 통째로 붙여넣은 경우 벗겨낸다
    else if(/(^|\n)```[ \t]*$/.test(v)){ta.value=v.replace(/\n?```[ \t]*$/,"");upd();return exitBox(box)}   // ``` 를 치면 상자를 닫는다
    upd();
  });
  sel.addEventListener("change",()=>{box.dataset.lang=sel.value;upd();ta.dispatchEvent(new Event("input",{bubbles:true}))});
  ta.addEventListener("keydown",e=>{
    if(e.key==="Tab"){e.preventDefault();document.execCommand("insertText",false,"  ")}
    else if(e.key==="Escape"||(e.key==="Enter"&&(e.ctrlKey||e.metaKey))){e.preventDefault();exitBox(box)}
    else if(e.key==="Backspace"&&!ta.value&&!box.dataset.keep){e.preventDefault();removeBox(box)}
    else if(e.key==="ArrowDown"&&ta.selectionStart===ta.value.length&&box.nextElementSibling){e.preventDefault();focusTb(box.nextElementSibling,false)}
    else if(e.key==="ArrowUp"&&ta.selectionStart===0&&box.previousElementSibling){e.preventDefault();focusTb(box.previousElementSibling,true)}
  });
  ta.addEventListener("scroll",()=>{gut.scrollTop=ta.scrollTop;hlo.scrollLeft=ta.scrollLeft});
  box.querySelector(".cbh").addEventListener("click",e=>{
    const a=e.target.dataset&&e.target.dataset.a;if(!a)return;
    if(a==="qsave")qvSaveFrom(ta.value,eff());
    else if(a==="fmt"){(async()=>{
      const before=ta.value,r=await codeFmtDialog(before,eff());if(!r)return;
      ta.value=r.text;if(r.lang&&!normLang(box.dataset.lang)&&r.lang!==detectLang(before)){box.dataset.lang=r.lang;sel.value=r.lang}
      upd();ta.dispatchEvent(new Event("input",{bubbles:true}));
      toastUndo("코드를 정리했어요",()=>{ta.value=before;upd();ta.dispatchEvent(new Event("input",{bubbles:true}))},6000);
    })()}
    else if(a==="copy"){copyText(ta.value,"코드를 복사했어요");e.target.textContent="복사됨";setTimeout(()=>e.target.textContent="복사",1000)}
    else if(a==="del"){(async()=>{if(ta.value.trim().length>30&&!await askC("이 코드 상자를 삭제할까요?"))return;removeBox(box)})()}
    else if(a==="unbox"){const root=box.parentElement,t=mkText(ta.value);box.after(t);box.remove();fixStructure(root);focusTb(t.isConnected?t:root.querySelector(".tb"),true)}
  });
  setTimeout(upd,0);
  return box;
}
function applyFmt(root){
  root.classList.remove("sz-s","sz-m","sz-l");root.classList.add("sz-"+ui.fsz);root.classList.toggle("lnum",ui.lnum);
  root.querySelectorAll(".cbk").forEach(b=>b._upd&&b._upd());
}
function edInit(root,md){
  if(root._commentEditor){root._commentEditor.setRaw(md);return}
  root.textContent="";
  parseSegs(md||"",false).forEach(g=>root.appendChild(g.t==="x"?mkText(g.s):mkCode(g.s,g.lang)));
  fixStructure(root);applyFmt(root);
}
function edGet(root){   // 편집기 -> 저장용 글 (``` 와 ` 로 되돌린다). 문단 안 줄바꿈 표시는 댓글 입력칸(.cmta)에서만 남긴다
  if(root._commentEditor)return root._commentEditor.getRaw();
  const out=[...root.children].map(el=>el.classList.contains("cbk")
    ?"```"+(el.dataset.lang||"")+"\n"+el.querySelector("textarea").value.replace(/\n+$/,"")+"\n```":serText(el)).filter(s=>s!=="").join("\n");
  return root.classList.contains("cmta")?out:softNl(out);
}
function addCodeBox(root){
  if(root._commentEditor){root._commentEditor.addCode();return}
  const act=document.activeElement,after=act&&act.classList&&act.classList.contains("tb")&&root.contains(act)?act:root.lastElementChild;
  const box=mkCode("","");after.after(box);fixStructure(root);applyFmt(root);box.querySelector("textarea").focus();
}
/* 머리글은 <label> 이 아니라 <div>: label 은 안에 든 버튼을 같이 눌러 버려서(코드 상자가 저절로 추가됨) 쓰지 않는다 */
const field=(id,label,hint,ph,cls="")=>`<div class="card fld"><div class="fhd"><span>${label}</span> <small>${hint}</small><span class="sp"></span><button type="button" class="mini" data-addcode="${id}" title="코드 상자를 추가합니다 (백틱 3개 + Enter 로도 됩니다)">＋ 코드 상자</button></div><div class="rte ${cls}" id="${id}" data-ph="${esc(ph)}"></div>`;
/* 접기/펼치기: 내용이 없으면 기본으로 접어 두고, 내용이 있으면 펼쳐 두되 언제든 접고 펼 수 있다.
   사용자가 직접 접거나 편 상태는 이번 접속 동안 유지한다. */
const foldOpen=new Map();                                     // "일감번호:칸" -> 펼침 여부
const foldKey=(n,id)=>n.issue_id+":"+id;
const avatar=name=>{const t=(name||"?").replace(/\[[^\]]*\]/g,"").trim();return (t[0]||"?")};

/* 새 디자인: 원문 아래 '같은 주제' 구역. 이 노트의 드문 용어(simInfo)를 모두 가진 과거 일감 중 최근 3건을
   제목 · 상태 · 그때 남긴 기록 첫 줄(정리 기록 → 마지막 진행 기록 → 마지막 댓글)로 보여 주고, 누르면 그 노트를 연다. */
function simLine(x){
  const first=s=>softNl(s).replace(/```[\s\S]*?```/g," ").split("\n").map(t=>t.trim()).find(Boolean)||"";
  const a=first(x.action);if(a)return "정리: "+a;
  const p=(x._pg||[])[0];if(p&&first(p.text))return "진행 기록: "+first(p.text);
  const j=[...(x.journals||[])].reverse().find(j=>first(j.notes));if(j)return "댓글: "+first(j.notes);
  return "";
}
function simBlock(n,sim){
  if(!sim.list.length)return "";
  const top=[...sim.list].sort((a,b)=>(b.updated_on||"").localeCompare(a.updated_on||"")).slice(0,3);
  const mon=x=>{const d=new Date(x.updated_on);return isNaN(d)?"":(d.getFullYear()===new Date().getFullYear()?`${d.getMonth()+1}월`:`${d.getFullYear()}.${d.getMonth()+1}`)};
  return cf(n,"sim","같은 주제",`<small>${sim.list.length}건</small>`,`· ${esc(sim.ts.map(t=>t.term).join(" · "))}`,`<button type="button" class="mini" data-sim="${n.issue_id}">전체 ${sim.list.length}건 이력에서 보기</button>`,
    `<div class="v2sim"><div class="v2sim-h">${NAVICON.dict}${sim.ts.map(t=>`<span class="chip" data-t="${t.id}">${esc(t.term)}</span>`).join("")}</div>
    ${top.map(x=>{const l=simLine(x);return `<a class="v2sim-r" data-open="${x.issue_id}"><span class="t">${esc(x.subject)}</span><span class="s s-${stOf(x)}">${stOf(x)} · ${mon(x)}</span>${l?`<span class="l">${esc(l)}</span>`:""}</a>`}).join("")}</div>`,true);   // 2.28: 접을 수 있고, 연결된 일감 아래에 둔다
}
/* 노트 머리 (2.47): 제목 아래에는 상태 한 줄만 두고 사람 · 종류 · 기록 · 용어 · 코드 대상은 '속성'으로 접는다. 펼친 상태는 모든 노트에 같이 기억한다(ui.props) */
function epPaint(){
  const b=$("#epTog"),p=$("#eprops");if(!b||!p)return;
  const n=curNote();p.hidden=!ui.props;b.setAttribute("aria-expanded",String(!!ui.props));
  b.innerHTML=`${ui.props?"속성 접기":"속성 보기"}${n&&needsRec(n)&&!ui.props?' <span class="needrec">기록 필요</span>':""}`;
}
function wireProps(){const b=$("#epTog");if(b)b.onclick=()=>{ui.props=!ui.props;saveUI();epPaint()};epPaint()}
function renderCenter(){
  nsKeep();
  flushEdits();                       // 다른 노트/보기로 가기 전에, 저장하지 않은 변경이 있으면 먼저 자동 저장한다
  if(view!=="note"){edNote=null;nlEdit=null}      // 노트를 떠나면 배치 편집은 취소
  else if(cur!=null&&cur===seenOpen){const sn=all.find(x=>x.issue_id===cur);cmNewMark(sn);markSeen(sn)}     // 내가 연 노트는 본 것으로 (자동으로 오른쪽에 열린 것은 빼고). 그 전에 새 댓글을 기억해 둔다
  $("#center").classList.remove("todo-on");
  updFab();
  $("#center").dataset.ns=ui.noteStyle==="card"?"card":"doc";   // 노트 모양: 설정에서 고른 문서 스타일 / 기존(카드) 스타일
  $("#center").dataset.vw=view;   // 주의: data-view 는 위쪽 보기 탭 버튼이 쓰는 이름이라 겹치면 안 된다
  if(view!=="graph")stopSim();
  if(view==="graph")return renderGraph();
  if(view==="mine")return renderMine();
  if(view==="code")return renderCode();
  if(view==="memo")return renderMemo();
  if(view==="cal")return renderCal();
  if(view==="todo")return renderTodoHub();
  if(view==="deploy")return renderDeploy();
  if(view==="trouble")return renderTrouble();
  if(view==="wiki")return renderWiki();
  if(view==="queries")return renderQueries();
  if(view==="commands")return renderCommands();
  if(view==="summary")return renderSummary();
  const n=all.find(x=>x.issue_id===cur);
  if(!n){edNote=null;$("#center").innerHTML=`<div class="empty" style="padding-top:12vh"><b>노트를 선택하세요</b>왼쪽 목록에서 일감을 누르면 레드마인 원문을 보고 처리·코드·이유를 기록할 수 있습니다.</div>`;return}
  if(nlEdit)return renderNlEdit(n);     // 배치 편집 중: 블록 대신 이름표를 그린다 (notelayout.js)
  const nb=neighbors(n.issue_id),s=stOf(n),sim=simInfo(n);
  /* 2.29: 노트의 블록. 배치(notelayout.js)대로 본문 · 옆 칸 · 숨김에 나눠 놓는다. 숨긴 블록도 그려 두고 가리기만 한다 */
  const B={
    orig:`${origCard(n)}${legacyReqCard(n)}<div class="card qrelcard" id="qvrel" style="display:none"></div>`,
    att:attBlock(n),
    notes:nbCard(n),
    cm:`${cf(n,"cm","댓글 이력",`<small>레드마인 댓글 ${n.journals.length}건${(n.changes||[]).length?` · 변경 ${n.changes.length}건`:""}</small>`,cmSum(n),`<button type="button" class="mini" data-cmnew title="어디서든 바로 댓글을 쓰는 창을 엽니다 (C)">＋ 새 댓글 쓰기</button>`,
      `<div class="tl">${cmHist(n)}</div>`,nlOpen("cm",n.journals.length))}
   <div class="card" id="sec-write"><div class="fhd"><span>댓글 쓰기</span> <small>레드마인에 바로 올립니다</small></div>${composerHtml("b",n)}</div>`,
    rel:cf(n,"rel","연결된 일감",`<small>${nb.length}건</small>`,nb.length?"":"· 없음","",
      nb.map(x=>{const l=all.find(a=>a.issue_id===x.id);
        return l?`<a class="rel" data-open="${x.id}"><span class="k">${relLabel(x)}</span><span class="meta">#${x.id}</span><span>${esc(l.subject)}</span></a>`
               :skipped[x.id]?`<a class="rel missing" href="${cfg.url}/issues/${x.id}" target="_blank"><span class="k">${relLabel(x)}</span><span class="meta">#${x.id}</span><span class="meta">받을 수 없음 (${esc(skipped[x.id])})</span><span class="go">레드마인에서 열기 ↗</span></a>`
               :`<a class="rel missing" data-fetch="${x.id}"><span class="k">${relLabel(x)}</span><span class="meta">#${x.id}</span><span class="meta">아직 저장되지 않은 일감</span><span class="go">눌러서 가져오기</span></a>`}).join("")||`<span class="meta">연결된 일감이 없습니다.</span>`,nlOpen("rel",nb.length)),
    sim:V2()?simBlock(n,sim):"",
    todo:todoBlock(n),
    pg:pgBlock(n)
  };
  const P=nlPlace(B);
  $("#center").innerHTML=`<div class="notewrap ${P.side.length?nsRail(P.side)?"rail":"":"noside"}" style="--nsw:${nsW()}px"><div class="notemain">
   <div class="notebox">
   ${jumpHtml(n,nb)}
   <div class="card ehead">
     <div class="itop">${catPill(n,true)}<a class="meta" href="${cfg.url}/issues/${n.issue_id}" target="_blank" title="레드마인에서 #${n.issue_id} 열기">레드마인 ↗</a><span class="cpno"><button type="button" class="mini" id="cpNo" title="‘#번호’ 로 복사해요 (▾ 로 제목 포함 · 번호만 · 링크)">📋 #${n.issue_id} 복사</button><button type="button" class="mini" id="cpNoM" title="다른 모양으로 복사">▾</button></span>${pieMark1(n.issue_id)}<span class="sp"></span><button type="button" class="mini" id="refone" title="이 일감을 레드마인에서 다시 읽어 옵니다 (레드마인에서 지운 댓글·바뀐 상태 반영)">↻ 새로 읽기</button>${starBtn(n)}</div>
     <h2>${title(n.subject)}</h2>
     <div class="eprop1"><span class="badge s-${s}">${s}</span>${staleBadge(n)}<span class="meta">레드마인 <b>${esc(n.rm_status)}</b> · ${esc(n.project)} · ${n._d}</span>
       <button type="button" class="eptog" id="epTog" aria-controls="eprops"></button></div>
     <div id="eprops" class="eprops" hidden>
     <div class="chips erow"><span class="meta">사람</span><span>담당 ${esc(n.assignee)} · 작성 ${esc(n.author)}</span>${rolesOf(n).map(r=>`<span class="tag ${r}">${r}</span>`).join("")}</div>
     <div class="chips erow"><span class="meta">종류</span><span>${esc(n.tracker)}</span></div>
     <div class="chips erow recbox" id="recbox"></div>
     ${terms.some(t=>has(n,t))?`<div class="chips erow"><span class="meta">관련 용어</span>${terms.filter(t=>has(n,t)).map(t=>`<span class="chip" data-t="${t.id}">${esc(t.term)}</span>`).join("")}</div>`:""}
     ${sim.list.length&&!V2()?`<div class="chips erow"><span class="meta">비슷한 과거</span><button type="button" class="sim" data-sim="${n.issue_id}" title="${esc(sim.ts.map(t=>t.term).join(" · "))} 를 가진 과거 일감">같은 주제 ${sim.list.length}건 보기 →</button></div>`:""}
     ${(()=>{   // 코드 대상: 내 기록에 쓴 이름을 먼저, 그다음 여러 일감에 나온 이름 순
       // 계층 순서(컨트롤러 → 서비스 → SQL → 테이블 → 화면)로 묶어 보여 준다. 컬럼은 내 기록에 쓴 것만.
       // 배포요청 일감은 코드 이력(buildTokens)에서 빠져 _tok 이 없다 → 코드 대상도 보이지 않는다 (예전에는 여기서 오류가 나 가져오기 · 다시 그리기가 멈췄다)
       if(!n._tok)return "";
       const tk=[...n._tok.entries()].filter(([k,ty])=>!COMMON_COLS.has(k)&&tokIdx.has(k)&&(ty!==T_COL||n._tokMine.has(k)))
         .sort((a,b)=>FLOW_ORDER.indexOf(a[1])-FLOW_ORDER.indexOf(b[1])||tokIdx.get(b[0]).notes.length-tokIdx.get(a[0]).notes.length).slice(0,18);
       return tk.length?`<div class="chips erow"><span class="meta">코드 대상</span><span class="erow-v">${tk.map(([k,ty])=>`<span class="chip tokchip" data-tok="${esc(k)}" title="${ty} · 이 이름이 나온 일감 ${tokIdx.get(k).notes.length}건의 이력 보기">${typePill(ty)}${esc(k)} ${relPill(n._rel.get(k)||"ref")} <small>${tokIdx.get(k).notes.length}</small></span>`).join("")}</span></div>`:"";
     })()}
     </div>
     <div id="thumbwrap">${noteThumbs(n)}</div>
   </div>
   ${P.main}
   <div class="nl-hidden" hidden>${P.hidden}</div>
   </div>
   <div class="savebar"><button class="primary" id="save">저장</button><span class="meta" id="sv">✓ 저장된 상태${keyText("save")?` · ${keyText("save")} 로 저장`:""} · 내 기록은 이 PC에만 저장됩니다</span></div>
   </div>${nsHtml(n,P.side,B)}</div>`;
  document.querySelectorAll("[data-open]").forEach(e=>{e.onclick=ev=>openNote(+e.dataset.open,tabOpt(ev));e.onauxclick=ev=>{if(ev.button===1){ev.preventDefault();openNote(+e.dataset.open,{bg:true})}}});
  document.querySelectorAll("[data-fetch]").forEach(e=>e.onclick=async()=>{
    const id=+e.dataset.fetch;toast(`#${id} 가져오는 중…`,0);
    try{const r=await post("/api/fetch",{ids:[id]});await loadAll();
      if(r.got.includes(id)){toast(`#${id} 저장했습니다`,2500);openNote(id)}
      else{toast(`#${id} 가져오지 못했습니다: ${(r.failed[0]||{}).reason||"알 수 없음"}`,7000);renderAll()}}
    catch(err){toast("오류: "+err.message,7000)}
  });
  document.querySelectorAll("#center .chip[data-t]").forEach(e=>e.onclick=()=>selectTerm(terms.find(t=>t.id==e.dataset.t)));
  document.querySelectorAll("#center .tokchip").forEach(e=>e.onclick=()=>openCode(e.dataset.tok));
  document.querySelectorAll("#center [data-sim]").forEach(b=>b.onclick=ev=>{ev.stopPropagation();openSimilar(all.find(x=>x.issue_id===+b.dataset.sim))});
  wireStars($("#center"));
  wireCpNo(n);
  updTodoFloat();renderNoteQueries(n);
  // 편집기는 내용 길이에 맞춰 자동으로 늘어난다 (직접 늘릴 필요 없음)
  const vals={ac:n.action,cc:n.code_change,rs:n.reason};
  ["ac","cc","rs"].forEach(id=>edInit($("#"+id),vals[id]));
  edNote=n;edBase=readEdits();edSavedAt=null;      // 편집기가 정리한 형태 그대로를 기준으로 삼아야 '바뀌었나' 판단이 정확하다
  wireNotes(n);
  document.querySelectorAll("[data-addcode]").forEach(b=>b.onclick=()=>addCodeBox($("#"+(b.dataset.addcode==="@tab"?ntabOf(n):b.dataset.addcode))));
  initPg(n);wireNs(n);wireProps();wireRec(n);
  $("#fsz").value=ui.fsz;$("#fwrap").checked=ui.wrap;$("#flnum").checked=ui.lnum;
  const refmt=()=>{ui.fsz=$("#fsz").value;ui.wrap=$("#fwrap").checked;ui.lnum=$("#flnum").checked;saveUI();["ac","cc","rs"].forEach(id=>applyFmt($("#"+id)))};
  $("#fsz").onchange=$("#fwrap").onchange=$("#flnum").onchange=refmt;
  if($("#reltip"))$("#reltip").style.display="none";
  $("#save").onclick=()=>saveNote();
  wireCf(n);wireJump(n);wireComposer($("#sec-write"),n);loadAtt(n);fillAttImgs();
  $("#refone").onclick=()=>refreshOne(n,true);autoRefresh(n);
  document.querySelectorAll("[data-cmnew]").forEach(b=>b.onclick=ev=>{ev.stopPropagation();toggleCm(true)});
  spy();cmNewApply(n);annPaint(n);
}
