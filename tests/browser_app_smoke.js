/* Full index.html + real scripts + temporary app + existing loopback fake Redmine. */
(async()=>{
  const checks=[],wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const result=document.createElement('pre');result.id='result';document.body.appendChild(result);
  const check=(name,ok)=>{if(!ok)throw Error(name);checks.push(name);result.textContent=JSON.stringify({ok:false,checks:checks.length,pendingAfter:name})};
  try{
    for(let i=0;i<100&&!(typeof all!=='undefined'&&all.some(n=>n.issue_id===93599));i++)await wait(50);
    check('configured fake origin',new URL(cfg.url).hostname==='127.0.0.1'&&new URL(cfg.url).origin!==location.origin);
    ui.design=new URLSearchParams(location.search).get('design');applyTheme();
    const navMoreWas=ui.navMore,navCollapsedWas=!!ui.navCollapsed;
    if(!$('#nav [data-nav="vaultCode"]')&&$('#navmore')){$('#navmore').click()}
    const historyNav=$('#nav [data-nav="history"]'),vaultNav=$('#nav [data-nav="vaultCode"]');
    check('vault menu aligns with regular navigation items',!!historyNav&&!!vaultNav&&Math.abs(historyNav.getBoundingClientRect().left-vaultNav.getBoundingClientRect().left)<1&&Math.abs(historyNav.querySelector('.ic').getBoundingClientRect().left-vaultNav.querySelector('.ic').getBoundingClientRect().left)<1);
    ui.navCollapsed=false;applyUI();renderNav();
    const navToggle=$('#navToggle');navToggle.click();
    check('left navigation collapses to icon rail',ui.navCollapsed&&Math.abs($('#nav').getBoundingClientRect().width-56)<1&&navToggle.getAttribute('aria-label')==='왼쪽 메뉴 펼치기');
    {const s=$('#sync'),r=s.getBoundingClientRect(),n=$('#nav').getBoundingClientRect();
    check('sync button stays visible inside the collapsed rail',r.width>0&&r.height>0&&r.left>=n.left&&r.right<=n.right&&r.bottom<=innerHeight&&s.innerText.includes('가져오기')&&s.scrollWidth<=s.clientWidth&&s.title.includes('기간:'))}
    navToggle.click();
    check('left navigation expands on second toggle',!ui.navCollapsed&&Math.abs($('#nav').getBoundingClientRect().width-216)<1&&navToggle.getAttribute('aria-label')==='왼쪽 메뉴 접기');
    ui.navCollapsed=navCollapsedWas;ui.navMore=navMoreWas;saveUI();applyUI();renderNav();
    S.patchnote_seen=cfg.appVersion;S.write_ack_first='1';openNote(93599);
    await wait(150);
    const n=curNote(),root=()=>$('#sec-write .cmta');
    check('full screen boots and opens HTML composer',n?.issue_id===93599&&root()?._commentEditor?.format==='html');
    const commandProbe=document.createElement('div');document.body.appendChild(commandProbe);
    const commandEditor=mountCommentEditor(commandProbe,{value:'<p>명령어 문구</p>',format:'html'});
    const commandToggle=commandProbe.querySelector('[data-ce-tools-toggle]'),commandTools=commandProbe.querySelector('.cetools');
    check('command rich-text editor hides formatting tools initially',commandTools.hidden&&commandToggle.textContent==='서식 보이기');
    commandToggle.click();check('command rich-text editor can show formatting tools',!commandTools.hidden&&commandToggle.textContent==='서식 숨기기');
    commandToggle.click();check('command rich-text editor can hide formatting tools again',commandTools.hidden);
    const commandExpanded=await cmdExpandHtml(CMD_HTML_PREFIX+'<p><strong>#{cmdSmoke}</strong></p>',n,[{name:'cmdSmoke',kind:'const',value:'<scr'+'ipt>alert(1)</scr'+'ipt>'}]);
    check('command variable expansion preserves formatting and escapes values',commandExpanded.html&&commandExpanded.text.includes('<strong>&lt;script&gt;alert(1)&lt;/script&gt;</strong>')&&!commandExpanded.text.includes('<script>'));
    check('legacy command line breaks convert to paragraphs and soft breaks',cmdLegacyHtml('첫 줄'+SOFT_BREAK+'이어짐\n다음 문단')==='<p>첫 줄<br>이어짐</p><p>다음 문단</p>');
    commandProbe.remove();
    // 2.47: 노트 머리는 한 줄 + 접는 속성 · 옆 칸의 휠은 본문으로 넘어가지 않는다 · 보관함은 메뉴 하나에 탭 셋
    {const propsWas=ui.props;ui.props=false;epPaint();check('note properties start folded',$('#eprops').hidden&&$('#epTog').getAttribute('aria-expanded')==='false');
    $('#epTog').click();check('note properties open with record mode inside',!$('#eprops').hidden&&!!$('#eprops #recbox [data-rec]'));ui.props=propsWas;epPaint();
    const sd=$('#noteside'),whl=(el,dy)=>{const e=new WheelEvent('wheel',{deltaY:dy,bubbles:true,cancelable:true});el.dispatchEvent(e);return e.defaultPrevented};
    check('side column fills the center height',Math.abs(sd.clientHeight-$('#center').clientHeight)<=1);
    const pad=document.createElement('div');pad.style.cssText='flex:none;height:3000px';
    sd.scrollTop=0;check('wheel over the side at its top edge stays out of the note',whl(sd,-100));
    sd.appendChild(pad);check('side with more content scrolls itself',!whl(sd,100));
    sd.scrollTop=1e6;check('wheel over the side at its end stays out of the note',whl(sd,100));pad.remove();
    check('wheel over the note is untouched',!whl($('.notemain'),100));
    check('vault is one menu item',document.querySelectorAll('#nav [data-nav^="vault"]').length<=1);
    for(const v of ['vaultCode','vaultQuery','vaultCommands']){setNav(v);await wait(120);
      check(v+' shows vault tabs',document.querySelectorAll('#center [data-vtab]').length===3&&$('#center [data-vtab].on').dataset.vtab===v&&ui.vaultTab===v)}
    delete ui.vaultTab;saveUI();setNav('today');openNote(93599);await wait(150)}
    check('upstream layout and maximize controls survive',$('#jlay')&&$('#jmax'));
    check('upstream attachment block is collapsible',$('#sec-att')?.dataset.cf==='att');
    check('full attachment link is not nested with a delete button',!!$('#attwrap .attrow')&&![...document.querySelectorAll('#attwrap .attrow')].some(a=>a.querySelector('button')));
    const savedJournals=n.journals,savedLayout=ui.nl;
    n.journals=[...savedJournals,...Array.from({length:18},(_,i)=>({id:9000+i,created_on:`2026-10-${String(i+1).padStart(2,"0")}T10:00:00Z`,user:{id:99,name:`스크롤 시험 ${i}`},notes:`최신 댓글 ${i}`}))];
    ui.nl=nlNorm({...NL_PRESET.cmSide[1],fold:{cm:"open"}});renderCenter();await wait(100);
    const side=$("#noteside"),comments=side?.querySelectorAll("#sec-cm .tl .cm[data-cmt]"),latest=comments?.[comments.length-1];
    const sideToolsToggle=side?.querySelector("#sec-write [data-ce-tools-toggle]"),sideTools=side?.querySelector("#sec-write .cetools");
    check('right-side composer hides formatting toolbar initially',!!sideToolsToggle&&sideTools.hidden&&sideToolsToggle.textContent==="서식 보이기");
    sideToolsToggle.click();check('right-side toolbar can be shown temporarily',!sideTools.hidden&&sideToolsToggle.textContent==="서식 숨기기");
    sideToolsToggle.click();check('right-side toolbar can be hidden again',sideTools.hidden&&sideToolsToggle.textContent==="서식 보이기");
    check('right-side scrolling is contained within its pane',getComputedStyle(side).overscrollBehaviorY==="contain");
    check('right-side expanded comments scroll to the latest comment',!!latest&&side.scrollTop>0&&latest.getBoundingClientRect().top>=side.getBoundingClientRect().top-1&&latest.getBoundingClientRect().bottom<=side.getBoundingClientRect().bottom+1);
    $("#sec-cm .cfhd").click();await wait(50);side.scrollTop=0;$("#sec-cm .cfhd").click();await wait(100);
    check('reopening right-side comments scrolls to the latest comment',side.scrollTop>0&&latest.getBoundingClientRect().top>=side.getBoundingClientRect().top-1&&latest.getBoundingClientRect().bottom<=side.getBoundingClientRect().bottom+1);
    n.journals=savedJournals;ui.nl=savedLayout;renderCenter();await wait(50);
    const raw='<p>전체 화면 문단</p><p>같은 문단<br>다음 줄</p>';
    root()._commentEditor.visual.innerHTML=raw;root()._commentEditor.changed(root()._commentEditor.visual);
    const file=new File(['smoke '+ui.design], 'browser-smoke-'+ui.design+'.txt', {type:'text/plain'});cmAddFiles(n,[file]);
    for(const preset of ['cmSide','focus','def']){
      ui.nl=nlNorm(NL_PRESET[preset][1]);renderCenter();await wait(80);
      check(preset+' preserves draft and selected file',draftOf(n.issue_id)===raw&&filesOf(n.issue_id).length===1&&root()._commentEditor.getRaw()===raw);
      check(preset+' keeps attachment block unique',document.querySelectorAll('#sec-att').length===1&&document.querySelectorAll('#attwrap').length===1);
      if(preset==='cmSide'){
        check('comment block moves into the actual side column',!!$('#noteside #sec-write'));
        focusSideCm();await wait(100);check('side composer gets actual visual focus',document.activeElement===root()._commentEditor.visual);
        await root()._commentEditor.command('source');focusSideCm();await wait(100);check('side composer gets actual source focus',document.activeElement===root()._commentEditor.source);
        await root()._commentEditor.command('source');
      }
      if(preset==='focus')check('hidden attachment block remains available without duplication',!!document.querySelector('.nl-hidden #sec-att'));
    }
    const ce=root()._commentEditor;
    const range=document.createRange();range.selectNodeContents(ce.visual.querySelector('p'));range.collapse(true);getSelection().removeAllRanges();getSelection().addRange(range);ce.remember();
    for(const theme of ['light','dark','nord','mocha','cyberpunk','terminal','kotori','emerald','lavender','hcl']){
      document.documentElement.dataset.theme=theme;
      check(theme+' full-page P backgrounds stay transparent',[...ce.visual.children].every(p=>getComputedStyle(p).backgroundColor==='rgba(0, 0, 0, 0)'));
    }
    check('full-page native comment and file save',await doWrite(n,{}));await wait(150);
    const updated=curNote();
    check('remote fake journal retains p and br HTML',updated.journals.some(j=>(j.raw??j.notes)===raw));
    check('successful save clears draft and file state',draftOf(n.issue_id)===''&&filesOf(n.issue_id).length===0);
    check('uploaded attachment is readable with no remote action buttons',[...document.querySelectorAll('#attwrap .attitem')].some(item=>item.querySelector('.an')?.textContent===file.name&&item.querySelector('a[download]'))&&!document.querySelector('#attwrap button'));
    check('existing comments are read-only',!document.querySelector('[data-jedit], [data-jeditor]'));
    const item=[...document.querySelectorAll('#attwrap .attitem')].find(item=>item.querySelector('.an')?.textContent===file.name);
    const response=await fetch(item.querySelector('a').getAttribute('href'));
    check('uploaded file remains downloadable',response.ok&&(await response.text())==='smoke '+ui.design);
    cmAddFiles(curNote(),[new File(['only file'], 'file-only-'+ui.design+'.txt',{type:'text/plain'})]);
    check('file-only save works with an empty comment',await doWrite(curNote(),{}));await wait(100);
    check('file-only save refreshes the attachment list',[...document.querySelectorAll('#attwrap .an')].some(el=>el.textContent==='file-only-'+ui.design+'.txt'));
    // 할 일 모아보기 (2.48): 포스트잇과 노트의 할 일을 한 화면에서 체크하면 원래 자리도 바뀐다
    const tdId=all[0].issue_id,tdName='할 일 '+ui.design;
    const tdNote=await post('/api/todo',{issue_id:tdId,text:tdName+' 노트'}),tdMemo=await post('/api/sticky',{day:todayStr(),kind:'todo',text:'[ ] '+tdName+' 메모'});
    await loadAll();setNav('todo');await wait(300);
    const tdBox=t=>[...document.querySelectorAll('#center .tdr')].find(r=>r.querySelector('span').textContent.trim()===t)?.querySelector('input');
    check('todo hub gathers memo and note items',!!tdBox(tdName+' 노트')&&!!tdBox(tdName+' 메모'));
    tdBox(tdName+' 메모').click();await wait(250);tdBox(tdName+' 노트').click();await wait(250);
    check('todo hub writes back to the memo',(await api('/api/sticky?day='+todayStr())).find(x=>x.id===tdMemo.id)?.text==='[x] '+tdName+' 메모');
    {const row=t=>[...document.querySelectorAll('#center .tdr')].find(r=>r.querySelector('span')?.textContent.trim()===t),memoTx=async()=>(await api('/api/sticky?day='+todayStr())).find(x=>x.id===tdMemo.id)?.text;
     await post('/api/sticky/check',{id:tdMemo.id,add:tdName+' 둘'});await tdReload();
     row(tdName+' 둘').querySelector('span').click();const e=$('#center .td-e');e.value=tdName+' 고침';e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await wait(200);
     check('todo hub edits an item in place',(await memoTx())?.endsWith('\n[ ] '+tdName+' 고침')&&!!row(tdName+' 고침'));
     row(tdName+' 고침').querySelector('input').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',altKey:true,bubbles:true}));await wait(200);
     check('todo hub reorders and saves',(await memoTx())?.startsWith('[ ] '+tdName+' 고침\n'));
     row(tdName+' 고침').querySelector('.tdr-x').click();await wait(200);const gone=await memoTx();$('.tundo')?.click();await wait(250);
     check('todo hub deletes with undo',gone==='[x] '+tdName+' 메모'&&(await memoTx())?.startsWith('[ ] '+tdName+' 고침\n'))}
    check('todo hub writes back to the note',(await api('/api/todos')).find(x=>x.id===tdNote.id)?.done===1);
    check('checked items stay visible until leaving',tdBox(tdName+' 메모')?.checked===true);
    // 메모 보드는 화면보다 커지지 않는다 (탭 줄이 있어도)
    setNav('memo');await memoReady;await wait(150);
    check('memo board does not overflow the screen',$('#center').scrollHeight<=$('#center').clientHeight&&$('#center').scrollWidth<=$('#center').clientWidth);
    // 오늘 화면 ★ 즐겨찾기: '지금 할 일'에 안 들어가는 일감도 즐겨찾기하면 맨 위 구역에 모인다 (실제 저장 API 로 켜고 끈다)
    await wait(300);await loadAll();     // 앞에서 올린 댓글 뒤에 다시 받는 목록이 끝난 뒤에 본다 (늦게 도착하면 all 이 바뀐다)
    const starId=all.find(x=>!isNow(x)&&!x.starred).issue_id,openWas=ui.todayOpen,fullWas=ui.listFull;
    await toggleStar(starId);ui.todayOpen={...(ui.todayOpen||{}),star:true};ui.listFull=true;setNav('today');await wait(50);     // 노트를 연 채면 목록이 아이콘 줄로 접히므로 펼친 목록에서 본다
    const starSec=$('#list [data-tfold="star"]'),firstSec=$('#list [data-tfold]');
    check('today shows starred section first',starSec&&firstSec===starSec&&!!starSec.nextElementSibling?.querySelector(`.nrow[data-id="${starId}"]`));
    check('star buttons use one name',!document.querySelector('#list [data-star-id][title*="고정"]'));
    await toggleStar(starId);await wait(50);
    check('starred section hides when nothing is starred',all.some(x=>x.starred)||!$('#list [data-tfold="star"]'));
    ui.todayOpen=openWas;ui.listFull=fullWas;renderList();
    // 접은 목록(좁은 목록): 노트를 연 채 접어도 업무 제목이 보이고 키보드로 위아래 이동
    const wideWas=todayWide;ui.listFull=false;setNav('today');todayWide=false;renderAll();await wait(50);     // v2 오늘 넓게 보기(목록 숨김)는 끄고 본다
    const openId=curNote()?.issue_id,rows=[...document.querySelectorAll('#list .lstrip .ls-row[data-id]')];
    check('collapsed list shows task titles',listStrip()&&rows.length>0&&rows.every(r=>r.querySelector('.ls-t')?.textContent.trim()));
    check('collapsed list marks the open note',!!document.querySelector(`#list .ls-row.sel[data-id="${openId}"]`));
    const r0=rows[0];r0.focus();r0.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
    check('collapsed list can be resized and reordered',getComputedStyle($('#s1')).display!=='none'&&!!document.querySelector('#list .ls-row[draggable="true"]'));
    check('collapsed list rows can be removed from today',!all.some(x=>isNow(x)&&!todayHid(x))||!!document.querySelector('#list .ls-row .ls-x[data-thide]'));
    check('collapsed list moves focus with arrow keys',rows.length<2||document.activeElement!==r0&&document.activeElement?.classList.contains('ls-row'));
    todayWide=wideWas;ui.listFull=fullWas;renderList();
    // 통합 검색에 메모 (2.48): 지난 날짜의 메모도 찾고, 열면 그 날 보드에서 그 메모를 표시한다
    const gm=await post('/api/sticky',{day:'2020-02-03',text:'첫 줄\n[ ] 희귀낱말'+ui.design+' <b>글</b>'});
    gsOpen('희귀낱말'+ui.design);await wait(500);
    check('integrated search finds memos',gs.list.some(x=>x.k==='memo'&&x.id===gm.id)&&$('#gs .gs-prev').textContent.includes('첫 줄')&&!$('#gs .gs-prev .gs-sn b:not(:first-child)'));
    await gsDo(gs.list.find(x=>x.k==='memo'),'');await wait(500);
    check('memo result opens its board',nav==='memo'&&memoDay==='2020-02-03'&&!!document.querySelector('#cork .stk.found[data-id="'+gm.id+'"]'));
    // 할 일 메모 · 고정한 메모 팝업 · 메모 우클릭 (2.49)
    const td=await post('/api/sticky',{day:'2020-02-03',kind:'todo',pinned:1,text:'# 제목\n[ ] 하나\n[x] 둘'});
    setNav('memo');await wait(500);
    const te=document.querySelector('#cork .stk[data-id="'+td.id+'"]');
    check('todo sticky shows title and items',te.querySelector('.stk-tt').value==='제목'&&te.querySelectorAll('.tk').length===1&&te.querySelector('.tk-fold').textContent==='완료 1');
    te.querySelector('.tk:not(.done) input').click();await stkFlush();
    check('todo sticky check is saved',(await api('/api/sticky/pinned')).some(r=>r.id===td.id&&r.text==='# 제목\n[x] 하나\n[x] 둘'));
    await openPins();
    const pc=document.querySelector('#pinDlg .pn[data-pid="'+td.id+'"]');
    check('pinned popup shows the memo with done items folded',!!pc&&$('#pinDlg .pn-box').getBoundingClientRect().right>=pc.getBoundingClientRect().right&&pc.textContent.includes('완료 2')&&!pc.querySelector('.tk'));
    pinsClose();
    const ck=$('#cork').getBoundingClientRect();
    $('#cork').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:ck.right-20,clientY:ck.bottom-20}));
    const ctxT=$('.ctxmenu')?$('.ctxmenu').textContent:'';await wait(50);dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
    check('board right-click menu closes with Esc',!$('.ctxmenu'));
    check('board right-click offers new memos',ctxT.includes('새 메모')&&ctxT.includes('새 할 일 메모'));
    // 오늘 화면 보기 설정 (2.50): 기본값은 예전 조건과 똑같고, 바꾼 것만 달라진다
    {const allWas=all,tvWas=ui.tv,now0=new Date(),R=['담당자','개발담당자','담당자,개발담당자','관람자','추가됨','연관','배포요청','담당자,배포요청'],ST=['접수','백로그','개발중','진행','최종확인요청','완료','작업완료','중단','보류','처음 보는 상태'];
     all=[];let id=900000;R.forEach(r=>ST.forEach(s=>[0,2,5,30].forEach(d=>[0,1].forEach(star=>all.push({issue_id:++id,subject:'t'+id,project:id%2?'[BC] 가':'[DR] 나',tracker:'작업',rm_status:s,roles:r,starred:star,author_id:id%5?1:cfg.meId||7,author:'x',updated_on:new Date(now0-d*864e5-6e4).toISOString()})))));
     const ids=l=>l.map(n=>n.issue_id).join(),same=(a,b)=>ids(a)===ids(b);ui.tv=undefined;
     const P=todayPlan(),old=all.filter(isNow),oldIds=new Set(old.map(n=>n.issue_id));
     check('today view defaults match the old rules',same(P.now,old)&&same(P.star,all.filter(n=>n.starred))&&same(P.dev,all.filter(n=>tierOf(n)==='dev'&&isActive(n)))&&same(P.watch,all.filter(n=>tierOf(n)==='watch'&&isActive(n)))&&same(P.recent,all.filter(n=>isMy(n)&&!oldIds.has(n.issue_id)&&ageDays(n)<=3))&&!P.mine.length&&!P.added.length);
     ui.tv={st:{'완료':true}};let Q=todayPlan().now;
     check('today view can show finished issues for a limited time',Q.some(n=>n.rm_status==='완료')&&!Q.some(n=>n.rm_status==='완료'&&ageDays(n)>=7)&&!Q.some(n=>n.rm_status==='작업완료'));
     ui.tv=TV_PRE[2][1]();Q=todayPlan();
     check('today view can show only received issues',Q.now.length>0&&Q.now.every(n=>stOf(n)==='대기'&&tvKinds(n).includes('me'))&&!Q.watch.length&&!Q.dev.length&&!Q.recent.length);
     ui.tv={who:{watch:'now',star:'off'},xp:['[DR] 나']};Q=todayPlan();
     check('today view follows roles and projects',!Q.star.length&&Q.now.some(n=>tierOf(n)==='watch')&&!Q.now.some(n=>n.project==='[DR] 나'));
     all=allWas;ui.tv=tvWas;setNav('today');todayWide=true;renderAll();openTodayView();await wait(50);
     const r0=$('#tvDlg [data-f="who:dev:off"]');r0.click();await wait(30);
     check('today view panel changes the setting',tvWho('dev')==='off'&&!!$('#tvDlg [data-f=reset]'));
     tvClose();ui.tv=tvWas;saveUI();renderAll()}
    {setNav('todo');openNote(all[0].issue_id);await wait(200);const w=$('#center .notewrap'),W=w.getBoundingClientRect(),m=w.querySelector('.notemain').getBoundingClientRect(),d=$('#noteside')?.getBoundingClientRect();
     check('note without the list is centred with its side panel',!d||Math.abs((m.left-W.left)-(W.right-d.right))<=2,[m.left-W.left,d&&W.right-d.right])}
    {const A=all.slice(0,4).map(n=>n.issue_id);tabs=[];tabLast=null;cur=null;setNav('memo');
     for(const id of A.slice(0,3)){setNav('today');openNote(id);setNav('summary');setNav('today');setNav('memo')}
     check('plain clicks never add tabs',tabs.length===1,tabs);
     setNav('today');openNote(A[0]);openNote(A[1],{bg:true});setNav('memo');setNav('today');openNote(A[3],{bg:true});
     check('new tabs open only on request',tabs.length===3&&tabs.includes(A[1])&&tabs.includes(A[3])&&nav==='today',tabs);
     tabs=[];tabLast=null;cur=null;setNav('today')}
    // 통합 검색 (Ctrl+Shift+F): 팝업이 열리고 내 노트 · 레드마인 줄이 보이며, Esc 로 닫힌다. 목록 위 내 노트/레드마인 스위치는 없어졌다
    if($('#wdlg.show'))$('#wyes')?.click();await wait(30);     // 처음 켤 때 뜨는 패치 노트 창은 닫고 본다
    check('scope switch is gone',!$('#qscope'));
    dispatchEvent(new KeyboardEvent('keydown',{key:'F',code:'KeyF',ctrlKey:true,shiftKey:true,bubbles:true}));await wait(30);
    check('integrated search opens with Ctrl+Shift+F',gs.open&&document.activeElement?.id==='gsQ');
    $('#gsQ').value='93599';$('#gsQ').dispatchEvent(new Event('input'));await wait(30);
    check('integrated search lists my note and a Redmine row',gs.list.some(x=>x.k==='note'&&x.id===93599)&&gs.list.some(x=>x.k==='rmgo'||x.k==='rm')&&!!$('#gs .gs-prev .gs-pt'));
    $('#gsQ').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    check('integrated search closes with Esc',!gs.open);
    // 오늘 화면에서 빼기: ✕ 로 빼면 '뺀 n개'로 옮겨 가고, 되돌리면 다시 보인다 (설정 저장 API 사용)
    ui.listFull=true;setNav('today');todayWide=true;renderAll();await wait(30);     // 접은 목록이 아닌 펼친 목록에서 본다
    const hideId=+($('#list [data-thide][data-back=""]')?.dataset.thide||0);
    if(hideId){
      await todayHide(hideId);await wait(30);
      check('remove from today moves the row to the hidden list',todayHid(all.find(x=>x.issue_id===hideId))&&!!$('#list [data-thtog]'));
      await todayHide(hideId,true);await wait(30);
      check('restore puts the row back on today',!todayHid(all.find(x=>x.issue_id===hideId))&&!!$(`#list [data-thide="${hideId}"][data-back=""]`));
    }
    todayWide=wideWas;ui.listFull=fullWas;renderAll();
    // 바로가기 패널 · 단축키 (2.52): 휠을 누르는 동안만 열리고, 칸 위에서 떼야 실행된다
    {const holdWas=ui.pieHold,miceWas=ui.pieMouse,pieWas=ui.pie,keepWas=ui.pieKeep,keysWas=ui.keys,ev=(t,x,y,btn=1,buttons=4)=>{const e=new MouseEvent(t,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:btn,buttons});(document.elementFromPoint(x,y)||document.body).dispatchEvent(e);return e};
    delete ui.pie;delete ui.pieMouse;ui.pieHold=200;ui.pieKeep=[];ui.keys={};setNav('memo');await wait(100);const cx=innerWidth/2,cy=innerHeight/2;
    ev('mousedown',cx,cy);const early=!!$('#pie');await wait(60);ev('mouseup',cx,cy,1,0);await wait(260);check('short wheel click does not open the panel',!early&&!$('#pie'));
    ev('mousedown',cx,cy);await wait(260);check('holding the wheel opens the panel',!!$('#pie')&&pie.hold);ev('mouseup',cx,cy,1,0);await wait(150);
    ui.pieMouse=['Ctrl+M3'];ev('mousedown',cx,cy);await wait(260);check('only the chosen mouse button opens it',!$('#pie'));delete ui.pieMouse;
    ev('mousedown',cx,cy);await wait(260);check('wheel press opens the panel',!!$('#pie')&&document.querySelectorAll('#pie .pie-it').length===6);
    ev('mousemove',cx,cy-30);check('panel center is not selectable',pie.sel===-1);ev('mouseup',cx,cy-30,1,0);await wait(150);
    check('release in the center only closes',!$('#pie')&&nav==='memo');
    ev('mousedown',cx,cy);await wait(260);ev('mousemove',cx,cy-110);check('slice under the cursor is highlighted',document.querySelectorAll('#pie .pie-it.on').length===1&&$('#pie .pie-it.on').dataset.pi==='0');
    ev('mouseup',cx,cy-110,1,0);await wait(250);check('release on a slice runs it',!$('#pie')&&nav==='today');
    setNav('memo');ui.pieHold=0;ev('mousedown',cx,cy);const now=!!$('#pie');ev('mouseup',cx,cy,1,0);await wait(150);check('instant mode opens at once and stays open after release',now&&!!pie.el);
    ev('mousemove',cx,cy-110,0,0);ev('mousedown',cx,cy-110,0,1);ev('mouseup',cx,cy-110,0,0);await wait(250);check('instant mode runs the clicked item',!pie.el&&nav==='today');
    ev('mousedown',cx,cy);ev('mouseup',cx,cy,1,0);ev('mousedown',cx,cy);ev('mouseup',cx,cy,1,0);await wait(150);check('pressing the wheel again closes it',!pie.el&&nav==='today');
    ui.pieKeep=['blank'];const kept=ev('mousedown',cx,cy);check('kept zones stay with the browser',!kept.defaultPrevented&&!$('#pie'));
    const kd=(code,o={})=>{const e=new KeyboardEvent('keydown',{code,key:code.replace('Key','').toLowerCase(),bubbles:true,cancelable:true,...o});document.body.dispatchEvent(e);return e};
    ui.keys={downloads:['Ctrl+K'],'go:todo':['F2','Alt+U'],tabClose:[]};
    check('freed browser keys stay blocked',kd('KeyJ',{ctrlKey:true}).defaultPrevented&&!$('#dlpanel.show')&&kd('KeyW',{ctrlKey:true}).defaultPrevented);
    kd('F2',{key:'F2'});check('a screen can have its own key',nav==='todo');setNav('memo');kd('KeyU',{altKey:true});check('a feature can have several keys',nav==='todo');
    check('key conflicts are refused',!!keyCheck('Ctrl+K','app:save').block&&!!keyCheck('Ctrl+Q','ctx:copy').block&&!!keyCheck('A','app:gsearch').block&&!keyCheck('Ctrl+J','app:save').block);
    {const id=all[0].issue_id;pieSave(null);setNav('history');openNote(id);await wait(60);const on=()=>[...document.querySelectorAll(`[data-piemark="${id}"]`)].filter(e=>!e.hidden).length;const none=on();await pieToggle({t:'note',k:id});const some=on();await pieToggle({t:'note',k:id});
    check('notes in the panel are marked while they are in it',none===0&&some>0&&on()===0)}
    {const ce=$('#center'),tall=()=>{const f=document.createElement('div');f.style.height='4000px';($('.notemain')||ce).appendChild(f);ce.scrollTop=900},[a1,a2]=all.map(n=>n.issue_id);
    if(a2){tabs=[];setNav('history');openNote(a1);await wait(60);tall();const down=ce.scrollTop;openNote(a2);const fresh=ce.scrollTop;tall();openNote(a1,{newTab:true});await pieRun({t:'note',k:a2});await wait(60);check('a newly opened note and a panel note start at the top',down===900&&fresh===0&&ce.scrollTop===0)}}
    setNav('memo');openNote(all[0].issue_id);await wait(60);gotoMemo(todayStr());await memoReady;check('going to a memo day leaves the note opened on the memo screen',memoOn()&&!!$('#cork'));
    ui.pieHold=holdWas;ui.pieMouse=miceWas;ui.pie=pieWas;ui.pieKeep=keepWas;ui.keys=keysWas;saveUI();setNav('today');await wait(50)}
    check('no uncaught full-page script errors',window.__smokeErrors.length===0);
    result.textContent=JSON.stringify({ok:true,checks:checks.length});
  }catch(error){result.textContent=JSON.stringify({ok:false,checks:checks.length,error:String(error.stack||error),scriptErrors:window.__smokeErrors})}
})();
