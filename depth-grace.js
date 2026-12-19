/* 原子发布与静止状态回收。图、表与结论均由选中的事件次序推演。
 * 对应 lab/depth-grace.c，版本跟随请求号，代号只在发布成功时推进。 */
(()=>{
  'use strict';
  const first=[3,1,5,0],sizes=[3,4,2,5],ticks=6;
  const ref='https://github.com/urcu/userspace-rcu/blob/a6df537ffa987b8c68601be24ef17cf937d389c1/';

  /** 每列取拍末快照。已允许复用但仍被借用的槽用醒目标记单列，
   * 以免把“过早放回”和“随后真的覆盖”混成同一个错误时刻。 */
  function plot(history,size){
    const mint='#86ead2',amber='#ffcb8e',faint='#b6cdd0',red='#ffaba1';
    const label=(x,y,txt,color=faint,anchor='middle')=>
      '<text x="'+x+'" y="'+y+'" fill="'+color+'" text-anchor="'+anchor+'">'+txt+'</text>';
    let g=label(12,23,'拍末快照',faint,'start');
    for(let i=0;i<size;i++)g+=label(12,53+i*28,'槽 '+i,faint,'start');
    history.forEach(({tick,slots,held,accepted},k)=>{
      const x=93+k*97;
      g+=label(x+43,23,tick+' · '+(accepted?'发布':'拒绝'),accepted?mint:amber);
      slots.forEach((s,i)=>{
        const y=34+28*i,early=s.state==='free'&&i===held;
        const color=early?red:s.state==='live'?mint:s.state==='old'?amber:faint;
        const tag=early?'误放回':s.state==='free'?'空':(s.state==='live'?'根 ':'留 ')+'v'+s.v;
        g+='<rect x="'+x+'" y="'+y+'" width="86" height="24" rx="4" fill="'+color+'" fill-opacity="'+
          (s.state==='free'&&!early?'.03':'.13')+'" stroke="'+color+'" stroke-opacity=".42"/>'+label(x+43,y+17,tag,color);
      });
    });
    const y=34+size*28;
    g+=label(12,y+18,'根 · 当前入口',mint,'start')+label(166,y+18,'留 · 等待读者报告的旧版',amber,'start')+
       label(438,y+18,'误放回 · 槽仍在借用',red,'start');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 '+(y+32)+'" font-size="14" font-family="system-ui, sans-serif" role="img" aria-label="六拍内每个槽的版本和回收状态">'+g+'</svg>';
  }

  /** 接收回收策略、首次报告时机和池容量三个选项的下标。每次从相同快照重新运行。
   * 检查器持有借用槽信息，回收器只能比较代号；刻意分开两者以暴露错误释放。 */
  function run([policy,wait,pool]){
    const d=first[wait],size=sizes[pool];
    const slots=Array.from({length:size},(_,i)=>({state:i?'free':'live',v:0,retire:0}));
    const readers=[{held:0,v:0,seen:0},{held:0,v:0,seen:0}];
    let root=0,epoch=0,pending=0,peak=1,early=0,overwrite=0,denied=0;
    const rows=[],history=[];
    for(let tick=1;tick<=ticks;tick++){
      // 逐次同步会占住唯一的发布者。它不能靠多配槽来绕过等待。
      const blocked=policy===2&&pending>0;
      const dest=blocked?-1:slots.findIndex(s=>s.state==='free');
      if(dest>=0){
        slots[dest]={state:'live',v:tick,retire:0};
        slots[root].state='old';
        slots[root].retire=++epoch;
        root=dest;
        peak=Math.max(peak,2+pending);
      }else if(!denied)denied=tick;
      let damaged=false;
      for(const [j,r] of readers.entries()){
        if(slots[r.held].v!==r.v){
          damaged=true;
          if(!overwrite)overwrite=tick;
        }
        if(j===1||(d&&tick>=d)){
          r.held=-1;
          r.seen=epoch;
        }
      }
      const floor=Math.min(readers[0].seen,readers[1].seen);
      pending=0;
      let released=0;
      for(const [i,s] of slots.entries()){
        if(s.state!=='old')continue;
        if(policy===1||floor>=s.retire){
          if(readers.some(r=>r.held===i)&&!early)early=tick;
          s.state='free';
          released++;
        }else pending++;
      }
      for(const r of readers){
        if(r.held<0){r.held=root;r.v=slots[root].v}
      }
      history.push({tick,accepted:dest>=0,held:readers[0].held,slots:slots.map(s=>({...s}))});
      rows.push([String(tick),dest>=0?'发 v'+tick:blocked?'等待 · 拒绝':'池满 · 拒绝',
        'v'+slots[root].v+' / e'+epoch,readers[0].seen+' / '+readers[1].seen,
        '收 '+released+' · 留 '+pending,damaged?'快照被改':early===tick?'过早放回':'完整']);
    }
    const missed=ticks-epoch;
    const verdict=overwrite?'第 '+overwrite+' 拍覆盖借用槽':missed?'守住快照，拒绝 '+missed+' 次':'六次提交，快照完整';
    let summary;
    if(overwrite)summary='第 '+early+' 拍把槽 0 标空时，甲仍持有 v0。第 '+overwrite+' 拍写入 v'+overwrite+'，甲沿原地址读到了新代。把原子操作改成最强顺序也无法延长对象寿命。';
    else if(policy===2&&d!==1)summary='第 1 拍发布后，唯一的写者还要等甲确认。第 2 拍即使有空槽也不能保证及时接单。'+
      (d?'第 '+d+' 拍末收到报告，下一拍恢复。':'甲始终在线且未报告，宽限期无法结束。');
    else if(missed)summary='第 '+denied+' 拍写入时池中有一个入口和 '+(size-1)+' 个待回收版本。'+
      (d?'甲到第 '+d+' 拍末才放手，无法挽救本拍已经拒绝的请求。要完全接住这轮更新，至少需要 '+(d+1)+' 个槽。':'甲一直不报告。增大池只能推迟首次拒绝，无法承诺长期接收。');
    else if(policy===1)summary='甲、乙每拍都在回收前放下引用，碰巧没有撞上危险窗口。把甲推迟到第 3 拍，看首次误放回与首次覆盖为何差一拍。';
    else summary='这条轨迹需要 '+(d+1)+' 个槽。第 '+d+' 拍末甲、乙都已确认，旧版可以回收。此后每拍只需要当前版和待发布版。';
    return {verdict,summary,columns:['拍','请求','根 / 代','甲 / 乙报告','拍末回收','读者快照'],rows,
      highlight:(overwrite||denied||d||1)-1,metrics:[['成功发布',epoch+' / 6'],['占用峰值',peak+' 槽'],['末拍积压',pending+' 版']],
      plot:plot(history,size)};
  }

  (window.RiverDepth??={}).grace={
    id:'grace',title:'原子发布与 QSBR 回收',question:'原子换掉根指针，旧版本到底还要留多久？',
    lead:'规则引擎要在线替换整棵只读索引。甲借走版本 v0 做一次长查询，乙每拍做一次短查询。写者每拍拿空槽构造新版，再原子换根。旧根已经不可达，甲手里的地址却还有效。三个槽能不能撑过三次更新？',
    value:'要同时给出两个保证。读者在一次查询内始终看到同一版，写者在约定的时间内仍能接受下一次更新。把这两条分别写成可检测的断言和容量边界，才能决定该阻塞、拒绝还是合并更新。',
    controls:[
      {label:'回收策略',options:['延后回收','立即放回','逐次同步']},
      {label:'甲首次报告',options:['第 3 拍末','第 1 拍末','第 5 拍末','始终不报']},
      {label:'版本池',options:['3 个槽','4 个槽','2 个槽','5 个槽']}
    ],
    presets:[['三槽卡住',[0,0,0]],['早收反例',[1,0,0]],['多留一槽',[0,0,1]],['同步等待',[2,0,1]],['停滞读者',[0,3,3]]],
    run,
    sections:[
      ['同一个交换点，三种不同的承诺',
        '先看发布。写者填完新槽，再用带释放语义的原子交换发布入口。读者以获取语义加载入口并读到这次发布，初始化写入就先行于读者随后的访问。交换可以作为换根操作的线性化点，即把换根看作在这一瞬发生。一次查询只读取一次入口，并始终使用这个只读快照。',
        '再看寿命。甲先读到槽 0，写者随后换根，最后甲才沿槽 0 取下一项。这条顺序即使在顺序一致的机器上也完全可能。原子指针没有记录甲何时结束。若后续在原处改写普通字段，与另一个线程读取同一字段又没有同步，C 程序还可能发生数据竞争。实验只按顺序模拟改代，绝不通过制造真实数据竞争观察结果。',
        '最后看进展。每次换根后同步等待所有旧读者退出，限制了堆积，却可能让下次更新错过期限。延后回收允许写者继续发布，代价是要存住多个待回收版本。此处所有请求必须当拍接收，不能接收就拒绝，下一拍到达的是新请求。'],
      ['为什么只需两个报告值，仍可能把整个池占满',
        '基于静止状态的回收（QSBR）让每个在线读者在放下所有旧引用后显式报告。移出一版到可以复用它之间的等待称为宽限期。实验约定成功换根后增加一代 e，把 e 记到刚退役的旧槽上。读者报告自己观察到的最新代号。甲和乙的报告取小值，至少达到 e 时，才允许回收这一批旧槽。',
        '证明依赖三个前提。入口在新代号可见前已经切换，借用不能跨过静止报告，重新借用只能从当前入口取得。若甲仍拿着已退役的旧根，要么它在报告前取得却瞒报了，要么它在报告后还能从别处拿到旧根。两条都被前提排除。把指针藏进异步回调、闭包或队列，会直接破坏这个证明。',
        '这个算法保守在哪里？甲从头到尾只借走 v0，却会拖住 v1 的回收，因为写者只知道甲上次报告的代号。记录读者实际保护的对象可以提高回收精度，但还要解决先读入口、再登记保护期间入口已经改变的竞态。'],
      ['把“多留几个槽”推成一个边界',
        '每拍先发布，后检查读者快照，再报告与回收，最后重新借用。甲在第 d 拍末首次报告，之后每拍报告，乙从第一拍开始每拍报告。延后策略要在首次报告前完整接住 d 次发布，至少需要 1 + d 个槽。原始版本占一个，此后每拍新增一个，直到第 d 拍末才有第一批槽可复用。在这个单写者、等大槽、无额外排队延迟的模型里，这个下界也够用。',
        '默认第 3 拍的请求被拒。此时根仍为 v2，成功代号仍为 e2。拍末两名读者都报告了 2，一次回收 v0 和 v1。第 4 拍才能继续发布，所以看到的是 v4 配 e3。不能拿报告代号当作请求序号。',
        '真实分配还要算回调排队、突发更新和分配器抖动。若从退役到实际归还这整个窗口内，最多有 K 个版本同时退役未归还，单写者额外预留一块构造区，则 K + 2 块等大空间是保守预算。没有可证明的归还期限，且写请求持续到达，就要明确拒绝、合并、背压或切换到有界复制。'],
      ['源码里的关键差异',
        '下方 Userspace RCU 的 QSBR 实现用线程状态和宽限期计数器组织等待。读者结束一次读取与向系统报告静止是两个动作。只调用解锁函数，在线程长时间阻塞前从未报告，仍可能拖住回收。',
        '实验为了观察多版本积压，按成功发布编号并直接比较两个报告。上游实现还要处理并发注册、离线状态、计数翻转、等待者唤醒与内存屏障。特别是短字长路径会处理旧奇偶代。不要将这里的无回绕整数比较直接移植成长时间运行的并发协议。']
    ],
    snippet:'next->version = t;\nnext->state = LIVE;\nslot *old = atomic_exchange_explicit(&root, next, memory_order_acq_rel);\nold->state = RETIRED;\nold->retire_epoch = ++epoch;',
    codeNote:'交换返回刚退役的旧槽。沿着 retire_epoch 看 safe 如何比较两个报告，再看检查器如何分别记录 early（仍在借用却已放回）和 overwrite（借用期间已改代）。这两个字段等于 0 表示本次未观察到。参数依次为策略 deferred、immediate 或 sync，甲首次报告的拍号（0 表示不报），以及槽数 2 至 5。A/B 是甲乙报告，retired 是拍末待回收数。',
    command:'deferred 3 3',
    output:'tick write root epoch A/B retired\n1 ok v1 e1 0/1 1\n2 ok v2 e2 0/2 2\n3 skip v2 e2 2/2 0\n4 ok v4 e3 3/3 0\n5 ok v5 e4 4/4 0\n6 ok v6 e5 5/5 0\naccepted=5 skipped=1 peak=3 early=0 overwrite=0',
    sources:[
      ['Userspace RCU · 读端报告与解锁',ref+'include/urcu/static/urcu-qsbr.h#L86-L178','LGPL-2.1-or-later。对照第 120 行的解锁与第 170 行的静止报告，后者才会比较全局代号，并在必要时更新线程状态与唤醒等待者。'],
      ['Userspace RCU · 写者等待集合',ref+'src/urcu-qsbr.c#L144-L425','LGPL-2.1-or-later。第 174 行按读者状态移动链表节点。跟到第 398 行看长字长路径推进全局计数，再回看第 278 至 325 行短字长的两段等待。'],
      ['Userspace RCU · 批量退役示例',ref+'doc/examples/urcu-flavors/qsbr.c#L80-L128','LGPL-2.1-or-later。顺着摘链、登记延后回调、主动报告、阻塞前离线和恢复上线读一遍。源码示例与本页固定槽模型分开。'],
      ['C11 委员会草案 N1570 · 5.1.2.4 第 11 段','https://www.open-std.org/jtc1/sc22/wg14/www/docs/n1570.pdf#page=36','对照释放与获取建立同步的条件。再看 6.2.4 的对象生存期与 7.17.5 的无锁性质。']
    ],
    experiment:'先用 immediate 3 3 检查 early=1、overwrite=2，再用 deferred 3 4 验证两个字段归零且六次全收。最后执行 --audit。两名读者各有 64 种六拍报告模式，乘以四种槽数和三种策略，共 49 152 条轨迹。期望 violations=0，故意早收组有 16 368 条轨迹被覆盖。这里穷举的是固定拍内顺序的报告选择，不能据此证明任意线程交错都安全。',
    quiz:['甲在第 1 拍就结束本地查询，将旧根传给后台回调，然后立刻报告。乙也报告了。把版本池从 3 扩到 5 能保证回调安全吗？',
      '不能。两次报告让回收器在第 1 拍末释放槽 0。按最低空槽优先，第 2 拍就会覆盖它，回调仍握着旧地址。若回调必须读旧版，需在交接前取得独立的寿命保证，或传入所需字段的副本。若允许使用最新版，只传查询键，让回调在自己的读侧区间重新取根。'],
    bridge:'迁移到单核微控制器时，先列出可能跨越静止点持有引用的线程、中断与延后回调。若高优先级写者自旋等待被它抢占的读者报告，系统无法前进。应把等待移到允许旧读者继续运行的上下文，并核对目标编译器的指针原子操作是否无锁、能否在中断中调用。这里没有测量具体芯片。'
  };
})();
