/* 两篇文章保留静态图解。读者在离线状态也能按图复算，无需初始化实验。
 * 队列使用 queue-lab.js 的批次与先后次序。调度使用 priority-lab.js 的初始条件。
 * 两段 C 程序分别从无限队列和逐微秒调度出发，便于独立比对实验的结果。 */
(() => {
  'use strict';

  const capacity = {
    id:'capacity', version:1, kind:'专栏', method:507,
    title:'突发流量下的队列容量估算', topic:'并发与数据一致性',
    aliases:['异步削峰填谷','队列明明还有空位，数据丢在哪？','DMA 持续送数，增大队列能解决丢帧吗？','报告解析','背压控制'],
    summary:'解析队列明明还空着 30 个槽，上传端却收到了 20 次拒绝。抓住整批到达的那一刻，算出这波流量需要的最小容量。',
    mins:5, labMins:3, lab:'#way-507',
    sections:[
      {
        id:'batch', title:'',
        html:`<p>把一批设备的自检报告集中上传。接收端先把报告放进队列，解析器再逐份拆出测量结果。第三秒结束时，监控里的队列长度只有 70，上限是 100。可翻到上传端的日志，同一秒有 20 份报告因队满被拒。</p>
        <p>先别改队列长度。把这两条记录标到同一条时间线上，看看<strong>拒绝发生时，解析器有没有来得及腾出槽位</strong>。</p>`
      },
      {
        id:'peak', title:'把第三秒拆成两次观察',
        html:`<p>用一组模拟数据复盘。每份报告占一个槽，起初队列为空。每秒一轮，先尝试放入整批报告，放不下的当场拒绝，不重试。随后解析器最多处理 30 份，处理完才归还对应槽位。前三轮各来 60 份。</p>
        <p>第一轮放入 60 份，处理 30 份，留下 30 份。第二轮放入新的一批，队列先涨到 30 + 60 = 90，处理后剩 60。第三轮开始时，100 个槽中只剩 40 个可用。</p>
        <figure>
          <svg viewBox="0 0 360 212" width="100%" style="display:block;max-width:540px;margin:auto" role="img" aria-label="第三轮到达前已占用六十槽。新增六十份，只接收四十，拒绝二十。完成三十后剩七十。">
            <rect width="360" height="212" rx="8" fill="#edf2ee"/>
            <g fill="#153f41" font-family="system-ui,sans-serif" font-size="14">
              <text x="18" y="25">到达前</text>
              <text x="288" y="25" text-anchor="end">容量 100</text>
              <rect x="18" y="34" width="270" height="27" fill="#d4e2de"/>
              <rect x="18" y="34" width="162" height="27" fill="#135b56"/>
              <text x="99" y="53" text-anchor="middle" fill="white">原有 60</text>
              <text x="234" y="53" text-anchor="middle">空 40</text>
              <text x="18" y="87">整批到达　需求 120</text>
              <rect x="18" y="96" width="162" height="27" fill="#135b56"/>
              <rect x="180" y="96" width="108" height="27" fill="#91cbc0"/>
              <rect x="288" y="96" width="54" height="27" fill="#a13c23"/>
              <text x="99" y="115" text-anchor="middle" fill="white">原有 60</text>
              <text x="234" y="115" text-anchor="middle">接收 40</text>
              <text x="315" y="115" text-anchor="middle" fill="white" font-size="13">拒 20</text>
              <text x="18" y="149">处理 30 份以后</text>
              <rect x="18" y="158" width="270" height="27" fill="#d4e2de"/>
              <rect x="18" y="158" width="189" height="27" fill="#135b56"/>
              <text x="112.5" y="177" text-anchor="middle" fill="white">留存 70</text>
              <text x="247.5" y="177" text-anchor="middle">空 30</text>
              <path d="M288 30V192" stroke="#152e31" stroke-width="1.3" stroke-dasharray="3 3"/>
            </g>
          </svg>
          <figcaption>同一轮的三个时刻。虚线右侧的 20 份从未进入队列，轮末腾出的空位已经赶不上这次上传。</figcaption>
        </figure>
        <p>要接住第三批，瞬间得有 60 + 60 = <strong>120 个槽</strong>。实际占用最多升到 100，拒绝 120 − 100 = 20 份，接下来处理 30 份，轮末还剩 100 − 30 = 70 份。两端的记录都对。</p>
        <p>常见的估算是 3 × (60 − 30) = 90。这个数也有用，它回答的是“如果前三批全部接收，第三轮<strong>处理后</strong>还剩多少”。用 90 配队列，相当于提前用掉了第三轮尚未释放的 30 个槽。</p>`
      },
      {
        id:'replay', title:'先让队列足够大，再反推需要多少槽',
        html:`<p>实际队列一旦拒绝，下一轮的起点就被压低了。想估算一段记录全收需要的容量，可以让一个计数器代替队列，先假定每批都能接下。每轮把新到的份数加到上轮余量上，记下消费前的最大值，再扣除本轮真正能完成的份数。空队列不能预支以后的处理能力。</p>
        <p>把后四轮每轮 10 份也加进来。下面是能在电脑上直接编译的完整 C11 程序，仅依赖标准库。<code>left</code> 是上轮余量，<code>need</code> 是到达瞬间的槽位需求，<code>peak</code> 记下截至本轮的最大需求。</p>
        <pre><code>#include &lt;stdio.h&gt;

int main(void) {
    const int batch[] = {60,60,60,10,10,10,10};
    int left = 0, peak = 0;
    for (int i = 0; i &lt; 7; ++i) {
        int need = left + batch[i];
        if (need &gt; peak) peak = need;
        left = need &gt; 30 ? need - 30 : 0;
        printf("%d %d %d\\n", i+1, need, left);
    }
    printf("peak=%d\\n", peak);
    return 0;
}</code></pre>
        <p>在装有 GCC 编译器的电脑上，保存为 <code>peak.c</code>，用 <code>gcc -std=c11 peak.c -o peak</code> 编译。在 Windows 的 PowerShell 中运行 <code>.\\peak.exe</code>，在 Linux 中运行 <code>./peak</code>。</p>
        <p>每行依次输出轮次、需求和余量。第三行是 <code>3 120 90</code>，第四行是 <code>4 100 70</code>。高峰过后每轮净消化 20 份，最后仍有 10 份待处理。程序给出 <code>peak=120</code>，和实验把容量改为 120 后的最大占用相符。</p>
        <p>为什么敢说 120 是最小值？若只有 119 个槽，第三轮必少一个。给足 120 个槽，每一批到达时的需求都不超过它，所以每一轮都可以按程序算出的余量进入下一轮。这样就同时证明了再小会丢、给到这里就够。</p>
        <p>这也是“零拒绝”和“按时处理完”的区别。即使不再接收新报告，第三轮末的 90 份也还要三轮才能清空。若最后一份必须在下一轮处理完，仅加槽位达不到要求。</p>`
      },
      {
        id:'limits', title:'再加 20 个槽，能解决多久？',
        html:`<p>把程序后四批的 10 改成 31。第三轮后仍剩 90 份，第四轮就要 121 个槽。若以后每轮都来 31 份而只能处理 30 份，哪怕没有新的突发，每轮也会多积压 1 份。此时再加 20 个槽，只能把首次拒绝向后推 20 轮。</p>
        <p>原来那次短突发还有一种处理办法。若上传端愿意等，可以由接收端按空位通知它发多少，这叫<strong>背压</strong>。保持容量 100，第三轮上游暂存 20 份。第四轮先补发这 20 份，再发新的 10 份，恰好填满空出的 30 个槽。等待转到了上游，那里也需要存储空间。</p>
        <p>换成固定频率采样，直接存储器访问（DMA）控制器会按配置把采样结果写入内存。假设硬件循环写两块缓冲区，软件只把地址送入队列。即使地址能排 120 个，硬件绕回第一块时，原数据仍可能被覆盖。此时要比较的是<strong>最后一次读取与下一次覆盖谁先发生</strong>。无法暂停采样时，要增加真正持有数据的缓冲块、缩短处理停顿，或明确记录被覆盖的帧。</p>
        <p>下次遇到“还有空位却丢了”，在入队处同时记下到达前占用、本批请求数、拒绝数，再记下实际释放时刻。先核对峰值，再检查高峰之后余量能否降下来。120 个槽的结论只覆盖这里的七批输入和处理顺序。</p>`
      }
    ],
    sources:[
      ['微软架构中心 · 队列如何吸收突发与持续过载的限制','https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling'],
      ['Zephyr 内核 · 消息队列的容量、复制与满队列等待','https://docs.zephyrproject.org/latest/kernel/services/data_passing/message_queues.html'],
      ['Linux 内核 · DMA 循环传输的运行条件','https://docs.kernel.org/driver-api/dmaengine/client.html']
    ],
    quiz:{
      prompt:'容量仍为 100 个槽，某轮开始有 75 份，整批又到 40 份，随后能处理 25 份。保持直接拒绝，这一轮拒绝多少份、最后还剩多少份？',
      choices:['拒绝 0 份，剩 90 份','拒绝 15 份，剩 75 份','拒绝 15 份，剩 90 份'],
      correct:1,
      feedback:[
        '你先扣掉了本轮处理量。试着停在 40 份刚送到、解析器还没开始工作的时刻，看看当时有多少空位。',
        '一开始只空 25 个槽，40 份里有 15 份被拒绝。队列满到 100 后处理 25 份，剩 75。轮初和轮末长度相同，期间仍然发生了拒绝。',
        '拒绝数算对了。剩余量却把被拒的报告也算进去了。先写下处理前真正占用的槽位，再扣除处理量。'
      ],
      back:'peak'
    },
    next:'priority',
    reason:'队列估算假定每轮都有稳定的处理时间。若解析器等着一把锁，连不用这把锁的任务也可能拖慢它。下一篇沿执行顺序找出这段额外等待。'
  };

  const priority = {
    id:'priority', version:1, kind:'专栏', method:null,
    title:'优先级反转与优先级继承', topic:'实时系统',
    aliases:['控制任务优先级最高，为什么还会超时？','优先级反转与继承','排第一的任务，为什么还要等六拍？','互斥锁','priority inheritance'],
    summary:'控制任务只需计算 30 微秒，却错过了 60 微秒的期限。沿着一把标定锁，分清哪些等待能靠优先级继承消除，哪些必须改代码。',
    mins:5, labMins:3, lab:'#cs-priority',
    sections:[
      {
        id:'lock', title:'',
        html:`<p>给控制程序加了一项后台日志，偶尔就有一轮控制超时。控制任务的优先级已经最高，日志任务比它低，也不读取控制参数。关掉日志，超时又消失了。日志究竟在哪一步挡住了控制？</p>
        <p>从控制申请读取标定参数的那一刻开始计时。参数里有一组同时生效的增益和偏置。为了避免读到新增益配旧偏置，标定任务更新它们时要持有一把互斥锁，控制任务也要先取得同一把锁才能读取。</p>
        <p>设单核、固定优先级、可抢占。三个任务从高到低依次是控制、日志、标定。控制取锁后还需 30 微秒（μs）完成工作，必须在第 60 μs 或之前结束。此时标定已经持锁，离释放还需要运行 20 μs。日志也已就绪，需要运行 40 μs。这里的时长是教学设定。</p>`
      },
      {
        id:'ready', title:'最高优先级的任务，何时不参与调度',
        html:`<p>在第 0 μs，控制取锁失败，进入阻塞状态，等标定释放锁。调度器只从<strong>就绪</strong>的任务里挑选。控制暂时退出了这场比较，留在就绪队列里的是日志和标定。</p>
        <p>先用不支持继承的普通互斥锁。日志优先级更高，先跑 40 μs。标定随后跑完剩下的 20 μs，在第 60 μs 解锁。控制此时才重新就绪，算完已是第 90 μs，迟了 30 μs。</p>
        <p>把依赖关系倒过来看。控制要等标定，标定却让位给日志。于是中优先级的日志间接拖住了最高优先级的控制。这就是这次<strong>优先级反转</strong>的关键。即使再把控制的优先级抬高一级，它等锁时仍然无法运行。</p>`
      },
      {
        id:'inherit', title:'让真正能解锁的任务先跑',
        html:`<p>现在只换锁的调度规则。控制开始等锁时，内核让持锁的标定任务暂时继承控制的高优先级。标定先跑完 20 μs，释放这把锁后恢复原优先级。控制立即接手，30 μs 后完成，日志排到最后。</p>
        <figure>
          <svg viewBox="0 0 360 220" width="100%" style="display:block;max-width:540px;margin:auto" role="img" aria-label="普通锁下日志运行零至四十微秒，标定四十至六十，控制六十至九十。继承后标定零至二十，控制二十至五十，日志五十至九十。期限六十微秒。">
            <rect width="360" height="220" rx="8" fill="#edf2ee"/>
            <g font-family="system-ui,sans-serif" fill="#153f41" font-size="14">
              <text x="18" y="26">普通锁 · 控制迟到 30 μs</text>
              <text x="342" y="26" fill="#953516" text-anchor="end">截止 60 μs</text>
              <rect x="18" y="41" width="144" height="33" fill="#d7e1e0"/>
              <rect x="162" y="41" width="72" height="33" fill="#f4cd91"/>
              <rect x="234" y="41" width="108" height="33" fill="#135b56"/>
              <g text-anchor="middle">
                <text x="90" y="63">日志</text><text x="198" y="63">标定</text><text x="288" y="63" fill="white">控制</text>
                <text x="18" y="94">0</text><text x="162" y="94">40</text><text x="234" y="94">60</text><text x="342" y="94">90</text>
              </g>
              <text x="18" y="132">继承后 · 控制提前 10 μs 完成</text>
              <rect x="18" y="146" width="72" height="33" fill="#f4cd91"/>
              <rect x="90" y="146" width="108" height="33" fill="#135b56"/>
              <rect x="198" y="146" width="144" height="33" fill="#d7e1e0"/>
              <g text-anchor="middle">
                <text x="54" y="168">标定</text><text x="144" y="168" fill="white">控制</text><text x="270" y="168">日志</text>
                <text x="18" y="199">0</text><text x="90" y="199">20</text><text x="198" y="199">50</text><text x="342" y="199">90</text>
              </g>
              <path d="M234 34V78M234 99V202" stroke="#953516" stroke-width="1.6" stroke-dasharray="4 3"/>
            </g>
          </svg>
          <figcaption>横轴为微秒。两次都要做完 90 μs 的工作，改变的是执行顺序。看控制段右端，它从第 90 μs 移到了第 50 μs。</figcaption>
        </figure>
        <p>可以把控制的响应时间拆成三笔。普通锁下是日志抢走的 40 μs、标定必须跑的 20 μs、控制自身的 30 μs。启用继承只移走了第一笔，所以控制在 20 + 30 = 50 μs 完成，距离截止还剩 10 μs。</p>`
      },
      {
        id:'bound', title:'如果标定还得再跑 40 微秒',
        html:`<p>保持继承，单独把标定剩余的持锁工作改成 40 μs。即使日志完全不运行，控制也要 40 + 30 = <strong>70 μs</strong>，仍超期 10 μs。此时再去优化日志，已经碰不到这 10 μs。</p>
        <p>反过来算，60 − 30 = 30 μs，是这里能留给持锁工作的全部时间。恰好还需 30 μs 就压线通过。真正值得检查的是标定任务能否先在私有副本里计算，只在锁内一次提交整组参数。若其他任务也能改参数，提交前还得确认计算依据的版本依然有效。</p>
        <p>下面的完整 C11 程序按微秒重放到控制完成。<code>log_us</code> 和 <code>lock_us</code> 是日志和标定各自剩余的运行时间，<code>inherit</code> 取 1 表示继承。锁释放后，最高优先级的控制直接运行，余下日志不计入控制响应时间。</p>
        <pre><code>#include &lt;stdio.h&gt;

static int finish(int log_us, int lock_us,
                  int inherit) {
    int elapsed = 0;
    while (lock_us &gt; 0) {
        if (inherit || log_us == 0)
            --lock_us;
        else
            --log_us;
        ++elapsed;
    }
    return elapsed + 30;
}

int main(void) {
    printf("%d %d %d\\n", finish(40, 20, 0),
           finish(40, 20, 1), finish(40, 40, 1));
    return 0;
}</code></pre>
        <p>把程序保存为 <code>wait.c</code>，用 <code>gcc -std=c11 wait.c -o wait_demo</code> 编译。在 Windows 的 PowerShell 中运行 <code>.\\wait_demo.exe</code>，在 Linux 中运行 <code>./wait_demo</code>，应输出 <code>90 50 70</code>。</p>
        <p>这组对照只含一把锁，每项工作只出现一次，没有嵌套等待，忽略中断、切换、加锁与解锁的开销。若这些额外开销合计只多 1 μs，原本压线的那一组就会超时。</p>`
      },
      {
        id:'trace', title:'怎样从现场记录里认出这段等待',
        html:`<p>实机上先记下控制请求锁、取得锁、完成计算三个时刻。前两者之差是等锁时间，后两者之差是拿锁以后的经过时间。仅凭这三个点，还分不清“持锁代码很长”和“持锁者长时间没获得处理器”。</p>
        <p>把任务切换记录与锁的持有者对齐。假如控制等了 60 μs，持锁者实际只跑了 20 μs，就去找夹在里面的另外 40 μs。只有确认那段时间是日志抢占了就绪的持锁者，才有理由预期继承能省下它。若持锁者本身在等外设，提升调度优先级也不能令外设提前完成。</p>
        <p>最后核对操作系统的互斥锁是否支持继承、允许提升到多高。回到开头那次故障，最有用的证据是日志运行时<strong>谁握着锁、谁在等、持锁者能不能跑</strong>。</p>`
      }
    ],
    sources:[
      ['Linux 内核 · 实时互斥锁中的优先级反转与继承设计','https://docs.kernel.org/locking/rt-mutex-design.html'],
      ['Zephyr 内核 · 互斥锁所有者、优先级继承及配置上限','https://docs.zephyrproject.org/latest/kernel/services/synchronization/mutexes.html#priority-inheritance']
    ],
    quiz:{
      prompt:'仍是单核单锁，日志需要 50 μs，标定剩余持锁 30 μs，控制计算 30 μs。启用继承后，控制在第几微秒完成？截止 60 μs，恰好到期算通过。',
      choices:['30 μs，通过','110 μs，超期','60 μs，压线通过'],
      correct:2,
      feedback:[
        '你只留下了一段工作。控制申请锁时，标定还要做完多少工作才能交出锁？',
        '你把日志的 50 μs 也放进了控制完成前的时间。比较一下继承后标定与日志谁先运行，再看解锁那一刻谁优先。',
        '标定先跑 30 μs 释放锁，控制再跑 30 μs。两段合计 60 μs，日志排在其后，恰好符合本题的期限。'
      ],
      back:'inherit'
    },
    next:'#proof-rta',
    reason:'这次只算了一次持锁干扰。换成更高优先级的周期任务，等待期间可能再次被抢占。到最坏响应时间推演里，算清到底要为几次抢占留时间。'
  };

  Object.assign(window.RiverEssays ||= {}, {capacity, priority});
})();
