/* 站内只保留上次选题和调参位置。学习结果以读者主动提交给共用反馈栏的内容为准。 */
(() => {
  'use strict';
  const chapters=window.RiverChapters, refs=window.RiverReferences;
  const $=(q,node=document)=>node.querySelector(q), all=(q,node=document)=>[...node.querySelectorAll(q)];
  const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  const chapter=id=>chapters.find(t=>t.id===id);
  const seq=c=>String(chapters.indexOf(c)+1).padStart(2,'0');
  const stage=$('#stage'),desk=$('#desk'),tabKey='river.mcu-explore.preference';
  const icon='<svg class="arrow" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="1.7" fill="none" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>';
  const safe=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const reader=window.RiverReader;
  const sections=['先看懂数据','一步步推算','对照 C 代码','换个条件试试','背后的原理','在电脑上复现','放到开发板上','代价与验证','工程追问','开源实现','下一次练习'];
  let active=chapters[0],shown='',remember='',observer=null,cancelShape=null,timer=0;
  const values={}, readback=new Map();
  const total=String(chapters.length).padStart(2,'0');
  const presets=[[2,1,'正常'],[5,1,'边写边读'],[9,1,'错帧'],[9,3,'快照超时']];
  let copyDelay=1;
  try{remember=localStorage.getItem(tabKey)||''}catch{}
  // 一条反馈对应一个固定路由。已解决和已学会均跳出待学队列，点击浏览不计入自评。
  function choose(){
    let saved=[];
    try{saved=window.RiverStudy?.load()||JSON.parse(localStorage.getItem('river.study.v1')||'[]')}catch{}
    if(!Array.isArray(saved))saved=[];
    readback.clear();
    for(const r of saved){
      if(!r||typeof r.url!=='string'||!r.url.startsWith('/mcu-software-lab/#'))continue;
      const c=chapter(r.url.split('#')[1]);if(c)readback.set(c.id,r.state);
    }
    for(const state of ['ask','review']){
      for(const [id,s] of readback)if(state===s)return [chapter(id),s==='ask'?'继续解答':'再练一次'];
    }
    if(chapter(remember)&&!readback.has(remember))return [chapter(remember),'上次选题'];
    const done=[...readback].find(([_,s])=>s==='done'||s==='resolved');
    if(done){
      const next=chapter(chapter(done[0]).to);
      if(!readback.has(next.id))return [next,'接着研究'];
    }
    const untouched=chapters.find(c=>!readback.has(c.id));
    return [untouched||chapters[0],untouched?'本次推荐':'回顾专题'];
  }

  /** 同一模型内保持时间轴固定。形状拓扑一致时只插值发生变化的坐标，
   * 让读者跟住指针、采样点和消息标签。文字立即换成当前数值。 */
  function morphDiagram(old,canvas){
    const src=all('path,rect,circle,text',old),dst=all('path,rect,circle,text',canvas);
    const jobs=[],number=/-?\d+(?:\.\d+)?/g;
    dst.forEach((node,i)=>{
      const prev=src[i];
      if(!prev||node.tagName!==prev.tagName)return;
      for(const k of ['d','x','y','cx','cy']){
        const a=prev.getAttribute(k),b=node.getAttribute(k);
        if(!a||!b||a===b||a.replace(number,'#')!==b.replace(number,'#'))continue;
        const from=a.match(number).map(Number),to=b.match(number).map(Number);
        jobs.push(f=>{
          let j=-1;
          node.setAttribute(k,b.replace(number,()=>{j++;return from[j]+(to[j]-from[j])*f}));
        });
      }
      const before=prev.getAttribute('fill'),after=node.getAttribute('fill');
      if(before&&after&&before!==after)node.animate([{fill:before},{fill:after}],{duration:220});
      if(node.tagName==='text'&&node.textContent!==prev.textContent)
        node.animate([{opacity:.4},{opacity:1}],{duration:180});
    });
    let request;const start=performance.now();
    function step(now){
      const f=1-Math.pow(1-Math.min(1,(now-start)/235),3);
      for(const job of jobs)job(f);
      if(f<1)request=requestAnimationFrame(step);
    }
    if(jobs.length)step(start);
    return ()=>cancelAnimationFrame(request);
  }

  /** 复用图纸上已有的对象编排推演。只改亮度与描边，不生成第二份实验数据。
   * 每次调参都会替换 SVG，旧图上的短动画也随之结束，无需额外的计时循环。 */
  function cueDiagram(svg,id,n,before){
    const still=reduced(),first=!Number.isFinite(before);
    const labels=all('text',svg);
    const rects=all('rect',svg);
    const chips=rects.filter(el=>el.getAttribute('height')==='42');
    const accent=(node,delay=0)=>{
      if(still||!node)return;
      const idle=Number(node.getAttribute('opacity')??1);
      node.animate([{opacity:idle},{opacity:Math.min(.42,idle*2.5),offset:.38},{opacity:idle}],
        {duration:370,delay,easing:'ease-out'});
    };
    const light=(node,delay=0)=>{
      if(still||!node)return;
      node.animate([{filter:'brightness(1)'},{filter:'brightness(1.9)',offset:.32},{filter:'brightness(1)'}],
        {duration:360,delay,easing:'ease-out'});
    };
    // 只把有序的步骤轴标亮。图中其它数字代表各自的单位，不绑定到滑块。
    if(id==='arena'||id==='reclaim'){
      const step=labels[(id==='arena'?10:0)+n-1];
      step?.classList.add('selected-number');
      light(step,120);
    }
    if(still)return;
    switch(id){
      case 'arena':{
        // 模块完成位移后，沿 A 的末端面描一遍边，指向本次释放时刻。
        const cap=$('[data-block="0"] polygon:nth-child(2)',svg);
        if(!cap)break;
        const length=cap.getTotalLength();
        cap.animate([{strokeDashoffset:length,strokeDasharray:length,strokeWidth:1.5},
          {strokeDashoffset:0,strokeDasharray:length,strokeWidth:3,offset:.7},
          {strokeDashoffset:0,strokeDasharray:length,strokeWidth:1.5}],
          {delay:first?350:220,duration:540,easing:'ease-out'});
        break;
      }
      case 'reclaim':
        // 读者、发布、写回有各自的时刻，只有写回跟随滑块。
        accent(chips.at(-1),180);
        break;
      case 'clock':
      case 'replay':{
        const line=all('.trace',svg).at(-1);
        if(!line)break;
        const points=all('circle',svg).filter(dot=>dot.getAttribute('fill')===line.getAttribute('stroke'));
        points.forEach((dot,i)=>light(dot,(first?90:50)+i*75));
        break;
      }
      case 'isolate':{
        const memory=rects.filter(el=>el.getAttribute('width')==='12');
        const start=first?0:before;
        // 仅沿这次变化的字节移动亮边。按住方向键回退时按相反顺序逐格熄灭。
        for(let j=0;j<Math.abs(n-start);j++)light(memory[n>start?start+j:start-1-j],j*13);
        break;
      }
      case 'check':
        chips.forEach((tag,i)=>accent(tag,i<4?i*70:395));
        break;
      case 'logical':
        // 同一列上下两种顺序同时点亮，避免把它们误读成先后发生的事件。
        chips.forEach((tag,i)=>accent(tag,(i%4)*102));
        break;
      case 'budget':
        // 停止指令之后的预算不会继续执行。
        chips.slice(0,n).forEach((tag,i)=>accent(tag,82*i));
        break;
    }
  }

  // 图形只突出真正改变的位置。A 改变长度时，B、C 依照偏移差从原位置滑向新位置。
  function plot(model,n,animate){
    const viewport=$('.drawing'),old=viewport.querySelector('svg');
    const before=Number(viewport.dataset.value);
    if(cancelShape)cancelShape();
    const r=active.id==='dma'?model(n,copyDelay):model(n);
    if(animate)viewport.dataset.live='1';
    viewport.innerHTML='<svg role="img" aria-label="'+active.title+' '+r.value+'" viewBox="0 0 680 352">'+r.picture+'</svg>';
    const canvas=$('svg',viewport);
    if(animate&&old&&!reduced()){
      if(active.id==='arena'&&Number.isFinite(before)){
        // 对应顶面与侧面的点保持同序，用线性坐标插值再做缓动，避免整张图缩放。
        const jobs=all('polygon',canvas).map((p,j)=>{
          const prev=all('polygon',old)[j];
          if(!prev)return null;
          const from=[...prev.points],to=[...p.points];
          if(from.length!==to.length||!from.some((a,i)=>a.x!==to[i].x||a.y!==to[i].y))return null;
          return {p,from,to:to.map(a=>[a.x,a.y])};
        }).filter(Boolean);
        let request;
        const start=performance.now();
        function frame(now){
          const f=1-Math.pow(1-Math.min(1,(now-start)/350),3);
          for(const {p,from,to} of jobs)p.setAttribute('points',from.map((a,i)=>[a.x+(to[i][0]-a.x)*f,a.y+(to[i][1]-a.y)*f].join(',')).join(' '));
          if(f<1)request=requestAnimationFrame(frame);
        }
        if(jobs.length){frame(start);cancelShape=()=>cancelAnimationFrame(request)}
        for(const el of all('[data-block] > :not(polygon)',canvas)){
          const opacity=Number(el.getAttribute('opacity')??1);
          el.animate([{opacity:0},{opacity}],{delay:156,duration:205,fill:'backwards'});
        }
      }else cancelShape=morphDiagram(old,canvas);
    }
    cueDiagram(canvas,active.id,n,before);
    viewport.dataset.value=n;
    $('#value').textContent=r.value;$('#reading').textContent=r.note;
    $('#value').dataset.warn=String(r.warn||r.peak>7||['过早复用','跨界','发现反例','触发报警'].includes(r.value));
    if(active.id==='dma'){
      const copy=$('#copy-delay');
      copy.value=copyDelay;
      copy.setAttribute('aria-valuetext',copyDelay+' ms');
      copy.parentNode.style.setProperty('--fraction',copyDelay/5);
      copy.style.setProperty('--position',copyDelay*20+'%');
      $('#copy-value').textContent=copyDelay+' ms';
      all('[data-dma]').forEach((button,i)=>button.setAttribute('aria-pressed',String(n===presets[i][0]&&copyDelay===presets[i][1])));
    }
    $('#dialValue').textContent=n+' '+active.lab[5];
    const range=$('#dial');range.value=n;range.setAttribute('aria-valuetext',n+' '+active.lab[5]);
    range.style.setProperty('--position',(n-active.lab[1])*100/(active.lab[2]-active.lab[1])+'%');
    // 刻度只表达可选值，不推断危险区。刻度变密时以主刻度为准，拇指位置始终使用原生值。
    const ruler=range.parentElement,steps=active.lab[2]-active.lab[1];
    ruler.style.setProperty('--increment',100/steps+'%');
    ruler.style.setProperty('--major',100*(steps>=40?10:steps>=16?4:1)/steps+'%');
    ruler.style.setProperty('--fraction',(n-active.lab[1])/steps);
    if(animate&&!reduced()&&before!==n){
      const value=$('#dialValue');
      value.getAnimations().forEach(a=>a.cancel());
      value.animate([{transform:'translateY('+(n>before?4:-4)+'px)',opacity:.52},
        {transform:'translateY(0)',opacity:1}],{duration:245,easing:'cubic-bezier(.23,1.35,.43,1)'});
    }
    values[active.id]=n;
    reader.paint(active,n,copyDelay,r);
  }
  function stop(){
    clearTimeout(timer);timer=0;
    const b=$('#play');if(b){b.textContent=reduced()?'下一步':'逐步演示';b.setAttribute('aria-pressed','false')}
  }
  // 第二条滑杆只改变复制任务开始时刻。预设一次性重放两个参数，避免先后更新显示中间态。
  function copyControls(){
    return '<div class="dial-label copy-label"><label for="copy-delay">快照延迟</label><output id="copy-value" for="copy-delay"></output><span>复制需 1 ms</span></div>'+
      '<div class="range"><span>0</span><div class="ruler" style="--increment:20%;--major:20%"><input type="range" id="copy-delay" min="0" max="5" step="1"></div><span>5</span></div>'+
      '<div class="dma-examples" role="group" aria-label="复现时序">'+presets.map(([,,label],i)=>'<button data-dma="'+i+'">'+label+'</button>').join('')+'</div>';
  }
  function bench(c,mode,reason,slide=0){
    const previous=$('.ticks [aria-pressed="true"]');
    // 连续点选时从上一次选框此刻的屏幕位置接续，不跳到尚未到达的终点。
    const from=(previous?.querySelector('.selector')||previous)?.getBoundingClientRect();
    stop();active=c;
    const model=window.RiverModel[c.id], home=mode==='home';
    const [label,lo,hi,initial,challenge]=c.lab;
    // 让「时间戳」等技术词在窄屏中保持完整。
    const title=c.id==='dma'?c.title.replace(/(.*，)(为什么旧时间戳)(.*)/,'<span>$1</span><span>$2</span><span>$3</span>'):c.title.replace('，','，<wbr>');
    const body=c.context;
    stage.innerHTML='<section class="blueprint"><div class="wrap intro">'+
      '<div class="lead"><div class="meta"><span class="light"></span>'+reason+'<i></i>'+c.scene+'</div>'+
      '<h1>'+title+'</h1><p>'+body+'</p>'+
      '<div class="output"><b>实验目标</b><p>'+c.goal+'</p></div>'+
      '<div class="lead-actions"><a class="action" '+(home?'href="'+c.href+'"':'href="#'+c.id+'" data-read')+'>'+(home?'跟着例子学':'从头推一遍')+icon+'</a>'+
      (home?'<button class="shuffle" data-step="1">换个实验 <span>↻</span></button>':'<a class="shuffle" href="#map">全部专题 ↗</a>')+'</div>'+
      '</div>'+
      '<div class="device" data-lab="'+c.id+'"><div class="device-head">'+glyph(c)+'<span class="no">FIG. '+seq(c)+'</span><span>交互推演</span><i></i><output id="value" for="'+(c.id==='dma'?'dial copy-delay':'dial')+'"></output></div>'+
      '<div class="drawing"></div>'+
      '<div class="dial-panel"><div class="dial-label"><label for="dial">'+label+'</label><output id="dialValue" for="dial"></output>'+
      '<button id="play" aria-pressed="false">逐步演示</button><button id="redo">复位</button></div>'+
      '<div class="range"><span>'+lo+'</span><div class="ruler"><input type="range" id="dial" min="'+lo+'" max="'+hi+'" step="1"></div><span>'+hi+'</span></div>'+
      (c.id==='dma'?copyControls():'')+
      '<p id="reading" aria-live="polite"></p></div></div>'+
      (home?'<div class="counter"><button data-step="-1" aria-label="上一个实验">←</button><span>'+seq(c)+' / '+total+'</span><button data-step="1" aria-label="下一个实验">→</button><div class="ticks">'+chapters.map(t=>'<button data-preview="'+t.id+'" aria-label="'+t.title+'" aria-pressed="'+(c===t)+'" title="'+t.area+'">'+glyph(t)+'</button>').join('')+'</div></div>':'')+
      '</div></section>';
    const range=$('#dial'),draw=n=>plot(model,n,true);
    plot(model,values[c.id]??initial,false);
    range.oninput=()=>{stop();draw(Number(range.value))};
    $('#redo').onclick=()=>{stop();if(c.id==='dma')copyDelay=1;draw(initial)};
    if(c.id==='dma'){
      $('#copy-delay').oninput=e=>{stop();copyDelay=Number(e.target.value);draw(Number(range.value))};
      all('[data-dma]').forEach((button,i)=>button.onclick=()=>{stop();copyDelay=presets[i][1];draw(presets[i][0])});
    }
    $('#play').onclick=()=>{
      if(timer){stop();return}
      const path=c.id==='dma'?[0,3,4,7,8,9,12]:hi-lo<=8?Array.from({length:hi-lo+1},(_,i)=>lo+i):[lo,initial,challenge,hi];
      if(reduced()){
        const i=path.indexOf(Number(range.value));draw(path[(i+1)%path.length]);return;
      }
      $('#play').textContent='停止演示';$('#play').setAttribute('aria-pressed','true');
      let i=0;
      const run=()=>{draw(path[i++]);if(i<path.length)timer=setTimeout(run,1250);else stop()};
      run();
    };
    if(reduced())$('#play').textContent='下一步';
    if(home){
      all('[data-step]',stage).forEach(btn=>btn.onclick=()=>{
        const delta=Number(btn.dataset.step),p=chapters.indexOf(active);
        pick(chapters[(p+delta+chapters.length)%chapters.length],delta,btn.classList.contains('shuffle')?'.shuffle':'[data-step="'+delta+'"]:not(.shuffle)');
      });
      all('[data-preview]',stage).forEach(btn=>btn.onclick=()=>pick(chapter(btn.dataset.preview),1,'[data-preview="'+btn.dataset.preview+'"]'));
      // 允许图纸横扫换题，竖滑留给浏览器。滑杆不在这块命中区内。
      let x,y;
      const pane=$('.drawing');
      pane.onpointerdown=e=>{x=e.clientX;y=e.clientY;pane.setPointerCapture?.(e.pointerId)};
      pane.onpointerup=e=>{
        const dx=e.clientX-x,dy=e.clientY-y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.7){
          const delta=dx<0?1:-1;pick(chapters[(chapters.indexOf(c)+delta+chapters.length)%chapters.length],delta);
        }
      };
    }else $('[data-read]').onclick=e=>{e.preventDefault();move($('#reading-start'))};
    if(slide&&!reduced()){
      // 前后视图分别量取实框，移动选框时不假设屏幕宽度和按钮尺寸。
      const stamp=$('.ticks [aria-pressed="true"]');
      if(from&&stamp){
        const offset=from.x-stamp.getBoundingClientRect().x;
        const cursor=document.createElement('i');
        cursor.className='selector';
        stamp.append(cursor);
        cursor.animate([{transform:'translateX('+offset+'px)'},{transform:'translateX(0)'}],
          {duration:395,easing:'cubic-bezier(.2,.86,.23,1.03)'});
      }
      const opts={duration:440,easing:'cubic-bezier(.22,1,.36,1)'};
      $('.drawing').animate([{opacity:0,transform:'perspective(800px) translateX('+slide*28+'px) rotateY('+slide*-9+'deg)'},{opacity:1,transform:'none'}],opts);
      $('.lead').animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'none'}],opts);
    }
  }
  function pick(c,d,focus){
    if(c===active)return;
    remember=c.id;try{localStorage.setItem(tabKey,c.id)}catch{}
    bench(c,'home','自由探索',d);
    if(focus)$(focus)?.focus({preventScroll:true});
    all('.plate').forEach(n=>n.classList.toggle('is-active',n.dataset.key===c.id));
    mountReader(c,true);
  }
  // 首屏选题与文章均可直接读代码。在正文里切换用例时也更新上方图形，
  // 不移动阅读位置，不重复挂载首页目录或改变搜索框内容。
  function mountReader(c,home){
    if(home)$('#first-lesson').innerHTML=reader.snippet(c,true);
    reader.bind(c,(n,s)=>{
      stop();
      if(c.id==='dma')copyDelay=s;
      plot(window.RiverModel[c.id],n,true);
    });
    const n=values[c.id];
    reader.paint(c,n,copyDelay,window.RiverModel[c.id](n,copyDelay));
  }
  function move(node){
    node?.scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});
    node?.focus({preventScroll:true});
  }

  // 目录中每张图都指向对应模型。图标只作主题索引，不表示实测数据。
  const symbols={
    dma:'M4 5H26V19H4Z M30 27H52V41H30Z M4 29H22L17 24M22 29L17 34 M52 17H34L39 12 M34 17L39 22',
    arena:'M4 15 28 3 52 15 28 27Z M4 23 28 35 52 23 M4 31 28 43 52 31 M16 9 40 21 M16 21 40 9',
    reclaim:'M7 9H47M7 35H47M16 4v10M39 30v10M16 21H39l-5-4M39 21l-5 4',
    clock:'M4 37H52 M8 40V5 M8 31l42-21 M8 31l42-8 M50 10v13',
    isolate:'M28 3 48 10V23Q44 36 28 43Q12 36 8 23V10Z M28 4V42 M16 15v10 M40 15v10',
    replay:'M8 23A20 20 0 1 1 12 35 M2 17 8 23 14 16 M21 13 38 23 21 33Z',
    check:'M7 7H23V19H7Z M33 27H49V39H33Z M23 13H41V27 M33 33H15V19 M37 23l4 4 4-4',
    logical:'M5 9H22V23H50 M5 37H22V23 M43 16l7 7-7 7 M34 5V41',
    budget:'M4 7H52V39H4Z M12 15H19V31H12Z M24 15H31V31H24Z M36 15H43V31H36Z'
  };
  const glyph=c=>'<svg class="glyph" viewBox="0 0 56 46" aria-hidden="true"><path d="'+symbols[c.id]+'"/></svg>';
  function map(c){
    desk.innerHTML='<section id="first-lesson" aria-label="当前实验代码"></section>'+
      '<section id="overview" tabindex="-1"><div class="map-head"><h2>知识地图</h2><span>'+total+' 个专题 · '+total+' 份 C 实验</span><label class="lookup"><span>⌕</span><input type="search" aria-label="搜索软件专题" placeholder="搜技术或问题，如 DMA 错帧"></label></div>'+
      '<div class="catalog">'+chapters.map(t=>'<a href="'+t.href+'" data-key="'+t.id+'" class="plate '+(c===t?'is-active':'')+'"><div class="mini"><svg viewBox="0 0 56 46" aria-hidden="true"><path d="'+symbols[t.id]+'"/></svg></div><div><span class="plate-id">'+t.letter+'　/　'+t.area+'</span><h3>'+t.title+'</h3><p class="outcome"><span>'+t.scene+'</span> · '+t.ability+'</p></div>'+icon+'</a>').join('')+'</div><p id="no-match" hidden>换一个词试试，例如「内存」「回放」「时钟」。</p></section>'+
      '<section class="method" id="notes" tabindex="-1"><h2>实验说明</h2><div><p>上方可以直接改条件、看结果和 C 代码。进专题后，先用具体数字推一遍，再对照代码和输出。你可以在页面里完成练习，下载程序只在想自己编译时才需要。</p><p>所有图表均为教学计算。各专题的 C 程序可在主机独立运行，本页没有实机测量数据。只有本人主动自评才会改变学习状态。推荐优先处理疑问和重练，再考虑选题偏好与相邻专题。</p></div></section>';
    mountReader(c,true);
    $('.lookup input').oninput=e=>{
      const terms=e.target.value.trim().toLowerCase().split(/\s+/);
      const items=all('.plate');
      items.forEach((n,i)=>{
        const t=chapters[i],text=[n.textContent,t.keywords,t.context,t.problem,t.learn.terms.flat().join(' '),t.learn.code].join(' ').toLowerCase();
        n.hidden=!terms.every(term=>text.includes(term));
      });
      $('#no-match').hidden=items.some(n=>!n.hidden);
    };
    decorate();
  }
  function decorate(){
    const states={done:'已看懂',ask:'有疑问',resolved:'已解决',review:'再练一次'};
    all('.plate').forEach(n=>{
      const c=chapter(n.dataset.key),s=states[readback.get(c.id)];
      $('.plate-id',n).textContent=c.letter+'　/　'+c.area+(s?'　·　'+s:'');
    });
  }
  function sourceLinks(c){
    return c.sources.map(([i,body])=>{
      const ref=refs[i],base=ref.repo+'/blob/'+ref.sha+'/';
      return '<div class="src"><a class="name" href="'+ref.repo+'">'+ref.name+' ↗</a><p>'+body+'</p>'+
        '<a class="path" href="'+base+ref.path+'#L'+ref.line+'">'+ref.path+' · L'+ref.line+' ↗</a><div class="version">提交 <a href="'+ref.repo+'/commit/'+ref.sha+'">'+ref.sha.slice(0,10)+'</a>　许可 <a href="'+base+ref.licensePath+'">'+ref.license+'</a></div></div>';
    }).join('');
  }
  function practice(c){
    return '<p>'+c.practice+'</p><p>如想复现上面的输出，下载完整程序并在所在文件夹打开终端。第一行用 GCC 编译器把 C 代码变成可运行的程序，第二行运行它。电脑需要已安装 GCC。Windows 上把第二行换成 <code>.\\'+c.id+'.exe</code>。</p>'+
      '<div class="codebox"><header><b>主机实验 · C11</b><a download href="lab/'+c.id+'.c">下载 '+c.id+'.c ↓</a></header><pre>gcc -std=c11 -Wall -Wextra '+c.id+'.c -o '+c.id+'\n./'+c.id+'</pre></div>'+
      '<details class="source-code"><summary>查看完整程序</summary><pre>正在读取本地文件…</pre></details>'+
      '<h3>预期输出节选</h3><pre class="stdout">'+safe(c.output)+'</pre>';
  }
  function detail(c){
    // 主线沿用学习推荐的 to。另列一条可迁移到其他场景的练习，避免在互相关联的两篇之间往返。
    const next=chapter(c.to),related=chapter(c.related[0]);
    const p=s=>'<p>'+s+'</p>';
    const list=[reader.intro(c),reader.worked(c),reader.snippet(c),reader.quiz(c),
      p(c.why)+c.principle.map(p).join(''),practice(c),p(c.port),
      p(c.trade)+'<h3>怎么验证</h3>'+p(c.test),p(c.interview)+'<div class="balance"><b>参考答案</b>'+p(c.answer)+'</div>',
      (c.id==='arena'?'<p>核对单位与频率刻度　<a class="lesson-link" href="https://physics.nist.gov/cuu/pdf/sp330.pdf#page=24">二进制容量单位</a> · <a class="lesson-link" href="https://numpy.org/doc/stable/reference/generated/numpy.fft.rfftfreq.html">频率格的计算</a></p>':'')+sourceLinks(c),p(c.next)];
    desk.innerHTML='<div class="article-layout" id="reading-start" tabindex="-1"><aside><nav aria-label="专题目录"><strong>阅读路线</strong>'+
      sections.map((s,i)=>'<button data-part="'+i+'"><small>'+String(i+1).padStart(2,'0')+'</small>'+s+'</button>').join('')+'<a href="#map">← 返回地图</a></nav></aside>'+
      '<article><div class="status"><span>电脑模拟 · 教学数据</span><span>未在开发板实测</span>'+(c.id==='isolate'?'<span>只演示内存访问规则</span>':'')+'</div>'+
      list.map((html,i)=>'<section class="unit" tabindex="-1"><h2><small>'+String(i+1).padStart(2,'0')+'</small>'+sections[i]+'</h2>'+html+'</section>').join('')+
      '<div data-river-lesson="'+c.title+'"></div><a class="follow" href="'+next.href+'"><span>继续研究 · '+next.scene+'</span><b>'+next.title+'</b><p>'+c.bridge+'</p>'+icon+'</a>'+
      '<a class="parallel" href="'+related.href+'"><span>换个场景</span><b>'+c.related[1]+'</b>'+icon+'</a></article></div>'+
      '<nav class="readnav" aria-label="阅读操作"><select aria-label="选择章节">'+sections.map((s,i)=>'<option value="'+i+'">'+(i+1)+'　'+s+'</option>').join('')+'</select><button id="back-top">回到推演 ↑</button><a href="#map">知识地图</a></nav>';
    mountReader(c,false);
    const units=all('.unit'),buttons=all('[data-part]');
    const sync=i=>{
      buttons.forEach((b,j)=>b.setAttribute('aria-current',i===j?'location':'false'));
      $('.readnav select').value=i;
      $('.readnav').style.setProperty('--through',(i+1)/buttons.length);
      $('aside nav').style.setProperty('--section',i);
    };
    buttons.forEach((b,i)=>b.onclick=()=>move(units[i]));
    $('.readnav select').onchange=e=>move(units[e.target.value]);
    $('#back-top').onclick=()=>move($('#read'));
    if('IntersectionObserver' in window){
      observer=new IntersectionObserver(entries=>{
        const top=entries.filter(e=>e.isIntersecting)[0];if(top)sync(units.indexOf(top.target));
      },{rootMargin:'-8% 0px -63% 0px'});units.forEach(n=>observer.observe(n));
    }
    sync(0);
    const d=$('.source-code');let loaded=false;
    d.ontoggle=async()=>{
      if(!d.open||loaded)return;
      try{
        // 离线读本直接带有配套源码，file: 页面无需启动本地服务器。
        const copy=window.RiverOfflineC?.[c.id];
        if(copy){$('pre',d).textContent=copy;loaded=true;return}
        if(location.protocol==='file:'){
          $('pre',d).textContent='双击打开时可用上方链接下载 '+c.id+'.c。通过本地 HTTP 预览也可以直接展开。';
          return;
        }
        const res=await fetch('lab/'+c.id+'.c');
        if(!res.ok)throw Error();
        $('pre',d).textContent=await res.text();loaded=true;
      }catch{$('pre',d).textContent='无法展开，请使用上方的下载链接查看 '+c.id+'.c。'}
    };
    document.dispatchEvent(new Event('learning-topic-change'));
  }
  function route(){
    const id=location.hash.slice(1);
    const c=chapter(id);
    observer?.disconnect();stop();
    // 新文章与原实验使用不同的地址，先释放前一个页面的监听，再交给对应阅读器。
    // 小节定位和续读由阅读器独立处理，统一滚到页首会抹掉刚刚恢复的位置。
    const methods=/^way-\d+$/.test(id);
    const shelf=['','home','read'].includes(id)||id.startsWith('read-');
    if(!shelf)window.RiverShelf.leave();
    const theory=window.RiverComputing?.render(methods||shelf?'stop':id);
    const proof=window.RiverDepthView?.render(id.startsWith('proof-')?id.slice(6):'');
    if(shelf||theory||proof||(methods&&window.RiverMethods.render(id.slice(4)))){
      shown=proof?'proof-offset':theory?'theory':'home';
      all('.mast nav a').forEach(n=>n.setAttribute('aria-current',n.hash==='#'+shown?'page':'false'));
      if(shelf){window.RiverShelf.render(id);return}
      window.RiverShelf.experiment(id);
      window.scrollTo(0,0);$('#read').focus({preventScroll:true});
      return;
    }
    const [,reason]=choose();
    if(c){
      document.title=c.title+' · MCU 软件技术探索实验室';
      bench(c,'article','专题 '+seq(c),shown?1:0);detail(c);
    }else{
      document.title='MCU 软件技术探索实验室 · RIVER';
      const selected=choose()[0];
      bench(selected,'home',reason,shown?-1:0);map(selected);
    }
    shown=id||'home';
    all('.mast nav a').forEach(n=>n.setAttribute('aria-current',n.hash==='#lab'?'page':'false'));
    const target=id==='map'?$('#overview'):id==='method'?$('#notes'):null;
    if(target){target.scrollIntoView();target.focus({preventScroll:true})}
    else{window.scrollTo(0,0);$('#read').focus({preventScroll:true})}
  }
  addEventListener('hashchange',route);
  addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  document.addEventListener('river-study-change',()=>{choose();decorate()});
  document.addEventListener('click',e=>{
    const a=e.target.closest('a');if(!a||!a.hash||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    if(a.matches('.skip')){e.preventDefault();move($('#read'));return}
    if(a.href!==location.href)return;
    if(['#map','#method','#home'].includes(a.hash)){
      e.preventDefault();move(a.hash==='#map'?$('#overview'):a.hash==='#method'?$('#notes'):$('#read'));
    }
  });
  route();
})();
