/* 江河奔涌 · 站点切换。只增强页头的 RIVER，原品牌链接、站内导航与各站路由仍可独立使用。
 * 修改后运行 node 同步站群.cjs，让每个仓库使用本地副本。 */
(() => {
  'use strict';
  const site = document.documentElement.dataset.riverSite;
  const brand = document.querySelector('header [data-river-home]');
  if (!site || !brand || document.getElementById('rv-destinations')) return;
  const grouped = location.pathname.replace(/index\.html$/, '') === '/' + site + '/';
  const host = grouped ? '' : 'https://riververse.github.io';
  const sites = [
    ['signal-learning-lab/start', '江河奔涌', 'M3 11 12 3 21 11M5 10v10h5v-6h4v6h5V10'],
    ['signal-learning-lab', '信号学习', 'M2 13C5 -4 9 0 12 12S19 27 22 11'],
    ['sensor-engineering-lab', '传感器工程', 'M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 7q-5 5 0 10M17 7q5 5 0 10M4 4q-8 8 0 16M20 4q8 8 0 16'],
    ['ai-fieldnotes', 'AI 现场', 'M4 3h16v18H4zM9 3v18M12 8h5M12 12h4'],
    ['hardware-learning-lab', '硬件学习', 'M2 16h4V7h5v9h5V7h6'],
    ['mcu-software-lab', 'MCU 软件', 'M7 6 2 12l5 6M17 6l5 6-5 6M14 3l-4 18'],
    ['culinary-learning-lab', '烟火厨房', 'M3 11h18c0 6-4 9-9 9s-9-3-9-9ZM7 7Q5 5 7 3M12 7q-2-2 0-4M17 7q-2-2 0-4'],
    ['photography-learning-lab', '光影实验室', 'M2 7h5l2-3h6l2 3h5v13H2ZM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0']
  ];
  // 根目录独立预览时，本站目的地保持在本站；其他栏目跳至正式地址。
  const href = repo => repo === site && !grouped ? './' : host + '/' + repo + '/';
  for (const link of document.querySelectorAll('[data-river-home]')) link.href = href(sites[0][0]);
  const toggle = document.createElement('button');
  const panel = document.createElement('div');
  toggle.type = 'button';
  toggle.className = 'rv-site-switch';
  toggle.innerHTML = '<svg aria-hidden="true" viewBox="0 0 20 20"><path d="m4 7 6 6 6-6"/></svg>';
  toggle.title = '切换网站';
  toggle.setAttribute('aria-label', '切换网站');
  toggle.setAttribute('aria-expanded', 'false');
  panel.className = panel.id = 'rv-destinations';
  panel.hidden = true;
  panel.setAttribute('role', 'navigation');
  panel.setAttribute('aria-label', '江河奔涌站点');
  toggle.setAttribute('aria-controls', panel.id);
  for (const [repo, label, drawing] of sites) {
    const a = document.createElement('a');
    a.href = href(repo);
    a.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + drawing + '"/></svg>' + label;
    if (repo === site) a.setAttribute('aria-current', 'page');
    panel.append(a);
  }
  brand.after(toggle, panel);

  // 切换层的 DOM 紧随开关，Tab 遍历后自然进入原导航；定位按开关的实际可见位置，
  // 窄屏时始终保留左右留白，横屏时可独立滚动。
  function place() {
    if (panel.hidden) return;
    const box = toggle.getBoundingClientRect();
    const top = Math.max(8, box.bottom + 6);
    const left = Math.max(10, Math.min(brand.getBoundingClientRect().left, innerWidth - panel.offsetWidth - 10));
    panel.style.left = left + 'px';
    panel.style.top = top + 'px';
    panel.style.maxHeight = Math.max(44, innerHeight - top - 10) + 'px';
  }
  function show(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      panel.scrollTop = 0;
      place();
    }
  }
  toggle.addEventListener('click', () => show(panel.hidden));
  toggle.addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown') return;
    e.preventDefault();
    show(true);
    panel.firstElementChild.focus();
  });
  panel.addEventListener('click', e => { if (e.target.closest('a')) show(false); });
  document.addEventListener('keydown', e => {
    if (!panel.hidden && e.key === 'Escape') { show(false); toggle.focus({preventScroll:true}); }
  });
  const outside = e => {
    if (!panel.hidden && !toggle.contains(e.target) && !panel.contains(e.target)) show(false);
  };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('focusin', outside);
  addEventListener('resize', place);
  addEventListener('scroll', place, {passive:true});
  addEventListener('pagehide', () => show(false));
})();
