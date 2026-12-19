/* 定时器取消与重挂。显式枚举顺序一致的微步骤，动作只读写模型状态。
 * 所有路径都由同一个转换函数产生。图、表、统计和 C 对照共用动作编号。
 */
(()=>{
  'use strict';
  const times=[0,1,2,4], widths=[2,1,8];
  const names={G:'判定',E:'执行',C:'取消',R:'重挂'};
  const phases=['待执行','已认领','已取消','已执行'];
  /** 旧消息的代号固定为 0。真实重挂次数不参与代号判断，用来发现编号重复。 */
  function explore(mode,limit,bits){
    const mask=(1<<bits)-1;
    const leaves=[];
    function visit(s,steps){
      const next=(action,change,explain)=>{
        const m={...s,...change};
        const step={action,explain,phase:m.phase,tag:m.tag,arm:m.arm};
        visit(m,steps.concat(step));
      };
      const rearm=s.cancelled&&s.arm<limit&&(s.phase===0||s.phase===2);
      if(s.pc===2&&s.tried&&!rearm){
        leaves.push({bad:s.ran&&s.cancelled,steps});return;
      }
      // 工作线程可以在放行与实际进入用户代码之间被抢占。
      if(s.pc===0){
        const ok=s.phase===0&&(mode===1||s.tag===0);
        const msg=!ok?(s.phase===2?'取消在先，旧消息退出':'代号不同，旧消息退出'):
          mode===0?'检查通过，尚未占有执行权':
          s.arm?'旧消息认领了新任务':'工作线程赢得执行权';
        next('G',{pc:ok?1:2,phase:ok&&mode!==0?1:s.phase},msg);
      }else if(s.pc===1){
        next('E',{pc:2,ran:true,phase:s.cancelled&&mode===0?s.phase:3},
          s.cancelled?'违约，旧回调已生效':'按约执行旧回调');
      }
      // 所有者仅在取消成功后重挂，若槽已被认领就结束本轮尝试。
      if(!s.tried){
        const ok=s.phase===0&&s.tag===0;
        next('C',{tried:true,cancelled:ok,phase:ok?2:s.phase},
          ok?'返回成功，承诺旧回调不执行':'返回失败，旧任务已取权或完成');
      }else if(rearm){
        const arm=s.arm+1,tag=arm&mask;
        next('R',{arm,tag,phase:0},'第 '+arm+' 次重挂'+(tag===0?'，代号回到 0':''));
      }
    }
    visit({phase:0,tag:0,arm:0,pc:0,tried:false,cancelled:false,ran:false},[]);
    return leaves;
  }

  /** 用两条执行轨迹显示一次完整历史。横轴的间距只表示动作序号。 */
  function chart(steps,bad){
    const mint='#86e3cc',orange='#ffc381',ink='#102d39',white='#f2f6ed';
    const yOf=e=>'GE'.includes(e.action)?62:132;
    const x=i=>151+i*464/(steps.length-1);
    const text=(px,py,t,color=white,size=15,anchor='middle')=>
      '<text x="'+px+'" y="'+py+'" font-size="'+size+'" fill="'+color+'" text-anchor="'+anchor+'">'+t+'</text>';
    let inked=text(20,22,'按实际顺序读图',mint,14,'start')+
      text(653,22,bad?'违约路径':'合法路径',bad?orange:mint,14,'end');
    [62,132].forEach((y,j)=>{
      inked+='<path d="M110 '+y+' H653" stroke="#47707b" stroke-dasharray="5 4"/>'+
        text(20,y+5,j?'槽所有者':'工作线程',white,15,'start');
    });
    const points=steps.map((s,i)=>x(i)+','+yOf(s)).join(' ');
    inked+='<polyline points="'+points+'" stroke="#8bb8c1" stroke-width="2" fill="none"/>';
    steps.forEach((s,i)=>{
      const y=yOf(s),c=bad&&s.action==='E'?orange:mint;
      inked+='<rect x="'+(x(i)-32)+'" y="'+(y-16)+'" width="64" height="32" rx="6" fill="'+c+'"/>'+
        text(x(i),y+5,(i+1)+' '+names[s.action],ink,14)+text(x(i),178,'代 '+s.tag,'#c4d8da',14);
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 198" aria-hidden="true"><rect width="680" height="198" fill="#102d39"/>'+inked+'</svg>';
  }

  /** 参数为三个控件的下标。优先展示最短完整反例，否则展示取消成功的交错。 */
  function run([mode=0,r=0,w=0]=[]){
    const limit=times[r],bits=widths[w],all=explore(mode,limit,bits);
    const errors=all.filter(t=>t.bad).sort((a,b)=>a.steps.length-b.steps.length);
    const shown=errors[0]||all.find(t=>t.steps[0].action==='C'&&
      t.steps.findIndex(e=>e.action==='G')===t.steps.length-1);
    const key=shown.steps.map(e=>e.action).join('');
    const summary=errors.length?
      mode===0?'工作线程检查通过后仍然可以被抢占。取消者看见槽还在等待，返回成功。旧回调随后照常执行。':
      mode===1?'认领动作不可拆分，但只要槽重新就绪，旧消息就能夺走新任务的执行权。':
      '重挂 '+(1<<bits)+' 次后，代号和阶段一同回到原值。最初排队的旧消息认领了不同的一代。':
      mode===1?'不重挂时双方只能有一个赢。保持当前方案，把重挂上限设为 1，再看同一条断言。':
      '此范围内，工作线程先认领就会让取消失败。取消先成功时，旧消息既不能认领已取消的槽，也未等到代号复用。';
    return {
      verdict:errors.length?'取消承诺被打破':'范围内未见违约',
      summary,columns:['步','动作','槽代号','槽阶段','本步结果'],
      rows:shown.steps.map((e,i)=>[String(i+1),e.action+' '+names[e.action],String(e.tag),phases[e.phase],e.explain]),
      highlight:errors.length?key.indexOf('E'):key.indexOf('G'),
      metrics:[['完整路径',String(all.length)],['违约路径',String(errors.length)],['展示顺序',key]],
      plot:chart(shown.steps,shown.bad)
    };
  }
  const src='https://github.com/python/cpython/blob/0fb18b02c8ad56299d6a2910be0bab8ad601ef24/';
  (window.RiverDepth??={}).cancel={
    id:'cancel',title:'并发取消的线性化点',
    question:'取消已经返回成功，旧回调为什么还会执行？',
    lead:'一次延迟提交已经到期，消息正排在工作线程里。撤销操作返回成功，调用者随即重用同一个槽。此时旧消息还在。怎样规定取消的含义，才能让调用者知道旧提交是否可能生效？',
    value:'把“尽量取消”改成可检验的接口契约。你将枚举所有允许的交错，找出检查与执行之间的空隙，再用同一个断言检验原子认领和代号回绕。',
    controls:[
      {label:'工作线程',options:['只检查','仅认领状态','代号与状态联合认领']},
      {label:'重挂上限',options:times.map(n=>n+' 次')},
      {label:'代号位宽',options:widths.map(n=>n+' 位')}
    ],
    presets:[['检查后被抢占',[0,0,0]],['仅状态认领',[1,1,0]],['联合认领',[2,1,0]],['代号回绕',[2,3,0]]],
    run,
    sections:[
      ['先把“成功”写成一条能被推翻的断言',
        '约定 cancel(旧票) 返回成功，旧业务回调就永远不能执行。若工作线程已经认领执行权，即使还没进入业务函数，也必须返回失败。这给出一条安全性质，禁止同一张票同时出现取消成功和业务生效。已执行、已认领均不能被取消。这里没有要求取消方等待一个已运行的回调退出。',
        '工作线程先做 G，决定自己有没有权执行，再做 E，产生一次可观察的提交。槽所有者先做 C，成功才允许做若干次 R，在同一槽重挂。一次 R 原子地替换前一项尚未认领的安排，若已被认领则停止。每次挂载都产生新身份。模型只跟踪最初那条旧消息，新任务没有工作线程参与。图底的代号表示动作之后槽里存着的编号。'],
      ['为什么三个动作足以推翻一个实现',
        'G 只检查时，通过检查不会改变共享状态。此时切换到取消者，C 看见待执行，于是取消成功。工作线程回来做 E，形成 GCE。即使每次读写都原子、机器严格按程序顺序执行，这条历史也成立。给标志加 volatile 或单独加强读写的内存序，都没有消除这两个动作之间的空隙。',
        '试着把认领和取消排成一个符合顺序规范的先后次序。若认领先发生，取消就得失败。若取消先发生，认领就得失败。GCE 给出了两个赢家，任一种顺序都解释不了。线性化要求每次操作都能看作在调用与返回之间的某一点生效，且保留互不重叠操作的先后次序。'],
      ['原子认领能解决哪一层问题',
        '比较并交换（CAS）会检查旧值，仅在相等时才写入新值。双方从同一个“第 0 代、待执行”出发，一方改为已认领，另一方改为已取消。成功交换就是各自的线性化点。失败的一方在比较时已看到其他状态。回调本身不必放在临界区里。',
        '把工作线程改为“仅认领状态”，先把重挂上限设为 0。完整路径为 GEC、GCE 和 CG。前两条的取消失败，最后一条的旧消息退出。再允许一次重挂，CRGE 就会违约。C 后的 R 把状态重新设为待执行，旧消息恰好认领了新任务。比较身份与比较阶段必须在同一个不可拆分的动作里完成。'],
      ['编号会绕回去，怎么证明位宽足够',
        '联合认领后，旧票一直保存 0。若代号只有两位，四次重挂依次写入 1、2、3、0。即使槽中内容已经换过四轮，旧消息仍会看到最初的状态字，这叫 ABA。把位宽改为 8 位只扩大了反例出现所需的重挂次数。',
        '设任意旧消息从排入到被丢弃或处理完，期间这个槽最多重新分配 N 次。代号按模 2ᵇ 加一，需要 2ᵇ > N 才能排除这类回绕。要对最坏突发和最长滞留同时设界。若无法证明上限，就延迟复用槽，或在旧引用全部退出后再允许重用编号。'],
      ['这次搜索到底覆盖了什么',
        '每轮从两个参与者里任选一个仍可前进的执行一步，复制状态后递归。旧消息在 G 失败时直接退出，取消失败时不再重挂。每条分支最多两个工作步骤、一次取消和四次重挂。统计的是完整动作序列，展示的是其中一条最短完整违约历史，条数不代表实际故障概率。',
        '这是对单个安全性质的有界检查。它没有穷尽多个消费者、回调重入、弱内存次序、对象释放或线程饥饿。即使违约条数为零，也还要单独验证一次且仅一次交付、操作能否完成、取消失败后何时可安全释放上下文。']
    ],
    snippet:`static bool claim(atomic_uint *slot, unsigned ticket) {
    unsigned expected = pack(ticket, READY);
    return atomic_compare_exchange_strong(slot, &expected, pack(ticket, TAKEN));
}`,
    codeNote:'旧消息持有 ticket，不能在取权前从可变槽重新读取它。pack 把代号和阶段放进同一个原子字。比较失败时，C 会把实际值写回 expected，若用这个新值不加检查地重试，旧消息就可能认领别人的任务。完整程序中，visit 复制模型状态，gate 在各分支重建局部原子字。程序前三个参数依次为方案 0 / 1 / 2、最大重挂次数和代号位宽。witness 只输出违约路径，无反例时打印短横线。',
    command:'2 4 2',output:'paths=7 bad=1 witness=CRRRRGE',
    sources:[
      ['Herlihy 与 Wing · 线性化定义','https://www.cs.cmu.edu/~wing/publications/HerlihyWing90.pdf#page=5','原论文第 2 节。先把取消与认领分别写成调用和返回，再判断能否构造满足顺序规范的历史。'],
      ['CPython 3.12.0 · Future.cancel 与认领',src+'Lib/concurrent/futures/_base.py#L361-L382','PSF-2.0。对读第 370 至 377 行和第 520 至 530 行。两个状态转换使用同一把条件锁。这里的示例用原子字实现类似的互斥决策。'],
      ['CPython 3.12.0 · 工作线程入口',src+'Lib/concurrent/futures/thread.py#L53-L60','PSF-2.0。先看 set_running_or_notify_cancel 失败时如何退出，再找用户函数实际执行的位置。这里对应用户提交的任务体，Future 自身的完成通知即使取消也可能被触发。该源码没有使用本文的重挂槽模型。'],
      ['CPython · 对照版本与许可',src+'LICENSE#L73','提交 0fb18b02c8ad56299d6a2910be0bab8ad601ef24。教学模型和枚举器均为独立实现。']
    ],
    experiment:'把 0 0 2、1 0 2、1 1 2、2 1 2、2 4 2 写成五个回归输入，要求违约路径数依次为 1、0、1、0、1。然后把联合认领中的旧票误换成槽的当前代号，原本通过的 2 1 2 必须暴露 CRGE。保留这条失败历史、修复后的计数和重用编号的条件。',
    quiz:['同一槽在旧消息最长滞留期间，最多会重挂 256 次。用 8 位代号配原子认领能排除 ABA 吗？如果只知道平均每秒重挂 10 次呢？','8 位只有 256 个值，恰好第 256 次就可能重复旧代号。已证明上界为 256 时至少需要 9 位。平均值不能排除短时突发，必须限制同一个槽在整个滞留窗口内的最大重挂次数，或建立旧消息退出的确认机制。'],
    bridge:'迁移到单核微控制器前，核查目标编译器、字宽、对齐和中断优先级。若原子操作会调用可能阻塞的库函数，中断里不能照搬。也可在覆盖全部竞争者的短临界区里完成一次比较和改写，退出后再跑业务函数。多核仅屏蔽本核中断不够。代号不能延长对象寿命，异步撤销、排空等待和释放资源需要不同的接口契约。这里未在开发板上运行。'
  };
})();
