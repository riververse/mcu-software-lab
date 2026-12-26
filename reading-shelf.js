/* 知识目录与文章路由。正文和案例共用方法编号，显式点击“开始阅读”
 * 才进入阅读器。目录只读续读位置，搜索字符串与筛选条件仅存在当前页面内存。 */
(() => {
  'use strict';
  const index = window.RiverReadingIndex, state = window.RiverReading;
  const desk = document.getElementById('desk');
  const numbering = n => String(n).padStart(2,'0');
  const articleHref = a => '#read-' + a.id;
  const topic = {id:'columns', query:'', target:'', detailed:false};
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
  // 三个观察点都取自专栏里的合成记录。图按事件切换，只有调度图按耗时比例绘制。
  // 这里不调用阅读状态接口，翻看图解不会推进正文进度。
  const mint = '#84f5d6', apricot = '#ffbf7c', ghost = '#99bac6';
  const label = (x,y,t,size=16,c='#f0f9f9') =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${c}" text-anchor="middle">${t}</text>`;
  const trace = (d,c=mint) =>
    `<path d="${d}" stroke="${c}" opacity=".27" fill="none" stroke-width="2"/>
    <path class="rs-packet" d="${d}" stroke="${c}" fill="none" stroke-width="3" pathLength="100" stroke-dasharray="12 88" stroke-linecap="round"/>`;
  const repeat = (n,f) => Array.from({length:n},(_,i)=>f(i)).join('');
  function thermometer(step) {
    const arrived = step>0, valid = step===2, c = valid?mint:apricot;
    // 接收区与对上层公开的样本是两块存储。两者用两段传输线区分，
    // 不能让光点越过尚未放行的检查点，造成上层已经读到新值的错觉。
    return `
      <path d="M42 63V33a8 8 0 0 1 16 0v30a17 17 0 1 1-16 0" fill="#142c3f" stroke="${mint}" stroke-width="2"/>
      <path d="M50 46V78" stroke="${mint}" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="78" r="10" fill="${mint}"/>
      <path d="M67 33h9m-9 8h6m-6 8h9" stroke="${ghost}"/>
      ${arrived? `<path d="M74 77H95L111 61H148" stroke="${mint}" opacity=".65" stroke-width="2" fill="none"/>`:trace('M74 77H95L111 61H148')}
      ${repeat(7,i=>`<path d="M${157+10*i} 33v-8m0 64v8" stroke="${arrived?mint:ghost}" stroke-width="3"/>`)}
      <rect class="${arrived&&!valid?'rs-lit':''}" x="145" y="33" width="84" height="56" rx="6" fill="#103a45" stroke="${arrived?mint:ghost}" stroke-width="1.6"/>
      ${label(187,69,arrived?'00 ED':'– –',21,arrived?mint:ghost)}
      ${valid ? trace('M229 61H299') : `<path d="M229 61H299" stroke="${ghost}" stroke-dasharray="4 4"/>`}
      <circle cx="264" cy="61" r="10" fill="#0d2737" stroke="${c}"/>
      <path d="${valid?'M259 61l4 4 6-8':'M260 61h8'}" fill="none" stroke="${c}" stroke-width="2.5"/>
      <rect x="299" y="26" width="106" height="70" rx="6" stroke="${c}" stroke-width="1.5" fill="#081e2f"/>
      ${label(352,56,valid?'23.7 ℃':'19.0 ℃',24,c)}${label(352,81,valid?'第 42 次':'第 41 次',15,c)}
      ${label(50,125,'温度探头')}${label(187,125,'接收区 / 字节')}${label(352,125,'上层读数')}`;
  }
  function buffer(step) {
    const ready = step===2;
    return `${label(70,23,'发出取消')}${label(210,23,'旧传输写入')}${label(350,23,'平台归还')}
      <path d="M70 49H350" stroke="${ghost}" stroke-width="2"/>
      ${trace('M70 49H'+[71,210,350][step],ready?mint:apricot)}
      ${repeat(3,i=>`<circle cx="${70+i*140}" cy="49" r="4" fill="${i>step?ghost:i===2?mint:apricot}"/>`)}
      <circle data-move="phase" cx="${70+step*140}" cy="49" r="8" fill="${ready?mint:apricot}"/>
      ${repeat(16,i=>`<rect x="${44+i*21}" y="77" width="17" height="21" rx="2" fill="${ready?mint:apricot}" opacity="${step===0 ? .5 : .97}"/>`)}
      ${label(210,125,ready?'接收区已归还，可交给 #43':'接收区仍由 #42 占用',17,ready?mint:apricot)}`;
  }
  function bytes(step) {
    const wrong = step===1, swapped = step===2;
    const pair = step ? ['A4','01'] : ['01','A4'];
    const output = wrong ? '41,985' : '420';
    return `${label(55,22,'接收顺序')}${label(207,22,'字节权重')}${label(353,22,'光照 / lx')}
      ${repeat(2,i=>{
        const y=55+i*54, end=swapped?164-y:y, c=pair[i]==='01'?mint:apricot;
        return `<rect x="25" y="${y-19}" width="60" height="38" rx="5" stroke="${c}" fill="#082433"/>
          ${label(55,y+7,pair[i],21,c)}${trace('M85 '+y+'C140 '+y+' 136 '+end+' 173 '+end,c)}
          ${label(209,end+6,end===55?'× 256':'× 1',18,c)}
          <path d="M245 ${end}C270 ${end} 267 82 291 82" fill="none" stroke="${c}" stroke-width="1.5"/>`;
      })}${label(348,91,output,29,wrong?apricot:mint)}`;
  }
  function clock(step) {
    const x = 88+step*122, ok = step<2, c = ok?mint:apricot;
    return `<path d="M27 70H210" stroke="${mint}" stroke-width="5"/><path d="M210 70H393" stroke="${apricot}" stroke-width="5"/>
      ${repeat(29,i=>`<path d="M${39.2+i*12.2} 79v${(i+1)%5===0?14:7}" stroke="${ghost}"/>`)}
      ${label(90,117,'允许发布',16,mint)}${label(333,117,'超时丢弃',16,apricot)}
      <path d="M210 54V132" stroke="${ghost}" stroke-dasharray="4 4"/>
      <g data-move="reading"><path d="M${x-6} 42l6 9 6-9z" fill="${c}"/><circle cx="${x}" cy="70" r="8" stroke="${c}" stroke-width="3" fill="#112b3b"/>
      ${label(x,32,(99+step)+' μs',23,c)}</g>`;
  }
  function queue(step) {
    const kept = [60,100,70][step], lost = step===1;
    return `${label(180,24,'已用 '+kept+' / 100 个槽',18,mint)}
      ${repeat(120,i=>`<rect x="${24+15*(i%20)}" y="${39+14*Math.floor(i/20)}" width="11" height="10" rx="1.5" fill="${i<kept?mint:i>=100&&lost?apricot:ghost}" opacity="${i<kept||i>=100&&lost?1:i>=100?0:.23}"/>`)}
      <path d="M18 106H325" stroke="${ghost}" stroke-dasharray="3 4"/>
      ${label(370,80,'容量',16,ghost)}${label(370,101,'100',19,ghost)}
      ${lost?label(370,128,'拒绝 20',16,apricot):''}`;
  }
  function schedule(step) {
    const segments = step===0?[['日志',40,ghost],['标定',20,apricot],['控制',30,mint]]:
      [['标定',step===1?20:40,apricot],['控制',30,mint],['日志',40,ghost]];
    let start = 0, end = 0;
    const bars = segments.map(([name,length,color])=>{
      const x=36+start*3.25,w=length*3.25;
      start+=length;
      if(name==='控制')end=start;
      return `<g data-move="${name}"><rect x="${x}" y="36" width="${w-2}" height="62" rx="3" fill="${color}"/>${label(x+w/2,62,name,16,'#092233')}${label(x+w/2,84,length,17,'#092233')}</g>`;
    }).join('');
    return `${label(231,21,'截止 60 μs',16,apricot)}${bars}
      <path d="M231 29V100" stroke="#fff" stroke-dasharray="4 4" stroke-width="2"/>
      ${label(210,125,'控制完成于 '+end+' μs',18,end<=60?mint:apricot)}`;
  }
  const previews = {
    async:['第 42 次请求',thermometer,1,['0 μs','80 μs','85 μs'],
      ['提交成功。总线还在传输，上层只能读到第 41 次的值。','收到的两个字节 00 ED 已能换算出 23.7 ℃。检查还没结束，上层仍读到 19.0 ℃。','长度、状态和请求号都检查通过。第 42 次的 23.7 ℃ 现在才能用。']],
    contract:['第 43 次能复用接收区吗？',buffer,0,['101 μs','112 μs','117 μs'],
      ['业务已经超时。取消请求还没得到确认，先别复用这块内存。','第 42 次的字节这时才写进来。过早复用会让新旧数据互相覆盖。','平台确认不会再写。业务放弃和内存归还相差 16 μs。']],
    bridge:['从字节到光照',bytes,1,['平台 A','直接换 B','适配 B'],
      ['01 在前，A4 在后。按高位在前拼接，1 × 256 + 164 = 420。','B 把低字节放在前面。照旧拼接得到 164 × 256 + 1 = 41,985。','平台层先统一字节顺序，光照驱动仍按 420 处理。']],
    inject:['截止时间放大图',clock,1,['99 μs','100 μs','101 μs'],
      ['只让测试时钟走到 99 μs。距离上限还有 1 μs，结果有效。','刚好 100 μs 仍然有效。把判断误写成大于等于就会拒收。','再走 1 μs。即使数据正确，驱动也应该保留上次的有效值。']],
    capacity:['第三轮 · 每批 60 份',queue,1,['到达前','整批到达','处理后'],
      ['原有 60 份，空着 40 个槽。下一批一次要放进 60 份。','只能接收 40 份，拒绝 20 份。要全部接住，容量至少得有 120。','随后才处理 30 份。空出来的 30 个槽，救不回刚才拒掉的 20 份。']],
    priority:['单核上的执行顺序',schedule,0,['普通锁','优先级继承','持锁加倍'],
      ['日志先跑 40 μs，标定持锁还要 20 μs。控制直到截止时才开始算。','标定继承控制的优先级，日志排在控制后面。控制在 50 μs 就完成了。','继承仍开启，标定剩余耗时增至 40 μs。就算移走日志也会迟到。']]
  };

  /** 按原始 SVG 坐标追踪同一任务或游标。切换时让读者看到哪段工作被挪后。
   * 连续选择时只保留当前图，过渡只作视觉提示，不参与判定。 */
  function plot(chart,svg){
    const previous = new Map();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      for(const part of chart.querySelectorAll('[data-move]'))previous.set(part.dataset.move,part.getBBox().x);
    }
    chart.innerHTML=`<svg aria-hidden="true" viewBox="0 0 420 138">${svg}</svg>`;
    if(!previous.size)return;
    for(const part of chart.querySelectorAll('[data-move]')){
      const delta = previous.get(part.dataset.move) - part.getBBox().x;
      if(!delta)continue;
      const lift = part.dataset.move==='日志'?-22:0;
      part.animate?.([
        {transform:'translateX('+delta+'px)'},
        {transform:'translate('+delta*.55+'px,'+lift+'px)'},
        {transform:'translate(0,0)'}
      ],{duration:425,easing:'cubic-bezier(.22,.8,.25,1)'});
    }
  }

  // 短篇预演共享正文的输入与计算，避免首页和正文给出不同结论。
  // 工作坊的标题、结果、变量均按纯文本插入。只有上方固定的六幅原创图使用 SVG 模板。
  function experimentPeek(item) {
    const column = previews[item.id], model = window.RiverWorkshops?.[item.id];
    if(!column && !(model && window.RiverWorkshop?.mount))return null;
    const box = el('figure','rs-scope');
    const head = el('figcaption','rs-panel-title');
    if(!column){
      box.classList.add('rs-method');
      const host = el('div');
      head.append(el('strong','',model.title));
      box.append(head,host);
      window.RiverWorkshop.mount(host,item.id,true);
      return box;
    }
    const chart = el('div','rs-diagram');
    const keys = el('div','rs-keys');
    const note = el('p','rs-note');
    const [name,draw,selected,choices,notes] = column;
    head.append(el('strong','',name),el('span','','模拟'));
    note.setAttribute('role','status');
    keys.setAttribute('role','group');
    keys.setAttribute('aria-label','切换观察条件');
    const buttons = choices.map((value,i)=>button('',value,()=>show(i)));
    keys.append(...buttons);
    let current = -1;
    keys.addEventListener('keydown',e=>{
      const n = buttons.length;
      const i = ({ArrowRight:(current+1)%n,ArrowLeft:(current+n-1)%n,Home:0,End:n-1})[e.key];
      if(!Number.isInteger(i))return;
      e.preventDefault();
      show(i);
      buttons[i].focus({preventScroll:true});
    });
    function show(i) {
      if(current===i)return;
      current=i;
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      plot(chart,draw(i));
      note.textContent=notes[i];
    }
    box.append(head,chart,keys,note);
    show(selected);
    return box;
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
    const outline = el('details','rs-outline');
    outline.setAttribute('aria-label','直达本文小节');
    outline.append(el('summary','','本篇小节 · '+item.sections.length));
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
    const peek = experimentPeek(item);
    deck.append(intro);
    if(peek) {
      intro.append(outline);
      deck.append(peek);
    }else{
      // 旧的离线副本可能还没有配套示教，保留原先的直达入口。
      outline.open = true;
      deck.append(outline);
    }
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
    else if(window.RiverWorkshops?.[a.id])info.append(link('rs-direct','动手推演 ↗',articleHref(a)+'--workshop'));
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
    const mode = button('rs-mode','',()=>{
      topic.detailed=!topic.detailed;
      paint();
    });
    choices.append(bar,count,mode);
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
      // 默认只呈现目录。搜索时保留上下文供辨认，避免重复一遍上方专栏摘要。
      count.hidden = !query;
      count.textContent = query ? '找到 '+entries.length+' 项' : '';
      mode.hidden = !!query;
      mode.textContent = topic.detailed?'收起摘要':'展开摘要';
      mode.setAttribute('aria-expanded',String(topic.detailed));
      result.classList.toggle('rs-compact',!query&&!topic.detailed);
      result.classList.toggle('rs-columns',!query&&topic.id==='columns');
      if(!query&&topic.id==='columns')entries.forEach((entry,i)=>{
        const kind=entry.querySelector('.rs-kind');
        kind.prepend(el('span','rs-number',numbering(i+1)));
      });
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
