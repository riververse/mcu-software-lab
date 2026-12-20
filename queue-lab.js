/* 报告批处理的离散回放。每轮先按释放额度接入，完成的报告在下一轮开始前归还槽位。
 * 允许暂存时，上游先补发旧批次；接收槽和暂存槽都满才拒绝，不能凭空消去等待。 */
(()=>{
  'use strict';
  const batches=[60,60,60,10,10,10,10];
  function simulate(capacity,rate,reserve){
    let held=0,occupied=0;
    return batches.map(incoming=>{
      const demand=occupied+held+incoming;
      const overflow=Math.max(0,demand-capacity);
      const deferred=Math.min(overflow,reserve);
      const admitted=demand-overflow;
      const finished=Math.min(admitted,rate);
      const row={before:occupied,held,incoming,demand,occupied:admitted-finished,
        finished,deferred,rejected:overflow-deferred};
      held=deferred;
      occupied=row.occupied;
      return row;
    });
  }

  /** 挂载到软件站或首页课程槽。每个实例独立保留所选轮次，不修改学习进度。 */
  function mount(host){
    const root=document.createElement('div');
    root.className='rq-lab';
    host.replaceChildren(root);
    root.innerHTML=`
      <div class="rq-board">
        <div class="rq-heading"><strong>报告解析队列</strong><span>模拟 · 每秒一轮</span><button type="button" class="rq-reset">复位 ↺</button></div>
        <div class="rq-groups"></div>
        <div class="rq-legend"><span>轮末留存</span><span>本轮完成</span><span>上游暂存</span><span>拒绝</span></div>
        <div class="rq-chart" role="group" aria-label="点击柱子检查一轮，数值为消费前需求">
          <div class="rq-limit"><span></span></div>
        </div>
        <div class="rq-axis">轮次　·　点柱子看明细</div>
        <div class="rq-note" role="status" aria-atomic="true"><strong></strong><div></div><div></div><div class="rq-tip"></div></div>
        <div class="rq-total"></div>
      </div>
      <div class="rq-caption">前三轮每轮新增 60 份，后四轮各 10 份。整批先到，再处理。启用背压时，只按空位发送，上游优先补发旧报告，最多暂存 20 份，超过仍拒绝。这里的报告可以等。固定节拍的直接内存访问（DMA）采样若无法暂停，不能靠这 20 份暂存改变采样速度。</div>`;
    const find=s=>root.querySelector(s);
    const config=[100,30,0];
    let active=2;
    find('.rq-reset').onclick=()=>{config.splice(0,3,100,30,0);active=2;paint()};
    const groups=[['接收容量',[100,120]],['每轮处理',[20,30,40]],['队满时',[0,20],['直接拒绝','启用背压']]];
    const choices=groups.map(([title,options,labels],k)=>{
      const line=document.createElement('div');
      line.setAttribute('role','group');line.setAttribute('aria-label',title);
      const label=document.createElement('span');label.textContent=title;
      line.append(label);find('.rq-groups').append(line);
      return options.map((v,i)=>{
        const b=document.createElement('button');
        b.type='button';b.textContent=labels?.[i]||v;
        b.onclick=()=>{config[k]=v;paint()};
        line.append(b);return b;
      });
    });
    // 固定纵轴，切换方案后柱高仍能直接比较。最慢消费者下本例最大需求为 140。
    const scale=x=>x/160*100+'%';
    const columns=batches.map((_,i)=>{
      const b=document.createElement('button');b.type='button';
      b.innerHTML='<i></i><i></i><i></i><i></i><b></b><span></span>';
      b.lastElementChild.textContent=i+1;
      b.onclick=()=>{active=i;paint()};
      find('.rq-chart').append(b);
      return b;
    });
    function paint(){
      const [capacity,rate,reserve]=config;
      const rows=simulate(capacity,rate,reserve);
      choices.forEach((bs,k)=>bs.forEach((b,i)=>b.setAttribute('aria-pressed',String(groups[k][1][i]===config[k]))));
      find('.rq-limit').style.bottom=scale(capacity);
      find('.rq-limit span').textContent=capacity;
      rows.forEach((r,i)=>{
        const b=columns[i];
        b.setAttribute('aria-pressed',String(active===i));
        b.setAttribute('aria-label',`第 ${i+1} 轮，需求 ${r.demand}，完成 ${r.finished}，留存 ${r.occupied}，暂存 ${r.deferred}，拒绝 ${r.rejected}`);
        [r.occupied,r.finished,r.deferred,r.rejected].forEach((v,k)=>b.children[k].style.height=scale(v));
        b.children[4].textContent=r.demand;
      });
      const r=rows[active],n=find('.rq-note');
      n.firstElementChild.textContent=`第 ${active+1} 轮 · 需求 ${r.demand}，轮末空 ${capacity-r.occupied} 槽`;
      n.children[1].textContent=`队中 ${r.before} ＋ 待发 ${r.held} ＋ 新增 ${r.incoming}，接收端峰值 ${r.occupied+r.finished}。`;
      n.children[2].textContent=`完成 ${r.finished}，队中剩 ${r.occupied}。上游暂存 ${r.deferred}，本轮拒绝 ${r.rejected}。`;
      // 这里只解释这一轮的快照。调参时从第一轮重新计算，旧轮次的拒绝会反过来改变本轮需求。
      const gap=r.demand-capacity;
      const tip=gap>0
        ? `消费前缺 ${gap} 槽。此后才释放的 ${r.finished} 槽赶不上本轮到达。`+
          (r.deferred?'点下一轮，追踪暂存报告何时补发。':capacity===100?'只把容量改到 120，看能否全收。':'只提高每轮处理量，看上一轮的积压能否减少。')
        : (gap===0?'消费前刚好装满，再来一份就得等待或拒绝。':`消费前还空 ${-gap} 槽。`)+
          (active<2?'点第 3 轮，看连续三批到达后的峰值。':active===2?'保持容量不变，把每轮处理量降到 20，比较本轮需求。':'对照第 3 轮，检查突发结束后积压怎样消退。');
      find('.rq-tip').textContent=tip;
      const sum=k=>rows.reduce((s,r)=>s+r[k],0),last=rows.at(-1);
      find('.rq-total').textContent=`共 220 份　完成 ${sum('finished')}　未完成 ${last.occupied+last.deferred}　拒绝 ${sum('rejected')}`;
    }
    paint();
  }
  window.RiverQueueLab={mount};
})();
