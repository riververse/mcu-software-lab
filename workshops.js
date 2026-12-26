/* 课程和软件文章共用一套读图控件。每篇只计算作者列出的几个条件，
 * 不执行文中的示例代码，不把调参当作学习证据。 */
(()=>{
  'use strict';
  const get=id=>window.RiverWorkshops?.[id];
  const node=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    if(tag==='button')el.type='button';
    return el;
  };
  const pct=n=>Math.max(0,Math.min(100,n))+'%';
  const number=x=>Number.isFinite(x)?String(+x.toPrecision(7)):String(x);
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 题目档位与绘图函数来自随站发布的固定教学数据，结果只读。
  // 从首页示例进入同一篇时复用计算，当前选项和动画仍由各自页面独立维护。
  const computed = new WeakMap();

  /** 固定标尺来比较不同工况。负值保留方向，阈值和零点不随选项跳动。 */
  function scale(rows){
    const numbers=rows.flatMap(r=>[r.cap,r.threshold,...(r.line||[]),...(r.lines||[]).map(pair=>pair[1])]).filter(Number.isFinite);
    const min=Math.min(0,...numbers),max=Math.max(0,...numbers);
    return {min,max,ratio:v=>(v-min)/(max-min||1)};
  }
  function chart(out,range,prior){
    const graph=node('div','rw-plot rw-'+out.kind);
    const {ratio,min,max}=range;
    if(out.kind==='wave'){
      const ns='http://www.w3.org/2000/svg';
      const svg=(tag,attrs)=>{
        const item=document.createElementNS(ns,tag);
        for(const [key,value] of Object.entries(attrs))item.setAttribute(key,value);
        return item;
      };
      const wave=svg('svg',{viewBox:'0 0 480 132',role:'img','aria-label':'横向按样本顺序，纵向数值从 '+number(min)+' 到 '+number(max)+' '+(out.axisUnit||'')});
      const y=v=>124-116*ratio(v);
      wave.append(svg('path',{d:'M0 '+y(0)+'H480',stroke:'#759997','stroke-dasharray':'4 4'}));
      if(Number.isFinite(out.threshold))wave.append(svg('path',{d:'M0 '+y(out.threshold)+'H480',stroke:'#ffbd76','stroke-dasharray':'6 4'}));
      const points=out.line.map((v,i)=>[4+472*i/Math.max(1,out.line.length-1),y(v)]);
      const path=svg('polyline',{points:points.join(' '),fill:'none',stroke:'#8df0d1','stroke-width':2.4,'stroke-linejoin':'round','vector-effect':'non-scaling-stroke',pathLength:1});
      wave.append(path);
      if(points.length<=66)for(const [cx,cy] of points)wave.append(svg('circle',{cx,cy,r:2.4,fill:'#ffe2ab'}));
      // 仅压缩图上的辅助刻度，结果和推导保留原始精度。单位见图下注释。
      graph.append(node('span','rw-hi',String(+max.toPrecision(4))),wave,node('span','rw-lo',String(+min.toPrecision(4))));
    }else if(out.kind==='flow'){
      for(const [label,v] of out.lines){
        const item=node('div','rw-node');
        item.append(node('span','',label),node('b','',v));graph.append(item);
      }
    }else{
      const zero=ratio(0);
      out.lines.forEach(([label,value],i)=>{
        const item=node('div','rw-row'),track=node('div','rw-track'),ink=node('i','rw-ink');
        ink.style.left=pct(100*Math.min(zero,ratio(value)));
        ink.style.width=pct(Math.abs(ratio(value)-zero)*100);
        const prev=prior?.lines?.[i]?.[1];
        if(Number.isFinite(prev)&&!reduced()&&ink.animate){
          ink.animate([{width:pct(Math.abs(ratio(prev)-zero)*100),left:pct(100*Math.min(zero,ratio(prev)))},
            {width:ink.style.width,left:ink.style.left}],{duration:380,easing:'cubic-bezier(.22,.75,.23,1)'});
        }
        track.append(ink);
        if(zero>0){
          const start=node('i','rw-zero');start.style.left=pct(100*zero);track.append(start);
        }
        if(Number.isFinite(out.threshold)){
          const rule=node('i','rw-limit');rule.style.left=pct(100*ratio(out.threshold));track.append(rule);
        }
        item.append(node('span','',label),track,node('b','',number(value)));graph.append(item);
      });
    }
    return graph;
  }
  /** 手机用直接点选的刻度，保留原生键盘操作；换条件只替换结果，不移动焦点。 */
  function mount(host,id,compact=false){
    const w=get(id);if(!host||!w)return;
    if(!computed.has(w)){
      const rows=w.steps.map(x=>w.draw(x));
      computed.set(w,{rows,range:scale(rows)});
    }
    const {rows,range}=computed.get(w);
    const shell=node('div','rw-lab'+(compact?' rw-mini':'')),panel=node('div','rw-panel');
    const screen=node('div','rw-screen'),controls=node('div','rw-controls');
    const axis=node('div','rw-axis'),group=node('div','rw-switch');
    const math=node('div','rw-math'),why=node('div','rw-why');
    group.setAttribute('role','group');group.setAttribute('aria-label',w.axis);
    screen.setAttribute('aria-live','polite');screen.setAttribute('aria-atomic','true');
    panel.append(screen,controls);shell.append(panel);
    const label=[w.axis,w.unit].filter(Boolean).join(' · ');
    axis.append(node('span','',label));
    const reset=node('button','rw-reset','复位');
    if(!compact)axis.append(reset);
    controls.append(axis,group);
    // 换参数后，读数下方先解释变化，再给出逐步计算依据。
    if(!compact)shell.append(why,math);
    host.replaceChildren(shell);
    let current=-1;
    function choose(i){
      if(current===i)return;
      const out=rows[i],prev=rows[current];current=i;
      host.dataset.step=String(i);
      host.dataset.readout=w.axis+' = '+w.steps[i]+(w.unit||'')+'，'+out.label+' = '+out.value+'。'+out.math;
      const header=node('div','rw-result');
      header.append(node('span','',out.label),node('b','',out.value));
      const legend=node('div','rw-legend');
      const unit=out.kind==='flow'?'':out.axisUnit;
      legend.append(node('span','',[out.kind==='wave'?'按样本顺序':out.kind==='time'?'时刻':out.kind==='flow'?'过程推演':'数值对照',unit].filter(Boolean).join(' · ')));
      if(Number.isFinite(out.threshold))legend.append(node('span','rw-line-key','参考线 '+out.threshold+(unit||'')));
      else legend.append(node('span','','教学示例'));
      screen.replaceChildren(header,chart(out,range,prev),legend);
      for(const [j,b] of [...group.children].entries())b.setAttribute('aria-pressed',String(i===j));
      math.textContent=out.math;why.textContent=out.explain;
      reset.disabled=i===w.initial;
    }
    w.steps.forEach((v,i)=>{
      const b=node('button','rw-step',v);b.addEventListener('click',()=>choose(i));group.append(b);
    });
    group.addEventListener('keydown',e=>{
      const i=({ArrowRight:current+1,ArrowLeft:current-1,Home:0,End:rows.length-1})[e.key];
      if(i==null)return;
      e.preventDefault();choose((i+rows.length)%rows.length);group.children[current].focus({preventScroll:true});
    });
    reset.addEventListener('click',()=>{choose(w.initial);group.children[current].focus({preventScroll:true})});
    choose(w.initial??0);
  }
  // 给原有目录添加一个稳定小节。旧地址、书签和专栏的自测均继续有效。
  function extend(a){
    const w=get(a.id);
    if(!w)return a;
    const base=Object.getOwnPropertyDescriptor(a,'sections'),sources=(a.sources||[]).slice();
    const place=['course-1-1','course-1-2','method-1207'].includes(a.id)?2:1;
    let sections;
    Object.defineProperty(a,'sections',{enumerable:true,get(){
      if(!sections){
        sections=(base.get?base.get.call(a):base.value).slice();
        sections.splice(place,0,{id:'workshop',title:w.title,html:'<div class="rw-content"></div>'});
      }
      return sections;
    }});
    for(const pair of w.sources||[])if(!sources.some(s=>s[1]===pair[1]))sources.push(pair);
    return Object.assign(a,{sources,quiz:w.quiz||a.quiz,version:2,mins:a.mins+(w.code?3:2)});
  }
  function build(host,id){
    const w=get(id),box=node('div','rw-frame');
    host.append(node('p','rw-intro',w.intro),box,node('p','rw-insight',w.insight));
    mount(box,id);
    if(w.code){
      const fold=node('details','rw-code'),pre=node('pre');
      pre.append(node('code','',w.code));fold.append(node('summary','','用 '+(w.lang||'代码')+' 复核这个例子'),pre);
      host.append(fold);
    }
  }
  function preview(host,a){
    if(!host||host.dataset.article===a.id)return;
    host.dataset.article=a.id;delete host.dataset.readout;host.replaceChildren();
    const plate=window.RiverLeadPlate?.(host,a);
    if(!plate&&get(a.id))mount(host,a.id,true);
    host.closest('.rh-cover').classList.toggle('has-plate',!!host.children.length);
  }
  window.RiverWorkshop={extend,build,preview,mount};
})();
