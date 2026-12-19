/* 系统推演读本。专题模块给出合成模型、图表与推导，本文件只管阅读、比较和复跑。
 * 试验条件和参照组保存在本页内存，关闭或换题即清空。只有自评按钮能写学习记录。 */
(() => {
  'use strict';
  const order = ['offset', 'rta', 'range', 'grace', 'cancel'];
  const labels = ['改条件', '读推导', '跑代码', '做验证', '查来源'];
  const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const num = i => String(i + 1).padStart(2, '0');
  const path = id => '#proof-' + id;
  const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const same = (x, y) => x.length === y.length && x.every((v, k) => y[k] === v);

  // 顺序与专题控件一致。C 程序接收物理值或方案名，不能将控件下标直接作为实参。
  const args = {
    offset: [[2, 3, 1, 'conflict'], [0, 20, 80], [220, 160, 120]],
    rta: [[59, 58, 60, 57], [118, 119, 160], [120, 143, 100]],
    range: [['delta', 'blend'], [64, 128, 129, 192], [128, 64]],
    grace: [['deferred', 'immediate', 'sync'], [3, 1, 5, 0], [3, 4, 2, 5]],
    cancel: [[0, 1, 2], [0, 1, 2, 4], [2, 1, 8]]
  };
  const argumentsFor = (id, indices) => indices.map((v, k) => args[id][k][v]).join(' ');

  /** 侧栏保留专题目录，手机改为一排紧凑的选题和页内导航。段落跳转不修改 #proof- 路由。 */
  function navigation(lessons, id) {
    const options = lessons.map(l =>
      `<option value="${path(l.id)}" ${id === l.id ? 'selected' : ''}>${esc(l.title)}</option>`).join('');
    const topics = lessons.map((l, i) =>
      `<a href="${path(l.id)}" ${id === l.id ? 'aria-current="page"' : ''}><small>${num(i)}</small>${esc(l.title)}</a>`).join('');
    return `<div class="dpt-index">
      <nav aria-label="系统推演专题"><a class="dpt-return" href="#home">← 软件实验室</a>
        <h2>系统推演</h2>${topics}
      </nav>
      <nav aria-label="本篇阅读位置" class="dpt-local">
        ${labels.map((name, i) => `<button type="button" data-jump="${i}">${name}</button>`).join('')}
      </nav>
      <div class="dpt-mobile">
        <select aria-label="换一个推演专题">${options}</select>
        <select aria-label="本篇阅读位置">${labels.map((name, i) => `<option value="${i}">${name}</option>`).join('')}</select>
      </div>
    </div>`;
  }

  function consoleMarkup(l) {
    const controls = l.controls.map(({label, options}) => `<label>${esc(label)}
      <select>${options.map((s, j) => `<option value="${j}">${esc(s)}</option>`).join('')}</select></label>`).join('');
    return `<section class="dpt-console" aria-label="对照实验">
      <div class="dpt-presets" role="group" aria-label="实验情形">
        ${l.presets.map(([name]) => `<button type="button">${esc(name)}</button>`).join('')}
      </div>
      <div class="dpt-fields">${controls}</div>
      <div class="dpt-screen">
        <div class="dpt-instruments">
          <span>模型推演 · 合成数据</span>
          <button type="button" class="dpt-zoom" aria-pressed="false">看全图</button>
          <button type="button" class="dpt-pin" aria-pressed="false">固定本组作对照</button>
        </div>
        <div class="dpt-graph" tabindex="0" role="region" aria-label="推演图，可横向查看"></div>
        <div class="dpt-pinned" hidden><span></span><button type="button">调回这组</button></div>
        <div class="dpt-metrics"></div>
      </div>
      <div class="dpt-result" role="status" aria-atomic="true"><strong></strong><p></p></div>
      <div class="dpt-grid" role="region" tabindex="0" aria-label="推演明细，可横向查看">
        <table aria-label="逐项核对"><thead></thead><tbody></tbody></table>
      </div>
    </section>`;
  }

  /** 当前命令与教材样例分开呈现。调整图中条件只更新当前命令，避免误认固定输出会随之变化。 */
  function programMarkup(l) {
    const file = 'depth-' + l.id + '.c';
    const indent = Math.min(...l.snippet.split('\n').filter(line => line.trim()).map(line => line.search(/\S/)));
    const snippet = l.snippet.split('\n').map(line => line.slice(indent)).join('\n');
    return `<section class="dpt-block dpt-program">
      <h2>用 C 独立复算</h2>
      <p>${esc(l.codeNote)}</p>
      <div class="dpt-code">
        <header><span>${file} · 核心片段</span><a href="lab/${file}" download>下载完整代码 ↓</a></header>
        <pre tabindex="0" aria-label="C 核心片段"><code>${esc(snippet)}</code></pre>
        <details class="dpt-full"><summary>展开完整源码</summary><pre tabindex="0" aria-label="完整 C 源码"></pre></details>
      </div>
      <p>在已安装 GCC 的电脑上，打开下载文件所在目录的终端。下面的命令使用上方实验里的当前参数。浏览器只做数值推演，下面的 C 程序需要在本机编译运行。</p>
      <div class="dpt-shell">
        <header>
          <select aria-label="选择复现终端"><option value="ps">Windows · PowerShell</option><option value="sh">Linux 或 macOS · 终端</option></select>
          <button type="button" class="dpt-copy" aria-live="polite">复制命令</button>
        </header>
        <pre class="dpt-command" tabindex="0" aria-label="当前条件的编译和运行命令"></pre>
      </div>
      <div class="dpt-sample">
        <header><strong>示例输出　<code>${esc(l.command)}</code></strong><button type="button">套用示例参数 ↑</button></header>
        <pre tabindex="0" aria-label="教材指定参数的预期输出">${esc(l.output)}</pre>
      </div>
    </section>`;
  }

  function article(l, i, next) {
    return `<article class="dpt-article">
      <section class="dpt-start" data-part="0" tabindex="-1">
        <div class="dpt-id">系统推演　${num(i)}<i></i>${esc(l.title)}</div>
        <h1>${esc(l.question)}</h1>
        <p>${esc(l.lead)}</p>
        ${consoleMarkup(l)}
      </section>
      <section data-part="1" tabindex="-1" aria-label="推导过程">
        <p class="dpt-value">${esc(l.value)}</p>
        ${l.sections.map(([name, ...paras]) => `<div class="dpt-block"><h2>${esc(name)}</h2>${paras.map(p => `<p>${esc(p)}</p>`).join('')}</div>`).join('')}
      </section>
      <div data-part="2" tabindex="-1">${programMarkup(l)}</div>
      <section class="dpt-block" data-part="3" tabindex="-1">
        <h2>换一组条件验证</h2>
        <p>${esc(l.experiment)}</p>
        <div class="dpt-quiz">
          <h3>${esc(l.quiz[0])}</h3>
          <details><summary>核对推理</summary><p>${esc(l.quiz[1])}</p></details>
        </div>
        <h3>迁移到固件前</h3><p>${esc(l.bridge)}</p>
        <div data-river-lesson="${esc(l.title)}" data-river-path="${path(l.id)}"></div>
      </section>
      <section class="dpt-block dpt-sources" data-part="4" tabindex="-1">
        <h2>源码和资料怎么读</h2>
        ${l.sources.map(([name, url, note]) => `<div><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)} ↗</a><p>${esc(note)}</p></div>`).join('')}
      </section>
      <nav class="dpt-end" aria-label="推演翻页"><a href="#home">← 软件实验室</a>
        ${next ? `<a href="${path(next.id)}">下一篇　${esc(next.title)} →</a>` : '<a href="#lab">进入工程实验 →</a>'}
      </nav>
    </article>`;
  }

  /** 将选择同步到结果和本地编译命令，保留对照快照。保持原控件节点，防止调参时键盘焦点丢失。 */
  function connect(root, l, go) {
    const $ = selector => root.querySelector(selector);
    const fields = [...root.querySelectorAll('.dpt-fields select')];
    const presets = [...root.querySelectorAll('.dpt-presets button')];
    const pin = $('.dpt-pin'), pinned = $('.dpt-pinned'), graph = $('.dpt-graph');
    const shell = $('.dpt-shell select'), cmd = $('.dpt-command'), copy = $('.dpt-copy');
    const sample = $('.dpt-sample button');
    let indices = l.controls.map(() => 0), result, reference;
    const describe = values => l.controls.map((c, i) => c.options[values[i]]).join(' · ');

    function syncCommand() {
      const filename = 'depth-' + l.id, params = argumentsFor(l.id, indices);
      const compile = `gcc -std=c11 -Wall -Wextra ${filename}.c -o ${filename}`;
      cmd.textContent = shell.value === 'ps'
        ? `${compile}.exe\nif ($LASTEXITCODE -eq 0) { .\\${filename}.exe ${params} }`
        : `${compile} &&\n./${filename} ${params}`;
      copy.textContent = '复制命令';
      sample.textContent = params === l.command ? '看对应图表 ↑' : '套用示例参数 ↑';
    }

    function showMetrics() {
      pin.textContent = reference ? '取消对照' : '固定本组作对照';
      pin.setAttribute('aria-pressed', String(Boolean(reference)));
      pinned.hidden = !reference;
      if (reference) {
        $('.dpt-pinned span').textContent = '对照　' + describe(reference.indices);
        $('.dpt-pinned button').disabled = same(indices, reference.indices);
      }
      $('.dpt-metrics').innerHTML = result.metrics.map(([key, value], i) => {
        const old = reference?.metrics[i][1];
        return `<div><span>${esc(key)}</span><strong>${esc(value)}</strong>${reference
          ? `<small class="${old !== value ? 'dpt-changed' : ''}">对照 ${esc(old)}</small>` : ''}</div>`;
      }).join('');
    }

    function draw(values) {
      indices = [...values];
      result = l.run(indices);
      fields.forEach((f, i) => { f.selectedIndex = indices[i]; });
      presets.forEach((p, i) => p.setAttribute('aria-pressed', String(same(indices, l.presets[i][1]))));
      // 唯一直接渲染的图形来自本站相应模型，所有输入值均由固定选项给出。
      graph.innerHTML = result.plot;
      showMetrics();
      $('.dpt-result strong').textContent = result.verdict;
      $('.dpt-result p').textContent = result.summary;
      $('.dpt-grid thead').innerHTML = '<tr>' + result.columns.map(c => `<th scope="col">${esc(c)}</th>`).join('') + '</tr>';
      $('.dpt-grid tbody').innerHTML = result.rows.map((row, i) =>
        `<tr class="${i === result.highlight ? 'dpt-key' : ''}">${row.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
      syncCommand();
    }

    fields.forEach(f => f.onchange = () => draw(fields.map(el => el.selectedIndex)));
    presets.forEach((p, i) => p.onclick = () => draw(l.presets[i][1]));
    pin.onclick = () => {
      reference = reference ? null : {indices: [...indices], metrics: result.metrics};
      showMetrics();
    };
    $('.dpt-pinned button').onclick = () => draw(reference.indices);
    const zoom = $('.dpt-zoom');
    zoom.onclick = () => {
      const fit = graph.classList.toggle('dpt-fit');
      zoom.textContent = fit ? '放大细节' : '看全图';
      zoom.setAttribute('aria-pressed', String(fit));
    };
    shell.onchange = syncCommand;
    sample.onclick = () => {
      // 教材样例可能故意选用某个反例，不能假定它就是首个预设。
      const values = l.command.split(' ').map((token, i) => args[l.id][i].findIndex(x => String(x) === token));
      draw(values);
      go(0);
    };
    copy.onclick = async () => {
      const text = cmd.textContent;
      try {
        await navigator.clipboard.writeText(text);
        if (text === cmd.textContent) copy.textContent = '命令已复制';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(cmd);
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        copy.textContent = '已选中，请复制';
      }
    };
    const full = $('.dpt-full'), source = $('pre[aria-label="完整 C 源码"]');
    let fetching = false;
    full.ontoggle = async () => {
      if (!full.open || fetching) return;
      fetching = true;
      source.textContent = '读取中…';
      try {
        const copy = window.RiverOfflineC?.['depth-' + l.id];
        if (copy) { source.textContent = copy; return; }
        const res = await fetch('lab/depth-' + l.id + '.c');
        if (!res.ok) throw Error();
        source.textContent = await res.text();
      } catch {
        source.textContent = '完整源码暂时无法读取。可重新展开重试，或直接下载上方文件。';
        fetching = false;
      }
    };
    draw(indices);
  }

  /** 一次只观察当前文章。滚动只标示读到哪一节，不等同于看懂，不更新自评。 */
  let release = () => {};
  function follow(root) {
    const parts = [...root.querySelectorAll('[data-part]')];
    const links = [...root.querySelectorAll('[data-jump]')];
    const [topic, chapter] = root.querySelectorAll('.dpt-mobile select');
    function go(i) {
      parts[i].focus({preventScroll: true});
      parts[i].scrollIntoView({behavior: prefersStill() ? 'instant' : 'smooth', block: 'start'});
    }
    topic.onchange = () => { location.hash = topic.value; };
    chapter.onchange = () => go(chapter.selectedIndex);
    links.forEach((b, i) => b.onclick = () => go(i));
    let current = -1;
    const refresh = () => {
      const target = parts.reduce((j, part, i) => part.getBoundingClientRect().top < innerHeight * .28 ? i : j, 0);
      if (target === current) return;
      current = target;
      links.forEach((b, i) => b.setAttribute('aria-current', i === current ? 'location' : 'false'));
      chapter.selectedIndex = current;
    };
    addEventListener('scroll', refresh, {passive: true});
    addEventListener('resize', refresh);
    release = () => {
      removeEventListener('scroll', refresh);
      removeEventListener('resize', refresh);
      removeEventListener('hashchange', release);
    };
    addEventListener('hashchange', release);
    refresh();
    return go;
  }

  /** 由 bench.js 在 #proof- 路由调用。参数为不带前缀的专题名；未命中交给其他阅读器。 */
  function render(id) {
    release();
    const lessons = order.map(key => window.RiverDepth?.[key]).filter(Boolean);
    const i = lessons.findIndex(item => item.id === id);
    if (i < 0) return false;
    const l = lessons[i];
    document.title = l.title + ' · 系统推演 · MCU 软件技术探索实验室';
    document.querySelector('#stage')?.replaceChildren();
    const desk = document.querySelector('#desk');
    desk.innerHTML = `<div class="dpt-book">${navigation(lessons, id)}${article(l, i, lessons[i + 1])}</div>`;
    const root = desk.querySelector('.dpt-book');
    connect(root, l, follow(root));
    document.dispatchEvent(new Event('learning-topic-change'));
    return true;
  }
  window.RiverDepthView = {render};
})();
