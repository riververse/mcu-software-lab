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
  function directory(g,daily){
    const panel=node('nav','wm-index');panel.setAttribute('aria-label','按问题查软件方法');
    const toggle=button('wm-drawer','方法目录 · '+groups.length+' 组',()=>{
      panel.classList.toggle('wm-shown');
      toggle.setAttribute('aria-expanded',String(panel.classList.contains('wm-shown')));
    });
    toggle.setAttribute('aria-expanded','false');
    const inner=node('div','wm-desk-index');
    const search=node('input','wm-search');search.type='search';search.placeholder='查方法或问题';search.setAttribute('aria-label','查方法或问题');
    const select=node('select','wm-filter');select.setAttribute('aria-label','按类别筛选');
    select.add(new Option('全部软件方法',''));
    [1,2,3,5,7,9,10,11,12,8,4,6].forEach(i=>select.add(new Option(fields[i],i)));
    const head=node('div','wm-index-top');
    head.append(link('wm-now','今日选读','#home'),node('span','wm-size',groups.length+' 组　'+Object.keys(units).length+' 个方法'));
    inner.append(head,search,select);
    const log=historyBox(id=>{location.hash='#way-'+id});if(log)inner.append(log);
    const list=node('div','wm-list');
    function paint(){
      const q=search.value.toLowerCase().trim(),category=Number(select.value);
      list.replaceChildren();
      for(const row of groups){
        const matches=row.ids.filter(id=>(!category||Math.floor(id/100)===category)&&
          (!q||[row.title,row.software,practice[row.key],units[id].name,units[id].problem,units[id].language].join(' ').toLowerCase().includes(q)));
        if(!matches.length)continue;
        const a=link('wm-entry','','#way-'+matches[0]);
        const topic=node('span','wm-topic',practice[row.key]?row.title:labels(row));
        if(practice[row.key])topic.append(node('small','wm-subtopic',labels(row)));
        a.append(node('span','wm-n',num(row.index)),topic);
        a.title=row.title;
        if(row===g)a.setAttribute('aria-current','page');
        if(row===daily.group)a.dataset.pick='today';
        list.append(a);
      }
      if(!list.children.length)list.append(node('p','wm-empty','没有匹配。清空关键词或切换到全部方法。'));
    }
    search.oninput=select.onchange=paint;
    paint();inner.append(list);panel.append(toggle,inner);
    requestAnimationFrame(()=>{
      const a=$('[aria-current]',list);
      if(a&&list.clientHeight&&a.offsetTop>list.clientHeight-50)list.scrollTop=a.offsetTop-list.clientHeight/3;
    });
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
