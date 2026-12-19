/* 以第一周的 −600 μs 跨时钟差为输入。控制项只改变校准记录、
 * 校准后的单侧漂移上界与判定时限。所有数据均为合成，与 lab/depth-offset.c 对照。 */
(()=>{
  'use strict';
  const exchanges=[[1000,1920,1940,1260],[2000,2840,2860,2120],[3000,3810,3830,3080]];
  const raw=1004400-1005000;
  const interval=(lo,hi)=>lo>hi?'空集':'['+lo+', '+hi+']';

  /** 所有色带共用同一数据年龄轴。单轮色带已换算到使用端的时钟，
   * 仅末行计入校准之后的漂移，避免把漂移混进各次校准掩盖矛盾。 */
  function plot(bounds,lo,hi,margin,deadline){
    const teal='#8ce6ce',gold='#ffcf86',red='#ffaaa2',pale='#c5dedf';
    const text=(x,y,s,c=pale,align='start')=>
      '<text x="'+x+'" y="'+y+'" fill="'+c+'" text-anchor="'+align+'">'+s+'</text>';
    const x=t=>132+t,finalY=84+31*bounds.length,empty=lo>hi;
    let svg=text(16,21,'数据年龄 · μs');
    const lineEnd=empty?finalY-46:finalY+17;
    svg+='<rect x="132" y="31" width="'+deadline+'" height="'+(lineEnd-31)+'" fill="'+teal+'" opacity=".06"/>';
    for(let t=0;t<=400;t+=100){
      svg+=text(x(t),21,t,pale,'middle')+'<path d="M'+x(t)+' 31V'+lineEnd+'" stroke="'+pale+'" opacity=".18"/>';
    }
    function band(y,label,a,b,color){
      svg+=text(16,y+5,label)+text(553,y+5,interval(a,b),color);
      if(a>b){
        svg+=text(332,y+5,'无共同解',red,'middle');
        return;
      }
      svg+='<path stroke="'+color+'" d="M'+x(a)+' '+y+'H'+x(b)+'" stroke-width="7"/>'+
        '<path stroke="'+color+'" stroke-width="2" d="M'+x(a)+' '+(y-8)+'v16M'+x(b)+' '+(y-8)+'v16"/>';
    }
    bounds.forEach(([a,b],i)=>band(50+i*31,'第 '+(i+1)+' 轮',raw+a,raw+b,empty&&i===2?red:pale));
    band(finalY-34,'取交集',lo,hi,empty?red:teal);
    if(!empty){
      const a=lo-margin,b=hi+margin;
      band(finalY,'计入漂移',a,b,b<=deadline?teal:a>deadline?red:gold);
      svg+='<circle cx="'+x((lo+hi)/2)+'" cy="'+finalY+'" r="5" fill="#102d39" stroke="white" stroke-width="2"/>'+
        text(553,finalY+37,'○ 区间中点');
    }else{
      svg+=text(16,finalY+5,'停止换算',red)+text(332,finalY+5,'先核对校准记录，再考虑漂移。',red,'middle');
    }
    svg+='<path d="M'+x(deadline)+' 31V'+lineEnd+'" stroke="'+gold+'" stroke-width="2" stroke-dasharray="4 4"/>'+
      (empty?text(553,21,'时限 '+deadline+' μs',gold):text(x(deadline),finalY+37,'时限 '+deadline+' μs',gold,'middle'));
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 '+(finalY+49)+'" font-size="14" font-family="system-ui,sans-serif" role="img" aria-label="各轮校准允许的数据年龄、共同范围与计入漂移后的时限对照">'+svg+'</svg>';
  }

  /** 参数为三组控件的下标。碰到空集时禁止对上下界取平均或继续按时限判定。
   * 校准后漂移的正负号未知，因此将年龄两端分别向外放宽同样的量。 */
  function run([round,drift,limit]){
    const n=[2,3,1,3][round],margin=[0,20,80][drift],deadline=[220,160,120][limit];
    const rows=[],bounds=[];
    let lo=-Infinity,hi=Infinity;
    for(let i=0;i<n;i++){
      let [t1,t2,t3,t4]=exchanges[i];
      if(round===3&&i===2){t2+=140;t3+=140}
      const a=t3-t4,b=t2-t1;
      lo=Math.max(lo,a);
      hi=Math.min(hi,b);
      rows.push([String(i+1),t1+' / '+t2,t3+' / '+t4,interval(a,b),interval(lo,hi)]);
      bounds.push([a,b]);
    }
    const youngest=raw+lo-margin,oldest=raw+hi+margin,mid=(youngest+oldest)/2;
    const result={
      columns:['轮次','A 发 / B 收','B 发 / A 收','本轮偏移','共同偏移 · μs'],
      rows,highlight:n-1,plot:plot(bounds,raw+lo,raw+hi,margin,deadline),
      metrics:[['共同偏移 · μs',interval(lo,hi)],['年龄范围 · μs',lo>hi?'无法换算':interval(youngest,oldest)],['时限',deadline+' μs']]
    };
    if(lo>hi){
      result.verdict='校准冲突 · 停止使用';
      result.summary='前两轮允许的偏移最大为 840 μs，第 3 轮要求至少 890 μs。相差 50 μs，找不到能同时解释三次交换的常量。调整校准后的漂移或放宽时限都无法修复这组三条记录。';
    }else if(oldest<=deadline){
      result.verdict='可放行 · 上界满足时限';
      result.summary='最坏情况下也只有 '+oldest+' μs，仍有 '+(deadline-oldest)+' μs 余量。把单侧漂移调到 20 μs，再看这份承诺还能否成立。';
    }else if(youngest>deadline){
      result.verdict='已过期 · 下界超过时限';
      result.summary='即使按最有利的偏移和漂移计算，年龄也有 '+youngest+' μs，已经超出时限 '+(youngest-deadline)+' μs。可以据此拒收，不必知道精确的单程延迟。';
    }else{
      result.verdict='证据不足 · 无法保证';
      result.summary='中点 '+mid+' μs '+(mid<=deadline?'看似合格，但年龄可能达到 '+oldest+' μs。':'已经超时，但年龄也可能只有 '+youngest+' μs。')+
        '若只允许确定合格的数据进入下一步，这一帧要暂缓使用。'+(n<3?'保持时限和漂移不变，加入第 '+(n+1)+' 轮再判。':
          margin?'把漂移改成 0，对照不确定性在校准时是否已经存在。':'若要放行，还需一轮能把偏移上界压到 '+(deadline-raw)+' μs 以内的观测。');
    }
    return result;
  }

  (window.RiverDepth??={}).offset={
    id:'offset',title:'四时间戳与时钟偏移边界',
    question:'估算数据只有 190 微秒，为什么不能按 220 微秒的时限放行？',
    lead:'A 是回放程序，B 是采集程序。B 记下采样时刻 1 005 000，A 记下使用时刻 1 004 400。直接相减得到 −600 微秒。第 1 周给出 B 的钟快 800 微秒，换算出数据年龄为 200 微秒。现在撤掉这个已知值，只给两台机器的往返记录。你还能签字放行吗？',
    value:'先比较两轮和三轮校准，再给时钟加一点漂移。为回放报告补上三种能分开处理的结果，区分“已过期”和“无法保证”，另行拦截校准本身的矛盾。图表均用合成时间戳，单位为微秒（μs）。',
    controls:[
      {label:'校准记录',options:['前两轮','前三轮','仅第一轮','第三轮跳钟']},
      {label:'校准后单侧漂移',options:['0 μs','20 μs','80 μs']},
      {label:'年龄时限',options:['220 μs','160 μs','120 μs']}
    ],
    presets:[['中点误判',[0,0,0]],['加入第三轮',[1,0,0]],['漂移吃掉余量',[1,1,0]],['确认过期',[1,0,2]],['校准冲突',[3,0,0]]],
    run,
    sections:[
      ['四个时刻，两条约束',
        '约定同一瞬间，B 的读数减去 A 的读数为 θ。校准期间两钟同速，θ 固定。A 在本地 T1 发请求，B 在自己的 T2 收到、T3 回复，A 在 T4 收到回复。表里每行就是这四个时刻。去程耗时 d去 和回程耗时 d回 可以不同，但都不能为负。',
        '去程有 T2 − T1 = θ + d去，给出上界 θ ≤ T2 − T1。回程有 T3 − T4 = θ − d回，给出下界 θ ≥ T3 − T4。第 2 轮得到 [2860 − 2120, 2840 − 2000]，即 [740, 840]。区间宽度 100 恰好等于 A 等的 120 减去 B 处理的 20。处理时间再长，只要收发都打点，就能从往返时间里扣掉。',
        '每轮都在约束同一个 θ。把下界取最大、上界取最小，前两轮共同允许 [740, 840]。将 B 的采样时间换回 A 的时间要减 θ，所以数据年龄等于 −600 + θ，落在 [140, 240]。图上的浅色带按这个换算画出各轮允许的年龄。'],
      ['同一份日志能支持两个相反的决定',
        '假设 θ = 790。第一轮的去回耗时分别为 130 和 110，第二轮为 50 和 50。把 θ 换成 830，第一轮变为 90 和 150，第二轮变为 10 和 90。两种解释都能生成完全相同的四时间戳，数据年龄却分别是 190 和 230，跨过了时限。',
        '单轮区间中点等于 θ + (d去 − d回) / 2。要靠中点得到准确偏移，需要去回对称或额外纠偏信息。即使重复一百次相同的不对称路径，平均也消不掉这个偏差。这里求的是满足观测的全部可能值，未给每个值分配概率。',
        '第 3 轮给出 [750, 810]。若 θ = 830，去程耗时就得是 810 − 830 = −20，因而可以排除这种解释。此时年龄上界为 210，尚有 10 微秒余量。如果新一轮的区间完全包住原有范围，再多一轮也不会增加把握。'],
      ['校准的结论能保留多久',
        '从校准到采样，若偏移最多再变化 ±m，年龄区间的两端都要向外推 m。上界不超过时限，才可保证合格。下界严格超过时限，才能确认过期。下界等于时限而上界更高时，刚好合格仍有可能，不能断言超时。',
        '假设两钟的相对频率误差合计有每百万分之二十的上界，每秒最多累积 20 微秒的偏移。第三轮留下的 10 微秒余量最多能撑 0.5 秒。若另有 4 微秒的打点误差预算，就只剩 0.3 秒。这个估算假设校准期误差已计入边界，且期间没有跳钟。控件给的是合成的累积漂移上限。'],
      ['出现空集时保留哪条证据',
        '把第 3 轮 B 的两个读数同时增加 140，往返时间仍是 60，单看往返速度查不出问题。新范围 [890, 950] 和先前的 [740, 840] 却没有交集。可能原因包括时钟跳变、请求配错或低估了打点误差。空集本身无法指出哪条记录有错。',
        '报告要留下原始四元组、请求编号、时钟代号、校准窗口与判定依据。若能证实发生跳钟，应从新代号重新校准。若频率偏差在校准期间已不可忽略，应先把各轮约束扩展到共同参考时刻，再求交集。']
    ],
    snippet:'static int refine(Interval *offset, Exchange e) {\n    int64_t lo = e.send_b - e.recv_a;\n    int64_t hi = e.recv_b - e.send_a;\n    if (lo > offset->lo) offset->lo = lo;\n    if (hi < offset->hi) offset->hi = hi;\n    return offset->lo <= offset->hi;\n}',
    codeNote:'refine 逐轮收紧偏移范围，返回 0 表示出现矛盾，调用方立即停止。命令三个参数分别为记录选择（1、2、3 或 conflict）、校准后单侧漂移（0、20、80）、时限（220、160、120）。输出里的 offset 保留校准原值，age 已包含漂移。',
    command:'2 0 220',output:'offset=[740,840] age=[140,240] UNKNOWN',
    sources:[
      ['RFC 5905 · 网络时间协议第 8 节','https://www.rfc-editor.org/rfc/rfc5905.html#section-8','从图 15 跟到第 29 页的偏移估计与往返时延公式，分别对应单轮约束的中点和宽度。多轮求交与时限判据是本页的教学推导。'],
      ['chrony · ntp_core.c 第 2160 至 2181 行','https://github.com/mlichvar/chrony/blob/484d5c507665f6f69fe7892431328c47bcc2315a/ntp_core.c#L2160-L2181','GPL-2.0-only。看远端和本地各自如何算中点与间隔，再找 peer_delay 的精度下限和 offset 的减法方向。下载示例独立编写，只演示区间判定。']
    ],
    experiment:'用 3 0 220 验证 [150,210] 合格（FRESH），再用 3 20 220 验证 [130,230] 无法保证（UNKNOWN）。把时限改成 120，检查同一区间能否确认过期（STALE）。最后执行 conflict 80 220，预期仍在第 3 轮报告冲突（CONFLICT）。',
    quiz:['如果第三轮后最多再漂移 10 微秒，时限保持 220 微秒，能否保证合格？若每个校准时间戳的读数还可能独立误差 ±1 微秒呢？',
      '忽略读数误差时，年龄范围为 [140,220]，等于上限仍合格。加入读数误差后，每个两时刻之差最多偏 2，各轮上下界分别外扩 2 再求交，得到 [748,812]。若采样与使用时刻本身准确，最终年龄为 [138,222]，已经无法保证。若这两处打点也各有 ±1，还需再扩到 [136,224]。'],
    bridge:'迁移到双控制器时，先确认时间戳标在采样锁存、驱动入队还是应用读出。若发送端只在入队打点，换算得到的年龄还缺采样到入队这段。台架上可让两侧同时捕获一根公共脉冲，在计入捕获误差后核对偏移是否落在推导范围内。实际计数器还需处理回绕与复位代号。'
  };
})();
