/* 知识目录与文章路由。正文和案例共用方法编号，显式点击“开始阅读”
 * 才进入阅读器。目录只读续读位置，搜索字符串与筛选条件仅存在当前页面内存。 */
(() => {
  'use strict';
  const index = window.RiverReadingIndex, state = window.RiverReading;
  const desk = document.getElementById('desk');
  const numbering = n => String(n).padStart(2,'0');
  const articleHref = a => '#read-' + a.id;
  const topic = {id:'columns', query:'', target:''};
  const siteTitle = 'MCU 软件技术探索实验室';
  const home = hash => state.homeHref(hash);
  const el = (tag,cls,label) => {
    const n = document.createElement(tag);
    if(cls) n.className = cls;
    if(label != null) n.textContent = label;
    return n;
  };
  function link(cls,label,href) {
    const n = el('a',cls,label);
    n.href = href;
    return n;
  }
  function button(cls,label,act) {
    const n = el('button',cls,label);
    n.type = 'button';
    n.addEventListener('click',act);
    return n;
  }
  const theory = window.RiverTheoryPath.order(window.RiverTheory);
  const proofs = Object.values(window.RiverDepth);
  // 旧推演、原理解说与 C 实验沿用真实目标。摘要保留故障现象，便于按描述查找。
  const models = [
    ...proofs.map(a => ({type:'系统推演', href:'#proof-' + a.id, title:a.title, description:a.question,
      terms:[a.lead,a.value]})),
    ...theory.map(a => ({type:a.reference?'基础备查':'实时与并发', href:'#cs-' + a.id,
      title:a.title, description:a.question || a.subtitle, terms:[a.caseText,a.hook,a.section]})),
    ...window.RiverChapters.map(a => ({type:'工程实验', href:a.href, title:a.area+' · '+a.scene,
      description:a.title, terms:[a.problem,a.keywords,a.ability]}))
  ];
  const methodNames = g => g.ids.map(id => window.RiverMethodPath.units[id].name).join('、');
  const lab = a => a && ['#way-111','#way-105','#way-103','#way-507','#cs-priority'].includes(a.lab);
  const rowTime = a => a.mins ? a.mins + ' 分钟' : '短读';
  const present = a => state.record(a.id);
  const resume = a => a.sections.find(s => s.id === present(a).section);
  // 标题在窄屏上尽量沿语义断行，避免把「提交」这样的双字词拆到两行。
  const words = typeof Intl.Segmenter==='function' && new Intl.Segmenter('zh-CN',{granularity:'word'});
  function typeset(tag,cls,text) {
    const h = el(tag,cls,text);
    if(words) h.replaceChildren(...Array.from(words.segment(text), part =>
      part.isWordLike && part.segment.length<=8 ? el('span','rs-word',part.segment) : part.segment));
    return h;
  }
  /** 目录展示已经在读的内容。没有可靠记录时只展示专题导读，
   * 不从本地推荐历史倒推出用户读过哪篇，也不在站内运行第二次选题。 */
  function lead() {
    const item = index.get(state.current()) || index.get(state.software()) || index.get('async');
    const record = present(item), reading = record.status === 'reading', done = record.status === 'read';
    const cursor = reading && resume(item);
    const action = reading ? '继续阅读' : done ? '重新阅读' : '开始阅读';
    const deck = el('section','rs-lead'), intro = el('div','rs-intro');
    deck.setAttribute('aria-labelledby','rs-heading');
    const cue = reading ? '接着上次' : done ? '已读' : state.isDaily(item.id) ? '今日阅读' : '专题导读';
    const marker = el('p','rs-byline');
    marker.append(el('span','',item.topic),el('span','',cue));
    const title = typeset('h1','',item.title);
    title.id = 'rs-heading';
    intro.append(marker,title,typeset('p','rs-blurb',item.summary));
    if(cursor?.title) intro.append(el('p','rs-recall','上次读到「'+cursor.title+'」'));
    const actions = el('div','rs-actions');
    const open = link('rs-open',action,articleHref(item));
    open.append(el('span','','→'));
    actions.append(open,el('span','rs-time','阅读约 '+rowTime(item)));
    if(item.lab) actions.append(link('rs-fast',lab(item) ? '实验'+(item.labMins?'约 '+item.labMins+' 分钟':'')+' ↗' : '配套案例 ↗',item.lab));
    intro.append(actions);
    const outline = el('nav','rs-outline');
    outline.setAttribute('aria-label','直达本文小节');
    outline.append(el('strong','','本篇小节'));
    const steps = el('ol','rs-steps');
    item.sections.forEach((step,i) => {
      const line = el('li');
      const a = link('',null,articleHref(item)+'--'+step.id);
      if(cursor === step) a.setAttribute('aria-current','location');
      a.append(el('small','',numbering(i+1)),el('span','',step.title || '开场'));
      line.append(a);
      steps.append(line);
    });
    outline.append(steps);
    deck.append(intro,outline);
    return deck;
  }

  /** 文章、旧案例和原实验三种入口分列，实验不以阅读或自测为前提。 */
  function row(kind,href,title,description,side) {
    const line = el('div','rs-line'), main = link('rs-work',null,href);
    const copy = el('div','rs-caption');
    copy.append(el('strong','',title),el('span','',description));
    main.append(el('small','rs-kind',kind),copy);
    line.append(main);
    if(side) line.append(side);
    return line;
  }
  function articleRow(a,search) {
    const info = el('div','rs-side');
    const r = present(a);
    if(r.status === 'reading' || r.status === 'read') info.append(el('span','rs-progress',r.status === 'read'?'已读':'在读'));
    info.append(el('span','',rowTime(a)));
    if(lab(a)) info.append(link('rs-fast','进实验 ↗',a.lab));
    return row(search?a.kind:a.topic,articleHref(a),a.title,a.summary,info);
  }
  function caseRow(g) {
    const info = el('div','rs-side');
    info.append(el('span','',methodNames(g)));
    return row('案例 '+numbering(g.index+1),'#way-'+g.key,g.title,g.question || g.software,info);
  }
  function modelRow(m) {
    return row(m.type,m.href,m.title,m.description,link('rs-fast','直接进入 ↗',m.href));
  }
  function catalog() {
    const area = el('section','rs-catalog'), top = el('div','rs-head');
    const title = el('h2','','知识目录');
    title.id = 'rs-directory';
    area.setAttribute('aria-labelledby',title.id);
    const field = el('div','rs-field');
    const search = el('input');
    search.type = 'search';
    search.autocomplete = 'off';
    search.id = 'shelf-search';
    search.placeholder = '查知识、故障、案例编号或缩写';
    search.setAttribute('aria-label','查知识、故障、案例编号或缩写');
    search.value = topic.query;
    const clear = button('rs-clear','清除',reset);
    field.append(search,clear);
    top.append(title,field);
    const choices = el('div','rs-options'), bar = el('div','rs-tabs'), count = el('p','rs-total');
    const aside = el('div','rs-topics'), result = el('div','rs-results');
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label','按内容类型浏览');
    aside.setAttribute('role','group');
    aside.setAttribute('aria-label','按专题筛选');
    count.setAttribute('role','status');
    const columns = index.items.filter(a=>a.kind==='专栏');
    const categories = [
      ['columns','专栏',columns.length],['all','全部知识',index.items.length],
      ['cases','综合案例',index.cases.length],['models','原理与实验',models.length]
    ];
    const tabs = categories.map(([id,label,n]) => {
      const b = button('rs-tab',label,()=>{
        topic.id = id;
        topic.query = search.value = '';
        paint();
      });
      b.append(el('small','',n));
      bar.append(b);
      return b;
    });
    choices.append(bar,count);
    function reset() {
      topic.query = search.value = '';
      paint();
      search.focus();
    }
    const filters = ['全部',...index.topics];
    const filterButtons = filters.map((caption,i) => {
      const b = button('',caption,()=>{
        topic.target = i?caption:'';
        paint();
      });
      aside.append(b);
      return b;
    });
    function paint() {
      const query = topic.query.trim();
      clear.hidden = !topic.query;
      tabs.forEach((t,i)=>t.setAttribute('aria-pressed',String(!query && categories[i][0]===topic.id)));
      aside.hidden = !!query || topic.id !== 'all';
      filterButtons.forEach((t,i)=>t.setAttribute('aria-pressed',String((i?filters[i]:'')===topic.target)));
      const entries = [];
      if(query) {
        const terms = query.toLowerCase().split(/\s+/);
        const articles = index.search(query);
        const cases = index.searchCases(query);
        const lessons = models.filter(m=>{
          const full = [m.title,m.type,m.description,m.href,...m.terms].join(' ').toLowerCase();
          return terms.every(t => full.includes(t));
        });
        entries.push(...articles.map(a=>articleRow(a,true)),...cases.map(caseRow),...lessons.map(modelRow));
      } else if(topic.id === 'cases') entries.push(...index.cases.map(caseRow));
      else if(topic.id === 'models') entries.push(...models.map(modelRow));
      else {
        const items = topic.id==='columns'?columns:index.items.filter(a=>!topic.target||topic.target===a.topic);
        entries.push(...items.map(a=>articleRow(a,false)));
      }
      count.textContent = query ? '全站找到 '+entries.length+' 项' : entries.length+' 项';
      result.replaceChildren(...entries);
      if(!entries.length) {
        const blank = el('div','rs-blank');
        blank.append(el('p','','没有找到匹配的知识或案例。试试「桥接模式」「DMA」或「优先级反转」。'),button('rs-fast','返回目录',reset));
        result.append(blank);
      }
    }
    search.oninput = ()=>{topic.query=search.value;paint()};
    search.onkeydown = e=>{
      if(e.isComposing || e.keyCode === 229)return;
      if(e.key==='Enter') result.querySelector('.rs-work')?.click();
      if(e.key==='Escape'&&topic.query){e.preventDefault();reset()}
    };
    area.append(top,choices,aside,result);
    paint();
    return area;
  }

  /** 老地址进入独立实验。由文章过来时提供回到原文的短路径；
   * 不写 referrer、查询词或进度，也不拦截浏览器自己的前进和后退。 */
  let opened = null, fromArticle = null, requestedLab = '';
  // #way-103、#way-105 也可以是原案例的直链。仅点击“进实验”时展开实验，
  // 直接打开旧书签仍先定位本人要看的方法与原记录。
  document.addEventListener('click',e=>{
    const a = e.target.closest('.rs-fast,.rr-lab-link');
    if(a && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey)requestedLab = a.hash;
  });
  function leave() {
    fromArticle = opened;
    if(opened) {
      window.RiverReader.close();
      opened = null;
    }
    desk.classList.remove('rs-full');
  }
  function experiment(id) {
    if(requestedLab==='#'+id && ['way-103','way-105'].includes(id)){
      const panel = desk.querySelector('.wm-body>details.wm-answer');
      if(panel)panel.open=true;
    }
    requestedLab = '';
    const direct = fromArticle?.lab === '#'+id;
    const doc = direct ? fromArticle : id==='cs-priority' ? index.get('priority') : null;
    const box = desk.querySelector('.wm-reading-links') || desk.querySelector('.cs-kicker');
    if(!doc || !box)return;
    const back = link('rs-return',(direct?'← 返回原文':'阅读专栏')+' · '+doc.title,articleHref(doc));
    if(direct) box.querySelector('a[href="'+articleHref(doc)+'"]')?.remove();
    box.prepend(back);
  }
  function render(id) {
    const match = /^read-([a-z0-9]+(?:-[a-z0-9]+)*)(?:--([a-z0-9]+(?:-[a-z0-9]+)*))?$/.exec(id);
    const item = match && index.resolve('#'+id);
    document.getElementById('stage').replaceChildren();
    if(item) {
      opened = item;
      desk.classList.add('rs-full');
      document.title = item.title+' · '+siteTitle;
      const daily = state.isDaily(item.id);
      window.RiverReader.render(desk,item,{
        section:match[2], backHref:'#home', backLabel:'知识目录', labHref:item.lab,
        topHref:daily ? home('#today') : undefined, topLabel:daily ? '今日阅读' : undefined,
        nextTitle:item.next?.startsWith('#proof-') ? window.RiverDepth[item.next.slice(7)]?.title : index.get(item.next)?.title
      });
      return;
    }
    leave();
    document.title = '知识目录 · '+siteTitle;
    const wrap = el('div','rs-shelf');
    const head = el('div','rs-utility');
    head.append(link('','← 江河奔涌 · 今日阅读',home('#today')));
    const find = button('rs-find','查知识与实验 ↓',()=>{
      const box = document.getElementById('shelf-search');
      box.focus({preventScroll:true});
      document.getElementById('rs-directory').scrollIntoView({block:'start'});
    });
    head.append(find);
    wrap.append(head);
    if(id.startsWith('read-'))wrap.append(el('p','rs-warning','没有找到这一篇。可以用题名或案例编号在下方查找。'));
    wrap.append(lead(),catalog());
    desk.replaceChildren(wrap);
    // 回到查资料前的过滤条件。只在本次会话查找过内容才定位目录。
    const focus = topic.query || topic.id!=='columns' ? document.getElementById('rs-directory') : document.getElementById('read');
    focus.tabIndex = -1;
    if(focus.id==='read') window.scrollTo(0,0);
    else focus.scrollIntoView({block:'start'});
    focus.focus({preventScroll:true});
  }
  // 共用站群导航在单独托管时会使用发布地址；同机双击时优先回到同级源码。
  // 不修改站群公共脚本，确保其他站点的链接保持原样。
  document.addEventListener('DOMContentLoaded',()=>{
    if(location.protocol!=='file:')return;
    for(const a of document.querySelectorAll('[data-river-home],#rv-destinations a')) {
      if(a.matches('[data-river-home]') || a.pathname === '/signal-learning-lab/start/')a.href=home('');
      else if(a.getAttribute('aria-current')==='page')a.href='#home';
    }
    const book = document.querySelector('footer a[href$="signal-book.html"]');
    if(book)book.href='../首页/signal-book.html';
  });
  window.RiverShelf = {leave,render,experiment};
})();
