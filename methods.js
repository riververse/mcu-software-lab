/* 首页和软件站共用一套案例、历史与反馈。推荐记录只含日期、组号和关联周，
 * 不写入周任务或能力档案。正文全用 textContent，示例中的 HTML 始终作为源码显示。 */
(()=>{
  'use strict';
  const P=window.RiverMethodPath,S=window.RiverStudy;
  if(!P?.units)return;
  const {units,groups,weekNames,fields,url,lookup,practice}=P;
  const key='river.software.days.v1';
  const $=(s,e=document)=>e.querySelector(s);
  const day=()=>S?.date()||new Date(Date.now()+28800000).toISOString().slice(0,10);
  const num=i=>String(i+1).padStart(2,'0');
  const node=(tag,cls,str)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(str!==undefined)n.textContent=str;
    return n;
  };
  const button=(cls,name,click)=>{
    const b=node('button',cls,name);b.type='button';b.onclick=click;return b;
  };
  const link=(cls,name,path)=>{
    const a=node('a',cls,name);a.href=path;return a;
  };
  const read=k=>{try{const a=JSON.parse(localStorage.getItem(k));if(Array.isArray(a))return a}catch{}return []};
  const records=()=>read(key).filter(r=>r&&/^\d{4}-\d\d-\d\d$/.test(r.day)&&lookup(r.id)?.key===r.id);
  const labels=g=>g.ids.map(id=>units[id].name).join(' · ');
  const reference=g=>practice[g.key]?'第 '+g.week+' 周 · '+weekNames[g.week]:fields[Math.floor(g.key/100)];
  function currentWeek(){
    const checked=new Set(window.RiverPath?.done()||read('river.course.days.v2'));
    for(let i=1;i<=12;i++)for(let j=1;j<=6;j++)if(!checked.has(i+'-'+j))return i;
    return 12;
  }
  /** 固定当天选题，避免读到一半被下一题替换。先答疑和复习，再看本周、
   * 已过周次的遗漏与后续可迁移方法。前端和数据库最后轮到，也可手动查阅。 */
  function pick(){
    const log=records(),today=day(),week=currentWeek(),past=log.find(x=>x.day===today);
    if(past)return {...past,group:lookup(past.id)};
    const states=new Map((S?.load()||[]).map(x=>[x.url,x.state]));
    const done=id=>['done','resolved'].includes(states.get(url(id)));
    const pending=kind=>groups.flatMap(g=>g.ids).find(n=>states.get(url(n))===kind);
    const previous=log.filter(x=>x.day<today);
    const used=g=>previous.find(x=>x.id===g.key)?.day||'';
    const open=groups.filter(g=>!g.ids.every(done));
    const pool=open.length?open:groups;
    const priority=g=>g.week===week?0:g.week>0&&g.week<week?1:g.week?2:3;
    const revisit=pending('ask')||pending('review');
    // 同一条疑问隔天可再追，连续两天后留在目录，穿插一组新方法。
    const repeat=revisit&&!(previous.length>=2&&previous.slice(0,2).every(x=>x.id===lookup(revisit).key));
    const group=repeat?lookup(revisit):pool.slice().sort((a,b)=>Number(!!used(a))-Number(!!used(b))||
      (used(a)&&used(b)?used(a).localeCompare(used(b)):priority(a)-priority(b))||a.index-b.index)[0];
    const first=repeat?revisit:group.ids.find(n=>!done(n))||group.key;
    const row={day:today,id:group.key,first,week,revisit:!!repeat};
    try{localStorage.setItem(key,JSON.stringify([row,...previous].slice(0,120)))}catch{}
    return {...row,group};
  }
  function snippet(item){
    const area=node('div','wm-code'),top=node('div','wm-cap'),pre=node('pre');
    pre.tabIndex=0;
    const copy=button('wm-copy','复制片段',async()=>{
      try{await navigator.clipboard.writeText(item.code);copy.textContent='已复制'}
      catch{const r=document.createRange(),s=getSelection();r.selectNodeContents(pre);s.removeAllRanges();s.addRange(r);copy.textContent='已选中，请复制'}
    });
    top.append(node('strong','',item.language),copy);
    pre.append(node('code','',item.code));area.append(top,pre);return area;
  }
  function concept(id){
    const x=units[id],pane=node('div','wm-unit');
    pane.dataset.method=id;
    pane.append(node('h3','wm-title',x.name),node('p','wm-problem',x.problem),node('p','wm-text',x.principle),
      snippet(x),node('p','wm-text',x.example));
    for(const [head,s] of [['迁移到工程',x.transfer],['换个条件验证',x.check]]){
      const block=node('div','wm-note');block.append(node('b','',head),node('p','',s));pane.append(block);
    }
    const src=link('wm-src','参考 · '+x.source[0]+' ↗',x.source[1]);src.target='_blank';src.rel='noopener noreferrer';
    pane.append(src);
    if(S)pane.append(S.bar({url:url(id),title:'软件方法 · '+x.name}));
    return pane;
  }
  /** 切换组内概念时只改变可见性，保留刚试过的输入、代码和未保存疑问。 */
  function lesson(g,first,compact){
    const main=node('div','wm-body');
    if(g.key===111&&first===111){
      const lab=node('div','wm-bridge');
      main.append(node('p','wm-intro','消息入队后，收件人可能还没收到。驱动也一样。把同步读取换成异步提交后，旧缓存里的 19.0 ℃ 可能会被当成本次读数。切换平台核对字节序，再点「模拟只提交」，看上层何时才能发布新值。'),lab);
      window.RiverBridgeLab?.mount(lab,true);
    }
    if(g.key===507&&window.RiverQueueLab){
      const lab=node('div','wm-queue');main.append(lab);RiverQueueLab.mount(lab);
    }
    if(practice[g.key]){
      const why=node('div','wm-apply');
      why.append(node('b','','第 '+g.week+' 周怎么用'),node('span','',practice[g.key]));main.append(why);
    }
    const part=node('div','wm-part');
    if(practice[g.key])part.append(node('h3','wm-analogy','软件里的同一问题　'+g.software));
    const tabs=node('div','wm-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','切换本组软件方法');
    const body=g.ids.map(concept);
    function select(id){
      body.forEach((pane,j)=>{
        pane.hidden=g.ids[j]!==id;
        tabs.children[j].setAttribute('aria-pressed',String(!pane.hidden));
      });
      if(!compact&&(id!==first||location.hash.startsWith('#way-'))){
        history.replaceState(history.state,'','#way-'+id);
        document.title=units[id].name+' · 软件方法 · RIVER';
      }
    }
    g.ids.forEach((id,j)=>{
      const b=button('wm-tab','',()=>select(id));b.dataset.id=id;
      b.append(node('small','',num(j)),node('span','',units[id].name));
      tabs.append(b);
    });
    if(g.key===111&&first!==111){
      const more=node('details','wm-answer'),lab=node('div','wm-bridge');
      more.append(node('summary','','展开本组桥接实验 · 消息渠道与驱动平台'),lab);
      more.ontoggle=()=>{if(more.open&&!lab.children.length)window.RiverBridgeLab?.mount(lab,true)};
      main.prepend(more);
    }
    part.append(tabs,...body);main.append(part);
    select(g.ids.includes(first)?first:g.key);
    const action=node('div','wm-exercise');
    action.append(node('strong','','把这几种方法放在一起'),node('p','',g.task));
    const solution=window.RiverMethodAnswers?.[g.key];
    if(solution){
      const toggle=node('details','wm-answer');
      toggle.append(node('summary','','看一组推导与反例'),node('p','',solution));action.append(toggle);
    }
    main.append(action);return main;
  }
  function title(g,daily,compact){
    const top=node('div','wm-head');
    const cue=g.key!==daily.id?'按组阅读':daily.revisit?'疑问与复练':g.week===daily.week?'本周配套':'每日选读';
    top.append(node('div','wm-label',cue+'　/　第 '+num(g.index)+' 组　·　'+reference(g)),
      node(compact?'h4':'h1','wm-question',g.title),node('p','wm-names',labels(g)));
    return top;
  }
  function historyBox(visit){
    const old=records().filter(r=>r.day<day()).slice(0,14);
    if(!old.length)return null;
    const details=node('details','wm-history');
    details.append(node('summary','','回看往期 · '+old[0].day.slice(5).replace('-',' / ')));
    for(const r of old){
      const g=lookup(r.id),b=button('wm-old','',()=>visit(g.key));
      b.append(node('small','',r.day.slice(5)),node('span','',labels(g)));details.append(b);
    }
    return details;
  }
  /** 首页只展开一组，切换与回看均不需要离开每日规划。 */
  function home(host){
    const daily=pick();let group=daily.group;
    host.classList.add('wm','wm-home');host.dataset.day=daily.day;
    function render(g,opened=false){
      group=g;
      const wrap=node('div','wm-overview'),lead=node('div','wm-brief');
      lead.append(node('h3','wm-kicker','每日软件方法'),title(g,daily,true));
      const actions=node('div','wm-controls'),view=node('div','wm-full');view.hidden=true;
      const open=button('wm-open','在这里读 ↓',()=>{
        if(view.hidden&&!view.children.length)view.append(lesson(g,g===daily.group?daily.first:g.key,true));
        view.hidden=!view.hidden;open.textContent=view.hidden?'在这里读 ↓':'收起课程 ↑';
        open.setAttribute('aria-expanded',String(!view.hidden));
      });
      open.setAttribute('aria-expanded','false');
      const visit=id=>{
        const dirty=[...host.querySelectorAll('.rv-edit:not([hidden]) textarea')].find(n=>n.value.trim()&&!n.closest('label[hidden]'));
        if(dirty){
          if(view.hidden)open.click();
          const id=dirty.closest('.wm-unit').dataset.method;
          $('.wm-tab[data-id="'+id+'"]',host).click();
          dirty.focus();
          const msg=$('.rv-msg',dirty.closest('.rv-study'));
          if(msg)msg.textContent='先保存或收起正在编辑的记录，再切换到另一组。';
          return;
        }
        render(lookup(id),!view.hidden);
        host.scrollIntoView({block:'start'});$('.wm-open',host).focus({preventScroll:true});
      };
      actions.append(open);
      if(g!==daily.group)actions.append(button('wm-more','回到今日',()=>visit(daily.id)));
      actions.append(button('wm-more','换一组 ↻',()=>visit(groups[(g.index+1)%groups.length].key)));
      actions.append(link('wm-more','全部方法 ↗',url(g.key)));
      wrap.append(lead,actions);
      const log=historyBox(visit);
      host.replaceChildren(wrap);
      if(log)host.append(log);
      host.append(view);if(opened)open.click();
    }
    render(group);
    const changeDay=()=>{
      if(!document.hidden&&host.dataset.day!==day()&&$('.wm-full',host)?.hidden){
        document.removeEventListener('visibilitychange',changeDay);
        document.removeEventListener('river-today-ready',changeDay);
        home(host);
      }
    };
    document.addEventListener('visibilitychange',changeDay);
    document.addEventListener('river-today-ready',changeDay);
  }
  // 与方法编号的百位对应。图标随离线读本一起分发，无需加载图标字体。
  const paths={
    book:'M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20',
    down:'M6 9L12 15L18 9',arrow:'M5 12H19M13 6L19 12L13 18',
    find:'M17 10A7 7 0 1 0 3 10A7 7 0 1 0 17 10M15 15L21 21',
    clear:'M6 6L18 18M6 18L18 6',tick:'M4 12L9 17L20 6',
    0:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
    1:'M9 3H15V8H9ZM3 16H9V21H3ZM15 16H21V21H15ZM12 8V12M6 16V12H18V16',
    2:'M8 3L14 13H2ZM12 18A4 4 0 1 0 4 18A4 4 0 1 0 12 18M15 14H22V21H15Z',
    3:'M9 6L3 12L9 18M15 6L21 12L15 18M10 12H14',
    4:'M4 6A8 3 0 1 0 20 6A8 3 0 1 0 4 6V18A8 3 0 0 0 20 18V6M4 12A8 3 0 0 0 20 12',
    5:'M3 7H20L16 3M21 17H4L8 21M6 12H18',
    6:'M3 5H21V19H3ZM3 10H21M9 10V19',
    7:'M12 2L20 5V11Q20 17 12 22Q4 17 4 11V5ZM8 11L11 14L16 9',
    8:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
    9:'M8 3H16M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M8 15H16',
    10:'M2 12H7L10 4L14 20L17 12H22',
    11:'M6 3V16M18 8Q18 14 6 14M9 19A3 3 0 1 0 3 19A3 3 0 1 0 9 19M21 5A3 3 0 1 0 15 5A3 3 0 1 0 21 5',
    12:'M9 5Q10 13 17 14Q10 15 9 22Q8 15 2 14Q8 13 9 5ZM18 2V9M14.5 5.5H21.5'
  };
  function icon(name){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',paths[name]);svg.append(path);return svg;
  }
  // 切换文章会重建目录。仅在当前页面里延续检索条件，避免把工作中的搜索词存入记录。
  const filter={category:0,query:''};
  const fieldOrder=[0,1,2,3,5,7,9,10,11,12,8,4,6];
  const categoryName=id=>fields[id]||'全部分类';

  /** 分类是一个展开按钮和一组互斥的选项。焦点移动时不筛选，确认后再刷新结果。 */
  function categoryPicker(refresh){
    const wrap=node('div','wm-picker'),menu=node('div','wm-options');
    const trigger=button('wm-filter','',event=>menu.hidden?open(event.detail===0):close(true));
    trigger.setAttribute('aria-controls','wm-categories');
    trigger.setAttribute('aria-expanded','false');
    menu.hidden=true;menu.id='wm-categories';menu.setAttribute('role','group');
    menu.setAttribute('aria-label','按类别筛选');
    const choices=fieldOrder.map(id=>{
      const option=button('wm-option','',()=>{
        filter.category=id;close(true);refresh();
      });
      option.append(icon(id),node('span','',categoryName(id)),icon('tick'));
      menu.append(option);return option;
    });
    const active=()=>choices[fieldOrder.indexOf(filter.category)];
    function update(){
      trigger.replaceChildren(icon(filter.category),node('span','',categoryName(filter.category)),icon('down'));
      trigger.setAttribute('aria-label','筛选分类，当前为'+categoryName(filter.category));
      trigger.classList.toggle('wm-filtered',!!filter.category);
      choices.forEach(b=>b.setAttribute('aria-pressed',String(b===active())));
    }
    function outside(event){if(!wrap.contains(event.target))close(false)}
    function dismiss(){close(false)}
    function close(restore){
      menu.hidden=true;
      trigger.setAttribute('aria-expanded','false');
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('focusin',outside);
      window.removeEventListener('hashchange',dismiss);
      if(restore)trigger.focus({preventScroll:true});
    }
    function open(keyboard){
      trigger.setAttribute('aria-expanded','true');
      menu.hidden=false;
      document.addEventListener('pointerdown',outside);
      document.addEventListener('focusin',outside);
      window.addEventListener('hashchange',dismiss);
      if(keyboard)active().focus({preventScroll:true});
      menu.scrollIntoView({block:'nearest'});
      active().scrollIntoView({block:'nearest'});
    }
    wrap.onkeydown=event=>{
      const i=choices.indexOf(event.target);
      if(event.key==='Escape'&&!menu.hidden){
        event.preventDefault();event.stopPropagation();close(true);return;
      }
      if(i===-1){
        if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();open(true)}
        return;
      }
      // 第一项独占一行。手机横屏和小平板每行能放四项，上下键也应沿原列移动。
      const columns=getComputedStyle(menu).gridTemplateColumns.split(' ').length;
      const last=choices.length-1;
      const target={ArrowUp:Math.max(0,i-columns),ArrowDown:i===0?1:i+columns>last?i:i+columns,
        ArrowRight:Math.min(last,i+1),ArrowLeft:Math.max(0,i-1),Home:0,End:last}[event.key];
      if(typeof target==='number'){event.preventDefault();choices[target].focus()}
    };
    wrap.append(trigger,menu);
    return {wrap,update,close};
  }
  function directory(g,daily){
    const panel=node('nav','wm-index');panel.setAttribute('aria-label','按问题查软件方法');
    const inner=node('div','wm-desk-index');inner.id='wm-catalog';
    const caption=node('strong','wm-directory-title','方法目录');
    const toggle=button('wm-drawer','方法目录',()=>show(!panel.classList.contains('wm-shown')));
    toggle.setAttribute('aria-controls',inner.id);
    toggle.setAttribute('aria-expanded','false');
    toggle.append(icon('down'));
    function show(visible){
      panel.classList.toggle('wm-shown',visible);
      toggle.setAttribute('aria-expanded',String(visible));
      if(visible)revealCurrent();
      else picker.close(false);
    }
    const head=node('div','wm-index-top'),today=link('wm-now','今日选读','#home');
    today.append(icon('arrow'));
    head.append(icon('book'),caption,toggle,today);
    const box=node('div','wm-find');
    const search=node('input','wm-search');search.type='search';search.placeholder='查方法或问题';
    search.setAttribute('aria-label',search.placeholder);search.autocomplete='off';search.value=filter.query;
    const clear=button('wm-clear','',()=>reset(false));
    clear.setAttribute('aria-label','清空搜索');clear.append(icon('clear'));
    box.append(icon('find'),search,clear);
    const tools=node('div','wm-tools'),picker=categoryPicker(paint);
    const count=node('span','wm-size');count.setAttribute('role','status');
    const remove=button('wm-remove','',()=>{filter.category=0;paint();$('.wm-filter',tools).focus()});
    remove.setAttribute('aria-label','取消分类筛选');remove.append(icon('clear'));
    tools.append(picker.wrap,remove,count);
    inner.append(box,tools);
    const log=historyBox(id=>{location.hash='#way-'+id});if(log)inner.append(log);
    const list=node('div','wm-list');
    function reset(all){
      if(all)filter.category=0;
      filter.query=search.value='';paint();search.focus();
    }
    function revealCurrent(){
      const a=$('[aria-current]',list);
      if(a&&list.clientHeight&&(a.offsetTop<list.scrollTop||a.offsetTop+a.offsetHeight>list.scrollTop+list.clientHeight))
        list.scrollTop=a.offsetTop-list.clientHeight/3;
    }
    function paint(){
      filter.query=search.value;
      const q=filter.query.toLowerCase().trim(),category=filter.category;
      let matched=0;
      picker.update();remove.hidden=!category;clear.hidden=!filter.query;
      list.replaceChildren();
      for(const row of groups){
        const matches=row.ids.filter(id=>(!category||Math.floor(id/100)===category)&&
          (!q||[row.title,row.software,practice[row.key],units[id].name,units[id].problem,units[id].language].join(' ').toLowerCase().includes(q)));
        if(!matches.length)continue;
        matched+=matches.length;
        const a=link('wm-entry','','#way-'+matches[0]);
        const names=matches.map(id=>units[id].name).join(' · ');
        const topic=node('span','wm-topic',practice[row.key]?row.title:names);
        if(practice[row.key])topic.append(node('small','wm-subtopic',names));
        a.append(node('span','wm-n',num(row.index)),topic);
        a.title=row.title;
        if(row===g)a.setAttribute('aria-current','page');
        if(row===daily.group)a.dataset.pick='today';
        list.append(a);
      }
      count.textContent=list.children.length+' 组 · '+matched+' 个方法';
      if(!matched){
        const empty=node('div','wm-empty');
        empty.append(node('span','','没有符合条件的方法'),button('wm-reset','清空筛选',()=>reset(true)));
        list.append(empty);
      }
      list.scrollTop=0;
    }
    search.oninput=paint;
    search.onkeydown=event=>{
      if(event.isComposing||event.keyCode===229)return;
      if(event.key==='Enter')$('.wm-entry',list)?.click();
      if(event.key==='Escape'&&search.value){event.preventDefault();event.stopPropagation();reset(false)}
    };
    panel.onkeydown=event=>{
      if(event.key==='Escape'&&panel.classList.contains('wm-shown')){
        show(false);toggle.focus();
      }
    };
    // 重选正在看的文章不会触发 hashchange，手机上也应合起目录。
    panel.onclick=event=>{
      const a=event.target.closest('a');
      if(!a||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      if(a===today){filter.query='';filter.category=0}
      if(a.hash===location.hash&&panel.classList.contains('wm-shown')){
        show(false);toggle.focus();
      }
    };
    paint();inner.append(list);panel.append(head,inner);
    requestAnimationFrame(revealCurrent);
    return panel;
  }
  function render(id){
    const desk=$('#desk'),daily=pick(),g=lookup(id)||daily.group;
    const first=lookup(id)?Number(id):daily.first;
    document.title=units[first]?.name+' · 软件方法 · RIVER';
    $('#stage').replaceChildren();
    const shell=node('div','wm wm-page'),main=node('div','wm-main');
    main.append(title(g,daily,false),lesson(g,first,false));
    const footer=node('div','wm-foot');
    const prev=groups[g.index-1],next=groups[g.index+1];
    footer.append(prev?link('wm-more','← 上一组','#way-'+prev.key):link('wm-more','系统推演 ↗','#proof-offset'),
      next?link('wm-more','下一组 · '+units[next.key].name+' →','#way-'+next.key):link('wm-more','回到今日 ↑','#home'));
    main.append(footer);
    shell.append(directory(g,daily),main);desk.replaceChildren(shell);
    document.dispatchEvent(new Event('learning-topic-change'));
    return true;
  }
  function summary(){
    const {group}=pick();
    return '每日软件方法推荐第 '+num(group.index)+' 组（'+labels(group)+'）。'+group.title+
      ' 这里只是推荐，掌握程度以反馈为准。结合当前主线，一起解释这组方法怎样取舍。';
  }
  window.RiverMethods={render,pick,summary};
  const here=$('#daily-method');if(here)home(here);
})();
