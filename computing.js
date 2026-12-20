/* 软件原理读本。每个知识点拥有固定的 #cs- 地址，实验台仍沿用旧地址。
 * 演示逐帧读取课程作者给出的状态，代码和预期输出在构建时另行验证。
 * 页面不执行外部代码，也不因读者播放动画或打开页面而记录已学会。 */
(()=>{
  'use strict';
  const lessons=window.RiverTheoryPath.order(window.RiverTheory);
  if(!lessons?.length)return;
  const sections=window.RiverTheoryPath.groups.map(([name])=>name);
  const core=lessons.filter(l=>!l.reference);
  const $=s=>document.querySelector(s),escape=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const num=n=>String(n).padStart(2,'0'),path=t=>'#cs-'+t.id;
  const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  let halt=()=>{};
  /** 从跨站记录中读取最近一次自评，保留复习和疑问。没有本地存储时也可完整读课。 */
  function marks(){
    try{
      const rows=window.RiverStudy?.load()||JSON.parse(localStorage.getItem('river.study.v1')||'[]');
      return lessons.map(l=>rows.find(r=>r?.url==='/mcu-software-lab/'+path(l))?.state||'');
    }catch{return lessons.map(()=>'')}
  }
  const learned=v=>v==='done'||v==='resolved';
  function progress(){
    const note=$('#cs-progress');if(!note)return;
    const m=marks();note.textContent='主线 '+m.slice(0,core.length).filter(learned).length+' / '+core.length;
    $('#cs-mobile-count').textContent=note.textContent;
    document.querySelectorAll('.cs-tree a[data-index]').forEach(a=>{
      const state=m[+a.dataset.index];
      a.lastElementChild.textContent=learned(state)?'✓':state==='ask'?'?':state==='review'?'↻':'';
    });
  }
  function outline(i){
    const item=(l,j)=>'<a href="'+path(l)+'" data-index="'+j+'" '+(i===j?'aria-current="page"':'')+'><small>'+num(j+1)+'</small><span>'+escape(l.title)+(l.question?'<em>'+escape(l.question)+'</em>':'')+'</span><b></b></a>';
    const section=(name,k,phone)=>{
      const rows=lessons.map((l,j)=>l.group!==k?'':phone?'<option value="'+path(l)+'" '+(i===j?'selected':'')+'>'+num(j+1)+' '+escape(l.title)+'</option>':item(l,j)).join('');
      if(phone)return '<optgroup label="'+name+'">'+rows+'</optgroup>';
      return lessons.find(l=>l.group===k).reference?
        '<details class="cs-basics" '+(lessons[i].group===k?'open':'')+'><summary>'+name+' · 按需展开</summary>'+rows+'</details>':
        '<h3>'+name+'</h3>'+rows;
    };
    return '<aside class="cs-tree"><div><h2>软件原理</h2><span id="cs-progress"></span></div><nav aria-label="软件原理课程">'+
      sections.map((name,k)=>section(name,k,false)).join('')+
      '</nav><a class="cs-to-lab" href="#lab">进入工程实验 · 9 题 →</a></aside>'+
      '<label class="cs-picker"><span>课程目录<small id="cs-mobile-count"></small></span><select aria-label="选择原理课">'+sections.map((name,k)=>section(name,k,true)).join('')+'</select></label>';
  }
  /** 同步图、解释、状态格和进度。手动选帧时始终取消连续播放，换页也要释放定时器。 */
  function trace(l){
    let at=0,timer=0;
    const last=l.steps.length-1,play=$('#cs-play'),prev=$('#cs-prev'),next=$('#cs-next'),dots=$('.cs-track');
    const pause=()=>{clearTimeout(timer);timer=0;play.textContent=at===last?'从头播放':'连续播放';play.setAttribute('aria-pressed','false')};
    halt=pause;
    dots.innerHTML=l.steps.map((s,j)=>'<button type="button" aria-label="步骤 '+(j+1)+' '+escape(s[0])+'"></button>').join('');
    function draw(n){
      at=n;
      const [name,op,cells,hi,detail]=l.steps[at];
      $('#cs-image').innerHTML=window.computingArt?.(l,at)||'';
      $('#cs-number').textContent=num(n+1)+' / '+num(last+1);
      $('#cs-op').textContent=op;
      $('#cs-name').textContent=name;
      $('#cs-detail').textContent=detail;
      $('#cs-cells').innerHTML=cells.map((v,j)=>'<span'+(j===hi?' class="lit"':'')+'>'+escape(v)+'</span>').join('');
      Array.from(dots.children).forEach((b,j)=>{b.classList.toggle('past',j<n);b.setAttribute('aria-current',j===n?'step':'false')});
      prev.disabled=n===0;next.textContent=n===last?'重新看 ↺':'下一步 →';
      if(!reduced())$('#cs-cells .lit')?.animate([{transform:'translateY(4px)',opacity:.55},{transform:'translateY(-1px)'},{transform:'none',opacity:1}],{duration:350});
    }
    function jump(n){draw(n);pause()}
    Array.from(dots.children).forEach((b,n)=>b.onclick=()=>jump(n));
    prev.onclick=()=>jump(Math.max(0,at-1));next.onclick=()=>jump((at+1)%(last+1));
    function tick(){
      // 用讲解长度控制停留时间，给阅读和对照画面留出余量。
      if(at===last)return pause();
      timer=setTimeout(()=>{draw(at+1);tick()},Math.min(12000,Math.max(4100,l.steps[at][4].length*170)));
    }
    play.onclick=()=>{if(timer)return pause();if(at===last)draw(0);play.textContent='暂停播放';play.setAttribute('aria-pressed','true');tick()};
    jump(0);
  }
  /** 两个选择都给出解释，答错仍能重试，答对也由本人决定是否保存自评。 */
  function exercise(l,i){
    const [,yes,no,right,wrong]=l.quiz;
    const choices=i%3===1||i%4===0?[no,yes]:[yes,no];
    const box=$('.cs-choices');
    choices.forEach((label,j)=>{
      const b=document.createElement('button');b.type='button';b.textContent=(j?'B　':'A　')+label;
      b.onclick=()=>{
        const ok=label===yes;
        for(const c of box.children)c.removeAttribute('data-result');
        b.dataset.result=ok?'yes':'no';
        $('#cs-feedback').textContent=(ok?'答对了。':'再想一步。')+(ok?right:wrong);
      };
      box.append(b);
    });
    $('#cs-copy').onclick=async e=>{
      const btn=e.currentTarget;
      try{await navigator.clipboard.writeText(l.code);btn.textContent='已复制'}
      catch{const r=document.createRange();r.selectNodeContents($('#cs-code'));const selection=getSelection();selection.removeAllRanges();selection.addRange(r);btn.textContent='已选中，请复制'}
    };
    $('#cs-file').href='data:text/plain;charset=utf-8,'+encodeURIComponent(l.code+'\n');
    $('#cs-file').download=l.id.replaceAll('-','_')+'_example.py';
  }
  const captions={
    stack:'左边是剧场，右边是调用栈。每往前数一排，就多存一个等答案的加法。返回时从栈顶开始填空。',
    scheduler:'横轴是经过的时间。把 A 的三段色条连起来，它只运行了 5 毫秒。其余 5 毫秒在等谁？',
    parse:'从叶子向上算。括号改变了树根，最后做的运算从减法变成了乘法。',
    'logical-time':'两人各自编辑文档。乙收信时，取本地编号和来信编号中较大的一个，再加一。'
  };
  function inset(l){
    const name=captions[l.id];if(!name)return '';
    const src='assets/concepts/'+l.id;
    return '<figure class="cs-inset"><img loading="lazy" width="800" height="344" src="'+src+'.png" alt="'+escape(l.title)+'的分步图"><figcaption><span>'+name+'</span><button type="button" aria-pressed="false" data-gif="'+src+'">播放图解 ▷</button></figcaption></figure>';
  }
  function render(id){
    halt();halt=()=>{};
    const root=$('#stage'),desk=$('#desk');
    let i=lessons.findIndex(l=>id==='cs-'+l.id);
    if(i<0){
      if(!['','home','theory','read'].includes(id))return false;
      // 基础备查不参与自动推荐，保留书签和单独的学习反馈。
      const states=marks().slice(0,core.length);
      i=states.indexOf('ask');if(i<0)i=states.indexOf('review');if(i<0)i=Math.max(0,states.findIndex(v=>!learned(v)));
    }
    const l=lessons[i],prev=lessons[i-1],next=lessons[i+1];
    const entry=l.reference?'':'<h2 class="cs-hook">'+escape(l.question)+'</h2>'+
      (l.id==='priority'&&window.RiverPriorityLab?'<div id="priority-lab"></div>':'<p class="cs-context">'+escape(l.caseText)+'</p>')+
      '<div class="cs-kicker cs-backstory">软件原理推演</div>';
    document.title=l.title+' · 软件原理 · MCU 软件技术探索实验室';
    root.replaceChildren();
    desk.innerHTML='<div class="cs-book">'+outline(i)+'<article class="cs-paper">'+
      '<div class="cs-kicker">第 '+num(i+1)+' 讲　/　'+l.section+'</div>'+
      '<h1>'+escape(l.title)+'</h1>'+entry+'<h2 class="cs-hook">'+escape(l.subtitle)+'</h2><p class="cs-context">'+escape(l.hook)+'</p>'+
      '<section class="cs-player" aria-label="逐步图解"><div class="cs-scene"><div id="cs-image" aria-hidden="true"></div><div class="cs-script">'+
      '<div class="cs-trace-title"><small id="cs-number"></small><strong id="cs-name"></strong></div><code id="cs-op"></code><div id="cs-cells"></div><p id="cs-detail" aria-live="polite"></p></div></div>'+
      '<div class="cs-controls"><button id="cs-play"></button><div class="cs-track"></div><button id="cs-prev">上一步</button><button id="cs-next"></button></div></section>'+
      '<div class="cs-text"><h2>看懂这几步</h2>'+l.idea.map(p=>'<p>'+escape(p)+'</p>').join('')+inset(l)+
      '<h2>在电脑上试一次</h2><p>先读代码，猜最后会打印什么。示例用 Python 3 自带的标准库，无需额外安装软件包。</p>'+
      '<p class="cs-run">把文件下载到电脑，在所在文件夹打开终端。Windows 已装 Python 启动器时运行 <code>py -3 '+l.id.replaceAll('-','_')+'_example.py</code>。使用 macOS 或 Linux 时，把开头的 <code>py -3</code> 换成 <code>python3</code>。也可用<a href="https://riververse.github.io/signal-learning-lab/start/#python-environment">站内 Windows 练习包</a>，把文件放进 RIVER 目录，用 <code>.&#92;runtime&#92;python.exe</code> 替换 <code>py -3</code>。</p>'+
      '<div class="cs-source"><div><strong>Python 3</strong><button id="cs-copy">复制代码</button><a id="cs-file">下载 .py ↓</a></div><pre><code id="cs-code">'+escape(l.code)+'</code></pre>'+
      '<small>预期输出</small><pre>'+escape(l.output)+'</pre></div>'+
      '<dl>'+l.notes.map(([k,v])=>'<dt><code>'+escape(k)+'</code></dt><dd>'+escape(v)+'</dd>').join('')+'</dl>'+
      '<p class="cs-alert"><b>容易混淆的地方</b>'+escape(l.trap)+'</p>'+
      '<section class="cs-test"><h2>换个条件，你会怎么判断？</h2><p>'+escape(l.quiz[0])+'</p><div class="cs-choices"></div><p id="cs-feedback" role="status"></p></section>'+
      '<p><b>自己动手　</b>'+escape(l.next)+'</p><a class="cs-ref" href="'+escape(l.source[1])+'" target="_blank" rel="noopener noreferrer">延伸阅读　'+escape(l.source[0])+' ↗</a>'+
      '<div data-river-lesson="'+escape(l.title)+'" data-river-path="'+path(l)+'"></div>'+
      '<nav class="cs-turn" aria-label="原理课翻页">'+(prev?'<a href="'+path(prev)+'">← '+escape(prev.title)+'</a>':'')+
      (next&&next.reference===l.reference?'<a href="'+path(next)+'">下一讲　'+escape(next.title)+' →</a>':'<a href="'+path(core[0])+'">回到第一讲 ↑</a>')+'</nav>'+
      '<a class="cs-extend" href="#'+l.target+'">应用到工程实验　·　'+l.action+' ↗</a></div></article></div>';
    if($('#priority-lab'))window.RiverPriorityLab.mount($('#priority-lab'));
    if(window.RiverReading) $('.cs-run a').href=window.RiverReading.homeHref('#python-environment');
    // 继承只能去掉中优先级的干扰。先把问题引向最坏响应时间，旧讲次翻页留在下方。
    if(l.id==='priority'){
      const handoff=$('.cs-extend'),turn=$('.cs-turn');
      handoff.textContent='继续推演 · '+l.action+' →';
      handoff.classList.add('rs-priority-next');
      turn.before(handoff);
      turn.classList.add('rs-priority-index');
    }
    const tree=$('.cs-tree'),here=$('.cs-tree [aria-current="page"]');
    if(tree.clientHeight&&here.offsetTop+here.offsetHeight>tree.clientHeight)tree.scrollTop=here.offsetTop-tree.clientHeight/3;
    $('.cs-picker select').onchange=e=>{location.hash=e.target.value};
    const gif=$('.cs-inset button');
    if(gif)gif.onclick=()=>{
      const on=gif.getAttribute('aria-pressed')!=='true';
      $('.cs-inset img').src=gif.dataset.gif+(on?'.gif':'.png');
      gif.textContent=on?'看静态图':'播放图解 ▷';gif.setAttribute('aria-pressed',String(on));
    };
    trace(l);exercise(l,i);progress();
    document.dispatchEvent(new Event('learning-topic-change'));
    return true;
  }
  document.addEventListener('river-study-change',progress);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)halt()});
  addEventListener('pagehide',()=>halt());
  window.RiverComputing={render};
})();
