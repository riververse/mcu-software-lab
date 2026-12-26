/* 两个站点的连续阅读页。只接收随站发布的文章对象。
 * 小节位置、已读和选题走 RiverReading。自评、疑问与实作仍由原学习记录组件处理。
 * 切换小节不会重画实验、清空输入或评价读者。 */
(() => {
  'use strict';
  let active = null;
  const el = (tag, name, text) => {
    const n = document.createElement(tag);
    if (name) n.className = name;
    if (text) n.textContent = text;
    if (tag === 'button') n.type = 'button';
    return n;
  };
  const link = (name, text, href) => {
    const a = el('a', name, text);
    a.href = href;
    return a;
  };
  const fold = (name, title) => {
    const d = el('details', 'rr-fold ' + name);
    d.append(el('summary', '', title));
    return d;
  };
  const status = name => {
    const n = el('div', name);
    n.setAttribute('role', 'status');
    return n;
  };

  // 按文章的稳定 ID 维护两层讲解。第一句建立概念，第二句给可手算的例子，
  // 后面的原文再引入工程条件。它们和站内释疑共用同一出处，不读取个人记录。
  const primers = {
    // BEGIN_PRIMERS
    "course-1-1": ["数据年龄是从采样到实际使用经过的时间。匀速时，速度乘以这段时间，就能算出位置落后了多少。","转速 600 转/分，每秒转 3600°。数据年龄 100 μs，读数就落后 0.36°。"],
    "course-1-2": ["Python 数值计算库 NumPy 的 np.diff 用后一项减去前一项。输入采样时刻，就能得到每个采样间隔。","np.diff([0, 250, 500, 750]) → [250, 250, 250]，间隔都是 250 μs。"],
    "course-1-3": ["BiSS-C 每个周期都可传回位置，寄存器应答却要跨多个周期拼齐。两份数据各有自己的完整性检查。","若约定应答共 16 位，收到前 11 位时已能读出数据字节，仍缺 4 位校验和 1 位停止位。"],
    "course-1-4": ["更新缓存时检查新帧能否写入，读取时检查已存的值是否过期。两次检查之间，旧值的年龄一直在增长。","时限 1 ms，旧值已放了 0.8 ms。再等 0.3 ms，即使缓存没有被改写也已超时。"],
    "course-1-5": ["时钟偏移是两只钟在同一瞬间的读数差。先用它对齐时间戳，再把校时误差算进数据年龄的上下界。","校正后年龄为 90 ± 15 μs，最坏可达 105 μs，无法保证满足 100 μs 的时限。"],
    "course-1-6": ["回放要按实际到达顺序逐帧判断。先检查内容，再比较序号和年龄，拒收后还要重新检查缓存中的旧帧。","序号不回绕时，先到 100 再到 99。若预先按序号排序，就会把这次乱序从记录中抹掉。"],
    "course-2-1": ["串行任务一次只能处理一帧。当前帧到达和上一帧完成，两个时刻里较晚的那个决定最早开工时间。","本帧 2 ms 到，前帧 3 ms 完成。本帧再算 1 ms，响应时间是 4 − 2 = 2 ms。"],
    "course-2-2": ["队列容量限制能等候的帧数。短暂积压可以在空闲时消化，若长期到达比处理快，增加容量只能推迟溢出。","每秒来 1000 帧、最多处理 800 帧。持续满负荷时，多留 200 个等待位约能多撑 1 秒。"],
    "course-2-3": ["双缓冲的读权限有期限。硬件写完一块内存后，软件必须赶在硬件再次写入前读完或复制原帧。","按 A、B、A 轮流写入，第三帧会覆盖第一帧。队列里即使还存着 A 的地址，也取不回原值。"],
    "course-2-4": ["提交点规定参数从哪一拍开始生效。给样本绑定当时的参数版本，回放时才知道应该用哪组系数换算。","原始值 50，增益从 2 改为 3。规定下一拍生效，本拍就应得到 100，下一拍同值才是 150。"],
    "course-2-5": ["只保留最新值能缩短显示延迟，按先入先出的顺序保存每帧才能逐条回放。两种读者需要不同的缓冲策略。","暂停时先后来到第 4～8 帧。恢复显示可直接取第 8 帧，完整归档则要从第 4 帧开始补。"],
    "course-2-6": ["CANopen 用索引和子索引定位参数。写入时要核对应答属于哪次请求，再读回同一参数核实结果。","原值 7，上限 10。写入 11 时若约定拒绝，就要同时看到越界应答和读回值 7。"],
    "course-3-1": ["混叠指不同频率的连续波在采样点上留下相同的读数。改变采样率，原本重合的两个候选频率可能就分开了。","每秒采 1024 点，944 Hz 信号折回到 1024 − 944 = 80 Hz，与原本的 80 Hz 重合。"],
    "course-3-2": ["NumPy 的 np.fft.rfft 把实数样本转换成频谱系数，np.fft.rfftfreq 给出各格频率。","np.fft.rfftfreq(256, 1/1024)[20] → 80 Hz，格号从 0 算起。"],
    "course-3-3": ["补零能让频谱曲线上的读数更密。能否分开相邻谱峰，还取决于实际观测时长和窗函数如何给样本加权。","采 1 秒再补 1 秒零，频率格距从 1 Hz 缩到 0.5 Hz，实际观察到的周期数没变。"],
    "course-3-4": ["等间隔频谱分析默认每行都紧接上一拍。用 np.diff 检查采样时刻，可以在拼接前找到跨过缺口的那一段。","125 Hz 的周期是 8 ms。直接删去 4 ms 再拼接，接缝后的波形就提前了半个周期。"],
    "course-3-5": ["阶次表示轴每转一圈，某种波动重复多少次。用谱峰频率除以每秒转数，就能在不同转速下比较同一种波动。","转速从 10 转/秒升到 15 转/秒，三阶峰应从 30 Hz 移到 45 Hz，固定频率干扰则留在原处。"],
    "course-3-6": ["对照测量要让两次试验只相差一个条件。谱峰记录每秒重复次数，边沿间隔记录传播时间，两项要分别比较。","转速和线长一起改变后峰位变了。保持新转速，换回短线复测，才能单独比较线长的影响。"],
    "course-4-1": ["NumPy 的 np.convolve 做离散卷积。把权重沿样本逐拍移动，脉冲让权重依次显现，持续阶跃让权重逐拍累加。","np.convolve([1, 1], [0.7, 0.3]) → [0.7, 1, 0.3]。"],
    "course-4-2": ["滑动平均把最近几拍等权相加再取平均。窗口越长，突变后替换旧值越慢，九成响应时间从首个新样本算起。","五点平均从 0 跳到 100 时，输出 20、40、60、80、100，跨过 90 用了四个采样间隔。"],
    "course-4-3": ["SciPy 的 signal.lfilter 分块滤波时，把上块末状态 zf 传给下块初状态 zi 就能延续历史。","每拍走完差距的三分之一。上次输出 6，本次输入 12，得到 8。若把历史清零，只得到 4。"],
    "course-4-4": ["模拟低通在采样前削弱高频干扰。若干扰采样后折回到目标频率，数字滤波器对两者只能施加相同的增益。","每秒采 900 点，800 Hz 干扰会折回 100 Hz。此时压低 100 Hz 也会压低同频的有效信号。"],
    "course-4-5": ["滤波器需要等新样本逐步替换旧信息。用端到端时限扣除其余环节的耗时，就能得到允许的滤波响应时间。","总时限 5 ms，采样等待和计算、传输共占 2 ms，滤波输出必须在剩余 3 ms 内达到目标。"],
    "course-4-6": ["削顶指信号越过量程后，输出停在边界。把上下限分别减去偏置再除以正增益，就能反推这一级允许的输入范围。","上限 3.3 V，偏置 0.3 V，增益 2。输入上限为 (3.3 − 0.3) ÷ 2 = 1.5 V。"],
    "course-5-1": ["两点标定用两组读数和标准值确定一条直线，斜率决定放大倍数，截距修正零点。","读数 1、3 分别对应 5、9，换算式为 y = 2x + 3，读数 2 对应 7。"],
    "course-5-2": ["最小二乘拟合让残差平方和最小，分段线性插值在相邻标定点间连线。用未参与标定的点比较两者。","np.interp(1, [0, 2], [0, 6]) → 3，若标准值为 3.2，绝对误差为 0.2。"],
    "course-5-3": ["用完整一圈的最大值和最小值估计各通道的中心与幅度。先减中心，再除以半个峰峰值，可校正两路增益差。","一路电压从 0.4 到 2.4 V，中心 1.4 V，幅度 1 V。读到 1.9 V 时归一化为 0.5。"],
    "course-5-4": ["两路信号的相位差偏离直角时，正弦通道会混入余弦分量。即使幅度相等，解算出的角度误差也会随转角变化。","x = cos θ，y = sin(θ + 5°)。真角 0° 读到约 4.98°，90° 时误差为零。"],
    "course-5-5": ["标定温区由实际验证的温度范围决定。区间外的补偿值依赖额外假设，即使函数有返回值，也需单独验证。","np.interp(60, [0, 50], [1, 3]) → 3。默认沿用端点值，60 ℃ 仍待验证。"],
    "course-5-6": ["角度误差按圆上的最短弧计算。把估计值减去基准值，再折回半圈以内，就能跨过零点比较标定效果。","测得 1°，基准 359°。直接相减为 −358°，加一圈得到 +2°。"],
    "course-6-1": ["单圈计数会回到零。若相邻两次采样间的转角小于半圈，可在正反两个方向里选较短的一段判断方向。","每圈 8192 格，从 8191 到 1 可走 +2 格或 −8190 格。满足半圈约束时取 +2 格。"],
    "course-6-2": ["计数只能整格变化，低速下相邻两次读数常常相同。拉长差分窗口，能减小一格计数对应的速度跳变量。","一格除以 1 ms 得 1000 格/秒，除以 4 ms 得 250 格/秒，速度分辨率提高四倍。"],
    "course-6-3": ["np.arctan2(y, x) 从正余弦分量求弧度角。相邻转角小于半圈时，用 np.unwrap 展开跨圈跳变。","np.arctan2(1, 0) → π/2 弧度。连续正转时，179° 后的 −179° 展开为 181°。"],
    "course-6-4": ["测速要把位置增量除以同一对样本的采样时间差。时间差为零或样本无效时，这一对读数不能给出速度。","每圈 8192 格，2 ms 内走一格，转速为 60 ÷ (8192 × 0.002) ≈ 3.66 转/分。"],
    "course-6-5": ["差分测速得到的是窗口内的平均速度。速度突变后，旧数据会逐渐离开窗口，估计值才会完全跟上新速度。","静止突变到 100 转/分。用 4 ms 窗口，1 ms 时读到 25 转/分，4 ms 时才到 100。"],
    "course-6-6": ["反转检测延迟从真实换向算到估计速度首次变号。盲测时先固定检测规则，再用独立的换向时刻核对。","每毫秒从 +2 格改为 −2 格，四段差分和依次是 +4、0、−4、−8。第 3 ms 首次为负。"],
    "course-7-1": ["C 表达式的运算类型由操作数决定。乘积可能在除法之前就超出范围，要在第一次乘法前扩大整数位宽。","36 × 60000000 超出有符号 32 位上限。写成 36 * 60000000LL。"],
    "course-7-2": ["移植前先用独立算法或手算固定预期结果。先核对有效状态，再对有效数值按事先约定的误差限验收。","预期为有效的 80 转/分，容差 ±0.01。返回 80.005 但标为无效，仍须判失败。"],
    "course-7-3": ["差分算法要记住上一帧位置和时刻。多轴共用同一段代码时，每根轴都要单独保留这份历史。","按 A 轴 10、B 轴 90、A 轴 12 的顺序输入。A 轴增量应为 +2，共用历史会算出 −78。"],
    "course-7-4": ["计时器回绕时可按计数周期取模求时间差，前提是中间没有复位且间隔小于一个计数周期。只用有效样本更新历史。","8 位计时器从 253 走到 2，(2 − 253 + 256) % 256 = 5，经过了 5 个节拍。"],
    "course-7-5": ["记录触发、进入中断和退出中断三个时刻，可以把总耗时分成进入前的等待和进入后的处理，分别排查超时原因。","触发、进入、退出分别在 10、25、33 µs。共用 23 µs，其中 15 µs 花在进入中断之前。"],
    "course-7-6": ["逐帧回归把完全相同的输入交给参考实现和移植版，逐项比较状态与数值。最早出现差异的一帧能缩小排查范围。","第 4 帧两版都报无效，但只有移植版更新了历史。第 5 帧速度偏大，要从第 4 帧开始查。"],
    "course-8-1": ["任务响应时间从就绪算到完成，包含执行和被抢占的时间。响应越长，可能遇到的高优先级任务也越多。","高优先级任务每 2 ms 占 0.5 ms。两者同时就绪，低优先级任务需执行 3 ms，4 ms 后完成。"],
    "course-8-2": ["逐帧验收既要核对每个输入是否恰好交付一次，又要检查每帧从就绪到交付的耗时是否在时限内。","三帧耗时 1、1、4 ms，平均 2 ms。若时限是 3 ms，最后一帧仍然超时。"],
    "course-8-3": ["直接存储器访问（DMA）交替写入两个缓冲区。软件要在同一块内存被重新写入前完成复制，才能保住这一帧。","距覆盖还有 500 µs，等待 320 µs，复制需 210 µs，最后 30 µs 可能读到下一帧。"],
    "course-8-4": ["判断失联要看距离上次有效更新有多久。恢复时要求连续收到足够多的新鲜有效帧，坏帧会打断连续计数。","要求连续 3 帧才恢复。收到好、好、坏、好、好、好时，计数为 1、2、0、1、2、3。"],
    "course-8-5": ["确认消息要与发出的请求配对。会话标识和请求序号用于区分归属，接收时间决定这次确认是否仍然有效。","旧会话的第 7 号确认晚到，新会话恰好也在等第 7 号。只比较序号就会错误地结束等待。"],
    "course-8-6": ["双副本写入先保留旧版本，在另一份写完数据后再标记提交。逐个写入节点模拟断电，检查重启能否选对完整版本。","版本 8 已写完但还没提交，此时断电应恢复版本 7。提交后再断电，校验通过才选版本 8。"],
    "course-9-1": ["一阶系统在输入突变后逐渐逼近新稳态。时间常数 τ 表示剩余差距缩到原来的约 37% 需要多久。","从 0 走向 100，经过 1τ 到 63.2，经过 2τ 到 86.5。"],
    "course-9-2": ["前向欧拉法把当前变化率当作整拍的斜率。用它乘步长得到本拍增量，再加到原值上。","差距 100，τ 为 10 ms。走 1 ms，增加 100 × 1/10 = 10。"],
    "course-9-3": ["输入在一拍内保持不变时，math.exp(-T/τ) 给出拍末剩余差距的比例。更新值属于拍末。","从 0 走向 100，T/τ = 0.1，拍末值 100 × (1 − exp(-0.1)) ≈ 9.52。"],
    "course-9-4": ["用前向欧拉法计算一阶响应，每拍误差都乘以 1 − T/τ。负号表示越过目标，绝对值决定误差会不会缩小。","T = 1.5τ，每拍乘 −0.5，误差依次为 8、−4、2、−1。"],
    "course-9-5": ["归一化用经过的时间除以时间常数，用已经走过的幅度除以总变化量，让不同单位的响应可以叠图比较。","20 ℃ 升到 60 ℃，当前 40 ℃，进度为 (40 − 20) / (60 − 20) = 50%。"],
    "course-9-6": ["把连续解、正常递推和漏拍递推对齐到同一时刻。前两条之差衡量近似误差，后两条之差隔离漏拍影响。","三条读数依次为 100、102、99，近似多算 2，漏拍又少算 3，最终只差 1。"],
    "course-10-1": ["比例积分控制把当前误差的比例项和累积的积分项相加。先更新积分还是先算输出，会让本拍指令不同。","比例项 3，旧积分 2，本拍新增 0.5。用旧积分输出 5，用新积分输出 5.5。"],
    "course-10-2": ["纯比例控制靠误差产生指令。若维持输出需要持续施力，稳态下就要留一部分误差来提供这份指令。","对象稳态增益为 1，比例系数为 4。解 y = 4 × (100 − y)，得到 y = 80。"],
    "course-10-3": ["反馈有延迟时，控制器会根据过去的误差继续动作。计算调节时间要找到进入容差带后持续留在带内的时刻。","允许 98 到 102，实测依次为 99、104、101、100。到第 3 点才持续达标。"],
    "course-10-4": ["执行器到达上限后，积分仍可能继续累加。目标回落时，反向误差得先抵消多余积分，输出才会退出饱和。","上限为 1，未限幅指令从 1.6 降至 1.2，实际输出仍为 1。"],
    "course-10-5": ["缺帧时可以用模型预测下一刻的状态。新测量到达后，根据测量与预测之差修正估计，并保留测量时间。","预测 80，实测 74，只修正差值的一半，估计变为 80 + 0.5 × (74 − 80) = 77。"],
    "course-10-6": ["闭环验收要先固定允许的超调、恢复时限和测试条件。逐个工况检查硬性要求，记录首次越界的位置。","超调上限 4%，三组结果为 1%、2%、6%。平均 3% 仍掩盖了第三组越界。"],
    "course-11-1": ["均方根把读数逐个平方，取平均再开方。NumPy 可以用它比较波动强度，但结果丢掉了起伏的快慢。","数组 x 为 [1,1,-1,-1]，np.sqrt(np.mean(x**2)) 得 1。打乱后仍得 1。"],
    "course-11-2": ["np.fft.rfft 把一窗实数变成各频点的复数系数。取模后平方，分别在两个频带内求和，再算高频占比。","低频和为 9，高频和为 16，占比 16/25 = 64%。两者均为零时无法计算。"],
    "course-11-3": ["最近中心分类用 np.mean 分别求出两类样本的特征均值。新样本离谁更近就归谁，距离太接近时留待复核。","两类中心为 0.2 和 0.8，读数 0.5 到两边都差 0.3，应当待判。"],
    "course-11-4": ["相邻滑窗常共享原始读数。先按采集批次拆分训练集和验证集，再分别切窗，才能检验对新批次的判断能力。","每窗 256 点，下一窗只移动 64 点，两窗有 192 点相同，占整窗的 75%。"],
    "course-11-5": ["把误报、漏报和未判的次数分别乘以单次代价再求和。比较同一批数据时，可以据此选择更合适的阈值。","一次漏报损失 20，一次误报损失 2。即使多报 5 次，少漏 1 次仍能省 10。"],
    "course-11-6": ["滑窗每积累一个步长的新数据就要再算一次。单路串行计算能否持续跟上，要比较处理耗时和窗口到达间隔。","采样率 1024 Hz，步长 64 点，每 62.5 ms 来一窗。每次用 70 ms 就会积压。"],
    "course-12-1": ["数据年龄等于使用时刻减去参考采样时刻。整窗有多个采样时刻，先约定看首点、中心还是末点，再统一时钟。","采样在 0、1、2 ms，5 ms 时使用。按首点算已过 5 ms，按末点算只过 3 ms。"],
    "course-12-2": ["输入适配器把不同格式转换成同一组字段和单位。统一检查器只判断有证据的条件，缺少依据的项目要单列。","把 0.2 ms 和 200 μs 统一为 200 μs。缺少序号时仍能比较耗时，无法判定跳号。"],
    "course-12-3": ["测量往返耗时要用请求编号找到对应回包，再用同一时钟记录的接收时间减去发送时间。回包可以乱序。","甲在 0 ms 发，乙在 2 ms 发。乙在 3 ms 回，甲在 8 ms 回，耗时各为 1 和 8 ms。"],
    "course-12-4": ["缩减失败用例时，每次从相同初态回放，尝试删除部分事件。只有原故障仍以同样方式出现，才能保留这次删除。","删去一次写入后，原来的错帧变成超时。两次都失败，但这次删除应当撤销。"],
    "course-12-5": ["判断修复能否交付，要同时核对结果、最坏耗时和峰值内存。把同一份证据代入不同设备的约束，结论也会改变。","复制快照能避免覆盖，但要多用 2 KiB。剩余 3 KiB 时够用，只剩 1 KiB 时超预算。"],
    "course-12-6": ["复跑验证要先固定输入、版本、判据和独立算出的预期结果。重复执行可以检验一致性，预期值才能帮助查错。","采样在 10 ms，使用在 13 ms，预期年龄为 3 ms。两次都算出 2 ms 仍应判失败。"],
    "method-101": ["单一职责按变更原因划分模块。两条规则由不同的人决定、各自发布时，就给它们独立的修改入口。","预览显示 3 页。打印机实际出了 3 张纸，每张 8 分，账单共 24 分。"],
    "method-102": ["关注点分离把计算、存储和显示拆开，让每一步使用适合自己的精度和数据格式。","1024 和 1025 字节都显示为 1.00 KiB，比较原值仍差一字节。"],
    "method-104": ["高内聚让同一规则的判断集中在一起，低耦合让调用者只需了解结果，内部表示可以独立改变。","查询第 3 页，空字符串代表页内无字，返回 None 才代表缺页。"],
    "method-106": ["洁净架构让业务规则定义自己需要的读写接口，由数据库等外部组件实现这些接口，依赖指向业务核心。","先算出过期草稿的编号。预演打印清单，正式执行才把清单交给删除器。"],
    "method-107": ["领域驱动设计先划清业务语境，再给每个语境里的对象、状态和允许发生的变化命名。","第 3 版已经上传，第 2 版已经过审。只存一个“已完成”就分不清版本。"],
    "method-108": ["组合把可独立变化的行为做成小组件，运行时按需要连接它们。连接次序也会影响最终结果。","先加角标再裁掉四周，角标可能消失。先裁图再加，角标留在新边界内。"],
    "method-109": ["防卫式编程在输入进入系统时检查类型、范围和跨项约束，尽量在产生副作用之前拒绝无效请求。","每份最多 80 页，整批限 100 页。两份各 60 页，单份合法，整批超限。"],
    "method-110": ["提前返回把无法继续的条件放在入口逐个判断，让正常流程平铺。多个条件同时成立时，检查顺序决定答复。","旧版本提交了相同内容。先检查版本会报告冲突，先比较内容可能误报成功。"],
    "method-201": ["策略模式给多种算法约定相同的输入和输出，调用者按目标选择算法，后续流程保持不变。","把 4000×3000 放进 1600×900，保全图缩到 1200×900，铺满则裁掉上下。"],
    "method-202": ["工厂模式把对象的选择、创建和初始化集中起来，让调用者按用途取对象，同时明确哪些状态需要每次重建。","连续压缩两个独立文件，各取一条新压缩流，第二个文件就能单独解压。"],
    "method-203": ["状态机根据当前状态和收到的事件决定下一步。异步事件还要核对任务编号，才能排除上一轮迟到的结果。","取消任务 7 后启动任务 8。此时收到“7 已完成”，任务 8 仍在运行。"],
    "method-204": ["观察者模式让多个对象登记回调，由被观察的对象在变化时逐个通知。要事先约定订阅变更何时生效。","按通知前的名单逐个调用。甲在回调里移除乙，乙本轮仍收到，下轮才退出。"],
    "method-205": ["适配器把外部接口转换成内部约定，负责参数、单位、边界和错误含义之间的对应关系。","从坐标 10 起取 3 个像素，若外部接口包含终点，传入的终点应为 12。"],
    "method-206": ["装饰器用相同接口包住原有操作，在调用前后加入计时、缓存等行为。包裹顺序决定哪些调用能被观察到。","相同请求执行两次，第二次命中缓存。计时放在缓存外记两次，放在里面只记一次。"],
    "method-207": ["责任链让请求依次经过多个处理环节，每一环可以终止处理或交给下一环，顺序决定最先报告的问题。","边长和总像素同时超限。先查边长，返回边长错误，后面的解码步骤不执行。"],
    "method-208": ["门面模式把多个组件的协作封装成一个面向用途的入口，由入口管理先后顺序、收尾和成功条件。","打包文件时，写完最后一项还要关闭归档，等目录写入成功才能交付压缩包。"],
    "method-209": ["发布订阅让发送者按主题发布事件，各订阅方独立接收。要让每一方都收到消息，就要分别维护消费进度。","归档和通知各订阅一次，两边都能处理同一事件。共用一条竞争队列则只有一方取到。"],
    "method-210": ["模板方法把不可变的步骤顺序写在基类里，给差异部分预留可重写的方法，让各实现遵循同一流程。","导出时先校验，再排序，最后编码。更换输出格式时只重写编码那一步。"],
    "method-301": ["接口幂等性要求同一操作重复执行后，预期效果与执行一次相同。重试需要保留能识别原操作的标识。","提交订单后应答丢失，重试沿用原请求编号，服务端返回已有订单，订单总数仍为一。"],
    "method-302": ["契约优先让接口双方先约定输入、输出、单位、取值边界和失败行为，再依据同一份约定分别实现和测试。","时长字段约定为整数毫秒，半秒传 500。收到 0.5 时按类型错误处理。"],
    "method-303": ["游标分页保存上一页末项的排序位置，下一次从它之后继续读。排序字段有重复时要加唯一编号来确定顺序。","时间和编号都降序。末项为 10 点第 8 条，同在 10 点的第 7 条仍应读到。"],
    "method-304": ["统一错误码为每种失败原因分配稳定标识，程序据此选择恢复动作，界面可以独立调整提示文字。","同一条版本冲突提示换成英文，程序仍会先读取新版，再让用户决定如何合并。"],
    "method-305": ["条件请求把已有资源的版本标记随请求发回，服务器先比较标记，再决定是否传输正文或允许修改。","查询时 If-None-Match 命中可返回 304。写入时 If-Match 失配通常返回 412。"],
    "method-306": ["接口版本控制为不兼容的变化保留明确边界，让新旧调用者在迁移期间分别沿用自己理解的数据语义。","同一段两秒的时长，旧接口按秒返回 2，新接口按毫秒返回 2000。"],
    "method-307": ["请求批处理把多项独立操作装进一次往返，用每项的编号关联结果，调用方据此区分成功、失败和遗漏。","请求顺序为甲乙丙，结果按丙甲乙返回。按编号配对，就能只重试失败的乙。"],
    "method-308": ["服务端发送事件（SSE）让浏览器通过一条持续的连接接收单向更新，事件编号能帮助断线后定位续传位置。","最后收到第 8 条，重连时带回编号 8。服务端保留了历史，才有条件补发第 9 条。"],
    "method-309": ["网络回调（Webhook）让任务提供方在事件发生后主动请求接收方的地址，接收方需考虑通知重试和重复送达。","同一完成事件因应答丢失到达两次，接收方凭事件编号去重，账单只登记一次。"],
    "method-310": ["字段演进要维持旧字段的含义和旧客户端可接受的取值，并约定新字段缺失时的默认行为。","任务等待资源时，保留旧状态 running，新增原因字段，旧客户端仍能识别任务状态。"],
    "method-401": ["联合索引按多列的先后顺序组织记录，前列相同的记录再按后列排序。列顺序要结合筛选与排序需求设计。","按用户、时间建索引，固定用户后，沿索引顺序就能连续读取该用户的时间记录。"],
    "method-402": ["最左前缀描述有序联合索引如何缩小扫描范围。连续约束开头几列时，更容易把目标限定在一段相邻记录里。","索引先按地区再按日期排列。只查日期时，同一天的记录可能散落在各个地区。"],
    "method-403": ["覆盖索引包含查询要用的全部列，减少回到原表取值的机会。能否完全省去表访问，还取决于数据库的可见性检查。","索引里有编号和标题，查询这两列可以直接取值。再要正文就得另读原记录。"],
    "method-404": ["一次查询取得主列表，再为每一项单独查询关联数据，就形成了 N+1 查询。把关联编号收集起来可以批量读取。","查 50 本相册再逐本取封面要 51 次。一次取相册，一次批量取封面，共 2 次。"],
    "method-405": ["悲观锁在修改前先限制其他写入者，乐观锁在提交时核对读到的版本。两种做法把冲突处理放在不同阶段。","两人都读到版本 6，甲提交后变成 7。乙按版本 6 更新，影响零行，需重新判断。"],
    "method-406": ["事务把一组数据库修改当作一个提交单位。原子性保证这组修改一起生效，任一步失败时可以整体回滚。","订单和待发通知一起提交，能保证通知有据可查。通知是否送达还要看发送结果。"],
    "method-407": ["软删除用时间戳或状态标记隐藏记录，保留恢复所需的数据。查询、唯一性检查和恢复都要明确哪些记录仍有效。","旧账号停用后，用户名被新账号占用。恢复旧账号前必须先解决重名冲突。"],
    "method-408": ["规范化让同一个事实只维护一份，反规范化会为读取效率保留副本。设计前先区分当前值和历史快照。","讲师改名后，课程页显示新名，已签发证书保留原名。两处记录表达不同时间的事实。"],
    "method-409": ["读写分离把写操作交给主库，让副本分担读取。复制存在延迟时，刚写入的数据可能暂时无法从副本读到。","提交成功后马上查看订单，首次查询可读主库，等副本追上再恢复常规读取。"],
    "method-410": ["版本化迁移把数据库结构变化写成按序执行的脚本，记录已执行的版本，并为新旧程序并存留出兼容期。","换字段时先加新列，双写并回填旧数据，核对后切换读取，旧程序下线再删旧列。"],
    "async": ["异步操作把提交请求和获得结果分开。请求获准、底层工作完成、结果对外可读，可能发生在三个不同时刻。","提交后先显示“已受理”，等结果写完并发布，再允许读取。提前读取可能拿到上一轮数据。"],
    "contract": ["接口契约除了函数签名，还规定谁拥有数据、允许访问多久、何时能复用，以及失败后由谁清理。","借出一段缓冲区直到回调结束。调用方若想在回调之后继续使用，就要先保存副本。"],
    "bridge": ["桥接模式把业务抽象和底层实现分成两个能独立变化的方向，通过组合连接两者，让业务逻辑可以跨平台复用。","两种驱动配三种平台，拆成两份业务实现和三份平台实现，再用六种组合检验兼容性。"],
    "inject": ["依赖注入把模块需要的外部能力交给调用方提供，模块只使用约定的接口。测试时可以精确控制时间和输入。","把时钟换成可控函数，先返回 99，再返回 100，就能立即检查超时边界，无需真实等待。"],
    "capacity": ["队列容量要覆盖积压量的峰值。按实际顺序累计到达数和取走数，两者之差的最大值就是空队列所需的最小容量。","先到 5 项，再取 3 项，最后到 2 项。结束时只剩 4 项，中途却要容纳 5 项。"],
    "priority": ["优先级反转发生在高优先级任务等待低优先级任务持有的资源时。优先级继承可让持锁者临时提高优先级。","高优先级任务等锁时，中优先级任务可能抢占持锁者。继承生效后，持锁者能先运行并释放锁。"],
    "method-501": ["缓存穿透指查询不存在的数据时，缓存反复落空，每次都要访问后端才能确认结果。","确认编号不存在，可短存空结果 5 秒。查询超时则保留错误。"],
    "method-502": ["缓存击穿指一个热门条目失效时，大量请求同时重查。按键合并正在执行的查询可减少重复工作。","同一商品的 40 次查询同时到达，首个请求查库，其余 39 个等它的结果。"],
    "method-503": ["缓存雪崩指大量条目同时失效，查询集中涌向后端。分散过期时间可以摊开这波负载。","允许最多缓存 60 秒，就给每条记录随机分配 50 到 60 秒的有效期。"],
    "method-504": ["布隆过滤器用多个位置的标记判断元素是否可能在集合中。插入时，把它对应的几位都置为一。","登记完整且未清位时，查到任一位为零就能排除。全为一仍需查原表。"],
    "method-505": ["令牌桶用固定速率补充令牌，每次放行消耗令牌。桶的容量决定积攒下来能应付多大的突发。","满桶有 5 枚，每秒补 2 枚。一次用完 5 枚，再等半秒能放行 1 次。"],
    "method-506": ["滑动窗口限流在每次请求到达时往回看一段固定时长，只统计仍在这段时间内的放行次数。","每秒限 2 次。990 和 995 毫秒各放行一次，到了 1001 毫秒仍然满额。"],
    "method-508": ["背压让接收方按剩余处理能力通知发送方减速。用额度表示空闲空间，处理完并释放空间才归还额度。","空闲块从 3 减到 0，发送暂停。即使队列已空，处理中的块也不能提前复用。"],
    "method-509": ["分布式锁协调多个进程对同一资源的访问。租约到期后，用递增的围栏编号挡住旧持有者的迟到写入。","存储端已接受编号 10，再收到编号 9 时把比较和拒写作为一次原子操作。"],
    "method-510": ["多级缓存把常用数据放在离调用者更近的位置。下层返回的数据要经过版本检查才能填回上层。","查询发出时版本为 7，等待时已更新到 8。迟到的版本 7 不能再写回。"],
    "method-601": ["乐观更新先在界面呈现操作成功的效果，再等服务端确认。失败时只撤销这次操作带来的改动。","连续添加两项，第一项保存失败。按操作编号移除第一项，保留第二项。"],
    "method-602": ["骨架屏在内容到达前按最终布局预留空间，用简单的轮廓提示哪些位置还在加载。","图片宽 320 像素，宽高比 16 比 9。先留出 180 像素高度，正文就不会下跳。"],
    "method-603": ["虚拟滚动用整份列表的总高度维持滚动条，只渲染视野内和附近的行，滚动时再替换显示内容。","行高 40 像素，向下滚动 400 像素后，视野顶部刚好是第 11 行。"],
    "method-604": ["尾沿防抖等输入停下来再处理，前沿节流先处理一次，再忽略规定间隔内的重复触发。","间隔设为 100 毫秒，事件出现在 0、40、80 毫秒。防抖在 180 执行，节流在 0 执行。"],
    "method-605": ["单向数据流让操作先改变一份明确的状态，再由状态推导界面。多个视图因此可以共用同一份事实。","勾选一条记录只改选中集合。计数和全选标记每次都从集合算出。"],
    "method-606": ["服务端渲染（SSR）先在服务器生成页面内容，浏览器收到后即可显示，再由脚本接管交互。","服务端显示 3 项，浏览器首次渲染也用这 3 项，接管后再请求最新列表。"],
    "method-607": ["路由懒加载把页面代码按访问路径拆开，等用户进入对应页面才加载。加载结束还要核对当前目标。","先点报表再点设置。报表代码最后才下载完，过期的跳转应当作废。"],
    "method-608": ["防重复提交锁在一次提交尚未结束时挡住重复触发。锁保存在页面内，刷新或换设备都会绕过它。","连点两次可在本页拦下。断网后重新提交，还要靠同一业务编号识别重复。"],
    "method-609": ["错误边界是 React 中包住局部界面的组件。子组件渲染出错时，它能切换到预先准备的替代界面。","给图表单独设置边界。图表渲染异常时，只在原位显示重试，正文仍可读。"],
    "method-610": ["无障碍设计让键盘和辅助技术也能操作界面。焦点标出下一次操作的位置，选中状态表示当前选择。","手动激活标签页时，方向键只移动焦点，按下回车才切换选中页和正文。"],
    "method-701": ["熔断器在下游持续失败时暂停调用，冷却后只放行少量试探请求，根据结果决定是否恢复正常流量。","连续失败 5 次后暂停 10 秒，到期先试 1 次。试探仍失败就重新暂停。"],
    "method-702": ["服务降级在资源紧张时暂时省略可选功能，把有限的时间和算力留给核心操作以及必要的校验。","结算页可暂时不算推荐商品。若价格无法核实，就先停止提交订单。"],
    "method-703": ["指数退避让每次重试前的等待上限成倍增长，配合随机等待分散请求，适合可以安全重试的临时故障。","三次重试的等待上限依次为 100、200、400 毫秒，每次在零和上限之间随机取值。"],
    "method-704": ["全链路超时给一次操作设定总时间预算。每经过一个环节都要扣掉已用时间，后续步骤共享剩余额度。","总预算 200 毫秒，前两步用去 80 和 70 毫秒，留给最后一步的最多只有 50 毫秒。"],
    "method-705": ["舱壁隔离把线程、连接等有限资源分给不同任务，限制单类任务能占用的份额，缩小阻塞的影响范围。","共 12 个工作线程，给查询保留 4 个。即使导出任务堵住 8 个，查询仍能运行。"],
    "method-706": ["死信队列把无法处理或已耗尽重试次数的消息单独保存，留下失败原因，让其他消息继续流转。","某条记录缺少必填字段。隔离它并记录原因，修好数据后再按原编号回放。"],
    "method-707": ["优雅停机先停止接收新任务，再给已经开始的任务留出有上限的收尾时间，最后释放资源并退出。","停机时还有 3 项任务，等待 10 秒后仍有 1 项未完成，就记录断点交给后续恢复。"],
    "method-708": ["健康检查用不同信号判断服务是否完成启动、能否接收流量，以及进程是否仍能继续工作。","数据库短时断开，服务可暂时退出接单队列。进程仍在正常重连时无需反复重启。"],
    "method-709": ["故障转移把主节点的职责交给备用节点。交接写入权限前要确保旧主无法再写，防止出现两份互相冲突的数据。","心跳中断也可能只是网络断开。先在存储端撤销旧主写权限，再让备用节点接管。"],
    "method-710": ["静态快照保存最近一次可用结果。实时服务故障时，只有权限仍然有效、内容未过期且允许使用旧值才能回退。","公开目录允许旧 5 分钟，断网时可展示 2 分钟前的版本，并标明生成时间。"],
    "method-801": ["参数化查询把固定的查询结构和外部传入的值分开交给数据库，参数只在预留的值位置参与计算。","姓名用占位符绑定。排序列属于查询结构，要从预先定义的列名里选择。"],
    "method-802": ["防止跨站脚本（XSS）要按输出位置处理外部数据，让浏览器按预期把内容当作文本、属性或地址。","普通段落用 textContent 显示原文。若要生成可点击链接，还要单独校验地址协议。"],
    "method-803": ["防跨站请求伪造（CSRF）的令牌随页面提供并绑定会话，服务端用它校验会改变状态的请求。","保存偏好时由框架核对令牌。即使令牌有效，仍要核实当前账号能否修改这份配置。"],
    "method-804": ["最小权限原则把授权范围限制在完成任务所需的资源、操作和有效期内，减少误操作可能波及的范围。","生成月报的任务只需在运行期间读取汇总表，无需改写明细或管理账号。"],
    "method-805": ["基于角色的访问控制（RBAC）把权限授给角色，再为用户分配角色。授权时还要明确角色适用的资源范围。","同一人在甲项目是编辑，在乙项目是读者。修改乙项目时只检查乙项目的授权。"],
    "method-806": ["双令牌机制让短期访问令牌用于调用资源服务，刷新令牌则交给授权服务换取新的访问令牌。","同一会话的 3 个请求同时发现令牌过期，合并为一次刷新，成功后再继续。"],
    "method-807": ["配置隔离把随部署环境变化的设置移出源码。运行时按权限获取所需凭据，诊断输出也要限制可见字段。","环境变量只存密钥引用，启动时向密钥服务取值。故障日志只记录获取是否成功。"],
    "method-808": ["敏感数据脱敏在信息写入日志或展示前减少可识别细节，只保留当前用途所需的字段和精度。","排查一次发送失败，保留请求编号、错误码和耗时即可，收件人原文无需写入日志。"],
    "method-809": ["密码存储用成熟库为每个口令生成独立随机盐，计算专用密码哈希，并保存验证所需的算法、参数、盐和结果。","两人使用相同口令，独立的盐也会让保存结果不同。登录验证成功后可按需升级参数。"],
    "method-810": ["服务端最终校验在执行操作前依据可信数据重新核算关键条件，客户端传来的结果只能作为待核对的信息。","提交 3 件商品时，服务端按有效单价重新计算总额。报价已过期就要求重新确认。"],
    "method-901": ["单元测试给一个独立行为指定输入和期望输出，把时间、网络等不确定因素隔离开。","规定关闭后不能重开。给已关闭的对象再发一次启动指令，结果应仍是关闭。"],
    "method-902": ["集成测试把真实组件接在一起，检查数据穿过接口后，双方对成功和失败的理解是否一致。","一次要保存两行，第二行写入失败。若承诺整批生效，重新查询应看不到第一行。"],
    "method-903": ["端到端测试沿用户实际操作的完整路径，检查系统最后交付的结果能否被再次观察到。","把语言切到中文，再关闭并重开页面。第二次仍显示中文，才能验证偏好已保存。"],
    "method-904": ["打桩让替身按约定给出返回值或异常，交互验证则检查调用方传了什么、调用了几次。","让替身先超时再成功。除了核对最终成功，还要检查第二次是否沿用原请求号。"],
    "method-905": ["边界值测试在规则刚好改变结论的位置取样，分别检查边界本身和它两侧最接近的可表示值。","整数上限为 8 且含等号。依次输入 7、8、9，应得到通过、通过、拒绝。"],
    "method-906": ["回归测试把已验证的行为保留成可重复执行的检查，用来发现后续修改重新引入的错误。","曾经连续点两次就会重复计费。保留两次点击的顺序，断言只多出一笔账。"],
    "method-907": ["静态类型检查在运行前核对值的类型是否符合接口约定。给单位单独命名，就能区分同为整数的量。","把秒和毫秒声明为不同类型后，传入 2 秒前先转成 2000 毫秒。"],
    "method-908": ["契约测试把调用方真正依赖的字段、类型和语义写成检查，再对照提供方的实际响应。","若约定返回 0 到 100 的整数，数值 75 合格，字符串“75%”就不合格。"],
    "method-909": ["性质测试先写出一类输入都应满足的规律，再生成不同组合，寻找能推翻规律的具体反例。","去重应保留首次出现的顺序。输入 B、A、B，输出 A、B 虽无重复，却换了顺序。"],
    "method-910": ["压力基准测试在固定资源下逐步增加请求到达率，同时观察完成量和等待时间，找出开始积压的负载。","一个工位每 8 毫秒处理一件，每 5 毫秒来一件，前三件分别等 0、3、6 毫秒。"],
    "method-1001": ["结构化日志把一次事件拆成名称和类型固定的字段，便于按编号关联，再按时间和数值比较。","同一时钟下，事件在第 20 毫秒发生，第 35 毫秒收录，采集延迟就是 15 毫秒。"],
    "method-1002": ["全链路追踪用一个编号串起一次请求，再记录各段的起止时刻和调用关系，找出决定完成时间的路径。","两个步骤同时开始，分别用时 5 和 8 毫秒。等两者都完成只需 8 毫秒。"],
    "method-1003": ["黄金四指标从流量、延迟、错误和饱和度四面观察服务，解释同一时段内用户体验和资源压力的变化。","队列已满时，新请求可能立即失败。总平均耗时下降，成功请求却可能还在变慢。"],
    "method-1004": ["慢查询日志按单次耗时筛选查询。要比较累计成本，还需把低于门槛的查询也按类型统计。","一条查询耗时 1 秒，另一类每次仅 3 毫秒，执行千次后累计耗时却有 3 秒。"],
    "method-1005": ["审计日志把操作者、变更对象、时间和操作结果关联起来，供事后核对某次变化由谁发起、是否生效。","同一条记录有两人提交修改。对照提交前后的版本号，才能判断哪次改动已落地。"],
    "method-1006": ["采样火焰图把相同的调用路径合并。纵向显示调用层次，宽度表示路径占样本的比例，横向不表示时间顺序。","某路径占 80 个样本，其中 70 个在子调用内，直接停在本函数的只有 10 个。"],
    "method-1007": ["内存快照记录某一刻仍在分配的内存块。在同一处理阶段反复取样，能看出哪些分配点持续增长。","预热后，三次收尾仍各多留 4 千字节。先查谁还持有对象，再判断是不是泄漏。"],
    "method-1008": ["告警收敛把源于同一故障的信号归组，减少重复通知，同时保留其他故障域的独立异常。","甲机房断电触发十台机器离线，可以合并通知。乙机房离线仍须单独调查。"],
    "method-1009": ["漏斗统计按同一对象的事件顺序，逐步计算有多少对象走到下一步。重复事件只按约定计一次。","甲点击三次，乙点击一次，只有甲完成。按人计算的完成率是二分之一。"],
    "method-1010": ["服务等级目标规定合格事件应占的最低比例。观察窗口内允许出现的不合格事件额度叫错误预算。","一万次请求要求至少 99.9% 合格，最多能失败 10 次。已失败 7 次就只剩 3 次。"],
    "method-1101": ["原子化提交把一个可独立验证的行为变化和必要测试放在一起，让审阅与撤销都有明确边界。","把修正求和公式与调整输出排版分开提交。撤销排版后，公式修复仍可保留。"],
    "method-1102": ["语义化版本用三段数字表达兼容性。正式稳定版中，破坏公开约定升主版本，兼容新增升次版本，兼容修复升补丁版。","从 2.4.1 新增可选参数且旧行为不变，可发 2.5.0。若更换原参数单位，应升到 3.0.0。"],
    "method-1103": ["特性开关让同一份程序按配置选择行为。决定在哪个时刻读取开关，会影响一次操作内的结果是否一致。","开始生成报告时选定模板，此后每一页沿用它。中途换模板只影响下一份报告。"],
    "method-1104": ["持续集成让小改动频繁合入共享代码，并自动构建和运行检查，尽早发现组合后才出现的问题。","本应执行三条关键测试，日志只列出两条通过。第三条未运行，这次检查就缺证据。"],
    "method-1105": ["容器镜像把程序及运行依赖封装成可分发的文件系统和启动配置。运行时仍可能接收外部配置。","同一镜像读取两份不同时区的配置，跨午夜的同一时刻可能被统计进不同日期。"],
    "method-1106": ["基础设施即代码把环境要求写成可审查的配置，让工具对照实际状态，列出要执行的变更。","配置要求三个实例，实际只有两个。先看计划会新增哪个实例，再决定是否执行。"],
    "method-1107": ["蓝绿部署同时准备两套环境。先在备用环境验证新版，再切换入口，并暂时保留旧环境以便回退。","新版写出旧版读不懂的字段后，即使能切回旧入口，也未必能恢复读取。"],
    "method-1108": ["灰度发布先让一小部分对象使用新版，对照旧版观察效果，再根据预定条件决定扩大范围或停止。","新版仅占请求的 1%，每次多等 100 毫秒。其余耗时相同时，总均值只增加 1 毫秒。"],
    "method-1109": ["不可变基础设施把修复放进新构建的制品，再替换运行实例。这样能用相同制品重建程序环境。","只在一台机器改配置，换机后修改消失。把配置写入构建配方，再用新实例验证。"],
    "method-1110": ["依赖锁文件记录一次解析得到的具体版本和依赖关系，让后续安装能够复用同一组选项。","程序依赖甲，甲又允许乙的多个版本。即使甲没变，重装时乙仍可能升级。"],
    "method-1201": ["编码前先明确哪些可观察的事实足以判定任务完成，再倒推要保留的中间状态和允许的状态转换。","同一段文件收了两遍，总字节数看起来够了，尾部仍可能缺一截。验收时要检查字节覆盖范围。"],
    "method-1202": ["上下文边界分别约定助手需要读哪些证据、能改哪些文件。接口两端的约定不同，就要同时提供两端样例。","源区间含末尾的 5，目标区间不含右端。看过双方约定，才能确定右端要写成 6。"],
    "method-1203": ["最小改动按行为划定修复范围。先找到让结果首次偏离预期的地方，再修改它和直接受影响的检查。","计数本应为 8，却因重复登记变成 9。把显示值封顶为 8，底层记录仍多了一项。"],
    "method-1204": ["单一事实来源为同一条规则指定唯一维护位置，其他模块读取或生成副本，避免分别修改后含义分叉。","只在构建配置里改一次上限，再生成两端常量。两端一致后，还要核对实际容量。"],
    "method-1205": ["类型契约用字段名、单位和取值约束说明数据的含义，先排除不同解释，再让各方分别实现。","起点 4、长度 6 对应右端不含的区间 [4, 10)。若把 6 当终点就只剩两个位置。"],
    "method-1206": ["显式报错把失败原因交给能决定下一步的调用方。不同原因需要不同恢复动作时，应保留它们之间的区别。","读不到配置时，文件缺失可以初始化，文件损坏则应先保留原件，避免覆盖证据。"],
    "method-1207": ["纯函数只根据显式输入求结果。把读时钟和写日志移到函数外，就能用同一组输入重放当时的判断。","第 100 微秒采样，第 151 微秒判定，年龄为 51 微秒。回放时仍传入这两个时刻。"],
    "method-1208": ["增量迭代把大改动拆成能单独运行和验证的小步，每次只引入一项主要变化，方便定位差异来源。","先让新算法只计算并记录结果，和旧结果对照。确认差异符合预期，再替换正式输出。"],
    "method-1209": ["测试先行把正确行为写成独立的预期值。先确认测试能识别已有错误，再让修改后的实现通过。","两段各长 5，重叠 2，合并后应为 8。用手算的 8 检验实现，能抓住直接相加的错误。"],
    "method-1210": ["项目规则文件记录反复适用的约定、作用范围和验收办法，让下一次协作可以按同样的依据复核。","把“注意边界”具体写成“右端不含，用 [3, 5) 验证只覆盖 3 和 4”。"]
    // END_PRIMERS
  };

  // 在概念最容易混淆的地方给一组可切换的对照。首项沿用简例原文，次项只改变标明的条件。
  // 所有数值均为教学算例，前后两种状态都可以直接向读者解释，不读取设备与实测数据。
  const contrasts = {
    'course-1-1':['运动形式','转轴','直线','直线速度 10 m/s，每微秒走 10 μm。数据年龄 100 μs，读数就落后 1 mm。'],
    'course-1-2':['采样记录','完整记录','删掉 500 μs','np.diff([0, 250, 750]) → [250, 500]，第二段跨过缺行，间隔翻倍。'],
    'course-2-1':['前一帧完成时刻','3 ms','1 ms','本帧 2 ms 到，前帧 1 ms 已完成。本帧立即开工，3 ms 结束，响应时间只有 1 ms。'],
    'course-3-1':['采样率','1024 Hz','1200 Hz','每秒采 1200 点，944 Hz 信号折回到 1200 − 944 = 256 Hz。原本的 80 Hz 仍在原处。'],
    'course-3-2':['样本数量','256 点','512 点','np.fft.rfftfreq(512, 1/1024)[20] → 40 Hz。采样率不变，格距减半。'],
    'course-4-1':['输入波形','两拍为 1','单拍脉冲','np.convolve([1, 0], [0.7, 0.3]) → [0.7, 0.3, 0]。前两拍正是原权重。'],
    'course-5-2':['待换算的读数','读数 1','读数 1.5','np.interp(1.5, [0, 2], [0, 6]) → 4.5。输入走完区间的 75%，输出也走完 75%。'],
    'course-5-5':['标定区间','超出范围','范围内','np.interp(25, [0, 50], [1, 3]) → 2。25 ℃ 位于两个已标定温度的中点。'],
    'method-101':['预览规则','保留空白页','隐藏空白页','预览只显示 2 页。实际仍出了 3 张纸，账单应保持 24 分。若变成 16 分，预览规则影响了计费。'],
    'method-201':['缩放策略','保全图','铺满画面','同一幅 4000×3000 图片先缩到 1600×1200，再从上下各裁 150 像素，得到 1600×900。'],
    'method-301':['请求编号','沿用原编号','换新编号','原订单已成功。重试换成新编号时，若只按编号识别重复，服务器就会创建第二张订单。'],
    'bridge':['平台数量','三种平台','增加一种','两种驱动配四种平台。只新增一份平台实现，原有业务代码保持不变。还要补测两种新组合。'],
    'async':['请求状态','已受理','已发布','完成事件已到，先核对请求编号，再读对应结果。否则可能读到另一个已完成请求的数据。'],
    'inject':['设定时钟','控制时钟','验收超时','若约定经过 100 ms 就超时，计时从 0 开始。模拟到 99 ms 应等待，到 100 ms 应返回超时。']
  };

  function sampleText(line, text) {
    const parts = text.split(/(\b(?:np|signal)(?:\.\w+)+)/g);
    line.replaceChildren(...parts.map((s,i)=>i%2 ? el('code','',s) : s));
  }

  /** 三个概念的图直接对应上方定义。差分图按原时刻安放样本，删行后保留真实时间跨度。
   * 混叠图只标比较的采样点，不把点间连线当成重建的模拟波形。 */
  const chartIds = ['course-1-1','course-1-2','course-3-1'];
  function conditionGraph(host,id,i) {
    if (!host || !chartIds.includes(id)) return;
    if (id==='course-1-1' && !i && window.RiverSketch) {
      window.RiverSketch.mount(host,'1-1');
      return;
    }
    const teal='#0c6d60',orange='#c3551f',ink='#173c40';
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 292 118');
    svg.setAttribute('role','img');
    const draw=(name,attrs,text)=>{
      const node=document.createElementNS(svg.namespaceURI,name);
      for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
      if(text!=null) node.textContent=text;
      svg.append(node);
    };
    const note=(x,y,text,fill=ink)=>draw('text',{x,y,fill,'text-anchor':'middle','font-size':13,'font-weight':550},text);
    const bar=(x1,x2,y,stroke=teal)=>draw('line',{x1,x2,y1:y,y2:y,stroke,'stroke-width':2});
    const dot=(cx,cy,r,fill)=>draw('circle',{cx,cy,r,fill});
    if(id==='course-1-1'){
      svg.setAttribute('aria-label','从采样到使用，经过 100 微秒。');
      bar(40,252,53);
      for(let j=0;j<=10;j++)bar(39+j*21.2,41+j*21.2,60);
      dot(40,53,6,teal);dot(252,53,6,orange);
      note(40,30,'采样');note(252,30,'使用');note(146,43,'100 μs');
      note(40,85,'0');note(252,85,i?'1 mm':'0.36°',orange);
    } else if(id==='course-1-2'){
      svg.setAttribute('aria-label',i?'删除 500 微秒处的点后，第二段间隔增加到 500 微秒。':'四个时刻，三个间隔均为 250 微秒。');
      const points=i?[0,1,3]:[0,1,2,3];
      if(i)draw('circle',{cx:186,cy:55,r:9,fill:'none',stroke:orange,'stroke-dasharray':'2 3'});
      points.forEach((n,k)=>{
        const a=26+n*80,b=26+points[k-1]*80;
        if(k){
          const duration=(n-points[k-1])*250,color=duration===250?teal:orange;
          bar(b+6,a-6,55,color);note((a+b)/2,34,duration+' μs',color);
        }
        dot(a,55,5,teal);note(a,80,n*250);
      });
      note(146,107,'采样时刻 · μs');
    } else {
      const rate=i?1200:1024;
      svg.setAttribute('aria-label',rate+' Hz 采样，80 与 944 Hz 的余弦在前 17 个采样点'+(i?'出现分离':'重合'));
      bar(10,282,49,'#a5c4bc');
      for(let k=0;k<17;k++){
        const y=f=>49-34*Math.cos(2*Math.PI*k*f/rate);
        const x=10+17*k;
        dot(x,y(80),4.3,teal);dot(x,y(944),2.5,orange);
      }
      dot(61,103,4.3,teal);note(94,108,'80 Hz');dot(161,103,3.3,orange);note(201,108,'944 Hz');
    }
    host.replaceChildren(svg);
  }

  /** 初始示例完整展示。切换只更新同一处读数，键盘焦点、章节书签与下方推演相互独立。 */
  function compare(demo,example,short,base,contrast,id) {
    const [name,first,next,other] = contrast;
    const bar = el('div','rr-conditions');
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label',name);
    const buttons = [first,next].map((s,i)=>{
      const b = el('button','rr-condition',s);
      b.onclick = ()=>change(i);
      return b;
    });
    function change(i) {
      if (buttons[i].getAttribute('aria-pressed')==='true') return;
      const text = i ? other : base;
      sampleText(short,text);
      conditionGraph(demo.querySelector('.rw-opening'),id,i);
      demo.dataset.readout = name+' · '+buttons[i].textContent+'。'+text;
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    }
    bar.append(...buttons);
    example.prepend(bar);
    short.setAttribute('role','status');
    change(0);
  }

  /** 首屏直接回答“它能干什么”。示意图与简例一起出现，往下读自然进入完整案例。
   * 不增加独立章节，已经保存的章节序号、锚点与回读入口都能沿用。 */
  function startLesson(article, section, copy) {
    const pair = primers[article.id];
    const lead = el('div','rr-primer'), demo = el('div','rr-example');
    const chart = chartIds.includes(article.id);
    if (chart || (section.id === 'scene' && article.id.startsWith('course-') && window.RiverSketch)) {
      const sketch = el('div',chart ? 'rw-opening rr-live' : 'rw-opening');
      if (!chart) window.RiverSketch.mount(sketch,article.id.slice(7));
      if (chart || sketch.childElementCount) demo.append(sketch);
    }
    if (!pair) {
      if (demo.childElementCount) copy.prepend(demo);
      return;
    }
    const example = el('div','rr-sample');
    const python = /\bnp\./.test(pair.join(' ')) ? 'import numpy as np' :
      /\bsignal\.lfilter/.test(pair.join(' ')) ? 'from scipy import signal' : '';
    if (python) example.append(el('code','rr-import',python));
    const short = el('p','rr-illustration');
    example.append(short);
    demo.append(example);
    const definition = el('p','rr-definition');
    // 行内仅强调函数名称，输入、输出与实际场景仍使用正常正文，不堆叠代码卡片。
    sampleText(definition,pair[0]);
    const contrast = contrasts[article.id];
    if (contrast) compare(demo,example,short,pair[1],contrast,article.id);
    else sampleText(short,pair[1]);
    lead.append(definition,demo);
    const scene = el('div','rr-scene-label','读一个案例');
    copy.prepend(lead,scene);
  }

  /** 手机窄行优先按词折行，例如把「提交」保留在一行。数值与单位也留在一起。
   * 不修改可复制的原文，不处理代码和图内坐标。 */
  function typeset(title, body) {
    // 标题只保护常用术语，其余交给浏览器平衡断行，移动端首屏无需加载中文词典。
    const terms = /(数据年龄|与角度误差|返回值|缓冲区|队列容量|提交、|超时|优先级反转|优先级继承|依赖注入|传感器|跨平台|采样间隔|数字滤波|截止时间|响应时间|时间戳|BiSS-C|偏移校正|位置帧|提交条件|拒收顺序)/g;
    for (const heading of [title,...body.querySelectorAll('h2')]) {
      const parts = heading.textContent.split(terms);
      if (parts.length > 1) heading.replaceChildren(...parts.map((s,i) => i%2 ? el('span','rr-word',s) : s));
    }
    const unit = /([0-9][\d.,]* (?:μs|µs|ms|kHz|Hz|℃|KiB|MiB|lx|微秒|毫秒))/g;
    const walker = document.createTreeWalker(body,NodeFilter.SHOW_TEXT);
    const toSet = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!/\d /.test(node.data)) continue;
      if (!node.parentElement.closest('p,li,figcaption,td,th') || node.parentElement.closest('pre,code,svg')) continue;
      const parts = node.data.split(unit);
      if (parts.length > 1) toSet.push([node,parts]);
    }
    for (const [node,parts] of toSet) node.replaceWith(...parts.map((s,i) => i%2 ? el('span','rr-word',s) : s));
  }

  /** 为可复跑的片段增加复制入口。文件协议、内网和无剪贴板权限都允许手工复制。 */
  function codeTools(section) {
    section.querySelectorAll('pre').forEach(pre => {
      pre.tabIndex = 0;
      const wrap = el('div','rr-snippet'), copy = el('button','rr-copy','复制代码');
      const tools = el('div','rr-code-tools');
      pre.before(wrap);
      tools.append(copy);
      wrap.append(tools, pre);
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(pre.textContent);
          copy.textContent = '已复制';
        } catch {
          const range = document.createRange(), selection = getSelection();
          range.selectNodeContents(pre);
          selection.removeAllRanges();
          selection.addRange(range);
          copy.textContent = '已选中，请手动复制';
        }
        setTimeout(() => {copy.textContent = '复制代码'}, 2400);
      };
    });
    section.querySelectorAll('table').forEach(table => {
      if (table.closest('.rr-scroll')) return;
      const viewport = el('div','rr-scroll');
      table.before(viewport);
      viewport.append(table);
    });
    section.querySelectorAll('.rr-scroll').forEach(n => {
      n.tabIndex = 0;
      n.setAttribute('role','region');
      n.setAttribute('aria-label','图表，可左右滚动');
    });
  }

  /** 每个选项都有不同的反例或判断依据。作答只改变本页 UI，不写学习证据。 */
  function selfCheck(quiz, article) {
    const box = fold('rr-quiz','换个条件，试着判断');
    const body = el('div','rr-check'), choices = el('div','rr-choices');
    const feedback = status('rr-feedback'), retry = el('button','rr-retry','再试一次');
    const review = article.sections.find(s => s.id === quiz.back);
    const actions = el('div','rr-recovery');
    actions.hidden = true;
    choices.setAttribute('role','group');
    choices.setAttribute('aria-label',quiz.prompt);
    const buttons = quiz.choices.map((choice,i) => {
      const b = el('button','rr-choice');
      b.append(el('span','rr-option',String.fromCharCode(65 + i)), el('span','',choice));
      b.onclick = () => {
        const hit = i === quiz.correct;
        buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn === b)));
        feedback.dataset.right = String(hit);
        feedback.replaceChildren(el('strong','',hit ? '判断正确。' : '再核对一步。'),
          document.createTextNode(quiz.feedback[i]));
        actions.hidden = hit;
      };
      b.setAttribute('aria-pressed','false');
      return b;
    });
    retry.onclick = () => {
      actions.hidden = true;
      feedback.replaceChildren();
      buttons.forEach(b => b.setAttribute('aria-pressed','false'));
      buttons[0].focus();
    };
    choices.append(...buttons);
    actions.append(retry);
    if (review) actions.append(link('rr-revisit','回读 · ' + (review.title || '开场'),
      '#read-' + article.id + '--' + review.id));
    const explain = el('details','rr-reasoning');
    explain.append(el('summary','','查看推导'),el('p','',quiz.feedback[quiz.correct]));
    body.append(el('p','rr-prompt',quiz.prompt), choices, feedback, actions, explain);
    box.append(body);
    return box;
  }

  /** 原实验只在读者展开后初始化。再次展开时复用原 DOM，保留参数与预设。 */
  function experiment(article) {
    if (article.mountLab) return host => article.mountLab(host);
    const {id} = article;
    if (['async','contract','bridge','inject'].includes(id) && window.RiverBridgeLab)
      return host => RiverBridgeLab.mount(host,true,id);
    if (id === 'capacity' && window.RiverQueueLab) return host => RiverQueueLab.mount(host);
    if (id === 'priority' && window.RiverPriorityLab) return host => RiverPriorityLab.mount(host);
    return null;
  }
  function extras(article, options) {
    const wrap = el('div','rr-extras'), mount = experiment(article);
    const href = options.labHref || article.lab;
    const course = article.id.startsWith('course-');
    const timing = article.labMins ? ' · 约 ' + article.labMins + ' 分钟' : '';
    if (mount) {
      const box = fold('rr-lab','动手实验' + timing), host = el('div','rr-model');
      box.append(host);
      box.ontoggle = () => {
        if (box.open && !host.children.length) mount(host);
      };
      if (href) box.append(link('rr-lab-link','查看原实验与案例 →',href));
      wrap.append(box);
    } else if (href) {
      const title = article.labLabel || (course ? '完整日课' : '查看组合案例');
      wrap.append(link('rr-lab-link rr-direct',title + timing + ' →',href));
    }
    if (article.quiz) wrap.append(selfCheck(article.quiz, article));
    if (article.sources?.length) {
      const refs = fold('rr-refs','资料与出处');
      for (const [label,url] of article.sources) {
        const a = link('rr-source',label + ' ↗',url);
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        refs.append(a);
      }
      wrap.append(refs);
    }
    // 已有知识点和旧组合使用同一条反馈，新增文章用自己的稳定路由。
    // 只在显式打开反馈栏时查询，避免在长文首次渲染时操作编辑器。
    const study = window.RiverStudy;
    if (study?.bar) {
      const url = course ? study.home + '#' + article.id :
        article.method ? RiverMethodPath.url(article.method) :
          '/mcu-software-lab/' + (article.id === 'priority' ? '#cs-priority' : '#read-' + article.id);
      const box = fold('rr-notes','学习记录与疑问');
      box.ontoggle = () => {
        if (!box.open) return;
        const bar = box.querySelector('.rv-study');
        if (bar) bar.refresh?.();
        else box.append(study.bar({url,title:article.title},{list:true}));
      };
      wrap.append(box);
    }
    return wrap;
  }

  /** 收尾和继续阅读分别由读者触发。已读不会触发课程勾选或自动续播。 */
  function ending(article, options, state) {
    const part = el('div','rr-end'), row = el('div','rr-end-actions');
    const finish = el('button','rr-finish','已读，今天到这里');
    const pin = el('button','rr-pin','设为今日阅读');
    const note = status('rr-confirmation');
    row.append(finish,pin);
    const read = () => {
      finish.hidden = pin.hidden = true;
      note.textContent = state.local() ? '已读。今天就到这里，随时可以回来重读。' :
        '这篇读完了。当前浏览器无法保存，关闭页面后记录可能丢失。';
    };
    finish.onclick = () => {
      state.finish(article);
      read();
      note.tabIndex = -1;
      note.focus({preventScroll:true});
    };
    pin.hidden = state.isDaily(article.id);
    pin.onclick = () => {
      state.choose(article.id);
      pin.hidden = true;
      note.textContent = '已设为今日阅读。';
    };
    if (state.record(article.id).status === 'read') {
      finish.hidden = pin.hidden = true;
      note.textContent = '这篇已经读过，可随时回来查阅。';
    }
    part.append(row,note,extras(article,options));
    const next = options.nextHref || (article.next && (article.next.startsWith('#') ? article.next : '#read-' + article.next));
    const nextTitle = article.nextTitle || options.nextTitle || window.RiverReadingIndex?.get(article.next)?.title ||
      window.RiverLessonReading?.get(article.next)?.title || (article.next === '#proof-rta' && '最坏响应时间推演');
    if (next && nextTitle) {
      const nav = el('div','rr-next');
      nav.append(el('span','','接着读'),link('',nextTitle + ' →', next));
      if (article.reason) nav.append(el('p','',article.reason));
      part.append(nav);
    }
    part.append(link('rr-leave','← ' + (options.backLabel || '返回目录'),options.backHref || '#home'));
    return part;
  }

  /** 离开文章时释放滚动、键盘与生命周期监听；不动站点其他区域的事件。 */
  function close() {
    if (!active) return;
    active.stop();
    active = null;
  }

  /** 只允许主动选中的教材原文进入追问。选区必须完整位于同一正文小节，
   * 跨到学习记录、输入框或弹窗时一律不采集。点按钮会先收起选区，因此在按下时取值。 */
  function selectedText(body) {
    const selected = window.getSelection();
    if (!selected?.rangeCount || selected.isCollapsed) return null;
    const range = selected.getRangeAt(0);
    const parent = range.commonAncestorContainer;
    const target = parent.nodeType === Node.ELEMENT_NODE ? parent : parent.parentElement;
    const part = target?.closest('.rr-section');
    if (!part || !body.contains(part) || target.closest('input,textarea,[contenteditable],.rv-study')) return null;
    // 输入框可能夹在两个选取的段落之间，排除编辑内容但不排除图表上的公开读数。
    if ([...part.querySelectorAll('input,textarea,[contenteditable],.rv-study')].some(n=>range.intersectsNode(n))) return null;
    const text = range.toString().trim().slice(0,360);
    return text ? {text,part,target} : null;
  }

  /** 从读者明确指示的原文、刚操作过的演示或阅读位置中只选其一。
   * 仅提取本站公开的讲解与演示数值，不查询学习记录、文件或本地存储。 */
  function askLesson(article, body, chapter, touched, chosen, rail) {
    const visible = n => {
      if (!n || !n.isConnected) return false;
      const b = n.getBoundingClientRect();
      return b.height > 0 && b.bottom > rail.offsetHeight + 12 && b.top < innerHeight - 12;
    };
    const quiz = body.parentElement.querySelector('.rr-quiz[open] .rr-check');
    if (!chosen && visible(quiz) && (!visible(chapter?.block) || touched === quiz)) {
      // 本地组件可对照选项给出推理，复制文本只含公开题干。
      const selected = [...quiz.querySelectorAll('.rr-choice')].findIndex(b=>b.getAttribute('aria-pressed')==='true');
      window.RiverAsk.open({title:article.title,section:'自测',context:article.quiz.prompt,quiz:{...article.quiz,selected}});
      return;
    }
    const recent = visible(touched) && touched.matches('[data-readout]') ? touched : null;
    const part = chosen?.part || recent?.closest('.rr-section') || chapter?.block;
    const id = part?.dataset.section;
    const title = article.sections.find(s=>s.id === id)?.title || '概念与案例';
    const current = part?.querySelector('[data-readout]');
    const box = chosen ? chosen.target.closest('[data-readout]') : recent || (visible(current) ? current : null);
    const pair = primers[article.id], hints = [];
    let context = chosen?.target.closest('p,li,figcaption')?.textContent ||
      part?.querySelector('.rr-prose p')?.textContent || article.summary || '';
    if (box?.matches('.rr-example')) {
      context = [pair[0],box.dataset.readout].join('\n');
      const [name,first,next,other] = contrasts[article.id];
      hints.push({question:name+'变了，结果会怎样？',answer:[first+' · '+pair[1],next+' · '+other].join('\n')});
    } else if (box?.matches('.rw-frame')) {
      const lesson = window.RiverWorkshops?.[article.id];
      context = [box.dataset.readout,lesson?.intro].filter(Boolean).join('\n');
      const result = box.querySelector('.rw-why')?.textContent;
      if (result) hints.push({question:'当前结果怎么算出来？',answer:[box.dataset.readout,result].join('\n')});
      if (lesson?.insight) hints.push({question:'这组对照能说明什么？',answer:lesson.insight});
    } else if (box?.matches('.travel')) {
      context = box.dataset.readout;
      const answer = [box.querySelector('.tr-expression')?.textContent,box.querySelector('.tr-verdict')?.textContent].filter(Boolean).join('\n');
      if (answer) hints.push({question:'当前更新周期能满足误差要求吗？',answer});
    } else if (chosen && !chosen.target.closest('p,li,figcaption')) {
      // 例如单独选中一行代码，此时不把场景第一段冒充代码上下文。
      context = '';
    }
    if (pair) hints.push({question:'这个概念怎么用？',answer:box?.matches('.rr-example') ? context : pair.join('\n')});
    window.RiverAsk.open({title:article.title,section:title,context,selection:chosen?.text || '',hints});
  }

  /** host 是可见的文档流容器。section 仅表示用户指定的小节，缺省则查询原文锚点。
   * 按内容 ID 而非像素定位，切换小节时只移动焦点和视口。 */
  function render(host, article, options = {}) {
    if (active?.host === host && active.article === article.id && host.contains(active.root)) {
      active.jump(options.section, false);
      return;
    }
    close();
    const state = window.RiverReading, previous = state.record(article.id);
    state.open(article);
    // 站内书签按小节定位。禁用本文的像素回滚，防止跨页返回时浏览器
    // 在标题定位后又把滚动位置改成旧设备宽度下的像素值。
    const previousScroll = history.scrollRestoration;
    if (previousScroll) history.scrollRestoration = 'manual';
    const controller = new AbortController(), signal = controller.signal;
    const root = el('article','rr-reader'), rail = el('div','rr-rail');
    root.dataset.articleId = article.id;
    root.setAttribute('aria-labelledby','rr-title');
    const back = link('rr-back','← ' + (options.topLabel || options.backLabel || '返回目录'),
      options.topHref || options.backHref || '#home');
    const menu = el('details','rr-menu'), summary = el('summary','','本文目录');
    const toc = el('nav','rr-toc'), progress = el('div','rr-position');
    toc.setAttribute('aria-label','本文目录');
    progress.setAttribute('aria-hidden','true');
    menu.append(summary,toc);
    rail.append(back);
    if(window.RiverAsk){
      const ask=el('button','rr-ask','问 GPT');
      let selection = null, touched = null;
      ask.title = '可先选中一段原文，再点这里追问';
      ask.addEventListener('pointerdown',()=>{selection = selectedText(body)});
      ask.addEventListener('pointercancel',()=>{selection = null});
      const remember = event => {
        if (rail.contains(event.target)) return;
        selection = null;
        touched = event.target.closest('.rr-example,.rw-frame,.travel,.rr-check');
      };
      for (const action of ['click','input','change','keydown']) root.addEventListener(action,remember,{signal});
      ask.onclick=()=>{
        menu.open=false;
        askLesson(article,body,here,touched,selection || selectedText(body),rail);
        selection = null;
      };
      rail.append(ask);
    }
    rail.append(menu,progress);
    const head = el('div','rr-heading'), title = el('h1','',article.title);
    title.id = 'rr-title';
    title.tabIndex = -1;
    const line = el('div','rr-meta');
    line.append(el('span','rr-topic',article.topic));
    if (article.mins) line.append(el('span','','阅读约 ' + article.mins + ' 分钟'));
    const notice = status('rr-notice');
    head.append(line,title,notice);
    const body = el('div','rr-body');
    const chapters = article.sections.map((section,i) => {
      const block = el('section','rr-section');
      block.dataset.section = section.id;
      block.id = 'rr-part-' + section.id;
      const a = link('rr-index-link',section.title || '概念与案例','#read-' + article.id + '--' + section.id);
      a.dataset.number = String(i + 1).padStart(2,'0');
      toc.append(a);
      const heading = section.title ? el('h2','',section.title) : null;
      if (heading) {
        heading.tabIndex = -1;
        block.append(heading);
      }
      const copy = el('div','rr-prose');
      // 仅作者静态正文含原始 HTML。标题、状态和所有用户输入均不经此入口。
      copy.innerHTML = section.html;
      if(i===0) startLesson(article,section,copy);
      if(section.id==='workshop')window.RiverWorkshop.build(copy.querySelector('.rw-content'),article.id);
      if(section.id==='travel')window.RiverTravel?.mount(copy);
      codeTools(copy);
      block.append(copy);
      body.append(block);
      return {id:section.id,block,a,heading};
    });
    typeset(title,body);
    root.append(rail, head, body, ending(article,options,state));
    host.replaceChildren(root);
    const first = chapters[0];
    let here, frame = 0, restoredY = null, width = root.clientWidth, resized = 0;
    function select(chapter) {
      if (!chapter || here === chapter) return;
      here?.a.removeAttribute('aria-current');
      here = chapter;
      here.a.setAttribute('aria-current','location');
      state.save(article,here.id);
    }
    function measure() {
      frame = 0;
      const height = rail.offsetHeight, rect = body.getBoundingClientRect();
      const top = root.getBoundingClientRect().top;
      const fraction = -top / Math.max(1,rect.bottom - top - innerHeight);
      progress.style.transform = 'scaleX(' + Math.min(1,Math.max(0,fraction)) + ')';
      if (restoredY === scrollY || !root.offsetWidth) return;
      restoredY = null;
      let index = 0;
      for (let i = 1; i < chapters.length; i++) {
        if (chapters[i].block.getBoundingClientRect().top > height + 48) break;
        index = i;
      }
      select(chapters[index]);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    // 目标出现在最后一屏时可能没有足够滚动余量。首次定位保护目标，
    // 待用户继续滚动才按实际章节更新，避免较短文章总是恢复到上一节。
    function jump(id, initial) {
      menu.open = false;
      const target = chapters.find(c => c.id === id);
      const chapter = target || first;
      const full = !id || !target || (chapter === first && (initial || !chapter.heading));
      const anchor = full ? title : chapter.heading || chapter.block;
      select(chapter);
      if (id && !target) notice.textContent = '原小节已调整，已回到文章开头。';
      else if (!state.local()) notice.textContent = '当前浏览器无法保存阅读位置。';
      else notice.textContent = '';
      if (!anchor.hasAttribute('tabindex')) anchor.tabIndex = -1;
      anchor.focus({preventScroll:true});
      const position = () => {
        const offset = full ? 0 : rail.offsetHeight + 20;
        const top = (full ? root : chapter.block).getBoundingClientRect().top;
        window.scrollTo({top:scrollY + top - offset,behavior:'instant'});
        restoredY = scrollY;
        schedule();
      };
      position();
      requestAnimationFrame(() => {
        if (signal.aborted || restoredY !== scrollY || here !== chapter) return;
        position();
      });
    }
    function durable() {
      if (root.offsetWidth && location.hash.split('--')[0] === '#read-' + article.id) {
        cancelAnimationFrame(frame);
        measure();
      }
    }
    active = {host, article:article.id,root,jump,stop() {
      durable();
      controller.abort();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(resized);
      if (previousScroll) history.scrollRestoration = previousScroll;
    }};
    window.addEventListener('scroll',schedule,{passive:true,signal});
    window.addEventListener('pagehide',durable,{signal});
    document.addEventListener('visibilitychange',durable,{signal});
    window.addEventListener('resize',() => {
      if (width === root.clientWidth || !root.clientWidth) return;
      width = root.clientWidth;
      if (!here || !root.offsetWidth || root.querySelector('.rr-end').getBoundingClientRect().top < innerHeight) return;
      cancelAnimationFrame(resized);
      const target = here;
      resized = requestAnimationFrame(() => jump(target.id,true));
    },{signal});
    document.addEventListener('pointerdown',e => {
      if (!menu.contains(e.target)) menu.open = false;
    },{signal});
    document.addEventListener('keydown',e => {
      if (e.key !== 'Escape' || !menu.open) return;
      menu.open = false;
      summary.focus();
    },{signal});
    root.addEventListener('click',e => {
      const a = e.target.closest('.rr-index-link,.rr-revisit');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      menu.open = false;
      if (a.classList.contains('rr-revisit')) {
        const match = chapters.find(c => c.id === article.quiz.back);
        if (match && !match.block.querySelector('.rr-return')) {
          const again = el('button','rr-return','回到自测 →');
          match.block.append(again);
          again.onclick = () => {
            again.remove();
            const box = root.querySelector('.rr-quiz');
            box.open = true;
            box.scrollIntoView({block:'start'});
            box.querySelector('.rr-choice').focus({preventScroll:true});
          };
        }
      }
      if (a.hash === location.hash) {
        e.preventDefault();
        jump(a.hash.split('--')[1],false);
      }
    },{signal});
    jump(options.section || (previous.status === 'reading' ? previous.section : ''),!options.section);
  }
  // 旧站已在 RiverReader 下提供代码实验。只补充文章接口，保留原有绘图与验证函数。
  Object.assign(window.RiverReader ||= {}, {render,close,intro:id=>primers[id]?.[0]});
})();
