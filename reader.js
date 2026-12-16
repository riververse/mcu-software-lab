/* 课内示教。滑杆、对照按钮与文字推演共享 RiverModel 的返回结果。
 * 这里不编译或执行读者输入。C 片段来自 lab/，固定示例输出由 test.cjs --cc 校验。 */
(() => {
  'use strict';
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const presets = {
    arena:[[3,'第 3 步读完'],[4,'第 4 步还要读']],
    reclaim:[[3,'第 3 步'],[4,'第 4 步'],[5,'第 5 步']],
    clock:[[20,'每秒快 20 微秒'],[0,'一样快'],[-10,'每秒慢 10 微秒']],
    isolate:[[16,'读 16 字节'],[17,'读 17 字节']],
    replay:[[0,'从 0 开始'],[5,'从 5 开始'],[6,'从 6 开始'],[8,'从 8 开始']],
    check:[[1,'第一条的回复'],[2,'第二条的回复']],
    logical:[[1,'不换挡'],[2,'放大 2 倍'],[3,'放大 3 倍']],
    budget:[[3,'只给 3 步'],[4,'给 4 步'],[5,'给 5 步']],
    dma:[[2,'及时读',1],[5,'正在写',1],[9,'读到第三组',1],[9,'复制也晚了',3]]
  };
  // 数字跟随上方实验台。下方“程序输出”则固定为随课 C 文件默认值，两者明确分开。
  function compare(c){
    return '<div class="lesson-compare"><strong>改一个条件，看结果</strong><p>'+escape(c.tryIt)+'</p>'+
      '<div class="lesson-options" role="group" aria-label="选择推演条件">'+
      presets[c.id].map(([,s],i)=>'<button type="button" data-trial="'+i+'">'+s+'</button>').join('')+'</div>'+
      (c.id==='arena'?'<div class="memory-strip" aria-label="第 4 步的内存安排"></div>':'')+
      '<div class="lesson-result" aria-live="polite"><b></b><p></p></div></div>';
  }
  function paint(c,n,s,r){
    const host=document.querySelector('.lesson-compare');
    if(!host||host.dataset.topic!==c.id)return;
    host.querySelectorAll('[data-trial]').forEach((button,i)=>{
      const [a,,b]=presets[c.id][i];
      button.setAttribute('aria-pressed',String(n===a&&(b===undefined||s===b)));
    });
    const result=host.querySelector('.lesson-result');
    const unit=c.lab[5];
    result.querySelector('b').textContent=c.lab[0]+' '+n+' '+unit+(c.id==='dma'?'，复制前等 '+s+' ms':'')+'　→　'+r.value;
    result.querySelector('p').textContent=r.note;
    if(c.id!=='arena')return;
    // 每格代表 1 KiB，位置按规划器返回的起点绘制。第 4 步可能仍要读 A。
    const slots=Array(9).fill(''),letters='ABC';
    r.base.forEach((base,i)=>{
      if(i===0&&n<4)return;
      slots.fill(letters[i],base,base+[4,3,2][i]);
    });
    host.querySelector('.memory-strip').innerHTML='<div><span>第 4 步　每格 1 KiB</span><strong>预算外</strong></div><div>'+
      slots.map((v,i)=>'<span data-owner="'+v+'">'+(v||(i<7?'空':'·'))+'</span>').join('')+
      '</div><small>A 原始读数　 B 计算结果　 C 待发数据</small>';
    result.querySelector('p').textContent=r.note+(n===1?' 这是检验分配规则的假设。实际要边读 A 边算 B 时，A 不能这么早放掉。':n<=3?' 第 4 步虽然有空格，但前面 A 和 B 同时存在时占满 7 KiB。':' 若强行把 C 放在最左两格，A 的前半段就会被改写。');
  }

  /** 同一串合成样本同时生成时域图和幅度谱。按频率逐点投影到正弦、余弦，
   * 与整段不补零的离散傅里叶变换等价。图仅显示前 100 ms 和 0~160 Hz。 */
  function signal(second){
    const fs=4096,N=2048,tau=Math.PI*2;
    const sample=Array.from({length:N},(_,i)=>Math.sin(tau*50*i/fs)+(second?0.44*Math.sin(tau*120*i/fs):0));
    const height=k=>{
      let x=0,y=0;
      for(let i=0;i<N;i++){
        const angle=tau*k*i/N;
        x+=sample[i]*Math.cos(angle);y+=sample[i]*Math.sin(angle);
      }
      return Math.hypot(x,y)*(k===0?1:2)/N;
    };
    const path=sample.slice(0,410).map((v,i)=>(i?'L':'M')+(16+278*i/(fs*.1)).toFixed(2)+' '+(63-32*v).toFixed(2)).join('');
    const bars=Array.from({length:81},(_,k)=>{
      const amp=height(k);if(amp<1e-6)return '';
      const x=16+k*278/80,y=108-amp*77;
      return '<path stroke="'+(k===25?'#087e6c':'#be5220')+'" stroke-width="5" d="M'+x+' 108V'+y+'"/>'+
        '<text x="'+x+'" y="'+(y-10)+'" text-anchor="middle">'+(k*fs/N)+' Hz</text>';
    }).join('');
    const chart=(name,title,svg)=>'<div><b>'+name+'</b><svg viewBox="0 0 310 140" role="img" aria-label="'+title+'"><path d="M16 12V108H295" stroke="#899f9b" fill="none"/>'+svg+'</svg></div>';
    return chart('按时间看 · 波形','振动随时间的变化，展示前 100 毫秒',
      '<path d="M16 63H295" stroke="#91a6a3" stroke-dasharray="3 3"/><path d="'+path+'" fill="none" stroke="#087e6c" stroke-width="2.2"/><text x="15" y="131">0</text><text x="295" y="131" text-anchor="end">100 毫秒</text>')+
      chart('按频率看 · 频谱','完整半秒数据中，50 赫兹最强'+(second?'，另有 120 赫兹':''),bars+'<text x="15" y="131">0</text><text x="295" y="131" text-anchor="end">160 赫兹</text>');
  }
  function chartBlock(){
    return '<div class="fan-lab"><div class="lesson-options" role="group" aria-label="风扇振动成分"><button data-tone="0">每秒 50 次</button><button data-tone="1">再叠加每秒 120 次</button></div>'+
      '<div class="fan-views"></div><p aria-live="polite"></p><small>合成数据 · 波形截取前 100 毫秒，频谱用完整半秒计算。两图纵轴分别表示瞬时读数和各频率的振动幅度。</small></div>';
  }
  function intro(c){
    const arena=c.id==='arena';
    return '<p>'+escape(c.learn.start)+'</p>'+(arena?
      '<p>横轴改成每秒振动的次数，竖线越高，说明这种振动越强。这张图叫<strong>频谱</strong>。每秒重复 50 次写作 50 赫兹（Hz）。试着加进第二种振动。</p>'+chartBlock():'')+
      '<dl class="term-rows">'+c.learn.terms.map(([term,desc])=>'<dt>'+escape(term)+'</dt><dd>'+escape(desc)+'</dd>').join('')+'</dl>'+
      (arena?'<p>举个打包的例子。假设双方约定第一个字节存轮次，第二个字节存最强频率的整数值。发出 <code>[7, 50]</code>，电脑就能读出「第 7 轮，最强的是 50 赫兹」。这里只演示两个字段。</p>':'');
  }
  function worked(c){
    return '<p>'+escape(c.problem)+'</p><ol class="worked">'+c.learn.walk.map(([s,ex])=>'<li><strong>'+escape(s)+'</strong><p>'+escape(ex)+'</p></li>').join('')+'</ol>'+
      (c.id==='arena'?'<div class="balance"><b>原来要 9 KiB → 现在最多用 7 KiB</b><p>省下的 2 KiB 刚好补齐原来的缺口。最忙时剩余 0 字节。好处是能把半秒的 2048 个读数全留下来。如果只把 A 缩小一半，就只能看到四分之一秒，频谱相邻两格的间隔也会从 2 赫兹变成 4 赫兹。</p></div>':'')+
      compare(c);
  }

  // 将每个讲解定位到源码的真实行。整段可读可复制，点讲解只加亮，不跳页。
  function snippet(c,compact=false){
    const {code,notes,heading}=c.learn;
    const lines=code.split('\n');
    const margin=Math.min(...lines.filter(x=>x.trim()).map(x=>x.search(/\S/)));
    const formatted=lines.map(s=>s.slice(margin)).join('\n');
    const block='<div class="codebox lesson-snippet"><header><b>'+c.id+'.c　·　核心片段</b><button type="button" data-copy>复制片段</button></header><pre><code>'+
      formatted.split('\n').map((line,i)=>'<span data-row="'+i+'">'+escape(line)+'</span>').join('\n')+'</code></pre></div>';
    const explain='<dl class="line-notes">'+notes.map(([text,why],i)=>'<dt><button type="button" data-line="'+i+'"><code>'+escape(text)+'</code></button></dt><dd>'+escape(why)+'</dd>').join('')+'</dl>';
    const outcome='<div class="readout"><b>这段程序在默认例子里得到什么？</b><pre>'+escape(c.id==='arena'?c.output.split('\n')[0]:c.output)+'</pre><p>'+escape(outputMeaning[c.id])+'</p></div>';
    if(compact)return '<div class="quick-code"><div><h2>'+escape(heading)+'</h2><p>'+escape(c.problem)+'</p>'+compare(c)+
      '<a class="lesson-link" href="'+c.href+'">看完整推导和逐行解释 →</a></div><div>'+block+outcome+'</div></div>';
    return '<h3>'+escape(heading)+'</h3>'+block+outcome+'<p class="line-hint">点下方代码，对照高亮的那一行。片段取自完整程序，单独复制只包含这一段。</p>'+explain;
  }
  const outputMeaning={
    arena:'A 和 C 记的是同一个位置。写入 7 后，原来的 42 被盖住了，另存到 B 的 42 还在。程序故意回看 A，让你看到覆盖发生了。',
    reclaim:'提前写回时，两个参数被拼成了 10 和 60。等旧读者用完再写，才能拿到完整的一对 10 和 20。',
    clock:'起初 B 快 100 微秒，之后每秒多走 20 微秒。B 记下的 5,000,200 微秒对应 A 的 5,000,000 微秒。',
    isolate:'1 表示允许，0 表示拒绝。依次尝试在输入区读 16 个字节、跨区读 17 个、改写输入、写回结果。只有第一和第四次通过。',
    replay:'从 0 开始，三次更新后是 9。从 8 开始，最后是 12，达到 11 的报警线，alarm 就变成 1。',
    check:'程序把四步可选的 256 种排列都过了一遍。1 表示找到误收的例子。加上编号检查后是 0，表示这些尝试里没再找到误收。',
    logical:'arrival 是一收到读数就算，先后顺序不同会得到 6 或 12。logical 等两项都收到再算，两次都是 12。',
    budget:'给四步就来不及执行最后的停止动作，只能保留 7。多给一步，程序才把新结果 11 交出去。',
    dma:'通知记着第 1 组。等到第 13 毫秒按原地址读，拿到的却是第 3 组的 303。提前复制的副本还保留着第 1 组的 101。'
  };
  function quiz(c){
    const q=c.learn.quiz,correct=window.RiverChapters.indexOf(c)%2;
    return '<section class="check-self"><p>'+escape(q[0])+'</p><div class="lesson-options">'+
      [0,1].map(i=>'<button type="button" data-choice="'+(i===correct?'yes':'no')+'">'+escape(q[i===correct?1:2])+'</button>').join('')+
      '</div><p class="choice-feedback" role="status"></p></section><p>'+escape(c.learn.transfer)+'</p>';
  }
  /** 只绑定本次渲染出来的节点。换题时不保留旧课的题目监听器或标记。 */
  function bind(c,run){
    const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
    const host=$('.lesson-compare');host.dataset.topic=c.id;
    all('[data-trial]').forEach((b,i)=>b.onclick=()=>{
      const [n,,s]=presets[c.id][i];run(n,s);
    });
    const copy=$('[data-copy]');
    copy.onclick=async()=>{
      const element=$('.lesson-snippet code');
      try{await navigator.clipboard.writeText(element.textContent);copy.textContent='已复制'}
      catch{getSelection().selectAllChildren(element);copy.textContent='已选中，请手动复制'}
    };
    const rows=all('[data-row]');
    const notes=all('[data-line]');
    const mark=index=>{
      const token=c.learn.notes[index][0];
      notes.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
      const parts=token==='*a、*b、*c'?['*a =','*b =','*c =']:[token];
      rows.forEach(row=>row.classList.toggle('marked',parts.some(p=>row.textContent.includes(p))));
    };
    notes.forEach((b,i)=>b.onclick=()=>mark(i));
    if(notes.length)mark(0);
    all('[data-choice]').forEach(b=>b.onclick=()=>{
      all('[data-choice]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===b)));
      const yes=b.dataset.choice==='yes';
      $('.choice-feedback').textContent=(yes?'判断正确。':'再试一次。')+c.learn.quiz[yes?3:4];
    });
    const tones=all('[data-tone]');
    function renderTone(second){
      tones.forEach((b,i)=>b.setAttribute('aria-pressed',String(Number(second)===i)));
      $('.fan-views').innerHTML=signal(second);
      $('.fan-lab p').textContent=second?'波形上多了小起伏。频谱里 50 赫兹的峰还在，右边多了一根较矮的 120 赫兹峰。小板可以把这两个频率分别报告给电脑。':'100 毫秒里能数到 5 个完整起伏。1 秒有 10 段这么长，所以是每秒 50 次。频谱的 50 赫兹处正好有一根高线。';
    }
    tones.forEach((b,i)=>b.onclick=()=>renderTone(i===1));
    if(tones.length)renderTone(false);
  }
  window.RiverReader={intro,worked,snippet,quiz,bind,paint};
})();
