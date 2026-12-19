/* 单核固定优先级分析。形参取自离散控件，时间单位均为微秒。
 * 三种独立视角相互校验：正向不动点、逐拍调度和反向可接受预算。
 * 画面只反映教学假设下的执行顺序，不连接开发板或读取浏览器记录。 */
(()=>{
  'use strict';
  const costs=[59,58,60,57],periods=[118,119,160],deadlines=[120,143,100];
  const interference=(t,p)=>18*Math.ceil(t/100)+24*Math.ceil(t/p);

  /** 返回从三项作业同步释放到目标作业完成的处理器时间段。
   * 每段记录执行者、起点和开区间右端。先释放再运行，确保同拍到达的抢占规则一致。 */
  function schedule(cost,tb){
    let a=0,b=0;
    const bars=[];
    for(let t=0;t<250;t++){
      if(t%100===0)a+=18;
      if(t%tb===0)b+=24;
      const work=a?'A':b?'B':'L';
      if(a)a--;else if(b)b--;else cost--;
      const last=bars[bars.length-1];
      if(last?.task===work)last.end=t+1;
      else bars.push({task:work,start:t,end:t+1});
      if(cost===0)return bars;
    }
    throw Error('目标作业超过周期，需分析跨周期积压');
  }

  /** 共享绝对横轴，比较相同的高优先级任务下 58 微秒版与所选版本。
   * 1 微秒的尾段保留真实比例，额外标注完成时刻，方便在窄屏辨识。 */
  function plot(bars,cost,tb,deadline,end){
    const x=t=>99+t*3.42,ink='#e5f6f2',dim='#a9c8c9',amber='#ffbf77';
    const color={A:'#7bafd1',B:'#99dace',L:amber};
    const text=(xx,y,s,c=ink,size=14,anchor='middle')=>
      '<text x="'+xx+'" y="'+y+'" fill="'+c+'" font-size="'+size+'" text-anchor="'+anchor+'">'+s+'</text>';
    const line=(xx,start,stop,col,dash='')=>
      '<path d="M'+xx+' '+start+'V'+stop+'" stroke="'+col+'" stroke-width="1.4" stroke-dasharray="'+dash+'"/>';
    function lane(y,data,title){
      return text(82,y+20,title,ink,14,'end')+
        '<rect x="99" y="'+y+'" width="547.2" height="30" rx="3" fill="#ffffff08"/>'+
        data.map(({task,start,end})=>{
          const length=end-start;
          return '<rect x="'+x(start)+'" y="'+y+'" width="'+length*3.42+'" height="30" fill="'+color[task]+'" stroke="#102d39" stroke-width=".8"><title>'+task+'　'+start+' 到 '+end+' 微秒</title></rect>'+
            (length>=12?text(x((start+end)/2),y+20,task+' '+length,'#082936',14):'');
        }).join('');
    }
    const ticks=[0,18,42,100,118,160];
    if(end>140)ticks.splice(5,0,bars[bars.length-1].start);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 208" role="img" aria-label="三个任务优先级 A 高于 B 高于 L。时间线从上到下是基准和本次作业，本次完成于 '+end+' 微秒" font-family="system-ui,sans-serif">'+
      text(17,22,'处理器执行顺序　·　单位为微秒',dim,13,'start')+
      text(x(deadline),22,'期限 '+deadline,'#ffdda2')+
      ticks.map(t=>line(x(t),41,155,'#5b7d85','2 4')+text(x(t),174,t,dim,13)).join('')+
      lane(49,schedule(58,tb),'基准 58')+lane(98,bars,'本次 '+cost)+
      line(x(deadline),30,150,'#ffdda2','4 3')+
      '<path d="M'+x(end)+' 129l-5 8h10z" fill="'+amber+'"/>'+
      text(x(end),151,'完成 '+end,amber,13)+
      text(99,198,'A 每 100 用 18　　B 每 '+tb+' 用 24　　L 每 250 用 '+cost+'　　优先级 A ＞ B ＞ L',dim,13,'start')+
      '</svg>';
  }

  /** indices 是三项控件的下标。每次从自身耗时重新迭代，避免沿用另一个解。
   * 跨越期限时沿算至收敛，给出本例超期量。超过自身周期时停止，防止误读。 */
  function run([ci=0,pi=0,di=0]=[]){
    const cost=costs[ci],tb=periods[pi],deadline=deadlines[di];
    if(!cost||!tb||!deadline)throw RangeError('请使用所列参数');
    const rows=[];
    let w=cost;
    for(;;){
      const a=Math.ceil(w/100),b=Math.ceil(w/tb),next=cost+interference(w,tb);
      const note=next===w?'收敛':w<=100&&next>100?'跨过 A 的释放点':w<=tb&&next>tb?'跨过 B 的释放点':'再核算到达数';
      rows.push([String(w),a+' × 18',b+' × 24',String(next),note]);
      if(next===w)break;
      if(next>250)throw Error('单作业假设已失效');
      w=next;
    }
    const bars=schedule(cost,tb);
    // 在这个有界的整数模型里也可逐微秒穷举，独立核对正文的候选点法。
    let limit=0;
    for(let t=1;t<=deadline;t++)limit=Math.max(limit,t-interference(t,tb));
    if(bars[bars.length-1].end!==w||(cost<=limit)!==(w<=deadline))throw Error('时间线、预算与递推结果不一致');
    const slack=deadline-w,extra=limit-cost;
    const trace=bars.slice(3).map(s=>s.task+' 从 '+s.start+' 跑到 '+s.end).join('，');
    const cause=cost<=58?(cost===58?'L 恰在 100 完成，同刻释放的 A 来不及影响它。':'L 在 99 完成，A 的下一次释放还要等 1 微秒。'):
      '到 100 时，L 还差 '+(cost-58)+' 微秒。'+trace+'。';
    const explain=extra<0?'要守住期限，L 自身至少要缩短 '+(-extra)+' 微秒。':
      extra===0?'L 能追加的执行预算为 0 微秒。':'L 最多还能加 '+extra+' 微秒执行量。';
    return {
      verdict:slack<0?'超期 '+(-slack)+' 微秒':slack===0?'恰好到期':'提前 '+slack+' 微秒',
      summary:cause+explain,
      columns:['窗口 w','A 干扰','B 干扰','新窗口','为什么继续'],
      rows,highlight:Math.max(0,rows.length-1),
      metrics:[['最晚完成',w+' μs'],['L 耗时上限',limit+' μs'],['处理器利用率',((18/100+24/tb+cost/250)*100).toFixed(1)+'%']],
      plot:plot(bars,cost,tb,deadline,w)
    };
  }

  const src='https://github.com/IDA-TUBS/pycpa/blob/824e7941030057ca7b2d2eccd269fa2d62719667/';
  (window.RiverDepth??={}).rta={
    id:'rta',
    title:'固定优先级的响应时间上界',
    question:'只多算 1 微秒，为什么晚了 43 微秒？',
    lead:'给单核流处理程序的规则匹配任务 L 加一项检查。它占用处理器的时间从 58 增至 59 微秒。旧版最晚在第 100 微秒完成，期限是 120。评审时有人说还剩 19 微秒。先切到「原版本」，再切回「加一项检查」，看谁拿走了这段余量。',
    value:'这道题练习把局部性能测量换成一个能写入回归测试的条件。给定其余任务的时间约束，算出 L 自己最多可以用多少处理器时间，超过这个值就要重新评估修改。',
    controls:[
      {label:'L 执行量',options:costs.map(t=>t+' μs')},
      {label:'B 周期',options:periods.map(t=>t+' μs')},
      {label:'L 期限',options:deadlines.map(t=>t+' μs')}
    ],
    presets:[['加一项检查',[0,0,0]],['原版本',[1,0,0]],['B 周期加 1',[0,1,0]],['恰好到期',[0,0,1]]],
    run,
    sections:[
      ['先分清两段时间',
        '执行量 C 只数任务实际占用处理器的时间。响应时间 R 从任务就绪数到它做完，期间让给别人的时间也得算。期限 D 从同一个就绪时刻起算。审批新功能时关心 R ≤ D，手上的局部测量通常只涉及 C。',
        '这里设三个任务互不依赖，优先级从高到低依次为 A、B、L。A 每 100 微秒执行 18 微秒，B 默认每 118 微秒执行 24 微秒，L 每 250 微秒执行一次。A、B 的期限等于各自周期，最坏响应分别为 18 和 42 微秒，均在下次释放前完成。L 的期限可单独设置。',
        '使用单核、固定优先级、完全可抢占的模型。三个任务按周期释放，无等待锁、主动挂起、释放抖动或切换开销。设每次都能用满给定的最坏执行时间。此时 L 与所有高优先级任务同时就绪是一个临界时刻。若系统能保证不同相位，这个假设可能偏保守。'],
      ['只剩 1 微秒，怎么又等了两轮',
        '从 0 到 18，A 先运行。B 随后跑到 42。此时离下一次 A 到达还有 58 微秒。旧版刚好用完这段空隙。规定时间窗左闭右开，恰在完成时刻到达的作业不再影响这次结果。',
        '新版到 100 只差最后 1 微秒，先让 A 跑到 118。就在 A 退出的同一时刻，B 的下一次作业已经就绪，它又跑到 142。L 最后在 142 到 143 完成。多出的 43 微秒中，只有 1 微秒是新检查，另有 18 + 24 微秒来自新增干扰。',
        '把 B 周期调成 119。A 仍然占用 100 到 118，但 L 可以在 118 到 119 用完最后 1 微秒。这次 B 赶不上干扰 L。恢复到 118 后只把期限改成 143，执行顺序没有变化，改变的是验收结论。'],
      ['用最小不动点找到最早能做完的时刻',
        '先猜一个窗口 w。周期为 T 的高优先级任务在 [0, w) 内最多释放 ⌈w/T⌉ 次，符号 ⌈ ⌉ 表示向上取整。100/100 恰好为 1，101/100 则取 2。把两项干扰加到 L 的执行量上，就得到需要的新窗口。',
        'F(w) = C_L + 18 × ⌈w/100⌉ + 24 × ⌈w/T_B⌉。从 w = C_L 起步，每次用 F(w) 替换 w。默认参数得到 59 → 101 → 119 → 143 → 143。表里每一行都是一次重估，不能把各行的耗时再相加。',
        '理由在单调性。窗口变长时作业数不会减少，因此从自身执行量出发，迭代只会上升或停住。假如 t 足以完成，也就是 F(t) ≤ t，那么起点不超过 t，此后的每一步也都不超过 t。整数时间下，第一次停住就是最小不动点。原版本在 100 停住，尽管 118 也满足 F(118) = 118。直接从一个过大的数往回猜，会错过前一个解。',
        '只判断能否通过时，迭代一旦越过期限即可判失败。这里继续求解到稳定，用来量化超期。示例都在 L 的下个周期前结束。如果一个作业拖到下一个同任务作业到来，必须重新分析积压。'],
      ['反过来问，最多能给检查留多少时间',
        '找一个 t ≤ D，使 t 能容纳 L 和全部干扰即可。于是 C_L 的上限是区间内 t − 18 × ⌈t/100⌉ − 24 × ⌈t/T_B⌉ 的最大值。两次高优先级到达之间，干扰量不变，可供 L 使用的时间逐步增加。只需检查各周期的正整数倍和 D，取不超过 D 的候选点。',
        '默认期限 120、B 周期 118。代入 100、118、120 三个时刻，能给 L 的预算分别为 58、58、36 微秒。旧版早完工 20 微秒，却已经用了全部 58 微秒预算。新版的平均处理器利用率只有约 61.9%，依然超期。',
        '也不能只代入期限。把 B 的周期改为 119，L 用 59 微秒时，按 120 的窗口会把第二次 B 算进去，得到 143。实际在 119 已完成。只检查 F(D) ≤ D 会把这个可行方案误判为不可行。']
    ],
    snippet:'        int a = releases(w, TA);\n        int b = releases(w, tb);\n        int next = cost + a * CA + b * CB;\n        printf("w=%d A=%d B=%d next=%d\\n", w, a, b, next);\n        if (next == w) return w;\n        w = next;',
    codeNote:'三个参数按顺序是 L 的执行量、B 的周期、L 的期限，均用整数微秒。response 用商和余数求到达次数。replay 每次只给最高优先级任务 1 微秒，不调用到达计数公式。budget 独立枚举候选时刻求允许的执行量。输出的 slack 表示期限减去响应时间，limit 表示执行量上限。MISS 表示任务超期，程序仍能正常退出。做自动回归时要检查 PASS 或 MISS 和退出码两者。',
    command:'59 118 120',
    output:'w=59 A=1 B=1 next=101\nw=101 A=2 B=1 next=119\nw=119 A=2 B=2 next=143\nw=143 A=2 B=2 next=143\nR=143 replay=143 D=120 slack=-23 limit=58 MISS',
    sources:[
      ['pyCPA · schedulers.py 第 189–236 行',src+'pycpa/schedulers.py#L189-L236','MIT 许可。先在 SPPScheduler.b_plus 中取 q = 1，看第 210 行的初始窗口。沿 217–224 行找到资源竞争者、优先级比较与 eta_plus(w) 最大到达数，再看 226 行收敛判断。将输入限制为无抖动的周期到达、无同优先级任务，就得到这里的递推。pyCPA 还处理更一般的事件模型。'],
      ['pyCPA · 固定版本许可证',src+'LICENSE','提交 824e7941030057ca7b2d2eccd269fa2d62719667。这里的 C 和浏览器实验独立编写，无需安装 pyCPA。'],
      ['Audsley 等 · 1993 年论文，第 3 节','https://beru.univ-brest.fr/cheddar/publications/audsley93.pdf#page=3','对照式（1）到式（3），先把阻塞时间设为零。注意“释放到完成”的定义，以及何时需要另计抖动。'],
      ['Joseph 与 Pandya · 1986 年论文','https://doi.org/10.1093/comjnl/29.5.390','原始问题是给定优先级后，能否承受峰值负载，以及各项工作最晚何时响应。出版页有摘要。']
    ],
    experiment:'写一条可复跑的回归检查。固定期限 120，分别用 (58,118)、(59,118)、(59,119) 作为执行量与 B 周期，要求输出依次为 100 通过、143 超期、119 通过。再故意把 releases 的返回式改成 w / t + 1。第一组会把恰在 100 才到达的 A 算进来，工具应发现与逐拍模拟不一致。交付时保留触发失败的输入和修复后的对照结果。',
    quiz:['把 B 周期设为 119 且期限固定为 120。若 L 的执行量从 59 增至 60，为什么只多 1 微秒又会超期？','在 119 时新版还差 1 微秒，B 从 119 运行到 143，L 在 144 完成。也可从 60 → 102 → 120 → 144 → 144 复算。要守住原期限，L 最多可用 59 微秒。'],
    bridge:'迁移到单核固件前，先把任务纯执行、就绪等待和中断占用分开记。若计时器测的是包含抢占的整段墙钟时间，再把同一中断作为高优先级任务叠加就重复计费了。锁阻塞、禁止抢占区、缓存重填和唤醒抖动需要分别证明其界限，不能直接代入本例。一次实测最大值只能作为已观察到的样本，不能证明最坏执行时间。这里没有进行板测。'
  };
})();
