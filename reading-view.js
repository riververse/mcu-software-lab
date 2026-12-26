/* 两个站点的连续阅读页。只接收随站发布的文章对象。
 * 小节位置、已读和选题走 RiverReading。自评、疑问与实作仍由原学习记录组件处理。
 * 切换小节不会重画实验、清空输入或评价读者。 */
(() => {
  'use strict';
  let active = null;
  const el = (tag, name, text) => {
    const n = document.createElement(tag);
    if (name) n.className = name;
    if (text) n.textContent = text;
    if (tag === 'button') n.type = 'button';
    return n;
  };
  const link = (name, text, href) => {
    const a = el('a', name, text);
    a.href = href;
    return a;
  };
  const fold = (name, title) => {
    const d = el('details', 'rr-fold ' + name);
    d.append(el('summary', '', title));
    return d;
  };
  const status = name => {
    const n = el('div', name);
    n.setAttribute('role', 'status');
    return n;
  };

  /** 手机窄行优先按词折行，例如把「提交」保留在一行。数值与单位也留在一起。
   * 不修改可复制的原文，不处理代码和图内坐标。 */
  function typeset(title, body) {
    const words = typeof Intl.Segmenter === 'function' && new Intl.Segmenter('zh-CN',{granularity:'word'});
    // 通用分词器会把工程词「数据年龄」拆成两个名词。让已知术语优先成组。
    const terms = /(数据年龄|与角度误差|返回值|缓冲区|队列容量|提交、|超时|优先级反转|优先级继承|依赖注入|传感器|跨平台|采样间隔|数字滤波|截止时间|响应时间|时间戳|BiSS-C|偏移校正|位置帧|提交条件|拒收顺序)/g;
    for (const heading of [title,...body.querySelectorAll('h2')]) {
      const parts = heading.textContent.split(terms);
      heading.replaceChildren(...parts.flatMap((s,i) => {
        if (!s) return [];
        if (i % 2) return el('span','rr-word',s);
        if (!words) return s;
        return Array.from(words.segment(s),part => part.isWordLike ? el('span','rr-word',part.segment) : part.segment);
      }));
    }
    const unit = /([0-9][\d.,]* (?:μs|µs|ms|kHz|Hz|℃|KiB|MiB|lx|微秒|毫秒))/g;
    const walker = document.createTreeWalker(body,NodeFilter.SHOW_TEXT);
    const toSet = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.parentElement.closest('p,li,figcaption,td,th') || node.parentElement.closest('pre,code,svg')) continue;
      const parts = node.data.split(unit);
      if (parts.length > 1) toSet.push([node,parts]);
    }
    for (const [node,parts] of toSet) node.replaceWith(...parts.map((s,i) => i%2 ? el('span','rr-word',s) : s));
  }

  /** 为可复跑的片段增加复制入口。文件协议、内网和无剪贴板权限都允许手工复制。 */
  function codeTools(section) {
    section.querySelectorAll('pre').forEach(pre => {
      pre.tabIndex = 0;
      const wrap = el('div','rr-snippet'), copy = el('button','rr-copy','复制代码');
      const tools = el('div','rr-code-tools');
      pre.before(wrap);
      tools.append(copy);
      wrap.append(tools, pre);
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(pre.textContent);
          copy.textContent = '已复制';
        } catch {
          const range = document.createRange(), selection = getSelection();
          range.selectNodeContents(pre);
          selection.removeAllRanges();
          selection.addRange(range);
          copy.textContent = '已选中，请手动复制';
        }
        setTimeout(() => {copy.textContent = '复制代码'}, 2400);
      };
    });
    section.querySelectorAll('table').forEach(table => {
      if (table.closest('.rr-scroll')) return;
      const viewport = el('div','rr-scroll');
      table.before(viewport);
      viewport.append(table);
    });
    section.querySelectorAll('.rr-scroll').forEach(n => {
      n.tabIndex = 0;
      n.setAttribute('role','region');
      n.setAttribute('aria-label','图表，可左右滚动');
    });
  }

  /** 每个选项都有不同的反例或判断依据。作答只改变本页 UI，不写学习证据。 */
  function selfCheck(quiz, article) {
    const box = fold('rr-quiz','换个条件，试着判断');
    const body = el('div','rr-check'), choices = el('div','rr-choices');
    const feedback = status('rr-feedback'), retry = el('button','rr-retry','再试一次');
    const review = article.sections.find(s => s.id === quiz.back);
    const actions = el('div','rr-recovery');
    actions.hidden = true;
    choices.setAttribute('role','group');
    choices.setAttribute('aria-label',quiz.prompt);
    const buttons = quiz.choices.map((choice,i) => {
      const b = el('button','rr-choice');
      b.append(el('span','rr-option',String.fromCharCode(65 + i)), el('span','',choice));
      b.onclick = () => {
        const hit = i === quiz.correct;
        buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn === b)));
        feedback.dataset.right = String(hit);
        feedback.replaceChildren(el('strong','',hit ? '判断正确。' : '再核对一步。'),
          document.createTextNode(quiz.feedback[i]));
        actions.hidden = hit;
      };
      b.setAttribute('aria-pressed','false');
      return b;
    });
    retry.onclick = () => {
      actions.hidden = true;
      feedback.replaceChildren();
      buttons.forEach(b => b.setAttribute('aria-pressed','false'));
      buttons[0].focus();
    };
    choices.append(...buttons);
    actions.append(retry);
    if (review) actions.append(link('rr-revisit','回读 · ' + (review.title || '开场'),
      '#read-' + article.id + '--' + review.id));
    const explain = el('details','rr-reasoning');
    explain.append(el('summary','','查看推导'),el('p','',quiz.feedback[quiz.correct]));
    body.append(el('p','rr-prompt',quiz.prompt), choices, feedback, actions, explain);
    box.append(body);
    return box;
  }

  /** 原实验只在读者展开后初始化。再次展开时复用原 DOM，保留参数与预设。 */
  function experiment(article) {
    if (article.mountLab) return host => article.mountLab(host);
    const {id} = article;
    if (['async','contract','bridge','inject'].includes(id) && window.RiverBridgeLab)
      return host => RiverBridgeLab.mount(host,true,id);
    if (id === 'capacity' && window.RiverQueueLab) return host => RiverQueueLab.mount(host);
    if (id === 'priority' && window.RiverPriorityLab) return host => RiverPriorityLab.mount(host);
    return null;
  }
  function extras(article, options) {
    const wrap = el('div','rr-extras'), mount = experiment(article);
    const href = options.labHref || article.lab;
    const course = article.id.startsWith('course-');
    const timing = article.labMins ? ' · 约 ' + article.labMins + ' 分钟' : '';
    if (mount) {
      const box = fold('rr-lab','动手实验' + timing), host = el('div','rr-model');
      box.append(host);
      box.ontoggle = () => {
        if (box.open && !host.children.length) mount(host);
      };
      if (href) box.append(link('rr-lab-link','查看原实验与案例 →',href));
      wrap.append(box);
    } else if (href) {
      const title = article.labLabel || (course ? '完整日课' : '查看组合案例');
      wrap.append(link('rr-lab-link rr-direct',title + timing + ' →',href));
    }
    if (article.quiz) wrap.append(selfCheck(article.quiz, article));
    if (article.sources?.length) {
      const refs = fold('rr-refs','资料与出处');
      for (const [label,url] of article.sources) {
        const a = link('rr-source',label + ' ↗',url);
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        refs.append(a);
      }
      wrap.append(refs);
    }
    // 已有知识点和旧组合使用同一条反馈，新增文章用自己的稳定路由。
    // 只在显式打开反馈栏时查询，避免在长文首次渲染时操作编辑器。
    const study = window.RiverStudy;
    if (study?.bar) {
      const url = course ? study.home + '#' + article.id :
        article.method ? RiverMethodPath.url(article.method) :
          '/mcu-software-lab/' + (article.id === 'priority' ? '#cs-priority' : '#read-' + article.id);
      const box = fold('rr-notes','学习记录与疑问');
      box.ontoggle = () => {
        if (!box.open) return;
        const bar = box.querySelector('.rv-study');
        if (bar) bar.refresh?.();
        else box.append(study.bar({url,title:article.title},{list:true}));
      };
      wrap.append(box);
    }
    return wrap;
  }

  /** 收尾和继续阅读分别由读者触发。已读不会触发课程勾选或自动续播。 */
  function ending(article, options, state) {
    const part = el('div','rr-end'), row = el('div','rr-end-actions');
    const finish = el('button','rr-finish','已读，今天到这里');
    const pin = el('button','rr-pin','设为今日阅读');
    const note = status('rr-confirmation');
    row.append(finish,pin);
    const read = () => {
      finish.hidden = pin.hidden = true;
      note.textContent = state.local() ? '已读。今天就到这里，随时可以回来重读。' :
        '这篇读完了。当前浏览器无法保存，关闭页面后记录可能丢失。';
    };
    finish.onclick = () => {
      state.finish(article);
      read();
      note.tabIndex = -1;
      note.focus({preventScroll:true});
    };
    pin.hidden = state.isDaily(article.id);
    pin.onclick = () => {
      state.choose(article.id);
      pin.hidden = true;
      note.textContent = '已设为今日阅读。';
    };
    if (state.record(article.id).status === 'read') {
      finish.hidden = pin.hidden = true;
      note.textContent = '这篇已经读过，可随时回来查阅。';
    }
    part.append(row,note,extras(article,options));
    const next = options.nextHref || (article.next && (article.next.startsWith('#') ? article.next : '#read-' + article.next));
    const nextTitle = article.nextTitle || options.nextTitle || window.RiverReadingIndex?.get(article.next)?.title ||
      window.RiverLessonReading?.get(article.next)?.title || (article.next === '#proof-rta' && '最坏响应时间推演');
    if (next && nextTitle) {
      const nav = el('div','rr-next');
      nav.append(el('span','','接着读'),link('',nextTitle + ' →', next));
      if (article.reason) nav.append(el('p','',article.reason));
      part.append(nav);
    }
    part.append(link('rr-leave','← ' + (options.backLabel || '返回目录'),options.backHref || '#home'));
    return part;
  }

  /** 离开文章时释放滚动、键盘与生命周期监听；不动站点其他区域的事件。 */
  function close() {
    if (!active) return;
    active.stop();
    active = null;
  }

  /** host 是可见的文档流容器。section 仅表示用户指定的小节，缺省则查询原文锚点。
   * 按内容 ID 而非像素定位，切换小节时只移动焦点和视口。 */
  function render(host, article, options = {}) {
    if (active?.host === host && active.article === article.id && host.contains(active.root)) {
      active.jump(options.section, false);
      return;
    }
    close();
    const state = window.RiverReading, previous = state.record(article.id);
    state.open(article);
    // 站内书签按小节定位。禁用本文的像素回滚，防止跨页返回时浏览器
    // 在标题定位后又把滚动位置改成旧设备宽度下的像素值。
    const previousScroll = history.scrollRestoration;
    if (previousScroll) history.scrollRestoration = 'manual';
    const controller = new AbortController(), signal = controller.signal;
    const root = el('article','rr-reader'), rail = el('div','rr-rail');
    root.dataset.articleId = article.id;
    root.setAttribute('aria-labelledby','rr-title');
    const back = link('rr-back','← ' + (options.topLabel || options.backLabel || '返回目录'),
      options.topHref || options.backHref || '#home');
    const menu = el('details','rr-menu'), summary = el('summary','','本文目录');
    const toc = el('nav','rr-toc'), progress = el('div','rr-position');
    toc.setAttribute('aria-label','本文目录');
    progress.setAttribute('aria-hidden','true');
    menu.append(summary,toc);
    rail.append(back);
    if(window.RiverAsk){
      const ask=el('button','rr-ask','问 GPT');
      ask.onclick=()=>{
        menu.open=false;
        // 手机上一屏可能横跨两节。刚刚操作且仍可见的实验优先于页顶的书签。
        const visible=chapters.find(c=>{
          const box=c.block.querySelector('[data-readout]');
          if(!box)return false;
          const rect=box.getBoundingClientRect();
          return rect.bottom>rail.offsetHeight+48 && rect.top<innerHeight-60;
        });
        const activeSection=visible||here;
        const section=article.sections.find(s=>s.id===activeSection?.id);
        // 只带公开场景与主动切换的演示参数，排除笔记、书签以及独立题的答案。
        const example=activeSection?.block.querySelector('[data-readout]')?.dataset.readout;
        const context=activeSection?.id==='workshop'
          ?[window.RiverWorkshops[article.id].intro,example].join('\n')
          :example||activeSection?.block.querySelector('.rr-prose p')?.textContent||article.summary;
        window.RiverAsk.open({title:article.title,section:section?.title||'开场',context});
      };
      rail.append(ask);
    }
    rail.append(menu,progress);
    const head = el('div','rr-heading'), title = el('h1','',article.title);
    title.id = 'rr-title';
    title.tabIndex = -1;
    const line = el('div','rr-meta');
    line.append(el('span','rr-topic',article.topic));
    if (article.kind) line.append(el('span','',article.kind));
    if (article.mins) line.append(el('span','','阅读约 ' + article.mins + ' 分钟'));
    const notice = status('rr-notice');
    head.append(line,title,notice);
    const body = el('div','rr-body');
    const chapters = article.sections.map((section,i) => {
      const block = el('section','rr-section');
      block.dataset.section = section.id;
      block.id = 'rr-part-' + section.id;
      const a = link('rr-index-link',section.title || '开场','#read-' + article.id + '--' + section.id);
      a.dataset.number = String(i + 1).padStart(2,'0');
      toc.append(a);
      const heading = section.title ? el('h2','',section.title) : null;
      if (heading) {
        heading.tabIndex = -1;
        block.append(heading);
      }
      const copy = el('div','rr-prose');
      // 仅作者静态正文含原始 HTML。标题、状态和所有用户输入均不经此入口。
      copy.innerHTML = section.html;
      // 开场只给出问题和对象，课前图不含答案。每次离开文章会释放图上的动画。
      if(section.id==='scene' && article.id.startsWith('course-') && window.RiverSketch){
        const sketch=el('div','rw-opening');
        copy.prepend(sketch);
        window.RiverSketch.mount(sketch,article.id.slice(7));
      }
      if(section.id==='workshop')window.RiverWorkshop.build(copy.querySelector('.rw-content'),article.id);
      if(section.id==='travel')window.RiverTravel?.mount(copy);
      codeTools(copy);
      block.append(copy);
      body.append(block);
      return {id:section.id,block,a,heading};
    });
    typeset(title,body);
    root.append(rail, head, body, ending(article,options,state));
    host.replaceChildren(root);
    const first = chapters[0];
    let here, frame = 0, restoredY = null, width = root.clientWidth, resized = 0;
    function select(chapter) {
      if (!chapter || here === chapter) return;
      here?.a.removeAttribute('aria-current');
      here = chapter;
      here.a.setAttribute('aria-current','location');
      state.save(article,here.id);
    }
    function measure() {
      frame = 0;
      const height = rail.offsetHeight, rect = body.getBoundingClientRect();
      const top = root.getBoundingClientRect().top;
      const fraction = -top / Math.max(1,rect.bottom - top - innerHeight);
      progress.style.transform = 'scaleX(' + Math.min(1,Math.max(0,fraction)) + ')';
      if (restoredY === scrollY || !root.offsetWidth) return;
      restoredY = null;
      let index = 0;
      for (let i = 1; i < chapters.length; i++) {
        if (chapters[i].block.getBoundingClientRect().top > height + 48) break;
        index = i;
      }
      select(chapters[index]);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    // 目标出现在最后一屏时可能没有足够滚动余量。首次定位保护目标，
    // 待用户继续滚动才按实际章节更新，避免较短文章总是恢复到上一节。
    function jump(id, initial) {
      menu.open = false;
      const target = chapters.find(c => c.id === id);
      const chapter = target || first;
      const full = !id || !target || (chapter === first && (initial || !chapter.heading));
      const anchor = full ? title : chapter.heading || chapter.block;
      select(chapter);
      if (id && !target) notice.textContent = '原小节已调整，已回到文章开头。';
      else if (!state.local()) notice.textContent = '当前浏览器无法保存阅读位置。';
      else notice.textContent = '';
      if (!anchor.hasAttribute('tabindex')) anchor.tabIndex = -1;
      anchor.focus({preventScroll:true});
      const position = () => {
        const offset = full ? 0 : rail.offsetHeight + 20;
        const top = (full ? root : chapter.block).getBoundingClientRect().top;
        window.scrollTo({top:scrollY + top - offset,behavior:'instant'});
        restoredY = scrollY;
        schedule();
      };
      position();
      requestAnimationFrame(() => {
        if (signal.aborted || restoredY !== scrollY || here !== chapter) return;
        position();
      });
    }
    function durable() {
      if (root.offsetWidth && location.hash.split('--')[0] === '#read-' + article.id) {
        cancelAnimationFrame(frame);
        measure();
      }
    }
    active = {host, article:article.id,root,jump,stop() {
      durable();
      controller.abort();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(resized);
      if (previousScroll) history.scrollRestoration = previousScroll;
    }};
    window.addEventListener('scroll',schedule,{passive:true,signal});
    window.addEventListener('pagehide',durable,{signal});
    document.addEventListener('visibilitychange',durable,{signal});
    window.addEventListener('resize',() => {
      if (width === root.clientWidth || !root.clientWidth) return;
      width = root.clientWidth;
      if (!here || !root.offsetWidth || root.querySelector('.rr-end').getBoundingClientRect().top < innerHeight) return;
      cancelAnimationFrame(resized);
      const target = here;
      resized = requestAnimationFrame(() => jump(target.id,true));
    },{signal});
    document.addEventListener('pointerdown',e => {
      if (!menu.contains(e.target)) menu.open = false;
    },{signal});
    document.addEventListener('keydown',e => {
      if (e.key !== 'Escape' || !menu.open) return;
      menu.open = false;
      summary.focus();
    },{signal});
    root.addEventListener('click',e => {
      const a = e.target.closest('.rr-index-link,.rr-revisit');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      menu.open = false;
      if (a.classList.contains('rr-revisit')) {
        const match = chapters.find(c => c.id === article.quiz.back);
        if (match && !match.block.querySelector('.rr-return')) {
          const again = el('button','rr-return','回到自测 →');
          match.block.append(again);
          again.onclick = () => {
            again.remove();
            const box = root.querySelector('.rr-quiz');
            box.open = true;
            box.scrollIntoView({block:'start'});
            box.querySelector('.rr-choice').focus({preventScroll:true});
          };
        }
      }
      if (a.hash === location.hash) {
        e.preventDefault();
        jump(a.hash.split('--')[1],false);
      }
    },{signal});
    jump(options.section || (previous.status === 'reading' ? previous.section : ''),!options.section);
  }
  // 旧站已在 RiverReader 下提供代码实验。只补充文章接口，保留原有绘图与验证函数。
  Object.assign(window.RiverReader ||= {}, {render,close});
})();
