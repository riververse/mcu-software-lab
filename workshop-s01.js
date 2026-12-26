/* 软件架构与接口。模型只消费当前选项，每次从同一份合成输入重算。
 * 读者能在同一输入下比较两条调用路径，不依赖上一次操作或外部服务。
 * 各段 Python 都可单独复跑；原方法页继续保留基础实现与参考资料。 */
Object.assign(window.RiverWorkshops ||= {}, {
  'method-101': {
    title: '只改预览，追踪账单在哪里跟着变了',
    intro: '先固定一笔已经发生的交易。打印机实际吐出三张纸，依次是前言、空白和正文，每张收 8 分。现在只切换读者的预览偏好。旧流程把筛过的页交给计费函数，新流程让预览和计费分别读同一份出纸记录。哪一次操作能暴露两条路径的区别？',
    axis: '预览范围', unit: '', steps: ['全部', '隐藏空白', '仅正文'], initial: 1,
    draw(mode) {
      const shown = {全部:3, 隐藏空白:2, 仅正文:1}[mode];
      const wrong = shown * 8, actual = 3 * 8;
      return {
        label:'旧流程少收', value:(actual - wrong) + ' 分',
        kind:'bar', axisUnit:'分', cap:actual,
        lines:[['按可见页',wrong],['按出纸数',actual]],
        math:`可见 ${shown} 页，旧账单为 ${shown} × 8 = ${wrong} 分。出纸记录固定为 3 张，结算应为 3 × 8 = 24 分。`,
        explain: shown === 3
          ? '此时结果碰巧相同。只用“显示全部”做验收，两种程序都会通过。切换到隐藏空白，保持原始交易不变。'
          : `少掉的 ${3 - shown} 张纸在预览过滤时就消失了。计费即使搬进独立模块，只要输入仍是筛过的列表，就无法从剩下的页推回实际张数。`
      };
    },
    insight:'做一次只改变显示规则的回归测试。让同一笔交易经过三种预览，断言账单恒定。再反过来改费率，断言可见页集合恒定。这两组互相独立的变化指出了模块边界。若打印机后来真的跳过空白页，出纸记录也会改变，原断言就只能在同一笔交易内成立。',
    lang:'Python 3',
    code:`printed = ("前言", " ", "正文")
for rate in (8, 10):
    bills = []
    for show in (lambda p: True, lambda p: bool(p.strip()),
                 lambda p: p == "正文"):
        visible = [p for p in printed if show(p)]
        bills.append(len(printed) * rate)
        print(len(visible), bills[-1])
    assert len(set(bills)) == 1`,
    quiz:{
      prompt:'改成双面打印后，五个有内容的页面实际用了三张纸，预览只展示两页。合同仍按每张纸 8 分结算。计费入口最该接收什么？',
      choices:['预览页数 2','设备确认的出纸数 3','排版后的逻辑页数 5'],correct:1,
      feedback:['预览偏好会变。先固定物理交易，再看切换偏好是否应该改变金额。','合同的计价单位是纸张。设备确认三张，账单为 24 分，双面排版和预览规则都无需写进计费函数。','逻辑页和纸张的对应关系已经变了。单双面、重打都可能改变实际用纸量。'],back:'workshop'
    }
  },
  'method-102': {
    title:'两行都显示 1.00 KiB，哪一行已经超限？',
    intro:'把命令行和网页接到同一个测试数据源，剩余空间固定为 1024 字节。网页以 1024 字节为 1 KiB，保留两位小数。把文件逐渐调大，留意上传判定和显示数字分别在哪一步发生变化。',
    axis:'文件大小',unit:'字节',steps:[1023,1024,1025,1029,1030],initial:2,
    draw(bytes) {
      const shown = (bytes / 1024).toFixed(2);
      const gap = bytes - 1024;
      return {
        label:'按字节核对',value:gap > 0 ? `差 ${gap} 字节` : gap ? '剩 1 字节' : '刚好装下',
        kind:'flow',lines:[['原始输入',bytes+' 字节'],['网页显示',shown+' KiB'],['按显示判',Number(shown)>1?'拒绝':'接收'],['按原值判',gap>0?'拒绝':'接收']],
        math:`${bytes} ÷ 1024 = ${bytes/1024} KiB，显示为 ${shown} KiB。实际缺口取 ${bytes} − 1024 与 0 中较大者，得到 ${Math.max(0,gap)} 字节。`,
        explain: gap <= 0
          ? '文件没有超过容量。上限允许取等号，直接比较两个整数就能判定。试着只多放一个字节。'
          : shown === '1.00'
            ? '舍入把上限两侧的输入映成了同一个显示值。再把这个字符串转成数字也找不回被舍掉的部分。'
            : '网页此时才跳到 1.01 KiB。两条路径又得到了相同答案，恰好把前五个超限输入上的误判掩盖了。'
      };
    },
    insight:'把“还能放多少”定义为整数差值，给命令行返回退出码，给网页渲染人能读懂的提示。试着把小数位从两位改成三位，逐字节扫描上限附近，验证真正的拒绝位置始终相同。若同时接纳两份上传，还要把比较与扣减作为整体保护。',
    lang:'Python 3',
    code:`limit = 1024
for digits in (2, 3):
    misses = [n for n in range(1020, 1032)
              if n > limit and round(n / 1024, digits) <= 1]
    print(digits, misses)  # 两位时漏掉 1025 到 1029`,
    quiz:{
      prompt:'还剩 2048 字节，两个请求各申请 1250 字节，几乎同时读到相同余额。两边已改为整数判断，怎么避免透支？',
      choices:['显示四位小数','分别先读余额，写回前再读一次','在同一次不可分割的操作里检查并扣减'],correct:2,
      feedback:['这里数值已经精确。画出两次读取发生的时刻，找出没有被保留的那份额度。','第二次读取与写回之间仍可插入另一次更新。想想两个请求能否都在任何写入之前完成复查。','第一笔占用后只剩 798 字节，第二笔应差 452 字节。必须让第二笔看见第一笔扣减的结果。'],back:'workshop'
    }
  },
  'method-104': {
    title:'把连续列表换成稀疏索引，谁需要知道？',
    intro:'三页文档只载入了第一页“封面”和第三页空白。节省空间时，有人把中间的空位删去，列表只剩两个元素。预览、重试、归档仍然各自用页码减一。逐页查找，区分“查错了页”和“找不到这页”。',
    axis:'请求页号',unit:'',steps:[1,2,3,4],initial:1,
    draw(page) {
      const compact = ['封面','空白'];
      const logical = {1:'封面',3:'空白'};
      const expected = page > 3 ? '越界' : logical[page] ?? '待载入';
      return {
        label:'页组件回答',value:expected,
        kind:'flow',lines:[['页码减一','下标 '+(page - 1)],['压紧列表',compact[page - 1] ?? '无此下标'],['按页号查',expected]],
        math:`物理列表长度为 2，文档总页数为 3。请求第 ${page} 页，旧下标是 ${page} − 1 = ${page - 1}。`,
        explain:[
          '第一页的位置未变，只测封面会误以为换存储完全兼容。试试载入顺序不同的第二页。',
          '下标 1 实际指向第三页。调用者把第三页的空白当成第二页已经载入，重试被悄悄跳过，全程没有越界报错。',
          '下标 2 不存在，但第三页确实存在，而且内容为空。用物理长度检查逻辑范围会错拒这个请求。',
          '第四页超过文档声明的范围。继续重试也不会多出一页，调用方必须把它与尚未载入分开处理。'
        ][page - 1]
      };
    },
    insight:'试着把页号换算、页数上限和缺页状态一起移入访问组件。预览只判断显示什么，重试只关心是否待载入。让两个存储版本分别访问第 1 到 4 页，逐项比较结果，任何差异都说明接口还泄漏了布局假设。',
    lang:'Python 3',
    code:`def reader(total, fetch):
    def get(n):
        if not 1 <= n <= total:
            raise IndexError(n)
        return fetch(n)
    return get

pages = ("封面", None, "")
dense = reader(3, lambda n: pages[n-1])
sparse = reader(3, {1: "封面", 3: ""}.get)
for n in range(1, 5):
    for read in (dense, sparse):
        try:
            print(n, repr(read(n)))
        except IndexError:
            print(n, "越界")`,
    quiz:{
      prompt:'改成六页文档，只载入了第 1 页和内容为空的第 6 页。哪项判断会悄悄把已经载入的页面送回重试队列？',
      choices:['用 if not page 判断待载入','仅当 page is None 时重试','在查找前检查 1 ≤ 页号 ≤ 6'],correct:0,
      feedback:['在 Python 中空字符串和 None 都令条件成立。第 6 页已成功读到，只是没有字符。','None 正是约定的待载入状态。第 6 页给出空字符串，两者可以区分。','检查逻辑页号只能识别越界。第 6 页会通过，没有因此被要求重试。'],back:'workshop'
    }
  },
  'method-106': {
    title:'删除预演与真正执行之间，谁能让计划失效？',
    intro:'第 5 天，存储层读出 A 的第 7 版，期限是第 5 天，未被保留。核心用例据此生成一条带版本的删除计划，网页显示计划，命令行可以稍后执行。假设每次修改都推进版本号。试着在两次操作之间插入一次修改。',
    axis:'执行前发生',unit:'',steps:['无变化','续期','临时保留','只改标题'],initial:1,
    draw(change) {
      const revision = change === '无变化' ? 7 : 8;
      const expiry = change === '续期' ? 9 : 5;
      const held = change === '临时保留';
      const eligible = expiry <= 5 && !held;
      const commit = revision === 7 && eligible;
      return {
        label:'旧计划执行结果',value:commit?'删除 A':'拒绝旧计划',
        kind:'flow',lines:[['用例计划','A · 第 7 版'],['实际版本','第 '+revision+' 版'],['当前规则',eligible?'仍可删':'须保留'],['条件写入',commit?'匹配 1 条':'匹配 0 条']],
        math:`期限 ${expiry} ${expiry<=5?'≤':'>'} 5，保留标记为${held?'真':'假'}。执行时版本 ${revision} ${revision===7?'=':'≠'} 7。`,
        explain:commit?'规则和版本同时成立。存储实现要在一个不可分割的操作内完成核对和删除，防止最后一次检查后又发生续期。'
          : eligible?'规则没有变化，版本却已变更。严格核对整条版本会多拒绝一次，这是保守策略的代价。重新生成计划比偷偷忽略版本更容易解释。'
          : '若只交给存储层一个文档编号，它仍然能找到 A 并误删。旧计划只在当时读到的版本上成立，条件不匹配后应重新读入并作决定。'
      };
    },
    insight:'用例对外约定“列出草稿快照”和“仅当版本仍相同才删除”。实际运行时由用例调用存储实现，写代码时却由实现遵守用例定义的约定。把数据库换成内存字典，先复现一次续期拒删，再核对真实存储能否保证条件写入。',
    lang:'Python 3 · 单线程替身',
    code:`def plan(rows, day):
    return [(key, rev) for key, rev, due, held in rows
            if due <= day and not held]

def apply(todo, remove_if_current):
    return [remove_if_current(key, rev) for key, rev in todo]

todo = plan([("A", 7, 5, False)], 5)
for current in (7, 8):
    calls = []
    def fake_remove(key, rev):
        if current != rev:
            return False
        calls.append(key)
        return True
    print(apply(todo, fake_remove), calls)`,
    quiz:{
      prompt:'保留标记被搬入另一张表，变更时不再推进草稿版本。怎样保持“被保留的草稿不能删除”这个约束？',
      choices:['仍只核对草稿版本','让界面在点确认时重读保留标记','让存储实现原子地核对两项条件并删除'],correct:2,
      feedback:['保留状态已经可以独立变化。草稿版本相同并不能证明保留状态没有改变。','命令行也能触发删除，而且界面读完后状态还可能变化。检查必须与执行共用一致性边界。','用例约定版本匹配且未被保留。存储实现要保证检查到删除之间没有其他操作能改变这两个条件。'],back:'workshop'
    }
  },
  'method-107': {
    title:'两条“已完成”通知，能拼成一次发布吗？',
    intro:'上传服务已收齐文档 A 的第 2 版和第 3 版。归档服务现在想发布第 3 版，起初没有任何批准记录。审核消息可能迟到或重复。切换收到的消息，观察只认文档名和同时认版本号的两种归档策略。',
    axis:'审核通过',unit:'',steps:['A 第 2 版','旧版重发','B 第 3 版','A 第 3 版'],initial:0,
    draw(event) {
      const id = event === 'B 第 3 版' ? 'B' : 'A';
      const version = event === 'A 第 2 版' || event === '旧版重发' ? 2 : 3;
      const count = event === '旧版重发' ? 2 : 1;
      const sameDoc = id === 'A', matched = sameDoc && version === 3;
      return {
        label:'A 第 3 版',value:matched?'允许发布':'等待批准',
        kind:'flow',lines:[['目标','A · 3'],['审核对象',id+' · '+version],['只认文档',sameDoc?'放行':'等待'],['同时认版本',matched?'放行':'等待']],
        math:`收到 ${count} 条通知，去重后有 1 个获批版本。文档匹配 ${sameDoc?1:0} 项，文档和版本都匹配的有 ${matched?1:0} 项。`,
        explain:matched?'收齐和批准都指向 A 的第 3 版。两件事谁先发生都可以，只在两份证据均到达时放行。'
          : !sameDoc?'版本号通常只在单份文档内有意义。若单独取“最新获批版本号”，B 的第 3 版就会被拿来放行 A。'
          : count === 2?'第二条消息没有带来新的事实。用计数器凑齐两条“完成”会放错版本。把同一标识放进集合两次，仍只留下旧版记录。'
          : '审核服务说的完成只对 A 的第 2 版成立。假如归档只存一个完成标志，后来者就无法追问当时审的是哪份内容。'
      };
    },
    insight:'把下面三条消息换序，六种顺序都应满足同一个条件。再加一条 A 第 3 版获批，重新跑一次。这个模型假设批准不会撤销，同一版本的内容也不会被覆盖。若允许撤销，还要按审核决定的先后顺序识别过期通知，简单集合只能记住“曾经批准过”。',
    lang:'Python 3',
    code:`from itertools import permutations
target = ("A", 3)
events = [("收齐", "A", 3), ("批准", "A", 2), ("批准", "B", 3)]

for approve in (False, True):
    stream = events + ([("批准", "A", 3)] if approve else [])
    for order in permutations(stream):
        facts = {"收齐": set(), "批准": set()}
        for kind, doc, rev in order:
            facts[kind].add((doc, rev))
        assert (target in facts["收齐"] & facts["批准"]) == approve
    print("所有顺序均通过，允许发布 =", approve)`,
    quiz:{
      prompt:'同一文档同一版本，审核决定第 8 次为批准，第 9 次为撤销。撤销先到，旧批准后到。怎样避免恢复发布？',
      choices:['最后收到什么就用什么','按文档和版本保留编号最大的审核决定','只对相同消息做去重'],correct:1,
      feedback:['网络到达顺序与业务顺序可能相反。更晚到的第 8 次决定已经过时。','保留第 9 次撤销以及它的编号。只要编号在该版本内严格递增，就能识别后来到达的旧批准。','两条决定内容不同，去重后仍有两条。还缺少决定覆盖顺序的规则。'],back:'workshop'
    }
  },
  'method-108': {
    title:'两步都能单独通过测试，为什么一拼就错？',
    intro:'导出文本 ABCDE，要求末尾必须带一个星号，连星号在内不能超过指定字符数。裁剪操作留下前几个字符，加印操作在末尾追加星号。两者都接收字符串、返回字符串，调换顺序会发生什么？',
    axis:'总长上限',unit:'字符',steps:[0,1,4,5,6],initial:2,
    draw(limit) {
      const text = 'ABCDE';
      const markFirst = (text+'*').slice(0,limit);
      const cropFirst = text.slice(0,limit)+'*';
      const result = limit ? text.slice(0,limit-1)+'*' : '拒绝导出';
      return {
        label:'同时满足约束',value:result,
        kind:'flow',lines:[['先加印',markFirst || '空串'],['先裁剪',cropFirst],['先分配额度',result]],
        math:limit
          ? `可用正文长度 = ${limit} − 1 = ${limit-1}。保留 ${Math.min(5,limit-1)} 个正文字符，再加 1 个星号，最终共 ${result.length} 个字符。`
          : '可用正文长度 = 0 − 1 = −1。连星号也放不下，组装阶段就应报告配置错误。',
        explain:!limit?'此时返回空串会违反水印要求。用负数切片也不行，在 Python 里 text[:-1] 会保留除最后一个字符外的全部正文。'
          : limit >= 6?'这份输入足够短，三种方式恰好一致。现在把额度改成 5，只收紧一个字符，看看哪个操作会破坏另一个操作的保证。'
          : `先加印会把末尾星号裁掉。先裁剪会用满全部 ${limit} 个字符，再追加时超出 1 个字符。问题出在两步都把同一份额度当成自己可以独占的空间。`
      };
    },
    insight:'把总长分配留在组合函数里，裁剪只接收正文额度，加印只负责附加。改成双字符水印后，下面的断言能检查组装是否仍然正确。迁移到固定长度报文时，先为头部和尾部留出字节，再决定有效载荷。文本编码后可能占多个字节，不能直接沿用字符数。',
    lang:'Python 3',
    code:`def export(text, limit, stamp):
    if limit < len(stamp):
        raise ValueError("额度不足")
    body = text[:limit - len(stamp)]
    return body + stamp

for text in ("", "AB", "ABCDE"):
    for stamp in ("*", "##"):
        for limit in range(len(stamp), 7):
            out = export(text, limit, stamp)
            assert len(out) <= limit and out.endswith(stamp)
            assert len(out) == min(limit, len(text) + len(stamp))
        print(export(text, 4, stamp))`,
    quiz:{
      prompt:'文件名上限 8 个字符。正文先裁剪，随后空格会被替换为三个字符 %20，最后追加两个字符的后缀。怎样保证不溢出又不截断替换结果？',
      choices:['一律先取 6 个原字符','替换后连后缀一起取前 8 个字符','预留后缀后，按替换后的长度逐个接纳原字符'],correct:2,
      feedback:['6 个原字符里哪怕只有一个空格，替换后也会变成 8 个，再追加后缀就达到 10 个。','最后硬截断可能丢后缀或只留下部分替换标记。要同时维护两项约束。','正文可用 6 个字符。普通字符扣 1，空格扣 3。下一个完整单位放不下时停止，最后追加后缀。'],back:'workshop'
    }
  },
  'method-109': {
    title:'120 页的预算，为什么多印一页反而剩 255 页？',
    intro:'文档有 100 页，一批任务最多渲染 120 页。已经申请第 1 到 60 页、第 41 到 100 页，首尾都算，重叠页要再渲染一次。现在追加若干页，比较 Python 整数与一个只保存 0 到 255 的无符号计数器。整批必须一起接受或一起拒绝。',
    axis:'追加渲染',unit:'页',steps:[0,1,20,100],initial:1,
    draw(extra) {
      const remaining = 120 - 60 - 60;
      const exact = remaining - extra;
      const stored = (exact + 256) % 256;
      return {
        label:'整批决定',value:extra?'拒绝，未启动':'接受 120 页',
        kind:'flow',lines:[['前两段','60 + 60 页'],['真实余额',exact+' 页'],['8 位存回',stored+' 页'],['先检查',extra?'超额':'允许']],
        math:`两段各占 60 页，剩余 120 − 60 − 60 = 0 页。再扣 ${extra} 得 ${exact}。` + (extra?`写回 8 位无符号数后，结果为 256 − ${extra} = ${stored}。`:'恰好用尽预算，允许取等号。'),
        explain:extra?'计数器存回后不再可能小于零。若照搬“先扣再查负数”，就会把超额看成有余额。先问本次申请是否大于剩余额度，超过就停止，根本无需保存一个负数。'
          : '页码去重后只有 100 页，渲染器却实际执行 120 次。要限制工作量，就要按每次渲染计费。现在只多加一页试试。'
      };
    },
    insight:'下面用 Python 的按位与运算只保留最低 8 位，模拟存回计数器时的结果。传入生成器时，验证阶段把合法区间留在局部列表里，整批通过才交给执行器。否则验证耗尽了输入，执行时可能什么都收不到。固定容量缓冲同样要先核对剩余字节，再推进写入位置。',
    lang:'Python 3 · 模拟 8 位存储',
    code:`def prepare(spans):
    left, jobs = 120, []
    for a, b in spans:
        if not 1 <= a <= b <= 100:
            return None
        cost = b - a + 1
        if cost > left:
            return None
        jobs.append((a, b))
        left -= cost
    return jobs

base = [(1, 60), (41, 100)]
for n in (0, 1, 20, 100):
    batch = base + ([(1, n)] if n else [])
    jobs = prepare(iter(batch))
    print(n, (0 - n) & 255, jobs)
    assert jobs == (None if n else base)`,
    quiz:{
      prompt:'只剩 5 页额度，收到第 96 到 100 页的请求。页码按首尾都计入，怎样判断才不会误拒或少扣？',
      choices:['开销为 5，超过 5 才拒绝','开销为 4，超过 5 才拒绝','开销为 5，大于等于 5 就拒绝'],correct:0,
      feedback:['100 − 96 + 1 = 5，恰好用完。把请求换成第 100 到 100 页再测一次，应该扣 1 页。','相减得到的是页与页之间的间隔数。第 96 页本身也占一次渲染。','等于时扣除后正好是零，符合上限。误拒临界值会让最后一份额度永远不能用。'],back:'workshop'
    }
  },
  'method-110': {
    title:'交换两行提前返回，哪条测试会先失败？',
    intro:'编辑器当前保存第 4 版，正文 A。客户端提交基于哪一版、希望保存什么正文，是两个独立条件。约定只要版本落后就提醒冲突，同版本且内容相同才提示无变化。每次都从同一份文档出发，比较两种检查顺序。',
    axis:'提交版本和正文',unit:'',steps:['3 · A','3 · B','4 · A','4 · B'],initial:0,
    draw(choice) {
      const [rev,text] = choice.split(' · ');
      const stale = Number(rev) !== 4, same = text === 'A';
      const versionFirst = stale?'版本冲突':same?'内容未变':'写入新版';
      const textFirst = same?'内容未变':stale?'版本冲突':'写入新版';
      const write = !stale && !same;
      return {
        label:'按约定返回',value:versionFirst,
        kind:'flow',lines:[['先查版本',versionFirst],['先查内容',textFirst],['实际写入',write?'1 次':'0 次'],['最终文档',write?'第 5 版 · B':'第 4 版 · A']],
        math:`版本 ${rev} ${stale?'≠':'='} 4，正文 ${text} ${same?'=':'≠'} A。满足的提前返回条件共 ${Number(stale)+Number(same)} 个，最终版本 4 + ${Number(write)} = ${4+Number(write)}。`,
        explain:stale && same?'两条规则同时为真，排在前面的决定回复。只核对磁盘内容或写入次数，两个程序都会通过。还要看调用者是否收到冲突，才能知道该不该刷新版本。'
          : write?'两次检查都通过。只有这条路径可以修改文档和推进版本，成功通知也应等到写入成功再发送。'
          : stale?'正文不同，只会命中版本冲突。两种顺序都能通过这个测试，再试一下正文与当前相同的旧版。'
          : '版本相同，只会命中内容未变。仅测试每条规则单独成立，无法发现顺序被调换。'
      };
    },
    insight:'先列出两个条件的四种组合，再故意把判断顺序换一次。下面只打印对调后受影响的输入。若多个调用可以同时写入，两次判断本身不足以保证正确，提交时还要把版本核对与修改放进同一次条件写入，并检查实际写入条数。',
    lang:'Python 3',
    code:`from itertools import product

def reply(base, text, reverse):
    guards = [(base != 4, "版本冲突"), (text == "A", "内容未变")]
    if reverse:
        guards.reverse()
    for hit, reason in guards:
        if hit:
            return reason, 0
    return "写入新版", 1

for b, t in product((3, 4), "AB"):
    old, new = reply(b, t, False), reply(b, t, True)
    if old != new:
        print(b, t, old, new)`,
    quiz:{
      prompt:'新增规则“只读文档一律拒绝，优先于版本冲突”。哪条测试最能发现有人把只读检查错放在版本检查后面？',
      choices:['只读，提交第 4 版 B，检查未写入','只读，提交第 3 版 B，核对返回只读且未写入','可写，提交第 3 版 B，检查返回冲突'],correct:1,
      feedback:['版本检查会通过，两种顺序都能走到只读分支，测不出先后差异。','两个拒绝条件同时成立。顺序颠倒会先报告冲突，虽然文档都没变，调用者得到的处理建议却不同。','只读检查不会命中。该用例能证明旧版受阻，却无法证明只读的优先级。'],back:'workshop'
    }
  }
});
