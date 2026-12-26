/* 设计模式。沿用照片工具的同一批操作，固定一条输入，分别运行原方案和边界变体。
 * 每个 draw 只读取当前步骤，所有队列、缓存和订阅名单都重新构造。重复切换不累积状态。
 * 代码段为可独立运行的补充实验，原课的实现和参考资料仍可对读。 */
Object.assign(window.RiverWorkshops ||= {}, {
  'method-201': {
    title:'先决定能丢掉什么，再选缩放比例',
    intro:'同一张 4000 × 3000 像素的照片里，人物的头接近上边沿。校样要看得见头顶，封面要铺满画框。固定框宽 1600 像素，只改框高，两种用途都保持照片比例并居中。试把横向长框换成接近方形的框，看看人物最容易从哪边被裁掉。',
    axis:'画框高度', unit:'像素', steps:[900,1200,1500], initial:0,
    draw(h) {
      const kw = 1600 / 4000, kh = h / 3000;
      const fit = Math.min(kw, kh), fill = Math.max(kw, kh);
      const size = k => [Math.round(4000 * k), Math.round(3000 * k)];
      const [fw, fh] = size(fit), [cw, ch] = size(fill);
      const margin = Math.max(1600 - fw, h - fh) / 2;
      const crop = Math.max(cw - 1600, ch - h) / 2;
      const edge = cw > 1600 ? '左右' : '上下';
      return {
        label:'封面居中裁切', value:crop ? `${edge}各 ${crop} 像素` : '无需裁切',
        kind:'flow', lines:[['目标框', `1600 × ${h}`], ['校样缩放', `${fw} × ${fh}`], ['封面缩放', `${cw} × ${ch}`]],
        math:`贴宽要缩到 1600 ÷ 4000 = ${kw}，贴高要缩到 ${h} ÷ 3000 = ${kh}。校样取较小的 ${fit}，封面取较大的 ${fill}。`,
        explain:crop
          ? `校样的两条边都不能超框，${edge === '左右' ? '上下' : '左右'}各留 ${margin} 像素。封面要求两条边都盖住画框，缩放后${edge}一共多出 ${crop * 2} 像素。${edge === '上下' ? '若头顶距原图上沿 100 像素，缩放后只剩 40 像素，居中裁切会切到头部。' : '现在头顶能保留，两侧的内容却可能丢失。'}`
          : '框和照片都是 4 比 3。两条策略算出相同的尺寸，即使用反了也能通过这个用例。再试一次宽框和窄框。'
      };
    },
    insight:'把“选比例”和“裁哪里”分成两个决定。要保留头顶，可以沿用铺满策略，把裁切起点从居中改成贴上沿。换成传感器滤波也有两条独立的轴，选什么算法、窗口没装满时是否发布结果。固定启动规则，才有条件比较算法开始工作后的抑噪效果。',
    lang:'Python 3',
    code:`# 只改裁切锚点，观察原图中同一个点是否可见
tip = 100 * 0.4
for top in (150, 0):
    row = tip - top
    print(top, row, 0 <= row < 900)  # 先不可见，后可见`,
    quiz:{
      prompt:'一张 3000 × 4000 的竖照要铺满 1200 × 1200 的封面。保持比例、居中裁切，应交给裁切器怎样的图？',
      choices:['900 × 1200，左右各留 150','1200 × 1600，上下各去 200','1200 × 1200，宽高分开缩放'],correct:1,
      feedback:['宽度还差 300 像素，校样可以这样排，铺满封面做不到。','贴宽比例为 0.4，贴高比例为 0.3。选 0.4 后图高 1600，多出的 400 行由上下平分。','宽缩到 0.4、高缩到 0.3，画面会被压扁。保持比例要求两个方向共用一个系数。'],back:'workshop'
    }
  },
  // 压缩流结束语义见 https://docs.python.org/zh-cn/3/library/bz2.html#bz2.BZ2Compressor.flush
  'method-202': {
    title:'三次导出，究竟要准备几份压缩状态？',
    intro:'压缩器会记住前面送进去的字节。假设它占用一个工作槽，写完尾部才归还。用毫秒表示时间，任务 A 从 0 到 4，B 从 1 到 5，C 从 4 到 7。同一刻先归还再申请，无空槽就明确拒绝，不排队。工厂可以复用工作槽，能直接复用槽里上次的压缩器吗？',
    axis:'可用工作槽', unit:'个', steps:[1,2,3], initial:1,
    draw(count) {
      const slots = Array(count).fill(0);
      const lines = [];
      let made = 0, peak = 0;
      for (const [job,start,end] of [['A',0,4],['B',1,5],['C',4,7]]) {
        const i = slots.findIndex(until => until <= start);
        if (i >= 0) {
          slots[i] = end;
          made++;
          peak = Math.max(peak, slots.filter(until => until > start).length);
        }
        lines.push([`${start} ms · ${job}`, i < 0 ? '无空槽' : `槽 ${i + 1} · 新建`]);
      }
      return {
        label:'成功受理', value:`${made} / 3 份`, kind:'flow', lines,
        math:`同时最多占 ${peak} 个槽。总共新建 ${made} 次压缩器，拒绝 3 − ${made} = ${3 - made} 次。4 毫秒时 A 已归还第一个槽，C 可以接手。`,
        explain:count === 1
          ? '第 1 毫秒 A 的流还没写完，B 借用它会把两个文件混在一起。必须报告资源不足，或另行约定排队和超时。'
          : `第 1 毫秒 A 和 B 各持一份状态。C 虽拿到 A 用过的槽，仍需全新的压缩流。${count === 3 ? '第三个槽始终空闲，增加容量没有提高本批受理数。' : '两个槽足够，但只构造两个流会让第三份导出写到已结束的流上。'}`
      };
    },
    insight:'把格式表里的值换成构造函数，每次申请返回一份独立状态。向两条流交错写入不同字节，再分别解压，比只测一次顺序导出更能发现状态共享。移到多通道采样时，让一路输入脉冲、另一路保持零，若后者也有响应，先查两路是否共用了历史样本。',
    lang:'Python 3',
    code:`import bz2
a, b = bz2.BZ2Compressor(), bz2.BZ2Compressor()
left = a.compress(b"A")
right = b.compress(b"B")
left += a.compress(b"1") + a.flush()
right += b.compress(b"2") + b.flush()
assert bz2.decompress(left) == b"A1"
assert bz2.decompress(right) == b"B2"
print("两份数据均可单独还原")`,
    quiz:{
      prompt:'若 A 要到第 6 毫秒才写完尾部，B、C 时间不变，也不允许排队。要让三份都成功，需要几份可同时使用的状态？',
      choices:['一份，三者格式相同','两份，A 在第 4 毫秒已送完正文','三份，第 4 毫秒仍有两份未归还'],correct:2,
      feedback:['相同格式只能共享创建方式。三条流已经接收的字节各不相同。','写完正文后还有尾部要输出，提前归还可能覆盖仍在使用的状态。','第 4 毫秒 C 到达时，A 到第 6 毫秒才释放，B 到第 5 毫秒才释放。峰值由重叠区间决定。'],back:'workshop'
    }
  },
  'method-203': {
    title:'取消后复用任务号，旧回调又能通过了',
    intro:'编号 7 的导出被取消，启动时记录的批次为 1。新导出属于批次 2，可能分到编号 8，也可能重新拿到 7。每条完成消息都带着启动时保存的“编号 / 批次”。分别让旧消息、新消息和重复消息抵达，比较只看编号与同时核对批次的结果。',
    axis:'消息抵达时', unit:'', steps:['已换号','复用编号','本轮完成','重复完成'], initial:1,
    draw(mode) {
      const current = mode === '已换号' ? 8 : 7;
      const sender = ['已换号','复用编号'].includes(mode) ? 1 : 2;
      const running = mode !== '重复完成';
      const byId = running && current === 7;
      const accept = byId && sender === 2;
      const phase = running ? '运行' : '已完成';
      return {
        label:'本次完成通知',value:accept ? '提交一次' : '忽略',
        kind:'flow', lines:[['当前任务', `${current} / 2 · ${phase}`],['收到完成', `7 / ${sender}`],['只验号和阶段',byId ? '提交' : '忽略'],['加验批次', accept ? '提交' : '忽略']],
        math:`编号${current === 7 ? '相同' : '不同'}，批次${sender === 2 ? '相同' : '不同'}，阶段${running ? '允许' : '禁止'}提交。三个条件都成立才更新结果，任务从“${phase}”变为“${accept ? '已完成' : phase}”。`,
        explain:{
          '已换号':'7 和 8 不同，旧代码碰巧挡住了迟到消息。要证明取消可靠，还要安排编号被立即复用的场景。',
          '复用编号':'旧消息撞上了同号且正在运行的新任务。此时若回调再去查“当前批次”，读到的恰好是 2，旧消息会被误认成新的。批次应随启动请求保存。',
          '本轮完成':'新消息满足全部条件。提交时一并切到已完成，后续相同通知就不会再次写文件。',
          '重复完成':'两次通知的身份完全一致。第二次要靠阶段挡住，否则同一批文件会重复提交。'
        }[mode]
      };
    },
    insight:'以上按事件逐条处理。若两个回调能同时检查“正在运行”，就可能双双通过。可将完成事件送到同一处理队列，让状态转换只有一个执行者。若外设中断只提供通道号，没有旧批次可查，就要在重用前确认旧操作已停止，并处理掉残留完成标志。',
    lang:'Python 3',
    code:`# 只有事件循环修改任务。用启动时封存的二元组匹配消息。
active, phase = (7, 2), "运行"
for event in [(7, 1), (7, 2), (7, 2)]:
    take = event == active and phase == "运行"
    if take:
        phase = "已完成"
    print(event, take, phase)  # 只有中间一次提交`,
    quiz:{
      prompt:'同一个通道的批次只占两位，依次是 0、1、2、3、0。第一次的完成消息能拖到第五次启动后，原来的三项检查还够吗？',
      choices:['不够，需限制旧消息寿命或扩大批次范围并核对复用间隔','够，当前任务处于运行阶段','够，只要回调读取最新批次'],correct:0,
      feedback:['第一次和第五次的批次都为 0。需要证明同一标记再次出现之前，旧通知已不可能到达。','运行阶段允许完成。旧通知的通道和批次此时也都匹配，会误提交。','从当前任务读取的批次永远与自己相符，丢失了通知来自哪一次启动的证据。'],back:'workshop'
    }
  },
  'method-204': {
    title:'通知到一半，订阅名单变了',
    intro:'进度更新按登记顺序发给弹窗、进度条。第一轮弹窗收到消息后立即修改名单，只改一次。比较两种约定，一种按下标依次访问当前名单，另一种先复制本轮名单。再发第二轮，判断哪些变化应该从下一轮生效。',
    axis:'弹窗的操作',unit:'',steps:['自己退出','移除进度条','加入日志'],initial:0,
    draw(action) {
      const run = snapshot => {
        const list = ['窗','条'], seen = [];
        const round = snapshot ? [...list] : list;
        for (let i = 0; i < round.length; i++) {
          seen.push(round[i]);
          if (round[i] === '窗') {
            if (action === '加入日志') list.push('志');
            else list.splice(action === '自己退出' ? 0 : 1, 1);
          }
        }
        return [seen, list.join(' → ')];
      };
      const [live,next] = run(false), [saved] = run(true);
      return {
        label:'首轮直接遍历', value:`${live.length} 次`, kind:'flow',
        lines:[['边读边改', live.join(' → ')],['先复制',saved.join(' → ')],['下一轮',next]],
        math:`窗代表弹窗，条代表进度条，志代表日志。首轮直接遍历调用 ${live.length} 次，复制名单后调用 ${saved.length} 次。下一轮两者都按更新后的名单执行。`,
        explain:{
          '自己退出':'删除下标 0 后，进度条从 1 前移到 0。循环接着找下标 1，已经越过末尾。复制一份名单能保住本轮进度通知。',
          '移除进度条':'进度条仍在复制的名单里，本轮还会收到通知。若注销必须立即生效，调用前还要核对订阅标记是否有效。',
          '加入日志':'直接遍历会走到刚加进来的日志项。如果新回调继续登记下一项，本轮就缺少固定终点。快照让新增订阅从第二轮才开始接收。'
        }[action]
      };
    },
    insight:'先写清注销承诺。若允许本轮继续调用，就把对象回收推迟到本轮结束。若承诺注销后不再启动回调，就给每次登记分配独立标记，调用前检查有效性。嵌入式回调表复制了函数地址和参数指针，参数所指的内存仍须保留到正在执行的回调结束。',
    lang:'Python 3',
    code:`# 快照决定顺序，有效标记决定本轮能否启动调用
active = {1: "弹窗", 2: "进度条"}
for token in tuple(active):
    if token not in active:
        continue
    print(active[token])  # 只出现弹窗
    if token == 1:
        del active[2]
        active[3] = "新进度条"
print(list(active.values()))  # 下一轮才有新进度条`,
    quiz:{
      prompt:'首轮快照记住了槽位 2。轮到它之前，旧进度条注销，新进度条复用了槽位 2。规定新订阅从下一轮开始，如何判定？',
      choices:['槽位还在就调用','快照保存槽位和登记代号，两者都相同才调用','把新进度条立即补进本轮'],correct:1,
      feedback:['位置没有变，订阅者已经变了。只检查槽位会让新进度条收到旧消息。','登记代号在复用时改变，旧记录无法命中新订阅。还应保证本轮内代号不重复。','新进度条尚未参与这次更新，补发会违反起始轮次约定。'],back:'workshop'
    }
  },
  'method-205': {
    title:'一个像素都没选，为什么右端点还落在图里？',
    intro:'取一张只有 13 列的测试图，从左到右编号 0 到 12。起点固定在第 10 号列，改变要取的列数。旧接口接收起点和列数，新接口接收起点和包含在内的最后一列。试试只校验右端点能否挡住所有错误。',
    axis:'选区宽度',unit:'列',steps:[0,1,3,4],initial:2,
    draw(n) {
      const start = 10, size = 13, left = size - start;
      const end = start + n - 1, ok = n > 0 && n <= left;
      const cols = Array.from({length:n},(_,i) => start + i).join('、');
      return {
        label:'适配器输出',value:ok ? `[10, ${end}]` : '拒绝',
        kind:'flow', lines:[['可用列','10、11、12'],['请求列',cols || '空'],['右端候选',String(end)],['提交',ok ? `${n} 列` : '不调用']],
        math:`从 10 起还剩 13 − 10 = 3 列。若直接套公式，右端点为 10 + ${n} − 1 = ${end}。合法宽度须在 1 到 3 之间。`,
        explain:n === 0
          ? '9 在图内，却排在起点之前。闭区间包含两个端点，不能用它直接表示空选区。先处理空请求，避免下游擅自交换起终点。'
          : !ok
            ? '13 是总列数，最后一列编号为 12。悄悄裁掉越界的一列会让调用者以为已经拿到四列，这个接口约定整笔拒绝。'
            : `反算列数为 ${end} − 10 + 1 = ${n}。${n === 1 ? '起点等于终点时恰好取一列，最容易查出多加一的错误。' : '右边恰好贴边，若把端点写成起点加宽度，就会越界。'}`
      };
    },
    insight:'在固定宽度的无符号整数上，先确认起点小于总长，再把请求长度与“总长减起点”比较，最后才相加求端点。这样起点接近类型上限时不会因加法回绕而通过检查。写寄存器时也先在宽类型里检验真实个数，最后才压缩成字段。',
    lang:'Python 3',
    code:`# 8 位加法模拟。真实列号为 0 到 254，起点 250 只剩 5 列。
for n in (0, 5, 6, 10):
    last8 = (250 + n - 1) % 256
    print(n, last8, last8 < 255, 1 <= n <= 255 - 250)
# 宽度 10 时，截短后的端点是 3，会骗过只看上界的检查。`,
    quiz:{
      prompt:'某计数器的 8 位字段明确定义为“传输字节数减一”，所有位型都有效。请求 256 字节时应怎么写？',
      choices:['先把 256 缩成 8 位，得到 0 就拒绝','直接写 0，约定代表 256 字节','先验证 1 到 256，再写 255'],correct:2,
      feedback:['合法长度包含 256。过早缩窄会把它和非法的零长度混淆。','按题意 0 只表示一个字节。不能引入与硬件约定相冲突的新编码。','255 解码为 256 个字节。再补测 0、1 和 257，确认不会把非法值折回合法区间。'],back:'workshop'
    }
  },
  'method-206': {
    title:'请求没变，渲染日志为什么少了两条？',
    intro:'按 A、B、A、C、A、B 的顺序打开六次预览，字母相同就表示内容和参数相同。缓存命中时直接返回旧结果，并把该键移到最近使用的一端。装满后先淘汰最久没用的键。假定单线程、开始时缓存为空。调节容量，比较包在缓存外和缓存里的两个计数器。',
    axis:'可缓存预览',unit:'张',steps:[0,1,2,3],initial:2,
    draw(capacity) {
      const requests = 'ABACAB', cache = [], misses = [], hits = [], removed = [];
      for (const [i,key] of [...requests].entries()) {
        const pos = cache.indexOf(key);
        if (pos < 0) misses.push(i + 1);
        else {
          hits.push(i + 1);
          cache.splice(pos,1);
        }
        if (capacity > 0) {
          cache.push(key);
          if (cache.length > capacity) removed.push(cache.shift());
        }
      }
      return {
        label:'命中次数',value:`${hits.length} / 6`,kind:'bar',axisUnit:'次',cap:6,
        lines:[['外层请求',6],['内层渲染',misses.length],['直接返回',hits.length]],
        math:`第 ${misses.join('、')} 次需要渲染。外层 6 次 − 内层 ${misses.length} 次 = 命中 ${hits.length} 次。${removed.length ? '依次淘汰 ' + removed.join('、') + '。' : '没有淘汰记录。'}`,
        explain:[
          '容量为零时不会保存结果，相当于关闭缓存。此时两层日志数相同，只能作为基准。',
          '相邻两次都在看不同的照片。每次刷新都挤掉了唯一的旧键，开着缓存也没有省下一次渲染。',
          '第三次访问 A 命中，B 成为最久没用的键。第四次装入 C 时淘汰 B，故第五次 A 命中，第六次 B 必须重算。',
          '三张不同的预览都能留下。首次打开各渲染一次，之后第 3、5、6 次直接返回。记录渲染耗时的日志看不到这三次请求。'
        ][capacity]
      };
    },
    insight:'同时记录请求数和实际计算数，才知道平均耗时的分母。若照片修改后仍用原文件名做键，命中更多还可能把旧图展示出来，应将内容版本纳入键。给总线读操作加重试时也可放两层计时，一层覆盖整次请求，一层记录每次尝试，差值里还包括退避等待和调度开销。',
    lang:'Python 3',
    code:`from functools import lru_cache
for size in range(4):
    render = lru_cache(size)(str.upper)
    for key in "ABACAB":
        render(key)
    info = render.cache_info()
    print(size, info.hits, info.misses)
# 容量 2 时应得到 2 次命中、4 次实际调用。`,
    quiz:{
      prompt:'缓存可放两项，初始为空，按 A、B、B、C、A 请求。内层渲染器执行几次？',
      choices:['4 次','3 次','5 次'],correct:0,
      feedback:['第三次 B 命中，C 到来时淘汰 A。最后请求 A 还要再算一次，总共四次。','三个不同的键只有在都能保留时才只算三次。插入 C 后 A 已离开缓存。','连续访问 B 时第二次可以直接返回。五次是外层请求数。'],back:'workshop'
    }
  },
  'method-207': {
    title:'只修第一条报错，下一次就能通过吗？',
    intro:'导出规则要求最长边不超过 8192 像素，总像素不超过 5000 万。桌面端先验边长，批处理先验总量，遇到第一条错误就停止。先选一张两项都超限的图，再只把长边缩到允许值，检查短路返回省掉了什么信息。',
    axis:'输入宽高',unit:'',steps:['9000×9000','8192×8192','8193×1000','8192×6103'],initial:0,
    draw(size) {
      const [w,h] = size.split('×').map(Number);
      const area = w * h, edge = Math.max(w,h);
      const limit = Math.floor(50000000 / w);
      const errors = [];
      if (edge > 8192) errors.push('单边超限');
      if (area > 50000000) errors.push('总量超限');
      return {
        label:'未通过的检查',value:`${errors.length} / 2 项`,kind:'flow',
        lines:[['先验边长',errors[0] || '放行'],['先验总量',errors[errors.length - 1] || '放行'],['汇总检查',errors.length === 2 ? '两项超限' : errors[0] || '放行']],
        math:`最长边 ${edge} 像素。${w} × ${h} = ${area} 像素。只考虑总量，宽 ${w} 时高最多取 50000000 ÷ ${w} 的整数部分，即 ${limit} 行。`,
        explain:errors.length === 2
          ? '两个入口都拒绝，用户收到的修复建议却不一样。把正方形改到 8192 × 8192 再看，单边问题消失了，总量仍然超限。'
          : !errors.length
            ? `再加一行会变成 ${w * (h + 1)} 像素，刚越过总量限制。把这两个相邻尺寸都存成回归用例。`
            : errors[0] === '单边超限'
              ? '面积很小，宽度仍然超过一列。总量检查通过不代表能放入行缓冲区，单边检查要保留。'
              : '边长刚好允许，面积仍超限。若要保持正方形，可取 7071 × 7071。增到 7072 的平方就会超过 5000 万。'
      };
    },
    insight:'先验证宽高是正整数。两项规则只读数据、彼此独立，可以合并反馈，再统一创建输出文件。解析报文就有先后约束，包头不齐时长度字段都读不到，必须先停止。对固定宽度的正整数，用高度与“像素上限整除宽度”比较，可避开中间乘积溢出。',
    lang:'Python 3',
    code:`def errors(w, h):
    if w <= 0 or h <= 0:
        return ["尺寸无效"]
    result = []
    if max(w, h) > 8192:
        result.append("单边")
    if h > 50_000_000 // w:
        result.append("总量")
    return result

for h in (6103, 6104, 8192):
    print(h, errors(8192, h))`,
    quiz:{
      prompt:'批量导出还要检查输出目录可写，并在成功时扣减额度。希望一次显示所有可判断的问题，又不因失败扣费，应该如何组织？',
      choices:['第一项通过就扣额度','先完成各项只读检查，有错误就返回汇总，再在成功提交时扣额度','先扣额度，出错后只提示用户重试'],correct:1,
      feedback:['后续的总量或目录检查仍可能失败，扣额度时机过早。','独立只读检查可以合并。实际写入仍可能失败，提交阶段要处理失败，并避免重试重复扣减。','重试可能再次扣减，用户连是否已收费都无法判断。'],back:'workshop'
    }
  },
  'method-208': {
    title:'两个文件都写了，压缩包还差哪 132 字节？',
    intro:'在内存里生成 ZIP 归档。清单 list.txt 只有 photo 五个字节，digest.txt 存 64 个字符的摘要。本例使用 Python 3.12 的默认存储方式，文件名都是英文，不压缩正文，也不加注释。切换取值时刻，再用一个新读取器打开当时复制出的字节。',
    axis:'取走快照',unit:'',steps:['写完清单','写完摘要','关闭归档'],initial:1,
    draw(step) {
      // 这里的长度仅对应给定的两个文件、可定位的内存流和默认归档选项。
      const first = 30 + 8 + 5, second = 30 + 10 + 64;
      const directory = 46 + 8 + 46 + 10 + 22;
      const closed = step === '关闭归档';
      const size = first + (step === '写完清单' ? 0 : second) + (closed ? directory : 0);
      return {
        label:'重新打开快照',value:closed ? '读到两项' : '打开失败',kind:'bar',axisUnit:'字节',cap:279,
        lines:[['两份正文',69],['当前快照',size],['完整归档',279]],
        math:step === '写完清单'
          ? '此时只有第一个文件。局部文件头 30 + 文件名 8 + 正文 5 = 43 字节。完整归档的两份正文合计 5 + 64 = 69 字节。'
          : `两个局部记录占 (30 + 8 + 5) + (30 + 10 + 64) = 147 字节。关闭时补写两个目录项和结束记录，共 (46 + 8) + (46 + 10) + 22 = 132 字节。当前快照为 ${size} 字节。`,
        explain:closed
          ? '读取器从尾部找到目录，目录再指向各文件。现在能按文件名读回正文。单看长度仍不够，验证时还应打开文件并核对内容。'
          : '局部记录已经在内存里，但读取器要找的归档目录还没写。此刻复制出的字节不会随原缓冲区增长。把取值动作移到正常退出 with 之后，再把结果交给调用者。'
      };
    },
    insight:'门面要给调用者一个明确的完成条件。若在 with 内写 return buf.getvalue()，返回值会先求出，随后才执行归档关闭，调用者拿到的仍是旧快照。移到异步发送时也要区分“已入队”和“已发完”，并说明调用者何时能改写源缓冲区。',
    lang:'Python 3',
    code:`from io import BytesIO
from zipfile import ZipFile, BadZipFile
from hashlib import sha256
buf, data = BytesIO(), b"photo"
with ZipFile(buf, "w") as z:
    z.writestr("list.txt", data)
    one = buf.getvalue()
    z.writestr("digest.txt", sha256(data).hexdigest())
    two = buf.getvalue()
for blob in (one, two, buf.getvalue()):
    try:
        with ZipFile(BytesIO(blob)) as z:
            assert z.read("list.txt") == data
            print(len(blob), z.namelist())
    except BadZipFile:
        print(len(blob), "无法打开")`,
    quiz:{
      prompt:'在 with 内先存 snapshot = buf.getvalue()，退出 with 后再 return snapshot。归档的两个文件都已写入。这样修复了吗？',
      choices:['修复了，函数退出晚于关闭','修复了，写完正文后目录可忽略','没有，取值仍然早于关闭'],correct:2,
      feedback:['决定内容的是取走快照的时刻。推迟交付不能改变已经取出的字节。','目录保存定位各文件所需的信息。这个读取器无法把缺目录的快照当成完整归档。','快照只有 147 字节。后补的 132 字节进入原缓冲区，退出后需再次取值。'],back:'workshop'
    }
  },
  'method-209': {
    title:'索引已更新两次，为什么还积着三条通知？',
    intro:'为索引和通知各建一条独立队列。两边都按顺序收到 A、A、B，第二个 A 是同一事件的重复投递。索引器已经全部处理完，通知器每次只取一条。假设每条都能处理成功，且本轮内记得已处理的事件编号。推进通知器，分清队列长度、取走的消息数和真正发出的通知数。',
    axis:'通知器已取',unit:'条',steps:[0,1,2,3],initial:2,
    draw(n) {
      const events = ['A','A','B'];
      const indexed = new Set(events), sent = new Set(events.slice(0,n)), pending = events.slice(n);
      return {
        label:'实际发出通知',value:`${sent.size} 次`,kind:'bar',axisUnit:'条',cap:3,
        lines:[['索引写入',indexed.size],['通知已取',n],['通知发出',sent.size],['等待处理',pending.length]],
        math:`通知积压 3 − ${n} = ${pending.length} 条。取走的 ${n} 条里有 ${n - sent.size} 条重复。${pending.length ? '仍在等待的是 ' + pending.join('、') + '。' : '两边的队列都已清空。'}`,
        explain:[
          '索引器处理完自己的三条消息，只写入两项。通知队列仍有三条，索引器的进度不能代替通知器的进度。',
          'A 已通知一次。队头还是 A，如果只取出就发送，下一步会重复通知。去重记录应按订阅者分别保存。',
          '取走第二个 A 后队列缩短，但没有产生第二次通知。积压下降两条，业务事件却只完成了一个。',
          '索引写了两项，通知发了两次。两个订阅者都完成 A 和 B。若共用一份已处理集合，先完成的索引器会让通知器把两件事都跳过。'
        ][n]
      };
    },
    insight:'模拟一次“通知已发出，确认却丢失”。若进程重启后忘了事件编号，再次投递就可能重复发送。可让接收方用稳定的事件编号识别重试。采样系统也要分别记录显示和存储进度，允许显示跳到最新值时，仍要独立统计存储端的缺口。',
    lang:'Python 3',
    code:`# 比较把编号记在全局和按订阅者记录的差别
for shared in (True, False):
    seen, actions = set(), []
    for reader in ("索引", "通知"):
        for event in "AAB":
            key = event if shared else (reader, event)
            if key not in seen:
                actions.append(reader + event)
                seen.add(key)
    print(actions)  # 共用时缺少两条通知`,
    quiz:{
      prompt:'同一张照片上午和下午各导出一次。上午的完成事件又被投递一次。两次导出都应通知，上午的重投应跳过。用什么作为通知去重依据？',
      choices:['每次导出分配独立事件号，重投沿用原号','照片文件名','每次投递的到达时间'],correct:0,
      feedback:['业务上是两次导出、三次投递。两个独立事件号可保留两次真实操作，并合并重投。','文件名相同会吞掉下午的合法通知。','重投可能在另一时刻到达，同一事件会再次发送。'],back:'workshop'
    }
  },
  // 稳定排序与多重键见 https://docs.python.org/zh-cn/3/howto/sorting.html#sort-stability-and-complex-sorts
  'method-210': {
    title:'排序写进公共流程，为什么清单还会变？',
    intro:'清单接收区分大小写的资源名，两次任务拿到同一批名字，顺序分别是 a、A、b 和 b、A、a。要求忽略大小写排列，相同小写名时再按原名排。每个名字单独一行，行间只放一个换行符。试试只固定流程、没有规定并列顺序时会发生什么。',
    axis:'公共排序规则',unit:'',steps:['保留顺序','只看小写','小写再原名'],initial:1,
    draw(rule) {
      const sort = names => {
        if (rule === '保留顺序') return names;
        // 仅比较示例的英文字母，按字符编码排序，不使用依赖系统语言的地区排序。
        const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
        return names.sort((a,b) => cmp(a.toLowerCase(),b.toLowerCase()) ||
          (rule === '小写再原名' ? cmp(a,b) : 0));
      };
      const first = sort(['a','A','b']), second = sort(['b','A','a']);
      const bytes = names => names.join('\n').split('').map(ch => ch.charCodeAt(0));
      const lhs = bytes(first), rhs = bytes(second);
      const diff = lhs.filter((v,i) => v !== rhs[i]).length;
      return {
        label:'相同位置不同的字节',value:`${diff} / ${lhs.length}`,kind:'flow',
        lines:[['清单一',first.join(' → ')],['清单二',second.join(' → ')],['逐字节核对', diff ? '有差异' : '完全相同']],
        math:`这里只有英文字母和换行，每个占 1 字节。清单一为 [${lhs.join(', ')}]，清单二为 [${rhs.join(', ')}]。其中 10 是换行，65 是 A，97 是 a。`,
        explain:{
          '保留顺序':'输入次序受任务完成先后影响。即使每个格式都用同一个写出函数，仍会把这次序差异带进文件。',
          '只看小写':'小写化后 a 和 A 的排序键都是 a。稳定排序保留相同键在输入中的先后关系，两轮输入的先后恰好相反。',
          '小写再原名':'先按小写名排，同键再比较原名。A 的编码小于 a，两轮都会得到 A、a、b。若同名记录还带不同内容，就要再增加稳定的区分字段。'
        }[rule]
      };
    },
    insight:'把输入校验、确定次序、调用格式化函数和编码放在公共入口。用两种输入排列跑每种格式，分别比较同格式输出。迁移到多路测量回放时，同一时间戳可用通道和序号补足顺序。这样能重现处理结果，但不能据此断言通道间真实的物理先后。',
    lang:'Python 3',
    code:`from itertools import permutations
def build(names, key):
    return "\\n".join(sorted(names, key=key)).encode("utf-8")

for key in (str.lower, lambda s: (s.lower(), s)):
    outputs = {build(order, key) for order in permutations("aAb")}
    print(len(outputs))  # 遍历六种排列，先得到两份，再得到一份`,
    quiz:{
      prompt:'两条测量记录的时间戳和通道号相同，但在同一通道内的采集序号不同。离线报告要求任意到达顺序都输出相同字节，下一步该怎么做？',
      choices:['继续按时间和通道稳定排序','补入随原记录保存、在同组内唯一的采集序号','写报告前按到达顺序临时分配序号'],correct:1,
      feedback:['这两个键都相同，稳定排序仍会沿用不确定的到达顺序。','序号固定在原始记录上，且同组内唯一，换到达顺序不会改变比较结果。','临时序号记录了这一次到达顺序，下次重放仍可能改变。'],back:'workshop'
    }
  }
});
