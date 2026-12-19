/* 12 类软件方法和桥接案例。独立示例或代码片段，参考资料逐条标注。 */
window.RiverMethodsData={
  "101": {
    "name": "单一职责",
    "problem": "云打印的结算页和预览页共用一个计数函数。产品要求预览隐藏空白页，上线后，已经打印的空白页也从账单里消失了。",
    "principle": "找出谁有权改规则。财务按实际出纸收费，编辑只管读者看见什么。两边今天碰巧都显示页数，明天口径可能分开。保留同一份原始页记录，让两个函数各自解释它。若先过滤再计费，拆成两个类也救不回丢掉的页。",
    "example": "单面打印三页，第二页空白。先过滤会少收 8 分。分别对原始记录求值，可见页是 2，账单是 24 分。",
    "code": "def bill_cents(printed):\n    return 8 * len(printed)\n\ndef preview(printed):\n    return [p for p in printed if p.strip()]\n\npages = (\"前言\", \" \", \"正文\")\nprint(len(preview(pages)), bill_cents(pages))",
    "language": "Python 3",
    "transfer": "诊断图可以隐藏重复样本，丢帧统计仍要读原始序号。内存受限时让两项计算共享只读输入，避免复制两套记录。",
    "check": "把预览改成隐藏前言和空白页。可见页变成 1，账单仍应为 24 分，计费函数无需改动。",
    "source": [
      "Robert C. Martin · 单一职责与变更来源",
      "https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html"
    ]
  },
  "102": {
    "name": "关注点分离",
    "problem": "文档超出配额时，网页判定可以上传，批处理工具却拒绝了它。两个入口都把文件大小先换算成各自显示的单位，再执行比较。",
    "principle": "把读数据、作决定、表达结果分开。数据层返回原始字节数，业务层按同一单位比较，展示层最后才舍入。分开的价值在于可以单测决策、复用多种入口。读写共享配额时还要处理并发，分层本身不会锁住余额。",
    "example": "只剩 1,024 字节，文件占 1,025 字节。四舍五入到两位小数后都显示 1.00 KiB，实际还差 1 字节。",
    "code": "def shortage(size, free):\n    return max(0, size - free)\n\ndef render(missing):\n    return f\"还差 {missing} 字节\" if missing else \"可上传\"\n\nrecord = {\"bytes\": 1025, \"free\": 1024}\ngap = shortage(record[\"bytes\"], record[\"free\"])\nprint(render(gap))",
    "language": "Python 3",
    "transfer": "校准工具保留原始计数和单位，只在界面格式化。限值判断若要考虑测量不确定度，规则也放进业务层，避免两套判定。",
    "check": "给命令行增加只输出 0 或 1 的判定。用 1,023、1,024、1,025 三个输入，两个入口只有最后一个应拒绝。",
    "source": [
      "Martin Fowler · 表示层、领域层和数据层",
      "https://martinfowler.com/bliki/PresentationDomainDataLayering.html"
    ]
  },
  "103": {
    "name": "依赖注入",
    "problem": "文档编辑锁的租期是 500 毫秒。测试用真实等待去碰到期边界，一旦系统忙起来，原本要检查的前一毫秒就跳过去了。",
    "principle": "把时钟的选择移到组装代码。运行时传入单调时钟，测试时传入能指定读数的函数，单位和起点必须与签发时一致。一次判定只取一次时间，让返回状态和剩余时长来自同一快照。参数传值就够用时，直接传入读数更省事。",
    "example": "签发时刻 1,000，租期 500。传入 1,499 还剩 1 毫秒，到 1,500 当刻失效。测试不睡眠，也不会偶尔多等一拍。",
    "code": "def lease(issued, ttl, clock_ms):\n    now = clock_ms()\n    left = issued + ttl - now\n    return left > 0, max(left, 0)\n\nticks = iter([1499, 1500])\nclock = lambda: next(ticks)\nfor _ in range(2):\n    print(lease(1000, 500, clock))",
    "language": "Python 3",
    "transfer": "把时基放在适配层，回放时替换为录制时间。换计时器要重新验证回绕、分辨率和读数原子性，注入不会消除这些差异。",
    "check": "故意在算剩余时间前再读一次时钟。两次调用共只提供两个读数，测试应暴露多读，恢复单读后应依次得到 (True, 1)、(False, 0)。",
    "source": [
      "Martin Fowler · 依赖注入与对象组装",
      "https://martinfowler.com/articles/injection.html"
    ]
  },
  "104": {
    "name": "高内聚低耦合",
    "problem": "预览、重试和归档模块都用页码减一给列表取下标。改成按页码稀疏保存后，三个调用方必须一起改。",
    "principle": "找出散落在各处的同一项假设。把页号范围、索引换算和缺页语义放回同一个组件，调用者只请求某一页。若接口又返回底层列表，调用者仍会依赖布局。代价是组件得明确区分越界、尚未载入和真正的空白页。",
    "example": "第二页尚未载入，第三页为空白。用空字符串统一兜底会把加载失败伪装成成功。约定缺页返回 None，空白返回空字符串。",
    "code": "def page_at(pages, number):\n    if not 1 <= number <= len(pages):\n        raise IndexError(number)\n    return pages[number - 1]\n\npages = (\"封面\", None, \"\")\nfor number in (2, 3):\n    print(repr(page_at(pages, number)))",
    "language": "Python 3",
    "transfer": "让缓冲组件独占回绕和槽位换算。对外借出零拷贝视图时还要说明有效期，否则调用方依旧耦合于内部覆盖时序。",
    "check": "改用字典只存第 1、3 页，单独记录总页数。保持调用方式不变，验证第 2 页缺失、第 3 页空白、第 4 页越界。",
    "source": [
      "Parnas · 按需要隐藏的设计决策划分模块",
      "https://john.cs.olemiss.edu/~hcc/csci555/notes/localcopy/Parnas_Criteria_Decomposing.pdf#page=4"
    ]
  },
  "105": {
    "name": "面向接口编程",
    "problem": "导入器从本地文件读取四字节文件头总是成功，改接分块流后，第一块只有两个字节。两个实现都有 read，为什么换起来仍会出错？",
    "principle": "把接口写成调用方能依赖的行为。这里约定阻塞读取每次至多返回请求长度，空字节串表示结束。上层需要凑齐四字节，就显式循环或报告截断。若换成非阻塞源，还要增加暂不可读的语义以及等待上限。",
    "example": "把 ABCD 拆成 A、BC、D。只调用一次 read(4) 会将 A 当成完整文件头。按剩余长度继续读，三次后得到 ABCD。",
    "code": "def header(read):\n    buf = bytearray()\n    while len(buf) < 4:\n        chunk = read(4 - len(buf))\n        if chunk == b\"\":\n            raise EOFError(\"文件头截断\")\n        buf.extend(chunk)\n    return bytes(buf)\nparts = iter([b\"A\", b\"BC\", b\"D\"])\nprint(header(lambda n: next(parts, b\"\")))",
    "language": "Python 3",
    "transfer": "串口层可以提供分段读取，协议层负责凑帧。空闲超时和链路关闭必须分开编码，不能把这个阻塞循环搬进中断。",
    "check": "删去最后的 D，必须报截断。再改用 io.BytesIO(b'ABCD').read，完整输入仍应返回同一结果。",
    "source": [
      "Python 官方文档 · 原始流的部分读取",
      "https://docs.python.org/zh-cn/3/library/io.html#io.RawIOBase.read"
    ]
  },
  "106": {
    "name": "洁净架构",
    "problem": "删除过期草稿的规则写在数据库查询和网页控制器里。现在要给命令行增加试运行模式，想知道会删除哪些草稿，测试却必须先启动整个服务。",
    "principle": "核心用例定义自己所需的数据和操作，外围负责把数据库记录翻译成这些值。运行时用例能调用外部提供的读取函数，源代码仍无须导入数据库或网页框架。把决定与执行分开后，要防止预览到执行之间版本变化。",
    "example": "两条草稿的到期日都为第 5 天，B 被保留。第 5 天生成的删除计划只能包含 A。实际删除前还要确认 A 在此期间没有续期。",
    "code": "def deletion_plan(load, day):\n    return [key for key, expiry, held in load()\n            if expiry <= day and not held]\n\nrows = [{\"id\": \"A\", \"due\": 5, \"hold\": False},\n        {\"id\": \"B\", \"due\": 5, \"hold\": True}]\ndef adapter():\n    return [(r[\"id\"], r[\"due\"], r[\"hold\"]) for r in rows]\nprint(deletion_plan(adapter, 5))",
    "language": "Python 3",
    "transfer": "把恢复策略写成依据快照生成命令的函数。硬件层执行前复核状态版本。快照太大时只传策略必需的字段，控制复制开销。",
    "check": "换一份列名完全不同的存档，只改 adapter，仍应生成 ['A']。再模拟 A 续期，旧计划必须被重新核对。",
    "source": [
      "Robert C. Martin · 洁净架构中的依赖方向",
      "https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html"
    ]
  },
  "107": {
    "name": "领域驱动设计",
    "problem": "客服问文档是否“完成”。上传服务说已完成，归档服务也把文档标为可下载，用户却只拿到一份尚未审核的草稿。",
    "principle": "先限定同一个词在哪个业务范围成立。上传关心字节是否收齐，归档关心某个版本是否已获批。各自的模型在自己的边界内保持一致，跨边界传递带版本的事实，再按接收方规则解释。若只传一个完成标志，关键信息无从恢复。",
    "example": "第 2 版已通过审核，第 3 版已收齐字节。只检查文档编号会错误放行第 3 版。对照具体版本后，第 3 版仍须等待审核。",
    "code": "received = {(\"A\", 2), (\"A\", 3)}\napproved = {(\"A\", 2)}\n\ndef can_publish(doc, version):\n    key = (doc, version)\n    return key in received and key in approved\n\nprint(can_publish(\"A\", 2), can_publish(\"A\", 3))",
    "language": "Python 3",
    "transfer": "区分传输完成、校验通过和控制可用。交接时带上序号与采样时刻，控制侧另判时效。版本回绕时需约定区分新旧数据的范围。",
    "check": "让第 2 版通过的通知晚于第 3 版上传。重复该通知两次，第 3 版仍不可发布。给第 3 版补齐批准记录后才放行。",
    "source": [
      "Martin Fowler · 领域驱动设计中的限界上下文",
      "https://martinfowler.com/bliki/BoundedContext.html"
    ]
  },
  "108": {
    "name": "组合优于继承",
    "problem": "文档导出要同时支持裁剪、加水印和不同输出格式。按组合建子类很快就会遇到同样的两个操作，顺序却因用途而不同。",
    "principle": "把可以独立替换的行为做成操作，组装时明确次序。接口兼容只说明可以连接，还要验证次序是否会改变含义。若某一步是强制约束，组装层就应限制合法组合。任意拼装会让错误推迟到运行时才暴露。",
    "example": "将水印简化为字符串末尾的星号。先加水印再裁到四个字符，星号丢失。先裁再加，结果保留星号，却会超出四字符限额。",
    "code": "def export(text, steps):\n    for step in steps:\n        text = step(text)\n    return text\n\ncrop = lambda s: s[:4]\nmark = lambda s: s + \"*\"\nprint(export(\"ABCDE\", [mark, crop]))\nprint(export(\"ABCDE\", [crop, mark]))",
    "language": "Python 3",
    "transfer": "把转换、限幅、量化做成明确的处理顺序。量化前后移动限幅会改变边界行为，固定配置可在构建期组装，减少运行时分派。",
    "check": "要求总长至多四个字符，且末尾必须有星号。为水印预留一格，输入 ABCDE 应得到 ABC*，空输入也要保留星号。",
    "source": [
      "Brandon Rhodes · 用组合控制实现的变化",
      "https://python-patterns.guide/gang-of-four/composition-over-inheritance/"
    ]
  },
  "109": {
    "name": "防卫式编程",
    "problem": "批量导出器接受一组页码区间。每个起止页都在合法范围内，可是重复提交同一区间，渲染队列仍会超出一次任务的预算。",
    "principle": "先确定边界处的契约。示例假设解析层已保证每组是两个整数，业务层还要检查顺序、范围和累计工作量。先验证整批，再安排渲染，避免中途失败留下半批输出。若区间来自流，需要限制读取量并保留验证过的那份输入。",
    "example": "总页数 100，最多渲染 120 页，区间首尾都计入，重复页按次数收费。1 到 60 和 41 到 100 恰好合计 120，再加一页就拒绝。",
    "code": "def validate(spans, pages=100, budget=120):\n    for start, end in spans:\n        if not 1 <= start <= end <= pages:\n            return \"页码非法\"\n        budget -= end - start + 1\n        if budget < 0:\n            return \"超出预算\"\n    return \"通过\"\nbatch = [(1, 60), (41, 100)]\nprint(validate(batch), validate(batch + [(1, 1)]))",
    "language": "Python 3",
    "transfer": "解析变长块时先验证剩余空间，再移动读指针。无符号计数不能照抄减完再判断负数的写法，应先比较本次开销与余额。",
    "check": "输入第 100 到 100 页应只计一页。颠倒一组起止页应报页码非法，并确认调用方一次渲染都没有启动。",
    "source": [
      "OWASP · 输入格式与业务语义校验",
      "https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html"
    ]
  },
  "110": {
    "name": "提前返回",
    "problem": "编辑器保存文档时既要拒绝过期草稿，又要识别无变化的提交。如果一份旧草稿恰好与当前正文相同，应该告诉用户保存成功，还是提醒版本冲突？",
    "principle": "先用会同时命中两条规则的输入定清优先级，再把每条拒绝条件写成守卫语句。这里约定先校验版本，再比较内容。副作用只放在通过全部检查后的路径。重排条件会改变结果，涉及共享写入还需原子地完成比较和提交。",
    "example": "当前为第 4 版，内容 A。来自第 3 版的 A 触发冲突，来自第 4 版的 A 无须写入，只有来自第 4 版的 B 推进版本。",
    "code": "def save(doc, base, text):\n    if base != doc[\"rev\"]:\n        return \"版本冲突\"\n    if text == doc[\"text\"]:\n        return \"内容未变\"\n    doc.update(rev=base + 1, text=text)\n    return \"已写入\"\ndoc = {\"rev\": 4, \"text\": \"A\"}\nfor base, text in [(3, \"A\"), (4, \"A\"), (4, \"B\")]:\n    print(save(doc, base, text), doc[\"rev\"])",
    "language": "Python 3",
    "transfer": "先拒绝无效输入再申请缓冲。若已经加锁或占用设备，所有返回路径都要确保释放，必要时集中清理。",
    "check": "将前两条判断对调，第一条结果应改变。恢复顺序，并核对三个调用后的版本号依次为 4、4、5。",
    "source": [
      "Martin Fowler · 用守卫语句整理嵌套判断",
      "https://refactoring.com/catalog/replaceNestedConditionalWithGuardClauses.html"
    ]
  },
  "111": {
    "name": "桥接模式",
    "problem": "日报与告警各有格式，每一种又要支持邮件和站内信。四个组合各写一个类，现在再加周报和短信，哪里会开始重复？",
    "principle": "先找两个能独立变化的维度。消息一侧决定何时发送、发什么，渠道一侧实现怎样投递。消息对象持有渠道接口，只调用双方明确约定的操作。即使两边都能扩展，跨边界的时序和错误语义也必须一致。",
    "example": "三种消息配三种渠道，逐对实现要维护九个组合类。桥接后可拆成三种消息和三种渠道实现，外加公共契约与组装代码。九种组合仍然要验证。若只有一种消息、渠道固定，多加一层可能只让排错更难。",
    "code": "class Alert:\n    def __init__(self, channel):\n        self.channel = channel\n    def publish(self, count):\n        if count < 1:\n            return \"skipped\"\n        return self.channel.submit(f\"异常 {count} 次\")\n\nclass Outbox:\n    def __init__(self):\n        self.pending = []\n    def submit(self, message):\n        self.pending.append(message)\n        return \"accepted\"\n\nqueue = Outbox()\nassert Alert(queue).publish(2) == \"accepted\"\nassert queue.pending == [\"异常 2 次\"]",
    "language": "Python 3",
    "transfer": "传感器驱动负责寄存器顺序与换算，平台端提供总线事务。换型号只替换平台端的前提是超时、缓冲区寿命、完成时刻都一致。异步接口返回成功可能只代表请求入队，此时不能立即读取结果。",
    "check": "把 submit 改成延后投递。用一个测试证明调用返回时消息已入队，再用另一个测试证明此时尚未送达。若业务要求送达回执，需要在契约里显式引入后续状态。",
    "source": [
      "Refactoring.Guru · 桥接模式与两侧变化",
      "https://refactoring.guru/design-patterns/bridge"
    ]
  },
  "201": {
    "name": "策略模式",
    "problem": "照片导出工具要生成两类预览。校样必须看全原图，封面必须铺满画框。两条分支各自解码、缩放和写盘，改一次旋转方向却只修好一处。",
    "principle": "把变化限定在缩放比例的选择上。两种算法都接收横向和纵向比例，返回一个等比缩放系数。调用方传入函数，公共流程保留尺寸计算。若要按人脸位置裁剪，单个比例表达不了裁剪窗口，得扩充返回值。",
    "example": "4000 × 3000 的图放进 1600 × 900 的框。比例 0.3 得到 1200 × 900，左右各留 200 像素。比例 0.4 得到 1600 × 1200，居中裁掉上下各 150 像素。代码只算裁切前的尺寸。",
    "code": "def scaled(width, height, choose):\n    # 两个候选比例分别对应宽、高贴齐画框\n    k = choose(1600 / width, 900 / height)\n    return round(width * k), round(height * k)\n\nfor policy in (min, max):\n    print(scaled(4000, 3000, policy))",
    "language": "Python 3",
    "transfer": "同一份采样可交给两种异常值抑制算法。切换前约定时间戳、窗口预热和缺样处理，否则输出虽同型，延迟却不可比。",
    "check": "换成 3000 × 4000 的竖图，看全时宽为 675，铺满时高约 2133。再试极窄图，如何避免取整后尺寸为零？",
    "source": [
      "重构指南 · 可替换的策略",
      "https://refactoring.guru/design-patterns/strategy"
    ]
  },
  "202": {
    "name": "工厂模式",
    "problem": "每份清单可以选两种压缩格式。把已创建的压缩器存入格式表看似省事，第一份导出结束后，第二份却在已经结束的压缩流上继续写。",
    "principle": "格式表保存构造函数，每次任务都取一个新对象。调用方依赖分块写入和结束两步协议，由它负责收尾。这里是简单工厂。若由基类安排导出，再让子类重写创建步骤，才是经典的工厂方法。",
    "example": "把相同的 report 字节分别压成 zlib 和 bzip2，再各自解压，应恢复同一份字节。压缩器可能暂存数据，漏掉 flush() 就可能拿到空串或截断流。",
    "code": "import bz2, zlib\ndef make_codec(kind):\n    return {\"zlib\": zlib.compressobj, \"bz2\": bz2.BZ2Compressor}[kind]()\n\ndef export(kind):\n    codec = make_codec(kind)\n    return codec.compress(b\"report\") + codec.flush()\n\nfor fmt, decode in ((\"zlib\", zlib.decompress), (\"bz2\", bz2.decompress)):\n    print(decode(export(fmt)))",
    "language": "Python 3",
    "transfer": "为各通道创建独立的滤波状态。同一算法可共享系数，历史样本却不能混用。没有动态内存时，让工厂从固定池分配并报告耗尽。",
    "check": "连续导出两次 bz2，两份都应独立解压。再输入 zip，预期在创建时抛出 KeyError，不能偷偷写成其他格式。",
    "source": [
      "重构指南 · 简单工厂与工厂方法的差异",
      "https://refactoring.guru/design-patterns/factory-comparison"
    ]
  },
  "203": {
    "name": "状态机模式",
    "problem": "任务 7 被取消，任务 8 立即开始。此时任务 7 的完成回调迟到，界面把 8 显示成已完成。两次运行看起来都处在同一个“导出中”状态。",
    "principle": "先问事件属于哪次运行，再判断这次运行允许什么动作。把任务编号和阶段一起保存。这里用转移表表达有限状态机，适合动作少、规则易列举的情况。若多个操作者并发改状态，检查和提交还需串行化。",
    "example": "取消 7 后收到它的完成通知，阶段保持已取消。进入运行中的 8 后再次收到同一通知，编号不符，必须保持运行。删掉编号判断，旧通知就能命中合法转移。",
    "code": "edges = {(\"运行\", \"取消\"): \"已取消\", (\"运行\", \"完成\"): \"已完成\"}\ndef step(state, sender, event):\n    job, phase = state\n    if sender != job:\n        return state\n    return job, edges.get((phase, event), phase)\n\nprint(step((7, \"已取消\"), 7, \"完成\"))\nprint(step((8, \"运行\"), 7, \"完成\"))",
    "language": "Python 3",
    "transfer": "异步传输超时后重用通道时，旧完成事件要携带启动时保存的代号。回调里再查当前代号会混淆两次操作，还要评估代号回绕。",
    "check": "列出任务 8 的完成、重复完成和晚到取消，最终应保持已完成。再让新旧任务故意复用编号，说明转移表为何挡不住旧事件。",
    "source": [
      "Qt 文档 · 状态图与事件转移",
      "https://doc.qt.io/qt-6/qstatemachine.html"
    ]
  },
  "204": {
    "name": "观察者模式",
    "problem": "导出工具同时通知弹窗和进度条。弹窗收到第一次更新就关闭并取消订阅，进度条却丢了同一次更新。两个组件没有相互调用，为什么会互相影响？",
    "principle": "明确本轮通知的成员范围。先复制订阅名单，再逐一调用，本轮增删只在下轮生效。复制每次都要花与订阅数成正比的时间和空间。同步调用还会让慢回调拖住发布者，异常也可能中断后续通知。",
    "example": "第一轮弹窗移除自己，名单快照里仍有进度条。因此先输出“弹窗 1、进度 1”，第二轮只输出“进度 2”。直接遍历原列表时，删除首项会让后项前移而被跳过。",
    "code": "def popup(n):\n    print(\"弹窗\", n)\n    listeners.remove(popup)\ndef bar(n):\n    print(\"进度\", n)\n\nlisteners = [popup, bar]\nfor step in (1, 2):\n    for notify in tuple(listeners):\n        notify(step)",
    "language": "Python 3",
    "transfer": "嵌入式回调表可用固定容量快照。复制函数指针并不能延长上下文寿命，注销后若立即回收对象，要等待本轮调用完成。",
    "check": "让弹窗注销进度条而非自己，只跑一轮。快照语义下进度条仍应收到本轮通知。若要求注销立即生效，指出还需在哪里检查有效性。",
    "source": [
      "重构指南 · 观察者与订阅关系",
      "https://refactoring.guru/design-patterns/observer"
    ]
  },
  "205": {
    "name": "适配器模式",
    "problem": "画面选区用左上角和宽高表示。新裁图接口要求给出左上角和右下角，并把结束点也算入选区。接口都接收四个整数，编译检查发现不了多出来的一行一列。",
    "principle": "在接入边界写一次坐标转换，明确起点、端点包含规则和空区间。这里约定两边都从零计数，只接受正宽高。适配器负责翻译协议，越过源图边界时拒绝还是裁剪仍需调用双方约定。",
    "example": "从横坐标 10 取 3 个像素，实际是 10、11、12，右端点应为 12。传入 13 就多取一个。最敏感的用例是 1 × 1，转换后起点必须与终点重合。",
    "code": "def to_inclusive(x, y, width, height):\n    if width <= 0 or height <= 0:\n        raise ValueError(\"选区不能为空\")\n    return x, y, x + width - 1, y + height - 1\n\nprint(to_inclusive(10, 20, 3, 2))\nprint(to_inclusive(10, 20, 1, 1))",
    "language": "Python 3",
    "transfer": "遇到按“长度减一”编码的寄存器，先用较宽的整数校验可表示范围，再做减法。零长度直接相减可能在无符号整数上回绕。",
    "check": "给每个合法输入做反向换算，验证右端减左端加一等于原宽。传入宽度 0 应明确报错，不能顺手扩成一像素。",
    "source": [
      "重构指南 · 适配器的接口转换",
      "https://refactoring.guru/design-patterns/adapter"
    ]
  },
  "206": {
    "name": "装饰器模式",
    "problem": "预览渲染加上缓存后，用户点了两次，耗时日志却只有一条。日志包在哪里，决定你测到的是请求次数，还是确实执行过的计算次数。",
    "principle": "包装层保留原来的调用方式，决定何时把调用继续交给内层。缓存命中可直接返回，因此外层看到每次请求，缓存之内的日志只看到实际计算。这里用大写转换代替昂贵的渲染，避免图像依赖。",
    "example": "顺序请求两次同一个键。先记日志再查缓存会输出两次“外”，先查缓存再记日志只输出一次“内”。即使两种顺序返回的内容相同，也不能直接比较这两份统计。",
    "code": "from functools import lru_cache\ndef logged(tag, fn):\n    def call(key):\n        print(tag, key)\n        return fn(key)\n    return call\nouter = logged(\"外\", lru_cache(2)(str.upper))\ninner = lru_cache(2)(logged(\"内\", str.upper))\nfor fn in (outer, inner):\n    print(fn(\"a\"), fn(\"a\"))",
    "language": "Python 3",
    "transfer": "给驱动叠加重试与计时两层。计时包在重试外可测一次请求的总等待，放到里面才看得到各次尝试。记录日志本身也会影响测量。",
    "check": "把缓存容量改成 1，依次传入 a、b、a，两层日志各记三次。改回 2，核对内层只记两次，并解释哪一次省掉了计算。",
    "source": [
      "Python 文档 · 缓存装饰器的行为",
      "https://docs.python.org/zh-cn/3/library/functools.html#functools.lru_cache"
    ]
  },
  "207": {
    "name": "责任链模式",
    "problem": "给相册导出同时设单边尺寸上限和总像素上限。一张照片两项都超了，桌面版提示缩短最长边，批处理工具却只提示减少总像素，用户改完还得重试。",
    "principle": "先定规则，再定多处失败时哪个理由优先。下面采用遇到首个问题就停止的检查链，每个处理器决定继续或返回原因。若产品希望一次列出全部错误，就必须逐项收集，不能沿用提前停止的验收标准。",
    "example": "宽高都是 9000 的图同时超过 8192 边长和 5000 万像素。交换顺序，拒绝结果一样，提示不同。如果后面有创建文件、扣除额度等副作用，应在所有检查通过后才执行。",
    "code": "def edge(w, h):\n    if max(w, h) > 8192: return \"单边超限\"\ndef area(w, h):\n    if w * h > 50_000_000: return \"总像素超限\"\ndef inspect(w, h, rules):\n    for rule in rules:\n        reason = rule(w, h)\n        if reason: return reason\n    return \"通过\"\nfor r in ([edge, area], [area, edge]): print(inspect(9000, 9000, r))",
    "language": "Python 3",
    "transfer": "解析帧先确认最小长度，再读长度字段，再算校验。存在数据依赖的检查不能随意换序。用较窄整数算乘积时还要防溢出。",
    "check": "用正尺寸 8192 × 1、8193 × 1、8000 × 7000 分别得到通过、单边超限、总像素超限。再补一条正宽高规则并确定顺序。",
    "source": [
      "重构指南 · 责任链的两种处理方式",
      "https://refactoring.guru/design-patterns/chain-of-responsibility"
    ]
  },
  "208": {
    "name": "门面模式",
    "problem": "导出按钮与批处理脚本各自写压缩包。有时包里明明已有文件内容，却打不开，原因是一个入口在归档目录写完之前就取走了内存里的字节。",
    "principle": "把归档、生成内容摘要和关闭归档的顺序放进同一个入口，对外承诺返回完整的包或抛出错误。门面适合收拢稳定用法。若连裁剪、定价、网络上传都塞进去，入口就要承担太多变化。",
    "example": "下面在内存中打包清单和它的 SHA-256 摘要。退出 with 才写完 ZIP 目录，随后再次打开可列出两个文件。摘要便于核对内容，文件与摘要若能同时被改写，就不能据此验证来源。",
    "code": "from io import BytesIO\nfrom zipfile import ZipFile\nfrom hashlib import sha256\ndef bundle(data):\n    buf = BytesIO()\n    with ZipFile(buf, \"w\") as archive:\n        archive.writestr(\"list.txt\", data)\n        archive.writestr(\"digest.txt\", sha256(data).hexdigest())\n    return buf.getvalue()\nwith ZipFile(BytesIO(bundle(b\"photo\"))) as z: print(z.namelist())",
    "language": "Python 3",
    "transfer": "为采集和导出提供单一入口时，约定何时释放缓冲区、失败能否重试。实时路径若只负责排队，应把受理和完成分开返回。",
    "check": "把 return 向右缩进四格，提早取得字节，预期重开时出现 BadZipFile。恢复后读取 list.txt 并重新算摘要，与包内文本比较。",
    "source": [
      "Python 文档 · ZIP 关闭时写入归档记录",
      "https://docs.python.org/zh-cn/3/library/zipfile.html#zipfile.ZipFile.close"
    ]
  },
  "209": {
    "name": "发布订阅",
    "problem": "照片导出完成后，索引器和通知器都要收到同一条消息。如果让两个处理器从同一个工作队列取走消息，其中一个可能永远不知道这次导出完成了。",
    "principle": "发布者只指定主题，一个主题可分发给多个独立订阅。每个订阅有自己的消费进度。异步投递要另行选择保留时长、积压上限和重复处理规则。示例用两个内存队列模拟分发，进程退出后内容会丢失。",
    "example": "完成事件 A 被重复投递一次，接着投递 B。索引器按事件编号把两次 A 合成一次，通知器仍积压三条。编号必须标识一次业务事件，拿文件名做编号会误合并两次独立导出。",
    "code": "from collections import deque\ntopics = {\"导出完成\": [deque(), deque()]}\nfor event in (\"A\", \"A\", \"B\"):\n    for queue in topics[\"导出完成\"]:\n        queue.append(event)\nindex, notices = topics[\"导出完成\"]\ncompleted = set()\nwhile index:\n    completed.add(index.popleft())\nprint(sorted(completed), len(notices))",
    "language": "Python 3",
    "transfer": "显示和存储可分别订阅测量结果。显示允许只留最新值，存储积压却要报告丢失。多路队列若只传指针，还需管理共同读取的数据寿命。",
    "check": "让两个订阅引用同一个队列，索引处理后通知积压会变为 0。再换回独立队列，思考通知发送后、确认前断电，怎样避免重复通知。",
    "source": [
      "微软架构中心 · 发布订阅与投递保证",
      "https://learn.microsoft.com/zh-cn/azure/architecture/patterns/publisher-subscriber"
    ]
  },
  "210": {
    "name": "模板方法",
    "problem": "纯文本清单按名称排序，另一种清单却按导出完成顺序写入。同一批照片反复导出得到不同字节，核对内容时总有无关差异。",
    "principle": "把输入检查、排序、格式化和编码排成固定步骤，子类只实现格式化。要替换的是流程中的一个步骤。若只有这一处变化且不需要继承其他行为，传入一个策略函数更轻。Python 仍允许子类改写入口，需要用共同测试守住顺序。",
    "example": "输入 b、a，两种格式都要先得到 a、b。文本版逐行输出，数组版输出 JSON。两种格式之间的字节本就不同，应检查同一格式在输入顺序变化后能否保持一致。",
    "code": "import json\nclass Manifest:\n    def build(self, names):\n        if not names: raise ValueError(\"空清单\")\n        return self.render(sorted(names)).encode(\"utf-8\")\nclass Text(Manifest):\n    def render(self, items): return \"\\n\".join(items)\nclass Array(Manifest):\n    def render(self, items): return json.dumps(items)\nprint(Text().build([\"b\", \"a\"]), Array().build([\"b\", \"a\"]))",
    "language": "Python 3",
    "transfer": "在 C 中可由固定入口安排校验、写入和回读，只暴露介质相关的回调。若不同介质连提交顺序都不同，需重新划分流程，避免硬塞空回调。",
    "check": "交换输入次序后两种输出各自不变，传入空列表都应抛出异常。再试名称含换行符的文件，说明为什么逐行格式还需要转义约定。",
    "source": [
      "重构指南 · 模板步骤和策略的区别",
      "https://refactoring.guru/design-patterns/template-method"
    ]
  },
  "301": {
    "name": "接口幂等性",
    "problem": "报表服务已经创建了任务，响应却在返回途中丢失。客户端重发一次，怎样避免两个任务都进队列？",
    "principle": "为一次提交意图分配一个键，重试沿用。把账户、操作、键组成唯一约束，连同请求指纹、任务编号在同一事务内保存。并发请求由数据库裁决谁先创建。相同键携带不同参数时拒绝，键过期后要重新核对业务结果。",
    "example": "第一次导出第 7 页得到任务 42。丢掉响应，原样重发仍得到 42。把页码改成 8 却沿用旧键，返回冲突。重新导出同一页属于新意图，分配新键。",
    "code": "事务开始\n    行 = 创建任务或取已有行(账户, 操作, 键, 参数指纹)\n    如果 行.指纹 != 参数指纹 则回滚并返回冲突\n事务提交\n返回 行.任务编号",
    "language": "事务伪代码",
    "transfer": "标定工具写参数时保留命令序号，设备回传上次结果。重启丢失去重表后，先读回参数再决定是否重发。",
    "check": "让两个线程同时提交同键同参，断言任务表只有一行。断开其中一个连接后重试，编号仍应相同。",
    "source": [
      "Stripe · 用幂等键重试请求",
      "https://docs.stripe.com/api/idempotent_requests"
    ]
  },
  "302": {
    "name": "契约优先",
    "problem": "音频剪辑器接受长度 250。前端当成毫秒，后端按秒截取。两边都传了整数，为什么联调还会出错？",
    "principle": "先用接口描述规范（OpenAPI）约定单位、范围、是否可缺省及错误响应，再据此生成模拟服务与边界测试。结构校验能发现类型和范围错误，无法证明内部换算正确，还要给出可独立计算的输入输出对。",
    "example": "约定 duration_ms 接受 1 到 60 000 的整数。对每秒 48 000 个采样点的单声道音频，取开头 250 毫秒应返回 12 000 点。若实现返回 250 点，结构正确也得判失败。",
    "code": "type: object\nrequired: [duration_ms]\nproperties:\n  duration_ms:\n    type: integer\n    minimum: 1\n    maximum: 60000\n    description: 从片段起点开始的毫秒数",
    "language": "OpenAPI 3.1 · YAML 片段",
    "transfer": "将帧字段的位宽、符号、字节序和比例写进同一份描述，用已知字节串交叉验证上下位机。两端都靠同一个生成器可能共享错误。",
    "check": "试缺字段、空值、0、1、60 000 和 60 001。应只接受 1 和 60 000，再核对 250 毫秒对应的采样点数。",
    "source": [
      "OpenAPI 3.1.1 · 接口描述规范",
      "https://spec.openapis.org/oas/v3.1.1.html"
    ]
  },
  "303": {
    "name": "游标分页",
    "problem": "事件监控页按时间倒序滚动。读取第二页前顶部插入一条新事件，按行数跳过第一页会把上一页末行再展示一次。",
    "principle": "游标记录上页最后一行的排序值，用唯一编号打破同一时刻的平局。排序列须非空、顺序稳定，索引应匹配筛选条件和排序。游标还要绑定原筛选条件。要精确复现某一时刻的全集，需额外固定快照。",
    "example": "第一页末行是 (100, 8)，下一行是 (100, 7)。只比较时间小于 100 会漏掉编号 7。按整对数值比较，新增的 (101, 9) 也不会挤乱第二页。",
    "code": "SELECT tick, id, message\nFROM events\nWHERE stream_id = 7 AND (tick, id) < (100, 8)\nORDER BY tick DESC, id DESC\nLIMIT 20;",
    "language": "PostgreSQL",
    "transfer": "环形日志用启动代号加单调序号定位，别只存会回绕的物理槽号。旧记录已被覆盖时，明确报告缺口。",
    "check": "插入三条同时间记录，把每页限制改成两条。翻页前再插入更新记录，原三条应各出现一次。",
    "source": [
      "PostgreSQL 18 · 多列逐项比较",
      "https://www.postgresql.org/docs/18/functions-comparisons.html"
    ]
  },
  "304": {
    "name": "统一错误码",
    "problem": "协作文档保存失败。界面需要区分版本冲突和无权修改，原来的判断依赖“请刷新”几个字，换成英文就失效了。",
    "principle": "采用统一的问题详情格式。实际响应状态码表达通用语义，稳定的 type 标识具体问题，detail 供人阅读，instance 对应这次失败。客户端按类型决定下一步，遇到未知类型保留草稿并提示，避免自动覆盖。",
    "example": "提交版本 7 时服务端已到 8，接口按约定返回 409 和版本冲突类型。界面可以取回新版本供合并。如果返回 403，继续读写重试都解决不了授权问题。",
    "code": "{\n  \"type\": \"https://example.org/problems/revision-conflict\",\n  \"status\": 409,\n  \"detail\": \"文档在你编辑期间已有更新。\",\n  \"instance\": \"/errors/586\",\n  \"currentRevision\": 8\n}",
    "language": "JSON · application/problem+json",
    "transfer": "串口工具按稳定的故障码区分忙、范围错误和版本冲突，中文解释单独维护。收到未知码保留原始数值，避免误归为成功。",
    "check": "替换文案、删除 detail，合并入口仍须出现。再改成未知类型，确认草稿还在且没有触发盲目重试。",
    "source": [
      "RFC 9457 · HTTP 接口的问题详情",
      "https://www.rfc-editor.org/rfc/rfc9457.html"
    ]
  },
  "305": {
    "name": "条件请求 ETag",
    "problem": "编辑器每次切回窗口都下载整份配置，耗费带宽。直接沿用本地副本，又可能覆盖同事刚保存的更新。",
    "principle": "服务端用实体标签（ETag）标记资源的一种表示。读取时带 If-None-Match，命中后用 304 和本地正文。提交修改时带强标签 If-Match，服务端把比较和写入作为一个原子步骤。弱标签不能用于要求强匹配的写入保护。",
    "example": "客户端缓存 v7，复查时仍是 v7，收到 304，无正文。若别人随后保存成 v8，带 v7 修改会得到 412，须先取新内容再合并。",
    "code": "GET /config HTTP/1.1\nHost: example.org\nIf-None-Match: \"v7\"\n\nPUT /config HTTP/1.1\nHost: example.org\nIf-Match: \"v7\"\nContent-Length: 2\n\n{}",
    "language": "HTTP · 两次请求",
    "transfer": "上位机先读参数代号，写入时带预期代号，让设备在同一临界区完成核对与提交。计数器重置或回绕会让旧代号复用。",
    "check": "两个客户端均读取 v7，先后写不同内容。首个成功后第二个应被拒绝。清空本地正文再读时，不应继续带旧标签。",
    "source": [
      "RFC 9110 · 条件请求与匹配规则",
      "https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1"
    ]
  },
  "306": {
    "name": "接口版本控制",
    "problem": "视频工具从整毫秒切换到微秒定位。若直接让同名整数值扩大一千倍，旧插件仍能读取，却会把字幕放到错误位置。",
    "principle": "兼容性取决于旧调用者能观察到的语义。若必须改变既有单位，保留旧入口和取整规则，在新主版本显式给出新单位。内部只存一套精确值，分别在边界转换。并行维护有成本，依据旧版本调用量安排退役。",
    "example": "内部起点为 1 501 微秒。旧版按约定向下取整显示 1 毫秒，新版返回 1 501 微秒。若只需增加可选字段且旧端能忽略它，可先评估在原版本扩展。",
    "code": "def present(us, version):\n    if version == 1:\n        return {\"start_ms\": us // 1000}\n    if version == 2:\n        return {\"start_us\": us}\n    raise ValueError(\"不支持的主版本\")",
    "language": "Python · 非负时间",
    "transfer": "先协商设备支持的协议版本再选择报文解码器，内部统一到同一时间基准。收到未知布局时不要猜字段宽度。",
    "check": "分别输入 999、1 000、1 001。旧版应看到 0、1、1，第二版须保留原值。请求版本 3 时应走明确的错误分支。",
    "source": [
      "Google AIP-185 · 接口版本策略",
      "https://google.aip.dev/185"
    ]
  },
  "307": {
    "name": "请求批处理",
    "problem": "素材列表要查几十张缩略图的处理状态。逐条请求往返多，合并后外层返回成功，仍有一张始终空白。",
    "principle": "每个子请求带独立编号，按编号配对结果并检查子状态，不能假定响应顺序。限制批量大小和等待时间。合并传输并不提供事务保证，重试前还要看该子操作是否允许重复执行。",
    "example": "发出 a、b、c 三个独立读取，返回顺序是 c、a、b，状态分别为 200、200、429。只有 b 被限流，按服务端等待提示单独重试。若整批重发，a、c 又消耗一次配额。",
    "code": "wanted = [\"a\", \"b\", \"c\"]\nrows = [(\"c\", 200), (\"a\", 200), (\"b\", 429)]\nreply = dict(rows)\nassert len(reply) == len(rows) and set(reply) == set(wanted)\nretry = [i for i in wanted if reply[i] == 429]\nassert retry == [\"b\"]",
    "language": "Python · 模拟只读批次自测",
    "transfer": "串口连续读多个寄存器时给各段保留地址与状态。整包太大会拖住高优先级命令，需测最坏等待时间。",
    "check": "将 c 替换成第二个 a，核对用例会在配对处失败。再增大批次，比较总耗时和第一项可用时间。",
    "source": [
      "Microsoft Graph · 批量请求与逐项响应",
      "https://learn.microsoft.com/en-us/graph/json-batching"
    ]
  },
  "308": {
    "name": "服务端推送 SSE",
    "problem": "音频转写需要几分钟。浏览器只想跟踪进度，每秒轮询很浪费，连接中断后又怕错过完成事件。",
    "principle": "服务端发送事件（SSE）用一条文本流逐条传递更新，事件用空行分隔。浏览器重连时可带上次事件编号。服务端仍需保留一段历史并从该处续发，若超出保存范围就返回完整快照。取消操作可单独发普通请求。",
    "example": "任务 8 在事件 41 时进度为 70%，断线期间到达 42 和 43。若历史还在，重连补发两条。若仅剩 43，就用最终状态恢复，不能假装中间过程完整。",
    "code": "const stream = new EventSource(\"/jobs/8/events\")\nlet last = -1\nstream.onmessage = event => {\n  const seq = Number(event.lastEventId)\n  if (seq <= last) return\n  const state = JSON.parse(event.data)\n  render(state)\n  last = seq\n  if (state.done) stream.close()\n}",
    "language": "JavaScript · 约定为单调数字编号的状态快照",
    "transfer": "调试网关可以把设备遥测转换成网页状态流。高频原始波形单独落盘，界面限速显示，避免积压。",
    "check": "依次投递编号 41、43、42，进度应停在 43 对应状态。若传的是增量，遇到缺号应先补齐，不能直接跳过。",
    "source": [
      "HTML 标准 · 事件流与重连",
      "https://html.spec.whatwg.org/multipage/server-sent-events.html"
    ]
  },
  "309": {
    "name": "Webhook 回调",
    "problem": "云端渲染完成后要通知素材库。接收端已经生成记录却没来得及应答，发送方再次回调，素材库出现两条记录。",
    "principle": "回调是服务间主动发起的请求。接收端先按发送方规范校验原始请求签名和时间，再把事件编号与待办内容一起持久化，成功后尽快应答。后台处理也要按业务键去重，重复投递和不同事件指向同一结果是两种情况。",
    "example": "事件 e7 通知任务 j3 完成，第一次应答丢失。重发 e7 只留下一个待办。若另一个事件 e8 也指向 j3 的同一产物，最终素材表靠任务与产物标识约束为一条。",
    "code": "事件 = 验签并校验时间(原始请求体, 请求头)\n如果校验失败则拒绝\n事务开始\n    按来源和事件编号唯一写入待办(事件)\n事务提交成功后返回 204\n后台按任务和产物编号幂等入库",
    "language": "接收端伪代码",
    "transfer": "让联网网关代收长任务回执，设备只拉取已确认的结果。网关掉电前必须持久化已应答的待办。",
    "check": "在提交之前与提交之后分别模拟断电。前者靠重发补回，后者重发不重复入队。再检查后台处理中断后能否继续。",
    "source": [
      "Stripe · 回调验签、重复事件与异步处理",
      "https://docs.stripe.com/webhooks"
    ]
  },
  "310": {
    "name": "优雅字段演进",
    "problem": "导出服务新增状态“等待资源”。旧客户端只认识“运行”和“完成”，把所有非运行状态都当成完成，开始下载半成品。",
    "principle": "新增字段或枚举值也可能破坏旧代码。先明确缺省值、空值、未知值分别表示什么，保留原字段含义。若无法升级旧客户端，可保留旧状态集合，把细分原因放在可选字段中，前提是旧端允许额外字段。",
    "example": "旧协议将所有未完成任务归为 running。新版仍返回 running，额外给出 reason=queued。只有明确的 done 才提供下载。若旧解析器拒绝未知字段，就需要协商能力或分版本。",
    "code": "def action(reply):\n    state = reply.get(\"state\")\n    if state == \"done\":\n        return \"下载\"\n    if state == \"running\":\n        return \"排队\" if reply.get(\"reason\") == \"queued\" else \"处理中\"\n    return \"状态未知，保留任务\"",
    "language": "Python",
    "transfer": "扩展帧可按类型和长度跳过可选字段。未知字段会改变已有值的解释时，必须拒绝旧格式解码或升级协议。",
    "check": "用旧、新两套解析器分别读取缺少 reason、含 queued 和陌生状态三份样本，记录能否解析与是否错误触发下载。",
    "source": [
      "Google AIP-180 · 向后兼容与扩展枚举",
      "https://google.aip.dev/180"
    ]
  },
  "401": {
    "name": "联合索引",
    "problem": "素材库每次只展示某位作者最新的 20 次发布。给作者编号和发布时间各建一个索引，为什么还可能先读出上万行再排序？",
    "principle": "多列有序索引按键依次排列。先把等值筛选的作者编号放在首列，后接发布时间与唯一编号，同一作者内部已有所需顺序。匹配的查询可读够 20 行就停。每多建一个索引都会增加插入维护成本。",
    "example": "作者 7 共有一万次发布，其中两条发布时间相同。只按时间排，边界次序不稳定。加入编号作为次序后，时间相同时编号 12 排在 11 前面，下一页也可沿同一对值继续。",
    "code": "CREATE INDEX posts_recent\nON posts(author_id, published_at DESC, id DESC);\nEXPLAIN (ANALYZE, BUFFERS)\nSELECT id, published_at FROM posts\nWHERE author_id = 7\nORDER BY published_at DESC, id DESC\nLIMIT 20;",
    "language": "PostgreSQL · 实验库",
    "transfer": "离线记录按通道和时间建立稀疏目录，可加速查单通道片段。若经常跨通道同步回放，单按通道聚集反而增加跳读。",
    "check": "在足量样本上比较建索引前后的执行计划，看显式排序、访问页数和写入耗时。小表选择顺序扫描也可能更快。",
    "source": [
      "PostgreSQL 18 · 索引顺序与行数限制",
      "https://www.postgresql.org/docs/18/indexes-ordering.html"
    ]
  },
  "402": {
    "name": "最左前缀原则",
    "problem": "事件表的索引按地区、设备、时间排列。只给设备编号查最近记录，测试环境能走索引，上线后却改成全表扫描。",
    "principle": "前导列上的相等条件最容易收紧扫描区间。跳过首列时，目标可能散在许多区间。PostgreSQL 18 对某些分布可尝试跳跃扫描，分别定位不同前缀下的匹配项。是否划算取决于不同前缀数量与代价估算。",
    "example": "两个地区意味着可尝试两次前缀定位。把地区改成十万个门店，重复定位可能更贵。若常按设备独立查，另建以设备开头的索引再比较。",
    "code": "CREATE INDEX events_place\nON events(region, device_id, tick);\nANALYZE events;\nEXPLAIN (ANALYZE, BUFFERS)\nSELECT tick FROM events\nWHERE device_id = 23 AND tick >= 900;",
    "language": "PostgreSQL 18 · 实验库",
    "transfer": "同一个多维排序文件按站点分段，省略站点就要查多个段。可用每段摘要排除无关段，但要核算目录占用。",
    "check": "固定总行数与目标命中行数，改变地区数量并刷新统计。记录扫描页数、执行计划与延迟，别只盯计划里有没有索引字样。",
    "source": [
      "PostgreSQL 18 · 多列索引与跳跃扫描",
      "https://www.postgresql.org/docs/18/indexes-multicolumn.html"
    ]
  },
  "403": {
    "name": "覆盖索引",
    "problem": "下载记录页只显示文件编号和状态。执行计划已写着 Index Only Scan，为什么仍出现读取数据表的计数？",
    "principle": "覆盖索引把查询所需字段放进索引，INCLUDE 中的附带列不会参与定位或排序。PostgreSQL 还得确认行版本对当前查询可见。只有对应表页可直接确认全部可见时，才可省下回表核验。",
    "example": "归档表几乎不改，维护后访问堆表的次数可能接近 0。刚更新一批状态，即便投影字段完全一样，相关表页也可能需要重新核对。把经常修改的大字段塞进索引还会增加写入。",
    "code": "CREATE INDEX downloads_list\nON downloads(owner_id, file_id) INCLUDE (status);\nEXPLAIN (ANALYZE, BUFFERS)\nSELECT file_id, status FROM downloads\nWHERE owner_id = 7\nORDER BY file_id LIMIT 100;",
    "language": "PostgreSQL · 实验库",
    "transfer": "日志目录附带状态摘要可减少读取长记录的次数。状态可变时必须维护一致性，摘要过旧就需查原记录。",
    "check": "在无长事务的实验表上比较维护后和批量更新后的执行计划。若使用仅索引扫描，查看 Heap Fetches 回表次数，再测索引体积。",
    "source": [
      "PostgreSQL 18 · 覆盖索引与可见性",
      "https://www.postgresql.org/docs/18/indexes-index-only-scans.html"
    ]
  },
  "404": {
    "name": "防 N+1 查询",
    "problem": "列表先读 50 本相册，再逐本访问封面集合。界面代码只有两行，数据库日志却显示一次列表查询和 50 次关联查询。",
    "principle": "对象关系映射工具可能在第一次访问关联属性时才发查询。批量预取先查父记录，再按一批父键查子记录，在内存分组。直接联表也能减少往返，但一对多会复制父行，尤其要留意父行很宽的情况。",
    "example": "50 本相册各有 4 张候选封面。在新会话里逐个懒加载会发出 51 次读取。单批预取可缩到 2 次。若界面只显示每本封面总数，直接按相册聚合还能少传 200 张候选的详情。",
    "code": "from sqlalchemy import select\nfrom sqlalchemy.orm import selectinload\nstmt = (select(Album)\n        .order_by(Album.id).limit(50)\n        .options(selectinload(Album.covers)))\nalbums = session.scalars(stmt).all()\ncounts = [len(a.covers) for a in albums]",
    "language": "Python · SQLAlchemy 2.0 片段",
    "transfer": "调试面板先读设备清单再逐项要参数也会产生同类往返。批量读取要限制响应尺寸，并标出采样时间差。",
    "check": "在独立新会话中比较懒加载、批量预取和聚合查询。验证计数一致，包括零封面的相册，再记录请求次数和传输字节数。",
    "source": [
      "SQLAlchemy · 关联对象加载策略",
      "https://docs.sqlalchemy.org/en/20/orm/queryguide/relationships.html"
    ]
  },
  "405": {
    "name": "悲观锁与乐观锁",
    "problem": "两位编辑同时打开版本 7 的文章，各自保存后，后提交的人悄悄覆盖了先提交的修改。要不要打开页面就锁住这一行？",
    "principle": "乐观并发控制把读到的版本写进更新条件，更新零行就核对冲突或删除。悲观锁用 SELECT FOR UPDATE 在短事务内先取得写入资格，再读改写。不要让数据库锁跨越人工编辑时间，选择时比较冲突重做成本和等待代价。",
    "example": "两个更新都带版本 7。在默认读已提交隔离下，首个提交到 8 后，后一个匹配不到旧行，收到空结果。若第二次只按编号更新，版本号递增也拦不住覆盖。",
    "code": "UPDATE articles\nSET title = '校订稿', revision = revision + 1\nWHERE id = 9 AND revision = 7\nRETURNING revision;",
    "language": "PostgreSQL · 乐观更新",
    "transfer": "配置工具读取参数时携带版本，设备提交时原子比较并递增。若有本地按键修改参数，那条写路径也必须推进版本。",
    "check": "在两个会话分别按旧版本提交不同标题，确认只有一个成功。再在实验库先用行锁保持事务，观察另一更新何时解除等待。",
    "source": [
      "PostgreSQL 18 · 行锁与阻塞条件",
      "https://www.postgresql.org/docs/18/explicit-locking.html"
    ]
  },
  "406": {
    "name": "事务 ACID",
    "problem": "发布文章时既要更新状态，又要记下待通知事件。若数据库只保存了前者，订阅者将永远收不到更新。",
    "principle": "原子性让两项修改同成同败。一致性要靠约束与业务判断维持。隔离性取决于隔离级别。持久性要求在相应故障与持久化配置下兑现已提交结果。把待办记录放进同一事务，实际外发留给提交后的工作进程。",
    "example": "草稿 9 第一次发布，恰好写入一条待办。重复请求时状态已变，更新零行，也不会多写待办。若插入待办失败，事务回滚后文章仍是草稿。外发成功后进程崩溃，仍需接收方去重。",
    "code": "BEGIN;\nWITH changed AS (\n  UPDATE articles SET state = 'published'\n  WHERE id = 9 AND state = 'draft'\n  RETURNING id\n)\nINSERT INTO outbox(article_id)\nSELECT id FROM changed;\nCOMMIT;",
    "language": "PostgreSQL · 同库待发表",
    "transfer": "设备保存参数和待上报标志时也要考虑断电窗口。双槽提交需单独证明写入顺序和恢复规则，数据库事务无法覆盖物理动作。",
    "check": "分别模拟插入失败、重复发布和通知后未标记完成。前两种核对两张表，第三种核对消费端是否重复执行。",
    "source": [
      "PostgreSQL 18 · 事务边界与提交",
      "https://www.postgresql.org/docs/18/tutorial-transactions.html"
    ]
  },
  "407": {
    "name": "逻辑软删除",
    "problem": "团队删除一个名为“周报”的模板后，新建同名模板被唯一约束拦住。若直接移除唯一约束，两人又可能同时建出两个活跃版本。",
    "principle": "用删除时间记录模板退出使用的时刻。查询明确筛掉已删除项，用部分唯一索引只约束活跃行。恢复也是一次重新竞争名称的写入。要约定冲突策略、依赖关系和最终清理时间，软删除仍然保留原始数据。",
    "example": "编号 4 被删除后，编号 9 可使用同一团队和名称。此时直接恢复 4 会违反唯一约束，应先改名或取消恢复。旧历史记录仍按编号 4 关联，不能改按同名找 9。",
    "code": "CREATE UNIQUE INDEX templates_live\nON templates(team_id, name)\nWHERE deleted_at IS NULL;\nUPDATE templates SET deleted_at = CURRENT_TIMESTAMP\nWHERE id = 4 AND deleted_at IS NULL;",
    "language": "PostgreSQL · 假定团队和名称非空",
    "transfer": "离线工具用墓碑记录向其他副本传播删除。过早清理墓碑可能让旧副本把记录重新同步回来。",
    "check": "按删除、同名新建、恢复旧项的顺序操作，前两步成功、第三步冲突。再查归档记录能否追溯原编号。",
    "source": [
      "PostgreSQL 18 · 部分唯一索引",
      "https://www.postgresql.org/docs/18/indexes-partial.html"
    ]
  },
  "408": {
    "name": "范式与反范式",
    "problem": "课程平台把讲师名字复制进每条选课记录。讲师更名后，列表有新有旧。可历史证书上的签名又必须保持签发时的文字。",
    "principle": "先判断字段依赖哪个事实。当前姓名由讲师编号决定，应归到讲师表。若为了少做关联而复制当前姓名，就引入了需要同步的冗余。签发时的姓名依赖那次签发，属于单独的历史事实，更新规则完全不同。",
    "example": "讲师 7 从“甲”改为“乙”。课程详情通过关联显示“乙”，旧证书仍显示“甲”。若用一条批量更新同步所有姓名，历史证书也会被误改。",
    "code": "SELECT c.id,\n       t.name AS current_name,\n       c.name_at_issue AS signed_name\nFROM certificates AS c\nJOIN teachers AS t ON t.id = c.teacher_id\nWHERE c.id = 16;",
    "language": "SQL",
    "transfer": "分析历史记录时保留采集当时的标定版本和系数快照。若始终用最新系数重算，回放就无法解释当时的读数。",
    "check": "修改讲师姓名，再比较旧证书和新证书。若另存当前姓名加速列表，设计一次更新中断试验并列出修复办法。",
    "source": [
      "Microsoft Learn · 数据规范化与冗余",
      "https://learn.microsoft.com/en-us/previous-versions/troubleshoot/microsoft-365/microsoft-365-apps/access/database-normalization-description"
    ]
  },
  "409": {
    "name": "读写分离",
    "problem": "用户刚把文章改到第 8 版，刷新却看到第 7 版。几秒后内容又恢复了。到底是数据丢了，还是读到了另一台服务器？",
    "principle": "异步复制允许主库完成提交时副本尚未追上。写后立即核对的请求可读主库，或要求副本达到会话记录的最低版本。等待需设上限，超时回主库或明确提示暂不可读。固定睡眠无法证明副本已追上。",
    "example": "写入返回文章版本 8。副本只有 7 时，编辑页面回到主库读取，允许短暂陈旧的浏览榜仍可走副本。这种按单篇版本检查的方法无法保证跨多篇文章的一致快照。",
    "code": "def read_after_write(key, required):\n    copy = replica.get(key)\n    if copy is not None and copy.revision >= required:\n        return copy\n    return primary.get(key)",
    "language": "Python · 假定主库未切换，版本单调且编号不复用",
    "transfer": "上位机发完配置命令后，周期上报可能还携带旧配置。回读时比较生效代号，区分命令已接收和参数已生效。",
    "check": "让模拟副本依次返回不存在、7、8。最低版本给 8，前两次应读取主库，最后一次直接接受副本。",
    "source": [
      "PostgreSQL 18 · 异步复制与陈旧读取",
      "https://www.postgresql.org/docs/18/high-availability.html"
    ]
  },
  "410": {
    "name": "版本化迁移脚本",
    "problem": "音频库要把片段长度从毫秒改为微秒。新旧程序会并行运行一段时间，直接改列名会让旧程序启动后立即报错。",
    "principle": "迁移按版本记录执行历史和校验值，已应用的脚本保持不变。先加可空新列，过渡版仍以旧值为准并双写。等旧写入者退出，再完整核对、回填和切换读取。确认回退窗口结束后才移除旧列。",
    "example": "原值 250 毫秒应迁到 250 000 微秒。若旧程序在回填后又写入 251，旧列与新列就分叉了。只补空值会漏掉这行。切换前需重算差异，期间先别开放亚毫秒精度。",
    "code": "-- V012__add_duration_us.sql\nALTER TABLE clips ADD COLUMN duration_us bigint;\n-- V013__reconcile_duration.sql  旧写入者退出后\nUPDATE clips\nSET duration_us = duration_ms::bigint * 1000\nWHERE duration_us IS DISTINCT FROM duration_ms::bigint * 1000;",
    "language": "PostgreSQL · 两次独立迁移，小表实验",
    "transfer": "固件升级时按版本逐步转换非易失参数，保留旧区直到确认新格式可读。格式升级成功后还要验证旧程序能否回退。",
    "check": "从空库和带旧数据的库分别升级，比较结构与换算结果。在过渡期模拟旧版最后一次写入，核对切换前无差异。",
    "source": [
      "Flyway · 版本化迁移与历史校验",
      "https://documentation.red-gate.com/flyway/flyway-concepts/migrations/versioned-migrations"
    ]
  },
  "501": {
    "name": "缓存穿透",
    "problem": "构建报告已归档，旧链接还在被反复打开。正常报告只读一次存储，偏偏不存在的 42 号报告每次都要查询。为什么？",
    "principle": "缓存未命中只说明本地没有答案。权威存储确认「不存在」也算一种答案，可单独保留几秒。查库超时仍属未知，别当成不存在。若请求的编号各不相同，这种做法会占满缓存却几乎没有命中。",
    "example": "模拟第 0、1、2、3 秒查询同一个空编号。未找到的结果保留 3 秒，实际只在第 0 和第 3 秒查库。如果第 2 秒刚生成报告，那一次会看不到它。",
    "language": "Python 3",
    "code": "reports, absent = {}, {}\nfor t in range(4):\n    if t == 2:\n        reports[42] = \"v1\"\n    if t < absent.get(42, 0):\n        print(t, \"命中不存在记录\")\n        continue\n    print(t, \"查库\", reports.get(42))\n    if 42 not in reports:\n        absent[42] = t + 3",
    "transfer": "离线调试工具可短暂记住固件不支持的可选参数。换固件要换缓存键，链路超时不能算作参数不支持。",
    "check": "新建报告时加上 absent.pop(42, None)，确认第 2 秒就能读到 v1。再换成每次查询不同编号，统计实际查库次数。",
    "source": [
      "AWS 工程手册 · 负缓存的有效期与故障处理",
      "https://aws.amazon.com/builders-library/caching-challenges-and-strategies/"
    ]
  },
  "502": {
    "name": "缓存击穿",
    "problem": "两个窗口同时打开同一份报告。缓存刚过期，第一次重新渲染要等 800 毫秒。第二个请求该排队、再算一遍，还是直接取第一个结果？",
    "principle": "如果输出只取决于同一个键，可把重叠请求合并成一次计算。首个调用登记任务，后来者共享结果或错误。这里用单线程事件循环演示登记，真正并发时检查与登记必须原子完成，结束后要移除任务。",
    "example": "甲、乙都要报告 42，丙要 99。下面只启动两次渲染，42 完成时通知两个人。若乙请求不同页码，却仍按报告号合并，就会拿错页。",
    "language": "Python 3",
    "code": "waiting = {}\nfor user, report in [(\"甲\", 42), (\"乙\", 42), (\"丙\", 99)]:\n    group = waiting.setdefault(report, [])\n    group.append(user)\n    if len(group) == 1:\n        print(\"启动渲染\", report)\nfor report in list(waiting):\n    print(\"交付\", report, waiting.pop(report))",
    "transfer": "调试面板的多个视图可共用一次寄存器快照。若某个读操作会清掉标志，必须先约定快照的归属与采样时刻。",
    "check": "把键换成「报告号、页码、访问范围」。同页同权限只启动一次，跨页不能合并。模拟失败后重新请求，确认会重新启动。",
    "source": [
      "Go 扩展库 · singleflight 的同键请求合并",
      "https://pkg.go.dev/golang.org/x/sync/singleflight"
    ]
  },
  "503": {
    "name": "缓存雪崩",
    "problem": "发布时预热了 1,000 份热报告，保存期统一设为 60 秒。即便每份只允许一个渲染任务，第 60 秒仍可能同时启动 1,000 个任务。",
    "principle": "给不同键的失效时间加抖动，把刷新需求摊开。若数据最多允许保留 60 秒，就从 60 秒向前随机扣减。提前刷新会增加总工作量，缓存节点整体宕机时还需要独立的回源并发上限。",
    "example": "把有效期均匀分到 41～60 秒，每秒期望 50 份失效。用 Python 3.12 的固定随机种子模拟，峰值从 1,000 份降到 67 份。这里统计的是过期量，冷门数据要等下次请求才会重新读取。",
    "language": "Python 3",
    "code": "from collections import Counter\nfrom random import Random\nrng = Random(7)\nfixed = Counter([60] * 1000)\nspread = Counter(rng.randint(41, 60) for _ in range(1000))\nfor times in (fixed, spread):\n    print(\"峰值\", max(times.values()), \"最晚\", max(times))",
    "transfer": "大量设备上电后同时请求配置，也可错开首次刷新。控制任务的采样时刻有严格相位要求，不能照搬这种抖动。",
    "check": "把下限改成 56 秒，比较峰值和平均有效期。假定过期后立刻要刷新，服务每秒能处理 80 份，哪一种安排会持续积压？",
    "source": [
      "AWS 数据库技术博客 · 分散缓存过期时刻",
      "https://aws.amazon.com/blogs/database/optimize-llm-response-costs-and-latency-with-effective-caching/"
    ]
  },
  "504": {
    "name": "布隆过滤器",
    "problem": "离线归档有上百万个报告号，完整索引装不进内存。大量请求的报告根本不存在，能否在读磁盘前先排除一批？",
    "principle": "给每个编号算出多个位下标，写入时把对应位全部置一。只要有一位为零，就能排除已完整登记的集合成员。全为一时仍须查原表，因为不同编号可能分别贡献这些位。漏登记的新数据不受这个保证保护。",
    "example": "用 8 位小模型看碰撞。17 点亮第 1、2 位，35 点亮第 3、4 位。没登记的 25 恰好检查第 1、3 位，会误判为可能存在。40 则被排除。",
    "language": "Python 3",
    "code": "def mask(x):\n    a, b = x % 8, (x // 8) % 8\n    return (1 << a) | (1 << b)\nbits = mask(17) | mask(35)\nfor x in [17, 35, 25, 40]:\n    print(x, (bits & mask(x)) == mask(x))",
    "transfer": "可给离线数据包做粗筛，再按完整编号查目录。示例只拆低位来制造碰撞，正式选型要测真实编号分布和误判率。",
    "check": "加入 25 后，直接清掉 17 用过的两位，再查 25。解释为何删除一个成员可能误伤另一个，以及何时必须重建过滤器。",
    "source": [
      "Redis 数据结构手册 · 布隆过滤器的查询语义",
      "https://redis.io/docs/latest/develop/data-types/probabilistic/bloom-filter/"
    ]
  },
  "505": {
    "name": "令牌桶限流",
    "problem": "报告导出服务平时只扛得住每秒 2 次任务，但操作员希望空闲后一次下载 3 份。怎样允许短时突发，又不把空闲时间攒成无限额度？",
    "principle": "桶容量决定能立刻花掉的额度，补充速率约束长期平均。按经过的时间补充并封顶，放行才扣减。这里用单调毫秒时间和千分之一枚令牌做整数运算，避免频繁查询时反复舍掉小数。",
    "example": "初始 3 枚。第 0 毫秒的 4 次请求只放行前三次。到 250 毫秒攒到半枚，仍拒绝。到 500 毫秒刚好能放行一次。任意一秒内允许的数量可以超过 2。",
    "language": "Python 3",
    "code": "credit, last = 3000, 0\nfor t in [0, 0, 0, 0, 250, 500]:\n    credit = min(3000, credit + 2 * (t - last))\n    last = t\n    allow = credit >= 1000\n    if allow:\n        credit -= 1000\n    print(t, allow, credit)",
    "transfer": "限制诊断日志时可按字节计费。长报文若超过桶容量会永远等不到额度，需拆分或单独处理，并检查计时器回绕。",
    "check": "改成每 1 毫秒请求一次，运行至第 1,000 毫秒。初始满桶应总计放行 5 次。若每轮把不足一枚的余额清零，会剩几次？",
    "source": [
      "Go 扩展库 · 令牌桶的平均速率和突发容量",
      "https://pkg.go.dev/golang.org/x/time/rate"
    ]
  },
  "506": {
    "name": "滑动窗口限流",
    "problem": "每秒最多允许 3 次导出。一个自然秒结束前交 3 次，下一个自然秒开始就再交 3 次，服务会在几毫秒里收到 6 次。如何执行严格的滚动上限？",
    "principle": "保存已放行事件的时间，每次删除早于或等于窗口左边界的记录，再检查剩余数量。这里的窗口为左开右闭，恰好一秒前的请求不再计数。精确日志占用随限额增长，跨进程时要让清理、计数、写入不可分割。",
    "example": "在 995、998、999 毫秒分别通过一次。第 1,000 毫秒处于新的自然秒，滑动窗口仍拒绝它。到 1,995 毫秒，首条记录刚好出窗，才空出一个名额。",
    "language": "Python 3",
    "code": "from collections import deque\ntimes = deque()\nfor t in [995, 998, 999, 1000, 1995]:\n    while times and times[0] <= t - 1000:\n        times.popleft()\n    allow = len(times) < 3\n    if allow:\n        times.append(t)\n    print(t, allow, list(times))",
    "transfer": "限制设备复位或重试次数时，时间戳可放进定长环形队列。要先决定多个同毫秒事件是否各占一次，防止被去重。",
    "check": "输入改为 [0, 0, 0, 999, 1000]，预期只拒绝第 4 次。把清理条件由小于等于改为小于，定位多拒绝的那一次。",
    "source": [
      "Redis 开发教程 · 精确滑动日志与近似计数的权衡",
      "https://redis.io/tutorials/howtos/ratelimiting/"
    ]
  },
  "507": {
    "name": "异步削峰填谷",
    "problem": "报告批量上传时，连续 3 秒每秒送来 60 份，解析器每秒只处理 30 份。按净增量算只积压 90 份，为什么给 100 个队列槽还会丢任务？",
    "principle": "先定义一轮内的到达和消费顺序。若整批先到、随后才处理，必须按消费前的峰值分配空间。队列借用空闲期消化突发，若长期到达更快，只能扩容处理能力、限制接入或明确拒绝。",
    "example": "容量 100。前两轮结束时分别剩 30、60 份。第三轮先到 60，瞬时需要 120 个槽，拒绝 20 份后再处理 30 份，轮末只看到 70 份。只监控轮末长度会漏掉拒绝。",
    "language": "Python 3",
    "code": "capacity, backlog = 100, 0\nfor batch in [60, 60, 60, 10, 10, 10, 10]:\n    peak = backlog + batch\n    rejected = max(0, peak - capacity)\n    backlog = max(0, min(peak, capacity) - 30)\n    print(\"需求\", peak, \"拒绝\", rejected, \"剩余\", backlog)",
    "transfer": "串口数据整块送入解析队列时，应按最大交付批量和消费者最长停顿核算容量。占槽的缓冲区尚未释放时也要计入。",
    "check": "容量增到 120，确认拒绝数归零。再把后四批都改成 31 份，第 4 轮只超出 1 份。为什么后续每轮都会拒绝 1 份？",
    "source": [
      "微软架构中心 · 使用队列平滑负载",
      "https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling"
    ]
  },
  "508": {
    "name": "背压控制",
    "problem": "解析器每次最多能同时保留 3 块数据。发送方还握着 8 块，接收队列已被读空，但工作线程仍在处理前三块。此时能否再发 3 块？",
    "principle": "用额度表示下游还能承担的工作量。发一块扣一份，资源真正归还才补一份。确认收到和确认释放要分开。额度越小，资源边界越容易证明，但等待授权会让链路闲置。给定往返时间和目标吞吐量，可以反推维持满速所需的最低额度。",
    "example": "总额度 3。第一次发 3 块，下一轮没有完成就发 0 块。完成 1 块只补发 1 块。下面假定每块大小相等，且每次完成通知都只处理一次。",
    "language": "Python 3",
    "code": "pending, busy = 8, 0\nfor done in [0, 0, 1, 2, 3]:\n    assert 0 <= done <= busy\n    busy -= done\n    sent = min(pending, 3 - busy)\n    pending -= sent\n    busy += sent\n    print(\"发送\", sent, \"占用\", busy, \"待发\", pending)",
    "transfer": "上位机可以在写盘结束后再请求下一批。物理传感器若无法减速，仍需预留缓冲或显式记录缺口，背压不会让采样自动暂停。",
    "check": "把第 2 轮误当作全部完成，发送方会再发 3 块，真实占用增至 6。让工作线程停顿两轮，检查最大真实占用是否始终不超过 3。",
    "source": [
      "响应式流规范 · 发布端只能按订阅需求交付",
      "https://github.com/reactive-streams/reactive-streams-jvm/blob/master/README.md"
    ]
  },
  "509": {
    "name": "分布式锁",
    "problem": "报告 42 的重建任务拿到一把有时限的锁。进程甲暂停太久，乙重新取得锁并写完新版。甲恢复后仍执行最后一笔写入，谁能阻止旧版覆盖新版？",
    "principle": "申请租约时签发递增的围栏令牌，让真正保存数据的一方原子比较令牌并写入。示例约定每次租约只提交一次，令牌相同也拒绝。仅在客户端写前检查租约，检查后仍可能暂停。",
    "example": "甲持有 17，乙持有 18。乙的写请求先到，记录的最高令牌变为 18。甲迟到的写入被拒。若最高令牌随服务重启消失，防护也会失效。",
    "language": "Python 3",
    "code": "stored = (16, \"原稿\")\nfor token, body in [(18, \"乙新版\"), (17, \"甲旧版\")]:\n    # 串行模拟存储端的一次原子提交\n    if token > stored[0]:\n        stored = (token, body)\n        print(\"接收\", token)\n    else:\n        print(\"拒绝\", token)\nprint(stored)",
    "transfer": "双上位机改配置时，可由设备核对控制权代号。代号必须有可信来源并处理断电、回绕。若硬件无法核验，软件锁不能挡住迟到写。",
    "check": "颠倒到达顺序，最终仍应保留乙新版。再模拟两次写入之间重启，只清空最高令牌，解释为何旧写入会被接受。",
    "source": [
      "Martin Kleppmann · 租约过期后的围栏令牌",
      "https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html"
    ]
  },
  "510": {
    "name": "多级缓存",
    "problem": "报告摘要在进程内存和共享缓存里各有一份。旧查询尚未返回，先收到了共享缓存的更新通知。本地已经删除旧值，怎么又读回旧摘要？",
    "principle": "删除只能清掉现在的值，拦不住途中的旧回复。可给每个键保留本地失效代号，请求发出时记住它，回复时原子比较再写入。如果通知连接断开，代号无法反映漏掉的更新，需要清理本地缓存并废弃旧请求。",
    "example": "查询发出时是第 4 代，随后更新通知把代号推到 5。旧查询迟到时应丢弃，重新读取共享缓存。下面的代号由本地维护，假设事件串行执行，通知到达前仍有短暂陈旧窗口。",
    "language": "Python 3",
    "code": "generation, local = 4, None\nrequest = generation\n# 共享层先发来失效通知\ngeneration += 1\nlocal = None\nfor tag, reply in [(request, \"旧摘要\"), (generation, \"新摘要\")]:\n    if tag == generation:\n        local = reply\n    print(tag, local)",
    "transfer": "调试软件切换设备后，设备树、属性页和在途读请求要共用会话代号。仅清空界面仍可能把上一台设备的读数画回来。",
    "check": "把回复顺序换成先新后旧，最后必须仍显示新摘要。移除代号检查再跑一次，观察同一通知顺序为何得到相反结果。",
    "source": [
      "Redis 客户端缓存手册 · 失效通知竞态与断线处理",
      "https://redis.io/docs/latest/develop/reference/client-side-caching/"
    ]
  },
  "601": {
    "name": "乐观更新",
    "problem": "审稿系统把段落标为「待改」，保存要等 800 毫秒。刚标完甲段又标乙段，甲段被拒时，怎样避免把乙段也撤销？",
    "principle": "把服务端确认的版本和本地待确认操作分开。用操作编号关联回执，界面先把待确认操作叠到确认版本上。明确拒绝只移除对应操作，网络超时则保留「待核实」并查询结果。整页回滚会抹掉后来成功的修改。",
    "example": "甲、乙原本都没标记。先收到乙成功，再收到甲拒绝。恢复甲提交前的快照会让乙也消失。逐条合并后，只有乙保留标记。",
    "code": "function receive(id, result) {\n  const op = pending.get(id)\n  if (!op) return\n  if (result === 'ok') confirmed.add(op.paragraph)\n  if (result === 'ok' || result === 'rejected') pending.delete(id)\n  render(confirmed, pending) // 待确认的标记单独着色\n}",
    "language": "JavaScript · 仅添加标记",
    "transfer": "上位机可以预览待写入的参数。设备实际值单列，等回读确认后再更新。同一参数连续改写还需版本号或串行提交。",
    "check": "交换回执顺序，重复投递乙回执，再模拟甲超时。乙始终只标一次，甲超时仍可查到待确认记录。",
    "source": [
      "TanStack Query · 乐观更新与失败回滚",
      "https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates"
    ]
  },
  "602": {
    "name": "骨架屏占位",
    "problem": "报表页面先显示「导出」按钮，折线图半秒后插到上方。鼠标落下时，原位置已换成「清除筛选」。能否在不知道数据的情况下先稳定布局？",
    "principle": "按最终图表的宽高比预留区域，在同一个容器里替换占位、图表和失败提示。占位只表示正在取数，不能画出看似可信的假曲线。首次加载与刷新分开处理，已有结果可保留并标出时间。",
    "example": "图宽 640 像素，比例 16∶9，应留高 360 像素。若只留 120 像素，图加载时按钮仍会向下移动 240 像素。",
    "code": ".chart { aspect-ratio: 16 / 9; width: 100%; position: relative; }\n.chart > * { position: absolute; inset: 0; margin: 0;\n  width: 100%; height: 100%; box-sizing: border-box; overflow: auto; }\n.chart[aria-busy=\"true\"] { background: #e0e8e6; }",
    "language": "CSS · 图表与提示共用位置",
    "transfer": "串口监视器重连时，保留坐标轴和上次采集时间，曲线标明已过期。直接把曲线清零容易让人误以为传感器归零。",
    "check": "分别延迟两秒返回数据和错误，比较加载前后按钮的纵坐标。两次都应保持原位，失败时还要能重试。",
    "source": [
      "web.dev · 用预留空间减少布局偏移",
      "https://web.dev/articles/optimize-cls"
    ]
  },
  "603": {
    "name": "虚拟滚动列表",
    "problem": "日志工具已把十万条记录读入内存。一键跳到第八万条时，浏览器仍在给看不见的行计算布局。能否保留完整滚动条，只画附近几行？",
    "principle": "用总行数乘行高撑起滚动范围。把可见区域换算成左闭右开的行号区间，上下各多画两行以缓冲快速滚动。固定行高才能直接相除。允许换行时，需要累计实际高度，再按偏移查找。",
    "example": "行号从零开始。行高 24 像素，可见高度 480，向下滚动 2400 后看见第 100～119 行。加上缓冲，渲染第 98～121 行，共 24 行。",
    "code": "function windowRows(rows, top, height) {\n  const start = Math.max(0, Math.floor(top / 24) - 2)\n  const end = Math.min(rows.length, Math.ceil((top + height) / 24) + 2)\n  return { total: rows.length * 24, offset: start * 24,\n           visible: rows.slice(start, end) }\n}",
    "language": "JavaScript · offset 为首个绘制行的纵坐标",
    "transfer": "上位机显示报文时，用帧序号保存选中项。行控件会复用，环形存储区也会覆盖。要保留某一帧，需另存快照。",
    "check": "把滚动偏移加 1 像素，底部会露出第 120 行，含缓冲应渲染 25 行。回到顶部检查起始行号不小于零。",
    "source": [
      "web.dev · 长列表窗口化与额外渲染行",
      "https://web.dev/articles/virtualize-long-lists-react-window"
    ]
  },
  "604": {
    "name": "防抖与节流",
    "problem": "全文检索需要等用户打完字再查询，拖动时间轴却要不断预览。给两个入口都设「停下 200 毫秒才更新」，持续拖动时预览就会冻结。",
    "principle": "尾沿防抖把执行时间推迟到最后一次输入之后。前沿节流只放行离上次执行足够远的事件，不保证收到最后一个位置。拖动结束时单独提交最终值。减少发起次数仍挡不住旧请求迟到，异步结果要核对输入版本。",
    "example": "在 0、40、80、120 毫秒各输入一次。理想计时下，200 毫秒防抖在 320 毫秒查一次，间隔 100 毫秒的前沿节流在 0 和 120 毫秒更新。",
    "code": "let timer, last = -Infinity\nfunction input(value, time) {\n  clearTimeout(timer)\n  timer = setTimeout(() => search(value), 200)\n  if (time - last >= 100) {\n    last = time\n    preview(value)\n  }\n}",
    "language": "JavaScript · 同一串输入对照两种调度",
    "transfer": "采集工具可限频重绘、停手后保存配置。原始采样和异常沿单独记录，直接节流会漏掉短脉冲。",
    "check": "再加入 150 毫秒的最后一个位置。预览停在 120 毫秒那次，查询采用最后输入。试加松手事件补齐预览。",
    "source": [
      "MDN · 防抖与节流的触发时间",
      "https://developer.mozilla.org/en-US/docs/Glossary/Debounce"
    ]
  },
  "605": {
    "name": "单向数据流",
    "problem": "任务列表勾选完成后，顶部还显示「剩两项」，导出文件却只剩一项。三个组件都在维护自己的计数，哪一次更新丢了？",
    "principle": "只保存每项任务的事实状态。按钮发出「完成某项」事件，纯函数根据旧状态和事件生成新状态。计数与导出共享一次筛选结果。事件日志能帮助回放，前提是时钟、网络等外部输入也进入记录。",
    "example": "甲乙都未完成，连续发送两次「完成甲」。若每次都把剩余数减一，会误报零。把甲的状态设为完成两次，筛选结果始终只有乙。",
    "code": "function reduce(tasks, event) {\n  if (event.type !== 'done') return tasks\n  return tasks.map(t => t.id === event.id ? {...t, done: true} : t)\n}\nconst next = events.reduce(reduce, initial)\nconst left = next.filter(t => !t.done)\nrender(left.length, left)",
    "language": "JavaScript · 事件回放片段",
    "transfer": "上位机把连接事件和设备回执送到同一处更新状态，指示灯与按钮共享判断。高频波形单独存放，避免每次更新都复制整段采样。",
    "check": "删掉重复事件后重放，检查列表和计数相同，初始数据未被改写。再把「设为完成」改成「切换状态」，观察重放差异。",
    "source": [
      "Redux · 状态、事件与单向数据流",
      "https://redux.js.org/tutorials/fundamentals/part-2-concepts-data-flow"
    ]
  },
  "606": {
    "name": "服务端渲染 SSR",
    "problem": "读者点开一份公开周报，只想先看结论。若浏览器得先下载绘图库，再请求数据，摘要也跟着等。怎样让文字先出现，图表稍后接管？",
    "principle": "服务端渲染（SSR）把首屏内容直接写进返回的网页。客户端接管时，要用同一份初始数据给现有内容绑定交互。生成页面本身会耗时，读到文字与能点按钮要分别计时。固定周报还可在发布时提前生成。",
    "example": "服务端用第 12 版生成摘要，客户端若立即拿第 13 版接管，首屏文字可能对不上。先用第 12 版接管，随后再显示更新提示。",
    "code": "// 服务端用快照生成页面，并随页面安全传递同一份公开快照\nconst html = renderToString(<Report data={snapshot} />)\n// 浏览器从页面读取快照，首次渲染与服务端一致\nconst initial = readEmbeddedSnapshot()\nhydrateRoot(document.getElementById('report'), <Report data={initial} />)",
    "language": "React · 服务端与客户端两个片段",
    "transfer": "离线测试台可以在生成报告时写好结论和静态表格，绘图脚本按需加载。实时读数要另外标注时间，历史快照不能充当在线状态。",
    "check": "禁用脚本仍能读到摘要。恢复脚本后验证交互，再让两端使用不同版本，检查开发环境中的接管警告。",
    "source": [
      "React · 让服务端生成的内容接收交互",
      "https://react.dev/reference/react-dom/client/hydrateRoot"
    ]
  },
  "607": {
    "name": "路由懒加载",
    "problem": "多数人只看账单，少数人打开大体积报表编辑器。把编辑器拆出去后，用户点开报表又立刻返回，迟到的编辑器仍把账单盖住了。",
    "principle": "进入相关页面时再用动态导入加载独立模块。每次导航领取递增编号，加载成功和失败都核对编号，过期结果不得改当前页面。模块顶层也应避免直接改界面，因为忽略结果无法撤销加载时已执行的副作用。",
    "example": "第 7 次导航请求报表，第 8 次返回账单。报表最后才加载完，编号 7 已失效。仍可缓存模块供下次使用，本次不挂载。",
    "code": "let route = 0\nasync function navigate(name) {\n  const id = ++route\n  if (name === 'bill') return showBill()\n  showLoading()\n  try {\n    const report = await import('./report.js')\n    if (id === route) report.mount()\n  } catch (err) { if (id === route) showError(err) }\n}",
    "language": "JavaScript · 两个页面的切换片段",
    "transfer": "上位机首次打开频谱页再加载分析模块，采集通道保持独立。若插件启动了后台任务，离开页面还得主动释放资源。",
    "check": "限速后连续切换「报表、账单」，再模拟模块加载失败。两次都应停在账单，且正常首次打开账单未请求报表脚本。",
    "source": [
      "MDN · 动态导入模块与异步加载",
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import"
    ]
  },
  "608": {
    "name": "防重复提交锁",
    "problem": "同一份视频转码任务被创建两次。用户只点了一次，第一次服务端已入队，成功回执丢失，刷新页面后又重试了。按钮变灰能挡住哪一段？",
    "principle": "页面内的互斥标记挡住同时提交。跨刷新重试依赖持久化的操作编号，服务端原子记录编号与任务，并拒绝同一编号携带不同参数。只有在去重记录保留期内，重试才能复用既有结果。超时先显示「待核实」。",
    "example": "编号 42、源文件甲、格式乙。丢回执后用 42 重试应拿回同一任务。若每次点击都重新生成编号，服务端会以为用户想再转一份。",
    "code": "const busy = new Set()\nasync function submit(job) { // job.id 随草稿持久保存\n  if (busy.has(job.id)) return\n  busy.add(job.id)\n  try { showResult(await send(job, {'Idempotency-Key': job.id})) }\n  catch (err) { showStatus(job.id, err) }\n  finally { busy.delete(job.id) }\n}",
    "language": "JavaScript · 页面内互斥与请求编号",
    "transfer": "上位机下发耗时操作时，设备也需认得重复命令。若重启后去重表丢失，先查询操作结果，不能直接重发。",
    "check": "分别测试同页双击、丢回执后刷新、同编号修改格式。检查实际任务数依然为一，最后一次明确报参数冲突。",
    "source": [
      "Stripe · 幂等请求与重试边界",
      "https://docs.stripe.com/api/idempotent_requests"
    ]
  },
  "609": {
    "name": "错误边界兜底",
    "problem": "统计面板中一张图收到空数据，渲染时抛出异常。整页消失后，用户连原始明细都无法导出。该把错误处理放在哪一层？",
    "principle": "按可独立恢复的功能划分边界。React 的错误边界能捕获子组件渲染异常并显示备用内容。把导出功能留在边界外，记录错误位置。点击处理函数和普通异步回调中的异常仍需在各自入口处理。",
    "example": "第 8 批数据让图表报错，明细表仍能导出第 8 批。使边界以批次编号为键，第 9 批到来会重建图表。只重试同一份坏数据通常还会失败。",
    "code": "class ChartGuard extends React.Component {\n  state = {failed: false}\n  static getDerivedStateFromError() { return {failed: true} }\n  componentDidCatch(error, info) { report(error, info.componentStack) }\n  render() {\n    return this.state.failed ? <p>图表不可用，仍可导出明细</p> : this.props.children\n  }\n}\nconst view = <ChartGuard key={batch.id}><Plot data={batch} /></ChartGuard>",
    "language": "React · 局部渲染边界",
    "transfer": "调试工具把插件预览与原始数据保存分开。若本地插件可能让整个进程退出，界面边界无能为力，需要进程隔离。",
    "check": "让图表渲染主动抛错，验证明细导出正常。再换有效批次，图表应恢复。另测按钮抛错，确认由事件入口处理。",
    "source": [
      "React · 错误边界的作用范围",
      "https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary"
    ]
  },
  "610": {
    "name": "无障碍访问 A11y",
    "problem": "键盘用户想从「概览」移到「详情」，中间隔着一个加载很慢的「历史」页。按方向键时立刻切页会触发两次查询，焦点还可能随面板重建而消失。",
    "principle": "把键盘焦点和当前选中项分开。横向标签栏中，方向键只移动焦点，回车或空格才激活。用带标签角色的原生按钮保留键盘点击行为，设置选中属性与面板关联。Tab 键只在选中项停一次，再进入内容。",
    "example": "焦点从概览右移两次，概览仍显示。按回车后才切到详情，只请求详情。用不同样式分别标明焦点和选中状态，不能只靠颜色。",
    "code": "// tabs 是 role=\"tablist\" 内按顺序排列的原生按钮\ntabs.forEach((tab, i) => {\n  tab.addEventListener('keydown', e => {\n    const step = {ArrowLeft: -1, ArrowRight: 1}[e.key]\n    if (!step) return\n    e.preventDefault()\n    tabs[(i + step + tabs.length) % tabs.length].focus()\n  })\n  tab.addEventListener('click', () => activate(i))\n})",
    "language": "JavaScript · activate 同步选中属性、Tab 顺序与面板",
    "transfer": "用旋钮操作仪器时，可让旋转仅移动焦点，按下才确认。界面应同时显示当前生效值和候选值，避免误操作。",
    "check": "只用键盘从首项左移到末项，按空格激活，再按 Tab 进入面板。确认隐藏页无法获得焦点，读屏能报出选中项。",
    "source": [
      "W3C · 标签栏的焦点、选中状态与键盘操作",
      "https://www.w3.org/WAI/ARIA/apg/patterns/tabs/"
    ]
  },
  "701": {
    "name": "熔断机制",
    "problem": "相册服务每秒等 80 个缩略图请求。渲染器失联后每次都等 2 秒，稳态约有 160 个调用占着连接，连读取相册标题也开始超时。",
    "principle": "按故障域分别计数。先让请求正常走，滚动窗口内样本足够且失败率越线才断开。冷却后仅放行少量试探请求，成功再恢复。并发试探须原子限额，旧调用迟到的成功也不能解除新一轮熔断。",
    "example": "下例约定最近 20 次里至少 12 次超时就断开 5 秒。文件格式不支持属于输入问题，不计作渲染器故障。冷却结束时即使 80 个请求齐到，也只让一个试探。",
    "code": "票 = 熔断器.尝试准入(渲染节点, 当前时刻)\n若无票：返回带原因的占位图\n结果 = 限时渲染(图片)\n# 票含本轮编号，忽略上一轮的迟到结果\n熔断器.记账(票, 分类(结果))\n返回结果",
    "language": "伪代码",
    "transfer": "总线上一个从设备离线时按地址压低探测频率。若总线本身卡死，按地址熔断仍会轮番超时，需另设总线级恢复路径。",
    "check": "模拟 12 次超时和 8 次成功，冷却后并发投递 80 次。断言探测调用仅一次，且本轮探测失败后仍拒绝新请求。",
    "source": [
      "微软 Azure 架构中心 · 熔断器的三种状态",
      "https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker"
    ]
  },
  "702": {
    "name": "服务降级",
    "problem": "导出图片须校验阅读权限、读取原图、计算推荐配色。高峰时配色耗尽算力，已获授权的用户也拿不到自己的文件。到底能省哪一步？",
    "principle": "先列出结果必须满足的条件，再按节省的资源挑可选计算。让使用者分得清“没计算”和“结果为空”。用两个负载阈值区分进入与退出，避免容量在临界点来回切换。",
    "example": "约定排队超过 100 项暂停配色，降到 40 项以下再恢复。积压从 110 回落到 90 时仍保留简化模式。权限服务不可用则停止导出，不能靠省略校验恢复可用性。",
    "code": "# 每轮读取一次队列深度\nif backlog > 100:\n    light = True\nelif backlog < 40:\n    light = False\nauthorize_or_raise(user, photo)\npalette = None if light else colors(photo)\nreturn {\"file\": original(photo), \"palette\": palette, \"skipped\": light}",
    "language": "Python 函数片段",
    "transfer": "离线分析工具吃不完数据时先关实时预览，保留采集、序号检查与丢帧计数。省掉的必须真是瓶颈，磁盘写满时关配色帮不上忙。",
    "check": "依次注入队列深度 110、90、39，检查简化标志为真、真、假。再令授权失败，确认三种负载下都拿不到文件。",
    "source": [
      "Google 站点可靠性工程手册 · 过载时的降级响应",
      "https://sre.google/sre-book/handling-overload/"
    ]
  },
  "703": {
    "name": "指数退避重试",
    "problem": "十台客户端整点上传同一批次的不同文件。存储短时繁忙，所有客户端都固定等 1 秒重试，下一秒又同时把服务堵满。",
    "principle": "只对可重试的暂时性失败退避。每次把等待上限翻倍并封顶，再在区间内独立随机取值。还要限制总尝试次数与总时间。提交结果未知时，先靠同一业务标识去重，避免重复写入。",
    "example": "下例是等待时间生成器。首次发送失败后最多再试 3 次，分别随机等 0～50、0～100、0～200 毫秒。若调用栈三层各试 4 次，最坏末端会收到 64 次调用，宜只在一层重试。",
    "code": "from random import Random\ndef waits(seed):\n    rng = Random(seed)  # 固定种子仅供复现实验\n    return [rng.randint(0, min(200, 50 * 2**i)) for i in range(3)]\nprint(waits(1), waits(2))",
    "language": "Python",
    "transfer": "断线重连时避免一批设备使用相同初值的伪随机序列。单次触发动作若缺少去重机制，即便采用退避也不能直接重发。",
    "check": "画出十个客户端相同种子和独立种子的重试时刻。比较每 10 毫秒内最大到达数，同时记录最长完成时间，检查分散流量的代价。",
    "source": [
      "Amazon Builders’ Library · 超时、重试、退避与抖动",
      "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/"
    ]
  },
  "704": {
    "name": "全链路超时",
    "problem": "搜索接口承诺 120 毫秒内答复。排队用了 30 毫秒，检索又用 65 毫秒。接下来摘要服务的超时也设成 120 毫秒，整条链还能守时吗？",
    "principle": "在入口确定截止时刻，每一步从剩余时间里扣除返回开销，预算不足就不再开工。本机用单调时钟计时。跨进程用支持截止传播的调用框架，不能把本机单调时钟读数原样交给另一台机器。",
    "example": "留 10 毫秒组装结果，摘要最多还有 15 毫秒。若摘要最少要 20 毫秒，就直接交付不含摘要的结果。上游停止等待也要让下游观察取消，否则后台仍在消耗算力。",
    "code": "def allowance(deadline, now, reserve=10):\n    return max(0, deadline - now - reserve)\n\nbudget = allowance(120, 30 + 65)\nprint(budget, \"生成摘要\" if budget >= 20 else \"跳过摘要\")",
    "language": "Python · 毫秒",
    "transfer": "采样到执行共用一份时间预算，队列等待也要入账。串口读超时后还需处理迟到响应，避免被下一次请求误认。",
    "check": "把排队时间改为 25、26 毫秒，预计可用 20、19 毫秒，后者应跳过摘要。另查取消后下游是否还在生成。",
    "source": [
      "gRPC 官方指南 · 截止时间与跨服务传播",
      "https://grpc.io/docs/guides/deadlines/"
    ]
  },
  "705": {
    "name": "舱壁隔离",
    "problem": "八个工作线程共用一条队列。八份压缩包同时导出时，查询进度只需几毫秒，却一直等不到线程。仅把进度查询的优先级提高有用吗？",
    "principle": "先定位被耗尽的资源，再对相互独立的请求预留容量。若长任务已经占完线程，队列优先级不能抢回执行位。隔离线程后还要查共享连接池和磁盘，否则阻塞只会转移到下一层。",
    "example": "下例给导出留 6 个执行位，给查询留 2 个。第 7 个导出被明确拒绝，不形成无界积压。代价是只有导出时，另外两个执行位也不能借走。",
    "code": "from threading import BoundedSemaphore\nslots = {\"export\": BoundedSemaphore(6), \"query\": BoundedSemaphore(2)}\ndef serve(kind, work):\n    gate = slots[kind]\n    if not gate.acquire(blocking=False):\n        return \"busy\"\n    try:\n        return work()\n    finally:\n        gate.release()",
    "language": "Python · 调用线程直接执行",
    "transfer": "给控制命令单独预留消息块，日志洪峰不能借光。若仍共同等待一把长时间持有的总线锁，预留消息块也保证不了响应时间。",
    "check": "用独立调用线程占满六个导出位，再发两次查询和一次导出。查询应能执行，新增导出应立即返回 busy。让任务抛异常后再看名额能否回收。",
    "source": [
      "微软 Azure 架构中心 · 按资源池隔离故障",
      "https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead"
    ]
  },
  "706": {
    "name": "死信队列",
    "problem": "文档导入器连续收到甲、乙、丙三份独立文档。乙使用旧格式，每次重试都报同一错误，后续文档却始终排在它后面。",
    "principle": "把无法正常消费的消息连同原始标识、格式版本和失败原因转入隔离队列。已知永久错误可直接隔离，暂时性失败才有限重试。先保证隔离记录持久化，再确认原消息，并让重复投递可以去重。",
    "example": "新解析器上线后只重放乙，沿用同一导入编号，最终应有三份文档。若乙和丙其实是对同一文档的连续修改，跳过乙会改变丙的含义，此时应暂停该文档的后续操作。",
    "code": "若 已导入(消息.编号)：确认并返回\n结果 = 按编号幂等导入(消息)\n若 成功：确认并返回\n若 暂时失败 且 接收次数 < 3：延后重投并返回\n隔离区.按编号持久化(消息, 失败原因)\n# 写隔离区失败时保留原消息\n确认原消息()",
    "language": "伪代码",
    "transfer": "采集回放工具可把解析失败的帧连同原偏移单独留档。若后继帧依赖前一帧做增量解码，要先找到新的完整基准帧。",
    "check": "在写入隔离区之后、确认原消息之前中断，再投递乙两次。应只留下一个待修复编号，重放后也只生成一份文档。",
    "source": [
      "Amazon SQS 文档 · 死信、重投及顺序限制",
      "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html"
    ]
  },
  "707": {
    "name": "优雅停机",
    "problem": "导出服务发布新版本时，有一个文件写到一半，另一个请求刚到。立刻退出会留下半成品，一直等下去又可能被卡住的任务拖死。",
    "principle": "先让入口拒绝新任务，再给已接纳的任务有限的收尾时间。接纳与登记在途任务要一起完成，防止停机看到计数为零时还有新任务漏入。超时后取消，未完成的输出须能识别和恢复。",
    "example": "设停机预算 5 秒。在途任务 A 还需 2 秒，B 还需 8 秒。A 正常完成，B 到期被中断，临时文件不对读者可见。新任务 C 由调用方改投其他实例。",
    "code": "在入口锁内：停止接纳新任务()\n通知路由层摘除本实例()\n若 5 秒内所有已登记任务完成：\n    关闭资源并退出()\n否则：\n    通知剩余任务取消()\n    到达硬期限时强制停止()",
    "language": "伪代码",
    "transfer": "切换离线采集文件时先停生产，再排空已收数据并写结束标记。断电无法保证收尾，重启时仍要识别不完整的尾块。",
    "check": "让新请求恰好与停机同时到达。每个请求只能归到已登记或已拒绝之一。再中断慢任务，检查下载列表不出现半截文件。",
    "source": [
      "gRPC 官方指南 · 有限等待与强制停止",
      "https://grpc.io/docs/guides/server-graceful-stop/"
    ]
  },
  "708": {
    "name": "健康检查探针",
    "problem": "索引服务启动要装载词典。搜索暂时不可用，进程却在正常推进。若每 10 秒因一次搜索失败就重启，30 秒的词典加载永远完成不了。",
    "principle": "分开判断启动是否完成、当前能否接流量、内部是否还能推进。启动期间给初始化明确上限。运行后，依赖不可用可暂停接流量，只有重启有望恢复的内部故障才触发重启。",
    "example": "词典首次装载期间仍在启动。装好后外部存储断连，实例从就绪列表移除但保持运行。若主循环停滞超过约定阈值，即使探针线程能应答，也应报告内部失效。",
    "code": "def probes(loaded, storage, beat_age):\n    if not loaded:\n        return \"等待启动探针\"\n    alive = beat_age < 10\n    return {\"存活\": alive, \"就绪\": alive and storage}\nprint(probes(True, False, 1))",
    "language": "Python · 单轮判定，心跳年龄单位为秒",
    "transfer": "看门狗要观察关键任务是否推进。独立定时器一直喂狗可能掩盖主循环卡住，外设暂时未接入也不一定值得整机复位。",
    "check": "依次模拟初始化中、存储断连、主循环停滞。输出应分别是等待、存活但未就绪、两项都失败。再设连续失败阈值过滤一次性抖动。",
    "source": [
      "Kubernetes 文档 · 启动、就绪与存活探针",
      "https://kubernetes.io/docs/concepts/workloads/pods/probes/"
    ]
  },
  "709": {
    "name": "故障自动转移",
    "problem": "主节点停止回应心跳，备用节点立刻接管。几秒后网络恢复，两个节点都能接受写入。同一份排程出现两套互不相容的修改。",
    "principle": "心跳超时只能证明联系不上。接管前必须确保旧节点无法继续写入。一种办法是由可信仲裁服务分配递增任期，由所有写入共用的存储原子校验任期。缺少仲裁或无法隔离旧主时先暂停写入。",
    "example": "旧主任期 7，备机获任期 8。共享存储启用 8 之后，排队迟到的任期 7 写入也必须失败。若数据放在独立副本，还要另核对复制落后量和可容忍的数据损失。",
    "code": "新任期 = 仲裁服务.取得唯一写入资格()\n共享存储.仅允许更高任期接管(新任期)\n# 以下校验和修改必须在存储端原子完成\n提交(请求):\n    若 已认证的请求任期 != 当前任期：拒绝\n    写入并提交(请求.内容)",
    "language": "伪代码 · 共享存储模型",
    "transfer": "两份上位机程序都能发配置时，让接收端识别当前控制权。若不同通道能绕过仲裁，单靠两端自觉停止发送无法排除冲突。",
    "check": "先缓存一条任期 7 的写入，切换到 8 并提交新值，再放出旧请求。存储应保留新值。仲裁不可达时不得自行晋升。",
    "source": [
      "PostgreSQL 官方文档 · 切换时隔离旧主节点",
      "https://www.postgresql.org/docs/current/warm-standby-failover.html"
    ]
  },
  "710": {
    "name": "兜底静态快照",
    "problem": "公开课程目录的上游偶尔失联。读者仍可接受几分钟前的目录，但如果把旧目录伪装成实时结果，用户就会误判内容是否已经更新。",
    "principle": "把最近一次完整、校验通过的结果连同生成时间和版本一并保存。为哪些错误允许读旧数据、最多能旧多久分别设限。没有合格快照就明确报不可用，权限拒绝也不能退回旧内容。",
    "example": "假设快照在 60 秒内新鲜，源站超时时额外容许 300 秒。第 90 秒可标明时间展示旧版。第 361 秒超过总时限。下例只处理刷新失败后的分支。",
    "code": "def fallback(age_s, error, valid):\n    if not valid or error not in {\"timeout\", 503}:\n        return \"不可用\"\n    if not 0 <= age_s < 360:\n        return \"不可用\"\n    return \"展示快照并注明生成时间\"\nprint(fallback(90, 503, True))",
    "language": "Python",
    "transfer": "历史趋势图可保留最近一批曲线并标明采样时间。实时控制输入须单独判断有效期，不能照搬展示层的旧值策略。",
    "check": "输入年龄 359、360 秒，再试权限拒绝和快照损坏。仅第一项在本例策略下可回退。中断快照更新，确认上一份完整版本仍能读。",
    "source": [
      "RFC 5861 第 4 节 · 出错时使用过期缓存",
      "https://www.rfc-editor.org/rfc/rfc5861.html#section-4"
    ]
  },
  "801": {
    "name": "参数化查询",
    "problem": "资料库支持按作者查找并按日期或标题排序。作者名中有引号，拼成查询语句后经常报错。把排序列名也换成问号，排序却失效了。",
    "principle": "参数绑定把值交给数据库驱动处理，语句结构仍由程序确定。列名和排序方向属于结构，要用固定映射选择。把列名当作值绑定，即使数据库接受，也可能只按一个常量排序。",
    "example": "下例在 SQLite 中查找作者 O'Neil 的书。排序参数只能是 date 或 title。两本书发布日期相同时用编号打破平局，避免同一结果集多次展示顺序不定。",
    "code": "def search(db, author, order):\n    columns = {\"date\": \"published_at\", \"title\": \"title\"}\n    if order not in columns:\n        raise ValueError(\"排序选项无效\")\n    column = columns[order]  # 来自固定映射\n    sql = f\"SELECT id, title FROM book WHERE author=? ORDER BY {column}, id\"\n    return db.execute(sql, (author,)).fetchall()",
    "language": "Python · SQLite",
    "transfer": "离线调试工具把用户选择映射为固定查询模板。设备端命令也可区分固定操作码和有类型的参数，另外校验长度与范围。",
    "check": "用含英文单引号的作者名和同日出版的两条记录测试，核对顺序。未知排序选项应在调用数据库之前被拒绝。",
    "source": [
      "OWASP · 查询参数绑定与固定列名映射",
      "https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html"
    ]
  },
  "802": {
    "name": "XSS 输出转义",
    "problem": "工单系统把用户写的版本备注显示在网页里。有人记录了字面量 <b>待确认</b>，结果标签消失、文字变粗。同一段备注还要导出为纯文本。",
    "principle": "防止跨站脚本（XSS），先判断数据落在普通文本、链接、属性还是脚本上下文。普通元素用文本接口，保留原文。链接还要校验协议和允许的目标。确需富文本时使用受维护的净化库。",
    "example": "给段落的 textContent 赋原始字符串，页面会显示完整标签文字，且没有新增子元素。预先把尖括号替换成实体再赋值，反而会把实体名称显示出来。",
    "code": "const note = document.createElement(\"p\");\nconst raw = \"<b>待确认</b>\";\nnote.textContent = raw;\ndocument.body.append(note);\nconsole.assert(note.textContent === raw);\nconsole.assert(note.childElementCount === 0);",
    "language": "JavaScript · 浏览器",
    "transfer": "串口日志和设备名称也属于外部输入。上位机生成网页报告时分清普通文字、链接和图表配置，别把所有字段塞进同一段标记文本。",
    "check": "依次填入带尖括号、和号、引号的备注。网页与纯文本导出都应还原原文，段落子元素数量始终为零。",
    "source": [
      "OWASP · 按输出上下文防护跨站脚本",
      "https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html"
    ]
  },
  "803": {
    "name": "CSRF 令牌校验",
    "problem": "用户登录管理后台后，浏览器会自动为某些请求带上会话凭据。服务端怎样判断一次修改订阅的提交确实经过本站表单？",
    "principle": "防止跨站请求伪造（CSRF），优先启用框架自带保护。给改变状态的请求校验防伪令牌及适用的来源信息。只读请求不改变数据，令牌不放网址，也不传给外站。能通过防伪校验仍须检查操作权限。",
    "example": "下例假设已启用 Django 防伪中间件。表单提交到本站，模板标签生成隐藏字段。令牌缺失时请求会在进入业务处理前被拒绝。合法令牌无法证明当前用户拥有该订阅。",
    "code": "<form method=\"post\" action=\"/subscriptions/weekly/\">\n  {% csrf_token %}\n  <button type=\"submit\">订阅周报</button>\n</form>",
    "language": "Django 模板",
    "transfer": "带网页登录的设备配置页也要保护写操作。原生串口协议没有浏览器自动附带的会话机制，应另行设计身份认证和重放防护。",
    "check": "在开启防伪检查的本地测试环境依次提交正常表单、缺失令牌表单和无权限用户的合法表单。只有首项可变更订阅。",
    "source": [
      "OWASP · 跨站请求伪造防护与框架校验",
      "https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html"
    ]
  },
  "804": {
    "name": "最小权限原则",
    "problem": "统计服务只需要每小时各产品的下单总数，却和订单写入服务共用数据库身份。一次脚本误操作就可能影响原始订单。",
    "principle": "把主体、资源、操作和有效期写成权限矩阵，先按空权限配置，再按用例放行。只读仍可能读多了，要限制可见字段和数据范围。核对继承角色、对象所有者及公共授权后的实际权限。",
    "example": "让独立的报告账号只读预先建立的小时汇总视图。下例假设新角色没有其他继承权限和公共表授权。给视图的查询权限不能抵消该账号从别处得到的写权限。",
    "code": "-- 仅在独立实验库使用，视图已由数据管理员创建\nCREATE ROLE report_reader NOLOGIN;\nGRANT USAGE ON SCHEMA reports TO report_reader;\nGRANT SELECT ON reports.hourly_orders TO report_reader;\nGRANT report_reader TO report_service;",
    "language": "PostgreSQL",
    "transfer": "把采集工具的读状态、改配置、升级固件分成独立能力，默认只允许读取必要字段。权限须由实际执行命令的一侧检查。",
    "check": "用报告服务的真实测试身份查询汇总视图，再核对读取订单明细和修改订单的权限均为拒绝。检查换角色后是否仍符合预期。",
    "source": [
      "OWASP · 授权设计与最小权限检查",
      "https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html"
    ]
  },
  "805": {
    "name": "RBAC 角色权限",
    "problem": "一个人可以是项目甲的审核员、项目乙的编辑。若只在账号上存一个“审核员”标记，他就能审核项目乙，甚至能批准自己的稿件。",
    "principle": "基于角色的访问控制（RBAC）把操作权限赋给角色，再把角色授予用户。角色关系要限定作用范围。对象归属、提交人和审批人分离等条件可叠加校验，不必为每一种组合都发明新角色。",
    "example": "服务端按文档所属项目读取有效角色。甲项目审核员能审核他人的待审稿，在乙项目仅有编辑角色时不能审核。即使在甲项目，本人提交的稿件也不能自审。",
    "code": "grants = {\"编辑\": {\"提交\"}, \"审核员\": {\"审核\"}}\ndef can_review(uid, doc, roles):\n    active = roles.get((uid, doc.project), ())\n    allowed = any(\"审核\" in grants.get(r, ()) for r in active)\n    return allowed and doc.state == \"待审\" and doc.author != uid",
    "language": "Python · 服务端判定",
    "transfer": "标定工具可分操作员、审核员，另校验设备归属与本次标定的提交人。若权限规则只写在按钮显隐里，其他调用入口就不受约束。",
    "check": "交叉测试同项目他人稿、同项目本人稿、其他项目稿和已发布稿。只有第一项允许。撤销审核员后再测第一项。",
    "source": [
      "美国国家标准与技术研究院 · 角色、会话与授权约束",
      "https://csrc.nist.gov/projects/role-based-access-control/faqs"
    ]
  },
  "806": {
    "name": "双令牌鉴权",
    "problem": "桌面同步工具有五个并发下载任务。短期访问令牌同时到期，五个任务拿着同一枚刷新令牌各自续期，第一次成功后其余四次却被判定为重用。",
    "principle": "访问令牌用于调用资源，刷新令牌只交给授权服务。采用轮换时，刷新成功就替换旧令牌。按会话合并并发刷新，等待者拿到锁后重新检查版本。若公开客户端获发刷新令牌，须采用发送方约束或轮换。",
    "example": "五个任务都观察到版本 7。首个任务换到版本 8 后原子保存，其他四个只取新版本。如果服务端已轮换而响应丢失，不可无限重发旧令牌，应按服务支持的恢复流程处理，必要时重新登录。",
    "code": "续期(会话, 观察版本):\n    在会话独占锁内：\n        当前 = 安全存储.读取(会话)\n        若 当前.版本 != 观察版本：返回 当前.访问令牌\n        新凭据 = 授权服务.限时刷新(当前.刷新令牌)\n        安全存储.原子替换(会话, 新凭据, 当前.版本 + 1)\n        返回 新凭据.访问令牌",
    "language": "伪代码 · 单进程轮换成功路径",
    "transfer": "上位机的多个上传任务可共享一处续期逻辑。若多个进程共用凭据，进程内的锁不够，应改为统一凭据代理或跨进程协调。",
    "check": "用本地替身同时制造五次过期，检查刷新调用一次、凭据版本只增一。再模拟刷新响应丢失，确认系统没有循环申请。",
    "source": [
      "RFC 9700 第 4.14.2 节 · 刷新令牌保护与轮换",
      "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14.2"
    ]
  },
  "807": {
    "name": "环境变量隔离",
    "problem": "同一个归档工具要连接测试库和正式库。把连接凭据从源码移到环境变量后，诊断报告却仍收集了整个进程的环境，凭据随报告流出。",
    "principle": "区分可公开的配置和秘密值。环境变量可以传环境名或秘密引用，凭据优先用运行身份从密钥服务按需取得。限制读取范围、有效期和子进程继承。启动配置缺失要明确失败，避免自动回退到正式环境。",
    "example": "同一制品由部署系统指定运行环境。测试实例只能读取测试凭据，误填正式环境也应由密钥服务拒绝。下例中的 vault 是受运行身份约束的客户端，环境变量本身不授予权限。",
    "code": "import os\ndef archive_stats(vault, connect):\n    profile = os.environ[\"ARCHIVE_PROFILE\"]\n    ref = {\"test\": \"archive/test\", \"prod\": \"archive/prod\"}[profile]\n    with vault.lease(ref) as credential:\n        with connect(profile, credential) as db:\n            return db.archive_stats()",
    "language": "Python · 密钥服务接口示意",
    "transfer": "开发工具使用测试凭据，签名私钥留在受控签名服务。固件构建脚本和设备日志不应把秘密值重新打进发布包。",
    "check": "缺失环境名、测试身份选择正式环境、正常测试环境各运行一次。前两种应拒绝。用虚构标记检查构建日志、子进程和压缩包。",
    "source": [
      "OWASP · 密钥管理及环境变量暴露风险",
      "https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html"
    ]
  },
  "808": {
    "name": "敏感数据脱敏",
    "problem": "工单系统想定位短信通知失败。日志里存整份请求能定位问题，却连收件号码、验证码和会话凭据也带进了长期备份。",
    "principle": "先确定排障最少需要哪些字段，再从允许列表构造事件。用系统生成的关联编号串起多次尝试。界面打码、日志省略和持久化加密分别保护不同通道，不能互相替代。",
    "example": "把“整份请求加异常详情”换成“内部流水号、尝试次数、标准结果”。同一流水号的超时和后续成功仍可串联。流水号若可反查到个人，日志也要限制访问和保留期。",
    "code": "def log_delivery(log, delivery_id, attempt, outcome):\n    known = {\"sent\", \"timeout\", \"rejected\"}\n    log.info(\"delivery\", extra={\n        \"delivery_id\": delivery_id,  # 系统生成，不含号码\n        \"attempt\": attempt,\n        \"result\": outcome if outcome in known else \"other\"\n    })",
    "language": "Python · 结构化日志",
    "transfer": "串口工具导出故障报告时只保留必要的时序、帧长和错误类别。设备序列号、原始负载和路径可能关联个人或项目，要单独评估。",
    "check": "把唯一的虚构标记放入模拟号码、异常和未知返回文案，触发成功与失败。查终端、日志文件和诊断包，标记均不应出现。",
    "source": [
      "OWASP · 应用日志中应排除的数据",
      "https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html"
    ]
  },
  "809": {
    "name": "密码加盐哈希",
    "problem": "账号系统升级密码存储参数后，旧用户下一次登录怎么办？已有记录只有摘要，无法在后台直接把旧密码重新算一遍。",
    "principle": "用成熟密码哈希库生成独立随机盐，保存包含算法、参数、盐和摘要的编码结果。盐防止相同密码得到相同记录，计算和内存成本提高批量猜测代价。按并发登录能力压测参数，验证成功后再按需升级。",
    "example": "下例用 Argon2id 对同一份临时输入计算两次，编码结果不同但都能验证。正式系统应在登录验证成功且库提示参数过旧时重算，并以旧记录为条件更新，避免覆盖并发改密。",
    "code": "from argon2 import PasswordHasher, Type\nfrom secrets import token_urlsafe\nph = PasswordHasher(type=Type.ID)\nsample = token_urlsafe(24)\na, b = ph.hash(sample), ph.hash(sample)\nassert a != b\nassert ph.verify(a, sample) and ph.verify(b, sample)\nprint(ph.check_needs_rehash(a))",
    "language": "Python · 需 argon2-cffi",
    "transfer": "调试工具若只需调用现成身份服务，应复用服务端验证。内存紧张的设备不宜照抄服务器参数，更不能把快速校验和当作密码哈希。",
    "check": "比较相同输入的两份记录，测量单次与并发验证的延迟和峰值内存。导入旧参数测试记录，确认仅在验证成功后升级。",
    "source": [
      "OWASP · 密码存储、盐和成本参数升级",
      "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html"
    ]
  },
  "810": {
    "name": "服务端最终校验",
    "problem": "打印平台报价后，用户仍在旧页面点提交。此时优惠已到期，前端显示的金额和当前报价不一致。直接使用旧金额或悄悄按新价扣款都不合理。",
    "principle": "客户端只提交意图。服务端从可信来源读取归属、有效报价、数量限制和折扣，重算结果。把对关键状态的核验与写入放在受保护的同一次提交中。报价发生变化须重新确认，重复提交另做去重。",
    "example": "原报价每份 120 分，打印 3 份应为 360 分。价格已变为 150 分时返回新报价 450 分，原请求不创建订单。即使浏览器传来总额，也不能作为结算依据。",
    "code": "校验用户身份与权限()\n若 已有本用户相同编号且相同意图的订单：返回原订单\n在事务中：\n    校验文档归属与份数范围(1 到 100 的整数)\n    报价 = 锁定并读取当前有效报价(文档)\n    应付分 = 报价.单价分 × 份数\n    若 报价.版本 != 用户确认版本：返回待确认(应付分)\n    以请求编号幂等创建订单(用户, 文档, 份数, 应付分)",
    "language": "伪代码 · 无折扣的简化模型",
    "transfer": "设备收到参数写入时仍须检查权限、当前状态及参数之间的约束。两个工具同时编辑配置时，可附带版本号避免旧页面覆盖新结果。",
    "check": "用旧报价、当前报价、相同编号重复提交三次。首次提示变价，第二次确认后建单，第三次返回相同结果。最终应只有一笔 450 分订单。",
    "source": [
      "OWASP · 业务规则、价格重算与服务端核验",
      "https://cheatsheetseries.owasp.org/cheatsheets/Business_Logic_Security_Cheat_Sheet.html"
    ]
  },
  "901": {
    "name": "单元测试",
    "problem": "文件导出已取消，迟到的成功通知却把界面改回了“已完成”。怎样单独检验取消规则，不必真跑一次导出？",
    "principle": "先定业务承诺。这里承诺一旦确认取消，后续通知只能补日志，不能再改变结果。把状态转移提成只依赖输入的函数，用不同事件顺序检验承诺。单元可以横跨几个内部函数，测试只认外部结果。",
    "example": "从执行中出发，先取消再成功应停在取消。调换顺序应停在完成。只测第一种，恒定返回取消的错误实现也能通过。",
    "code": "def step(state, event):\n    if state != \"running\":\n        return state\n    return {\"cancel\": \"cancelled\", \"ok\": \"done\"}[event]\n\na = step(\"running\", \"cancel\")\nb = step(\"running\", \"ok\")\nassert step(a, \"ok\") == \"cancelled\"\nassert step(b, \"cancel\") == \"done\"",
    "language": "Python",
    "transfer": "把定时器取消和超时通知喂给同一模型。板上还得验证谁能原子地抢到执行权，顺序测试覆盖不到这一点。",
    "check": "删去开头的状态保护，两条断言都应能独立发现结果翻转。再加两次取消，结果应保持不变。",
    "source": [
      "Python 官方文档 · 单元测试与断言",
      "https://docs.python.org/3/library/unittest.html"
    ]
  },
  "902": {
    "name": "集成测试",
    "problem": "批量导入两条任务，第二条编号重复。界面显示整批失败，重新打开却多出第一条。哪里违背了整批回滚的承诺？",
    "principle": "让写入代码和真实的轻量数据库一起运行。把两次插入放进同一事务，让异常越过事务边界触发回滚，再查询最终状态。模拟一个会抛错的写入函数，只能说明程序收到了异常。",
    "example": "内存数据库的主键要求编号唯一。连续插入 7、7，第二次抛错。按批提交留下 0 行，若每条都独立提交则留下 1 行。",
    "code": "import sqlite3\ndb = sqlite3.connect(\":memory:\", autocommit=False)\ndb.execute(\"CREATE TABLE jobs(id INTEGER PRIMARY KEY)\")\ndb.commit()\ntry:\n    with db:\n        db.executemany(\"INSERT INTO jobs VALUES (?)\", [(7,), (7,)])\nexcept sqlite3.IntegrityError:\n    assert db.execute(\"SELECT count(*) FROM jobs\").fetchone() == (0,)\nelse: raise AssertionError(\"未拒绝重复编号\")",
    "language": "Python 3.12+ · SQLite",
    "transfer": "给离线配置工具的批量写入做同类测试。若设备逐条写入非易失存储，还需断电重启验证，不能套用数据库保证。",
    "check": "改成在 with 内部捕获异常并静默放过。查询应剩 1 行。解释为什么异常处理的位置改变了事务结果。",
    "source": [
      "Python 官方文档 · SQLite 事务上下文",
      "https://docs.python.org/3/library/sqlite3.html#how-to-use-the-connection-context-manager"
    ]
  },
  "903": {
    "name": "端到端测试 E2E",
    "problem": "点击“取消”后状态立刻变绿，刷新却又显示执行中。服务端和页面单测都通过，如何抓住这一段断链？",
    "principle": "用浏览器从可见操作走到持久化结果。测试前置入独占任务，控制后台作业停在执行中，避免它恰好自然结束。等待有意义的信号，例如服务确认后才出现的提示。固定等待一秒可能太早，也可能掩盖竞态。",
    "example": "测试站约定 7 号任务可以取消，状态区带有 status 语义。若按钮只改本地颜色，刷新后从服务读取的状态仍是执行中，最后一步会失败。",
    "code": "import { test, expect } from '@playwright/test'\ntest('刷新仍保留取消结果', async ({ page }) => {\n  await page.goto('/jobs/7')\n  await page.getByRole('button', {name:'取消'}).click()\n  await expect(page.getByText('服务已确认')).toBeVisible()\n  await page.reload()\n  await expect(page.getByRole('status')).toHaveText('已取消')\n})",
    "language": "TypeScript · Playwright 测试站片段",
    "transfer": "上位机界面按同一流程重连后读回配置。若读回走的是本地缓存，还要加独立的设备读取证据。",
    "check": "测试站只返回成功提示却丢弃写入，刷新断言必须失败。把正常应答延缓到 800 毫秒，仍应在超时预算内通过。",
    "source": [
      "Playwright 官方指南 · 面向用户行为的断言",
      "https://playwright.dev/docs/best-practices"
    ]
  },
  "904": {
    "name": "依赖打桩 Mock",
    "problem": "导出服务偶尔不回执。既要重试，又不能把一次导出变成两份文件，怎样稳定制造第一次超时？",
    "principle": "用替身按顺序返回异常和成功，这一部分叫打桩。再检查有没有复用同一个请求标识，这一部分叫交互验证。只选跨模块的关键约定来查，若连内部日志的调用顺序都固定，改写内部实现也会误报。",
    "example": "第一次请求超时，第二次返回文件 7。哪怕最终文件名正确，只要重试时换了键，调用记录也能暴露重复创建的风险。",
    "code": "from unittest.mock import Mock, call\nsend = Mock(side_effect=[TimeoutError(), \"file-7\"])\ndef export(key):\n    try:\n        return send(key)\n    except TimeoutError:\n        return send(key)\nassert export(\"job7\") == \"file-7\"\nassert send.call_args_list == [call(\"job7\"), call(\"job7\")]",
    "language": "Python",
    "transfer": "离线模拟总线应答丢失。复用标识只有在接收端识别重复请求时才有效，写入有副作用的指令还需实测去重。",
    "check": "把重试参数改成 key + \"-2\"，第一条断言仍过，第二条应报错。两次都超时时，异常应传到调用者。",
    "source": [
      "Python 官方文档 · 模拟依赖与调用记录",
      "https://docs.python.org/3/library/unittest.mock.html"
    ]
  },
  "905": {
    "name": "边界值测试",
    "problem": "上传器最多收 8 字节，超过截止时刻才拒绝。单独测过容量上限和超时上限，为什么合法的最后一包仍会被拒？",
    "principle": "先写清单位、开闭区间和多个条件同时失败时的优先级。让每个条件单独越界，再把两条边界放在同一输入里。预期值按约定手工写，若用生产判断式算答案，两处会把同一个错误重复一遍。",
    "example": "这里只接受 1 到 8 字节，时长为非负整数，10 毫秒仍有效。输入 (9,11) 同时超出两项，约定先报长度，便于调用者修正请求。",
    "code": "def accept(n, ms):\n    if not 1 <= n <= 8:\n        return \"长度\"\n    return \"超时\" if ms > 10 else \"收\"\ncases = [(0,9,\"长度\"), (1,9,\"收\"), (7,10,\"收\"),\n         (8,10,\"收\"), (8,11,\"超时\"), (9,10,\"长度\"),\n         (9,11,\"长度\")]\nfor n, ms, want in cases:\n    assert accept(n, ms) == want, (n, ms)",
    "language": "Python",
    "transfer": "对采样帧年龄上限也测前一拍、当拍、后一拍。若时间单位从微秒换成毫秒，另加取整前后的对照。",
    "check": "把 > 改成 >=，应找出 7 和 8 字节恰好在第 10 毫秒到达的误拒。交换错误优先级应暴露另一组差异。",
    "source": [
      "pytest 官方文档 · 参数化测试用例",
      "https://docs.pytest.org/en/stable/how-to/parametrize.html"
    ]
  },
  "906": {
    "name": "回归测试",
    "problem": "任务列表偶尔从 80% 倒退到 20%。修好后连续点一百次都正常，怎么证明测试真的能拦住旧错误？",
    "principle": "从故障记录里删掉无关事件，保留会改变判断的最短已知序列。先在旧逻辑上复现，再换新逻辑验证，最后留一组相近但应当放行的对照。测试应固定正确行为，别固定某次修复的内部写法。",
    "example": "同一轮导出先收到版本 8 的 80%，再收到迟到的版本 2。按到达顺序覆盖会倒退。另一个任务重启后进度允许归零，因此只对同一轮按版本排序。",
    "code": "def latest(events):\n    result = {}\n    for run, rev, pct in events:\n        if run not in result or rev > result[run][0]:\n            result[run] = (rev, pct)\n    return result\ntrace = [(\"a\",8,80), (\"a\",2,20), (\"b\",1,0)]\nassert latest(trace) == {\"a\":(8,80), \"b\":(1,0)}",
    "language": "Python",
    "transfer": "把版本和任务轮次换成帧序号和启动代次。这里假定同轮版本不回绕，有限位宽计数器要另建回绕样例。",
    "check": "去掉版本比较应复现倒退。把两轮都塞进同一个键，第二轮归零的对照应失败。",
    "source": [
      "Hypothesis 官方教程 · 保存并重放失败样例",
      "https://hypothesis.readthedocs.io/en/latest/tutorial/replaying-failures.html"
    ]
  },
  "907": {
    "name": "静态类型检查",
    "problem": "一次重构把毫秒值传给需要微秒的超时函数，两边都是整数，代码审查也很难看到一千倍的误差。",
    "principle": "在接口边界区分有业务含义的同形值。Python 的 NewType 让静态检查器把两类整数当成不同类型，并迫使调用方写出转换。运行时仍是普通整数，来自配置文件的数值仍须验证，显式贴错标签也拦不住。",
    "example": "调用者传入 2 毫秒，接口应接收 2000 微秒。打开末行注释，mypy 应报告参数类型不匹配。直接让 Python 运行这一行却能得到错误的 2。",
    "code": "from typing import NewType\nMs = NewType(\"Ms\", int)\nUs = NewType(\"Us\", int)\ndef as_us(t: Ms) -> Us:\n    return Us(t * 1000)\ndef timeout(t: Us) -> int:\n    return int(t)\nassert timeout(as_us(Ms(2))) == 2000\n# timeout(Ms(2))",
    "language": "Python · 配合 mypy 检查",
    "transfer": "在 C 语言里给不同量纲用不同结构体包装。仅给同一种整数起两个 typedef 名称，通常无法拦住混传。转换还需处理乘法溢出。",
    "check": "保存为 units.py，装有 mypy 时运行 mypy --strict units.py。取消末行注释再查，应只多一个参数错误。",
    "source": [
      "mypy 文档 · 区分形状相同的类型",
      "https://mypy.readthedocs.io/en/stable/more_types.html#newtypes"
    ]
  },
  "908": {
    "name": "契约测试",
    "problem": "任务服务把进度从整数 40 改成字符串“40%”，接口仍返回成功，下游计算剩余时间却失败了。升级前怎样发现？",
    "principle": "由调用方写出它实际依赖的请求、响应和语义，在服务提供方用相同条件重放并验证。只限制真正使用的字段，避免新增无关信息就误报。下面单独展示响应判定，完整测试还要对真实提供方执行请求。",
    "example": "进度约定为 0 到 100 的整数。多一个描述字段可接受，带单位的字符串应拒绝。特别注意 Python 的布尔值也是整数的子类，单用 isinstance 可能误放。",
    "code": "def accepts(body):\n    p = body.get(\"pct\")\n    return type(p) is int and 0 <= p <= 100\nassert accepts({\"pct\":40, \"note\":\"ok\"})\nassert not accepts({\"pct\":\"40%\"})\nassert not accepts({\"pct\":True})\nassert not accepts({})",
    "language": "Python · 响应契约片段",
    "transfer": "把同一份样例交给固件编码器和上位机解码器。字节数没变时也要核对缩放、单位和缺省值。",
    "check": "给定已完成 4 项、共 10 项的固定状态，再断言输出等于 40。若服务偷偷改为千分比或比例值，应能指出变化。",
    "source": [
      "Pact 官方文档 · 消费方与提供方如何验证约定",
      "https://docs.pact.io/getting_started/how_pact_works"
    ]
  },
  "909": {
    "name": "模糊测试 Fuzzing",
    "problem": "报告分页合并器在相邻页重复一行时会多计。手写样例都很整齐，怎样主动探索乱序、空页和跨页重复？",
    "principle": "给本地小模型定义可检验的性质，再生成大量不同组合。这里每条记录有唯一编号，合并后须按首次出现的顺序去重。用易读的慢算法作参照，和准备优化的实现逐次比较。固定种子便于重放，仍要单独保存失败输入。",
    "example": "两页 [3,1] 和 [1,2] 应合并成 [3,1,2]。只比较集合会错过顺序和重复项。这个例子演示生成式随机测试，未使用代码覆盖反馈。",
    "code": "from random import Random\nr = Random(17)\nfor _ in range(500):\n    a, b = (r.choices(range(5), k=r.randrange(8)) for _ in range(2))\n    want = []\n    for x in a + b:\n        if x not in want:\n            want.append(x)\n    got = list(dict.fromkeys(a + b))\n    assert got == want, (a, b)",
    "language": "Python",
    "transfer": "离线合并分批采样记录时可先验证任意切分下的顺序。时间戳可能重复，只有真正唯一的标识才能去重。",
    "check": "将 got 改为 sorted(set(a + b))，保存首个失败样例，再缩减到两个不同编号仍能复现顺序颠倒。",
    "source": [
      "Hypothesis 快速入门 · 生成输入与性质验证",
      "https://hypothesis.readthedocs.io/en/latest/quickstart.html"
    ]
  },
  "910": {
    "name": "压力基准测试",
    "problem": "导出任务每个用 8 毫秒。测试客户端总等上一个完成才发下一个，看起来很稳，定时任务一多却开始排队。",
    "principle": "先区分两种负载。等待响应后再发会随系统变慢而自动降速，按固定间隔投递则能暴露积压。在同样输入和资源下逐级改变到达率，同时记录等待时间、完成数和拒绝数。下面只算单服务者的理想队列。",
    "example": "空队列起步，连续 100 个任务。每隔 10 或 8 毫秒到达，末项耗时仍为 8 毫秒。间隔缩至 7 毫秒，每次多等 1 毫秒，末项响应变成 107 毫秒。",
    "code": "for gap in (10, 8, 7):\n    end = 0\n    latencies = []\n    for i in range(100):\n        start = i * gap\n        end = max(start, end) + 8\n        latencies.append(end - start)\n    print(gap, max(latencies))",
    "language": "Python · 排队模拟",
    "transfer": "周期采样更接近固定到达。实板换成有限缓冲后，分开统计丢帧和已完成帧的延迟，否则丢掉最慢的任务反而显得更快。",
    "check": "把任务总数翻倍，7 毫秒组最大响应应升到 207 毫秒。把服务时间偶尔拉长，再检查原本刚好持平的组。",
    "source": [
      "Grafana k6 · 开放与封闭负载模型",
      "https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/"
    ]
  },
  "1001": {
    "name": "结构化日志",
    "problem": "报告显示第 7 号任务在第 8 号之后才完成。程序确实乱序了，还是收集日志时耽搁了？",
    "principle": "为同一事件分开记录发生时刻、收集时刻和关联编号，时间字段写明单位。用稳定的事件名和固定类型聚合，展示文案可随语言更换。只有两端在同一时基上，才能直接相减求采集延迟。",
    "example": "下例按收集顺序排列。任务 8 在 120 毫秒完成，130 毫秒被看到。任务 7 在 100 毫秒已经完成，150 毫秒才被看到。两条记录都是真的，按错字段排序就会误判。",
    "code": "import json\nrows = []\nfor job, end, seen in [(8,120,130), (7,100,150)]:\n    row = dict(event=\"done\", job=job, end_ms=end, seen_ms=seen)\n    rows.append(row)\n    print(json.dumps(row))\nprint([r[\"job\"] for r in sorted(rows, key=lambda r:r[\"end_ms\"])])",
    "language": "Python",
    "transfer": "在采样端存序号和设备计时值，电脑另标接收时刻。计数器回绕、时钟漂移和日志缓冲丢失都要独立识别。",
    "check": "交换两条记录的收集顺序，按完成时间排列仍应为 7、8。若来源换成两台时钟未校准的设备，标记顺序待确认。",
    "source": [
      "OpenTelemetry 日志规范 · 事件时间和观测时间",
      "https://opentelemetry.io/docs/specs/otel/logs/data-model/"
    ]
  },
  "1002": {
    "name": "全链路追踪",
    "problem": "一次报告导出总共 90 毫秒，读库花了 50、读缓存花了 40、写文件又花了 30。三项相加怎么超过了总耗时？",
    "principle": "一次请求共用追踪编号（Trace ID），每段操作再记自己的编号、父编号和起止时间。先看哪些等待可以重叠，再看下一步依赖谁结束。只有共同编号没有依赖关系，无法判断最值得优化的那段。",
    "example": "以下用同一时钟记录一次导出。两条读取同时开始，写入必须等二者结束。即使把缓存读取从 40 压到 5 毫秒，整体仍要 90 毫秒。",
    "code": "# 同一次追踪内，键是操作编号，值是父编号、开始、结束\nspans = {\"job\": (None,0,90), \"db\": (\"job\",10,60),\n         \"cache\": (\"job\",10,50), \"write\": (\"job\",60,90)}\nchildren = [v for v in spans.values() if v[0] == \"job\"]\nprint(sum(end-start for _, start, end in children))\nready = max(spans[k][2] for k in (\"db\", \"cache\"))\nprint(ready + 30)",
    "language": "Python · 合成追踪",
    "transfer": "把一次采样的编号传过中断、队列和处理任务。批处理关联多个输入，别硬挂到最后一帧上。追踪开销另做开关对照。",
    "check": "把数据库结束时刻从 60 提前到 40，假设写入可立即跟上。重新推算总耗时应为 80 毫秒，此时缓存成为限制。",
    "source": [
      "OpenTelemetry · 追踪、操作片段与上下文",
      "https://opentelemetry.io/docs/concepts/signals/traces/"
    ]
  },
  "1003": {
    "name": "黄金四指标",
    "problem": "任务服务平均响应从 100 毫秒降到 80 毫秒，队列却满了。用户是真的等得更短，还是更多任务很快就被拒绝？",
    "principle": "同一时间窗一起看请求流量、错误比例、成功请求延迟和资源饱和度。分别统计失败和成功的耗时，再看慢请求所占位置。队列占用只是拥挤程度的线索，单次读满无法说明持续时间。",
    "example": "合成一秒钟的 100 次请求。80 次成功仍各用 100 毫秒，20 次立即拒绝。总平均值好看了，成功请求没有加速，错误率反而到了 20%。",
    "code": "from statistics import mean\nsuccess = [100] * 80\nrejected = [0] * 20\nall_ms = success + rejected\nqueue, capacity = 32, 32\nprint(len(all_ms), len(rejected)/len(all_ms))\nprint(mean(all_ms), mean(success), queue/capacity)",
    "language": "Python · 合成指标",
    "transfer": "同时记录输入帧率、无效帧率、有效帧年龄和缓冲水位。驱动丢帧与调试日志丢失分开计数，避免误判。",
    "check": "把拒绝量改成零、成功量改成 100。应能解释为什么总平均值反而升高。若没有任何成功请求，成功延迟应标成缺测。",
    "source": [
      "Google SRE · 监测分布式系统的四项信号",
      "https://sre.google/sre-book/monitoring-distributed-systems/"
    ]
  },
  "1004": {
    "name": "慢查询日志",
    "problem": "导出报告时偶发一条 1200 毫秒的查询，另一个查询每次只需 4 毫秒，却会重复执行一千次。先改哪条？",
    "principle": "慢查询日志按单次耗时筛选，容易漏掉大量短查询。按查询模板汇总次数、总耗时和最慢一次，结合单次请求的追踪判断。先区分排队等待与数据库执行，再用查询计划检验猜想。不要把参数原文直接写入分析表。",
    "example": "下例模拟同一窗口的完整统计。按 100 毫秒设阈值只能看到 report。若目标是减少数据库总负载，lookup 累计 4000 毫秒更值得先查。并行执行时累计耗时不等于用户等待时间。",
    "code": "groups = {\"report\":[1200], \"lookup\":[4]*1000}\nfor query, times in groups.items():\n    logged = [t for t in times if t >= 100]\n    print(query, len(logged), len(times), sum(times), max(times))",
    "language": "Python · 日志筛选模型",
    "transfer": "在设备侧用低开销计数器记录高频短调用，超时才保留明细。只追最慢一次容易漏掉累计耗时最大的周期工作。",
    "check": "把 lookup 合成 10 次、每次 30 毫秒的批量读取。阈值日志没变，总耗时应少 3700 毫秒。再另测单次请求的尾部延迟。",
    "source": [
      "PostgreSQL 官方手册 · 语句耗时记录与采样",
      "https://www.postgresql.org/docs/current/runtime-config-logging.html"
    ]
  },
  "1005": {
    "name": "审计留痕日志",
    "problem": "导出模板的保留期限从 30 天变为 7 天。调试日志显示“保存成功”，却查不出谁改了哪个版本，失败重试有没有重复生效。",
    "principle": "将操作发起者、时间、动作、对象、变更前后版本、结果和请求编号组织成可追溯的记录。重要变更要考虑业务提交与审计记录的一致性，失败尝试另记。审计访问和保留期限也要管理，避免写入凭据或完整请求体。",
    "example": "同一请求重试两次，第一条从版本 3 提交到 4，第二条标为重复。按请求编号可还原两次尝试，成功提交只有一次。示例只演示记录内容和对账。",
    "code": "base = dict(actor=\"role-editor-2\", action=\"set_ttl\", target=\"r7\",\n            request=\"q9\")\nrows = [dict(base, at_s=10, old=3, new=4, result=\"commit\"),\n        dict(base, at_s=12, old=4, new=4, result=\"duplicate\")]\nattempts = [r for r in rows if r[\"request\"] == \"q9\"]\nassert sum(r[\"result\"] == \"commit\" for r in attempts) == 1",
    "language": "Python · 合成审计记录",
    "transfer": "设备参数变更可记版本、请求号和读回结果。存储有限时规划磨损与覆盖策略，普通可改写日志不能证明历史从未被改动。",
    "check": "把第二条结果改成再次提交，断言应失败。再模拟写入后断电，列出恢复时需要核对的版本和未确认操作。",
    "source": [
      "OWASP 日志指南 · 事件字段、排除项与保护",
      "https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html"
    ]
  },
  "1006": {
    "name": "火焰图剖析",
    "problem": "处理器采样图里导出函数占了八成宽度，是该重写导出流程，还是先看它调用了什么？",
    "principle": "每个采样点记录一条调用栈，合并共同前缀后，色块宽度代表含这条路径的样本占比。纵向是调用层次，横向没有先后顺序。最上层正在执行的位置可估计自身开销，须与包含子调用的总量分开。",
    "example": "100 个合成处理器样本中，导出相关路径共 80 个，70 个停在压缩，只有 10 个停在导出本身。若主要在等待磁盘，处理器采样可能看不到这段等待。",
    "code": "stacks = {(\"app\",\"export\",\"zip\"):70,\n          (\"app\",\"export\"):10, (\"app\",\"other\"):20}\ntotal = sum(stacks.values())\npath = (\"app\",\"export\")\ninclusive = sum(n for s,n in stacks.items() if s[:2] == path)\nown = stacks.get(path, 0)\nprint(inclusive/total, own/total)",
    "language": "Python · 折叠调用栈",
    "transfer": "用采样地址映射符号时先核对固件版本和优化选项。只有程序计数器时能看热点地址，无法凭空补出完整调用关系。",
    "check": "再给另一条路径增加 20 个压缩样本。导出路径仍为 80 个，总样本增到 120 个。解释为何只比较百分比会误导。",
    "source": [
      "Brendan Gregg · 处理器火焰图的读法",
      "https://www.brendangregg.com/FlameGraphs/cpuflamegraphs.html"
    ]
  },
  "1007": {
    "name": "内存快照排查",
    "problem": "桌面分析工具首次打开报告后占用上升，关闭后也没完全降回去。怎样分辨一次性缓存和每次都多留下的对象？",
    "principle": "先预热，再在同一业务阶段取快照。对照多轮等量操作前后仍在分配的内存块，按分配位置查净增长。分配位置只说明对象从哪里来，为什么没释放还要看谁在持有它。Python 的跟踪范围也未必包含原生扩展的全部分配。",
    "example": "每轮故意保留 20 个 1 KiB 缓冲。一次比较能看到创建行增长，两轮连续增长才值得继续调查。额外的对象头、列表和跟踪开销使净变化不必正好等于 20 KiB。",
    "code": "import tracemalloc as tm\ntm.start()\nkept = []\nfor _ in range(2):\n    before = tm.take_snapshot()\n    kept.extend(bytearray(1024) for _ in range(20))\n    after = tm.take_snapshot()\n    for row in after.compare_to(before, \"lineno\")[:2]:\n        print(row)",
    "language": "Python",
    "transfer": "固定内存池可记录每轮结束时仍被占用的块数及借出位置。峰值高说明压力大，只有归还后依旧增长才提示持有问题。",
    "check": "在 after 取样前加入 kept.clear()，比较缓冲创建行的差异。若进程占用未同步下降，不能单凭此认定仍在泄漏。",
    "source": [
      "Python 官方文档 · tracemalloc 快照比较",
      "https://docs.python.org/3/library/tracemalloc.html"
    ]
  },
  "1008": {
    "name": "告警收敛降噪",
    "problem": "存储节点离线后，十个导出进程同时报警。怎样只叫醒一次值班人员，又不把另一区域的独立故障藏起来？",
    "principle": "先按故障域和类型分组，再定义抑制条件。只有同一故障域的上游故障仍在发生，才暂缓它能解释的下游通知。保留原始事件，恢复时重新评估。分组等待越长，通知更集中，首次响应也会变慢。",
    "example": "A 区存储异常，A 区十条写入失败先归到一起并暂缓通知。B 区还有一条写入失败，不能被 A 区压掉。下例只算同一时刻仍活跃的告警。",
    "code": "from collections import Counter\nactive = [(\"A\",\"storage\")] + [(\"A\",\"write\")]*10 + [(\"B\",\"write\")]\ngroups = Counter(active)\nfor (zone, kind), n in groups.items():\n    if kind == \"write\" and (zone,\"storage\") in groups:\n        continue\n    print(zone, kind, n)",
    "language": "Python · 告警分组模型",
    "transfer": "把故障域换成独立通道。总线断开时可合并同路从设备离线提示，保护动作与原始计数必须独立保留。",
    "check": "移除 A 区存储异常后再算一次。若十条写入失败仍活跃，A 区应重新发出一条含数量的通知，B 区不受影响。",
    "source": [
      "Prometheus Alertmanager · 分组和抑制",
      "https://prometheus.io/docs/alerting/latest/alertmanager/"
    ]
  },
  "1009": {
    "name": "核心漏斗埋点",
    "problem": "导出按钮点了 10 次，报告只下载了 5 次。能据此说一半导出失败了吗？同一任务可能重试，也可能生成后没人下载。",
    "principle": "先定统计对象、观察窗口和事件顺序。这里每个任务只算一次，按提交、生成、下载依次推进，重复事件不重复计数。按事件发生顺序整理，再检查有没有缺失记录。漏斗定位流失阶段，原因还要结合错误和使用意图。",
    "example": "同一窗口里任务 a 重复提交后成功下载，b 已生成但没下载，c 只有提交。按任务汇总依次得到 3、2、1，不能把另一个任务的下载补给 b。",
    "code": "events = [\"a:S\",\"a:S\",\"b:S\",\"a:G\",\"b:G\",\"a:D\",\"c:S\"]\nsteps, state = \"SGD\", {}\nfor item in events:\n    job, event = item.split(\":\")\n    i = state.get(job, 0)\n    if i < len(steps) and event == steps[i]:\n        state[job] = i + 1\nprint([sum(i >= k for i in state.values()) for k in (1,2,3)])",
    "language": "Python · 按任务跟踪",
    "transfer": "按同一帧标识统计采集、校验、交付三步。日志通道漏记也会形成缺口，需与各环节独立计数器对照。",
    "check": "在生成前插入 b 的下载记录，结果应不变。再在生成后补一条下载，最后一级应升至 2。",
    "source": [
      "Amplitude · 如何按事件顺序计算漏斗",
      "https://amplitude.com/docs/analytics/charts/funnel-analysis/funnel-analysis-how-amplitude-computes"
    ]
  },
  "1010": {
    "name": "SLO 错误预算",
    "problem": "两次上线后各有 30 次导出失败。对每天只有几百份报告的服务和每天几十万份的服务，这个数字意味着同样的发布风险吗？",
    "principle": "服务等级目标（SLO）先规定合格事件和观察窗口，再把容许的失败比例换成可用预算。例子要求四周内至少 99.9% 的有效任务在 2 秒内成功。重试按同一任务合并，失败且超时也只扣一次。",
    "example": "合成窗口内共 10 万个有效任务，最多 100 个不合格。已有 76 个，再多 30 个就超出 6 个。这里保持分母固定，用整数比值免去浮点取整偏差。",
    "code": "total = 100_000\nallowed = total // 1000\nfor bad in (76, 100, 106):\n    left = allowed - bad\n    meets = bad * 1000 <= total\n    print(left, meets)",
    "language": "Python · 固定窗口",
    "transfer": "非关键遥测可统计按时交付率。硬实时控制若规定一次超期即失败，仍要单独检验最坏情况，平均达标不能抵消越界。",
    "check": "核对剩余数应为 24、0、−6。预算恰好用完仍满足目标，但若约定无余量时暂缓发布，就应在这一刻执行。",
    "source": [
      "Google SRE 工作手册 · 错误预算政策示例",
      "https://sre.google/workbook/error-budget-policy/"
    ]
  },
  "1101": {
    "name": "原子化提交",
    "problem": "导入器修了末行丢失，也换了日期格式。新格式让旧报表崩溃，怎样只撤回格式调整？",
    "principle": "把一次提交的边界定为一个能独立验证的行为。修复和暴露它的测试一起交付，另一个行为单独提交。Git 的暂存区能从同一个文件挑选部分改动，代价是工作区可能带着暂存区没有的依赖。",
    "example": "同一文件里，第一处补交最后一行，第二处改日期。交互暂存时只选第一处。输入两行、末尾无换行，期望输出两条记录且日期格式不变。",
    "code": "git add -p -- reader.py tests/test_reader.py\ngit diff --cached\ngit diff --cached --check\ngit diff",
    "language": "Git · 已跟踪文件",
    "transfer": "把算法修复和编译选项分开，后续二分定位时才看得出速度变化出在哪一层。影响接口的头文件与实现仍要一起改。",
    "check": "从只含本次提交的干净副本跑测试。若工作区通过、副本失败，找出漏掉的改动。差异检查本身不会运行测试。",
    "source": [
      "Git 手册 · 交互暂存与补丁选择",
      "https://git-scm.com/docs/git-add"
    ]
  },
  "1102": {
    "name": "语义化版本",
    "problem": "报表库只改了一行，把超时时间的单位从秒改成毫秒。调用代码照样运行，为什么仍要发主版本？",
    "principle": "先定义哪些行为属于公开契约。发布稳定版后，不兼容的变更升主版本，兼容的新能力升次版本，兼容修复升修订号。公开契约包括单位、默认值和错误含义，单看函数签名发现不了这些变化。",
    "example": "从 2.4.1 分别推演三种发布。旧客户端传 3 代表 3 秒。若新版直接按毫秒处理，实际等待时间会缩短到原来的千分之一。",
    "code": "2.4.2  修正提前超时，wait(3) 仍为 3 秒\n2.5.0  新增 wait_ms(3)，旧 wait(3) 不变\n3.0.0  改写 wait(3) 的单位为毫秒",
    "language": "兼容性用例 · 伪代码",
    "transfer": "通信帧长度没变，缩放系数改变也可能破坏接收方。固件版本和协议版本应分开识别，旧工具要能拒绝未知语义。",
    "check": "准备一个沿用旧调用方式的客户端，用模拟时钟验证前两个候选仍等 3000 毫秒，第三个只等 3 毫秒。",
    "source": [
      "语义化版本规范 2.0.0 · 中文版",
      "https://semver.org/lang/zh-CN/"
    ]
  },
  "1103": {
    "name": "特性开关",
    "problem": "新排序算法想先给一组账号试用。如果每次翻页都随机分组，第一页和第二页会重复显示同一条记录。",
    "principle": "把发布代码与启用行为分开，在建立查询会话时确定算法版本，后续分页沿用。发布开关要有缺省值、撤回条件和清理日期，否则两套路径都会变成长期维护成本。",
    "example": "旧版按编号排序，新版按热度排序。三条记录的旧顺序是 A、B、C，新顺序是 C、B、A。旧版读完前两条后改用新版，第三条又会读到 A。",
    "code": "def page(version, start):\n    rows = {\"v1\": \"ABC\", \"v2\": \"CBA\"}\n    return rows[version][start:start+2]\nprint(page(\"v1\", 0) + page(\"v2\", 2))  # ABA\nprint(page(\"v1\", 0) + page(\"v1\", 2))  # ABC",
    "language": "Python · 可运行",
    "transfer": "滤波器切换要约定生效边界。两条路径的内部状态无法直接互换时，先预热或明确丢弃过渡段，并评估额外内存。",
    "check": "让开关在第二页前关闭。已有查询应保持原排序或提示重新查询，新查询恢复旧版。再加入数据变动，判断是否还需要快照。",
    "source": [
      "Pete Hodgson · 特性开关的类型和寿命",
      "https://martinfowler.com/articles/feature-toggles.html"
    ]
  },
  "1104": {
    "name": "持续集成 CI",
    "problem": "本地跑过测试，合并后却有用户打不开报告。构建机显示成功，追查才发现测试目录改名后收集到了零个用例。",
    "principle": "持续集成让每次合并候选在干净环境中执行相同检查。给“成功”写下必要条件，包括测试确实被发现、关键用例没有被跳过。把耗时的全量回放另列任务，让快速检查及时反馈。",
    "example": "以下脚本适合只依赖 Python 标准库的小项目。测试目录导入错误会失败，零用例返回 2，用例失败返回 1。即使收集数非零，也要单看关键用例的结果。",
    "code": "import unittest\nsuite = unittest.defaultTestLoader.discover(\"tests\")\nif suite.countTestCases() == 0:\n    print(\"未发现测试\")\n    raise SystemExit(2)\nresult = unittest.TextTestRunner().run(suite)\nraise SystemExit(0 if result.wasSuccessful() else 1)",
    "language": "Python · 持续集成入口",
    "transfer": "主机回放和交叉编译可以每次都跑。实板时序要单独记录板型、固件摘要与测量条件，不能从编译成功推断满足实时性。",
    "check": "在测试副本中分别准备空目录、故意失败的断言和正常断言，核对三个退出码为 2、1、0。再试一次全跳过，暴露现有缺口。",
    "source": [
      "GitHub Actions · 构建与测试 Python 项目",
      "https://docs.github.com/en/actions/tutorials/build-and-test-code/python"
    ]
  },
  "1105": {
    "name": "容器化封装",
    "problem": "同一份日志在两台机器生成的日统计差了一行。追查发现一台按本地时区划日，另一台按协调世界时划日。",
    "principle": "把解释器、应用和运行约定写成镜像构建说明，输入从标准输入传入。镜像标签可被重新指向，正式对照应固定基础镜像内容摘要并记录平台。容器共享宿主机内核，不能消除全部环境差异。",
    "example": "假设 report.py 只用标准库，按进程时区分日。对同一时刻 2025-01-01 00:30+08:00，按协调世界时应计入 2024-12-31。更稳妥的做法是代码也显式指定时区。",
    "code": "FROM python:3.12-slim\nENV TZ=UTC\nWORKDIR /app\nCOPY report.py .\nENTRYPOINT [\"python\", \"report.py\"]",
    "language": "Dockerfile · 教学示例",
    "transfer": "把命令行工具链封装进构建镜像，固定编译器和脚本版本。调试探针权限、驱动与真实板卡仍由外层环境提供。",
    "check": "在不同时区分别用同一镜像运行跨日样本，比较输出日期。再用相同标签重新构建，记录两次基础镜像摘要能否对应上。",
    "source": [
      "Docker · 构建镜像与固定版本",
      "https://docs.docker.com/build/building/best-practices/"
    ]
  },
  "1106": {
    "name": "基础设施即代码",
    "problem": "两套任务服务声称配置相同，测试环境能并发 8 个任务，线上却只能并发 2 个。手工设置过哪些值已经没人记得。",
    "principle": "用版本化配置声明期望状态，让工具比较实际状态并生成变更计划。把预览与执行分开，先区分原地改动、替换和删除。配置没改也可能出现环境偏差，预览文件还可能含敏感值。",
    "example": "在已初始化的 Terraform 练习目录中，先运行预览。正常无差异返回 0，有差异返回 2，执行出错返回 1。不能把 2 当作部署已经完成。",
    "code": "terraform plan -detailed-exitcode\nswitch ($LASTEXITCODE) {\n    0 { \"没有待变更项\" }\n    1 { \"预览失败\" }\n    2 { \"发现差异，先审阅\" }\n}",
    "language": "PowerShell · 仅预览",
    "transfer": "给测试台声明固件、采样率、通道映射和设备能力，执行前先读回比较。无法自动核实的接线单列人工检查项。",
    "check": "在练习配置里仅把并发上限从 2 改到 8。若预览同时要求重建持久卷，先找到触发替换的属性，再决定如何迁移。",
    "source": [
      "HashiCorp · Terraform 变更计划和退出码",
      "https://developer.hashicorp.com/terraform/cli/commands/plan"
    ]
  },
  "1107": {
    "name": "蓝绿部署",
    "problem": "新版本能正常响应检查请求，却改了任务文件格式。切回旧服务后，新创建的任务一条也读不出来。",
    "principle": "蓝、绿两套环境并存，一套接流量，另一套预演。切换入口容易，难的是回退时旧代码仍能读新数据。先扩充读取能力，再切换写入格式，等回退窗口结束再清理旧支持。",
    "example": "蓝版只能读 v1，绿版能读 v1 和 v2。先让绿版继续写 v1。若改成只写 v2，切回蓝版时服务能启动，待办任务却会卡住。",
    "code": "blue, green = {1}, {1, 2}\ndef reversible(written):\n    return written <= blue and written <= green\nprint(reversible({1}))     # True\nprint(reversible({1, 2}))  # False",
    "language": "Python · 可运行",
    "transfer": "双镜像固件可借鉴先试运行、后确认的顺序。两槽共用的参数区若已被迁移，回到旧镜像也可能无法启动。",
    "check": "先模拟给蓝版补上 v2 读取支持，再加入一个尚未完成的 v1 作业。切换前后验证两个作业都可读取，且只执行一次。",
    "source": [
      "Martin Fowler · 蓝绿部署与数据兼容",
      "https://martinfowler.com/bliki/BlueGreenDeployment.html"
    ]
  },
  "1108": {
    "name": "金丝雀灰度",
    "problem": "试用组只有总流量的百分之一。新版本慢了十倍，总体平均值却只升了一点，这时能继续放量吗？",
    "principle": "挑选有代表性的小群体运行候选版本，同时保留可比对照。分别看两组延迟分布、错误率和样本量，提前写好停止条件。共享后端过载会同时拖慢两组，还应对照发布前的基线。",
    "example": "旧版 990 次请求均为 10 毫秒，试用版 10 次均为 100 毫秒。总体均值 10.9 毫秒看似通过 20 毫秒门槛，试用组却每次都超时。",
    "code": "from statistics import mean\nold = [10] * 990\nnew = [100] * 10\nprint(mean(old + new), mean(new))\nprint(sum(t > 20 for t in new) / len(new))",
    "language": "Python · 可运行",
    "transfer": "比较新旧算法时对同一批输入做旁路计算，只让已验证版本控制输出。双算还会挤占处理时间，计时要把额外负担分开。",
    "check": "把试用样本改成 9 个 10 和 1 个 100。组均值降到 19，超限率仍有 10%。据此写出会暂停扩大的判据。",
    "source": [
      "Google 站点可靠性工程手册 · 金丝雀发布",
      "https://sre.google/workbook/canarying-releases/"
    ]
  },
  "1109": {
    "name": "不可变基础设施",
    "problem": "同一版本的四台报表服务只有一台计算正确。那台机器曾被现场修补过，重启换机后问题再次出现。",
    "principle": "把修复写回构建配方，生成新制品，再以新实例替换旧实例。业务数据与实例分离，核对程序和配置摘要，才知道重建会恢复什么。代价是提前准备替换容量和状态交接方案。",
    "example": "实例甲在运行时更新了舍入规则，实例乙仍用旧版。先用含 2.5 的样本固定期望结果，再构建带新规则的制品。只改版本标签无法复现那次手工修补。",
    "code": "candidate = launch(image_digest, config_digest)\nassert candidate.report(2.5) == 3\nassert candidate.read_history() == baseline\nroute_new_jobs(candidate)\ndrain_previous_jobs()",
    "language": "替换演练 · 伪代码",
    "transfer": "保存可追溯的固件、链接映射和工具链说明，设备独有的标定值另行管理。重新刷入镜像时不能把个体参数一起重置。",
    "check": "不复制旧实例目录，重新建一份候选。让它读取原有历史数据并跑同一批半整数样本，验证结果与预期相符。",
    "source": [
      "亚马逊云架构指南 · 不可变基础设施",
      "https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_tracking_change_management_immutable_infrastructure.html"
    ]
  },
  "1110": {
    "name": "依赖锁文件",
    "problem": "主程序半年没改，今天重新安装后导出的列名变了。直接依赖没升级，为什么行为会变？",
    "principle": "版本范围描述哪些版本可接受，锁文件记录上次实际解析出的依赖树，包括间接依赖。用冻结安装让清单冲突直接失败，同时保留有计划的升级窗口。锁文件无法固定操作系统、运行时或外部服务。",
    "example": "Node.js 项目允许工具库使用 2.x，旧锁选中 2.1.0。把清单改成只接受 3.x，却没更新锁文件，npm ci 会拒绝。该命令会清掉已有依赖目录，应在一次性副本演练。",
    "code": "node --version\nnpm --version\nnpm ci\nnpm ls --all\nnpm test",
    "language": "命令行 · 干净的测试副本",
    "transfer": "固件工程也要记录间接依赖，例如代码生成器版本及其模板。只锁芯片支持库，仍可能因链接脚本生成变化而改变内存布局。",
    "check": "保持锁文件不动，分别试兼容与冲突的版本范围。恢复一致后再对比依赖树和导出列名，区分安装一致与行为一致。",
    "source": [
      "npm 官方手册 · 冻结安装 npm ci",
      "https://docs.npmjs.com/cli/v11/commands/npm-ci/"
    ]
  },
  "1201": {
    "name": "先出方案再编码",
    "problem": "下载器收到两段文件，长度相加等于文件大小，打开却发现结尾缺了一块。让编程助手重写下载器，很可能连网络层也一起改了。",
    "principle": "先让助手画出从接收数据、确认落盘到判断完成的调用关系，指出哪些事实能证明下载成功。优先审查一次错误判断如何产生，再决定改哪些文件。单点修复只需短方案，牵涉数据迁移时才值得详细推演。",
    "example": "文件共 10 字节。已写区间 [0,6) 和 [4,8) 不含右端点，合计长度 10，实际只覆盖 8 字节。只统计累计流量会提前宣告完成。",
    "code": "沿下载完成判断反查调用处，列文件与函数。\n用 [0,6)、[4,8) 重现漏掉末尾两字节的过程。\n比较区间合并和逐字节标记的内存代价。\n列最小改动和验收输入，标记未找到的事实。",
    "language": "给编程助手的任务",
    "transfer": "分包接收也会重传。先分清收到、校验通过、已写入三个状态分别由谁确认，再判断能否复用覆盖算法。",
    "check": "换成两个内容不同但区间完全相同的分块。合格方案应指出覆盖只证明位置齐全，内容一致性还需独立验证。",
    "source": [
      "GitHub · 拆解复杂的编程任务",
      "https://docs.github.com/en/copilot/concepts/prompting-and-context/prompt-engineering"
    ]
  },
  "1202": {
    "name": "上下文边界锁定",
    "problem": "下载器代码里有两种区间表示。协议的末字节编号包含在内，磁盘记录却不含右端点。只看变量名 end，助手把每段都少算了一个字节。",
    "principle": "把协议样本、适配函数、核心契约和一个真实调用处放进上下文，明确哪些文件可改、缺资料怎样处理。限制修改范围和限制阅读范围是两件事。缺少调用者时，硬让助手只读一个函数反而增加误判。",
    "example": "协议记录 4 到 7，表示四个字节。进入核心时应得到 [4,8)。若适配层和核心都加一，覆盖结果会虚增到五个字节。",
    "code": "读取协议说明、区间适配器、覆盖函数及其测试。\n追踪 4 到 7 在每层的值，标注端点含义。\n仅改适配器和对应测试，核心保持右开约定。\n找不到转换位置时列出缺失证据，勿猜测。",
    "language": "给编程助手的任务",
    "transfer": "设备工具应同时给出寄存器单位和换算位置。只提供脱敏的合成报文，别把真实设备配置、密钥或无关日志带入上下文。",
    "check": "给出单字节区间 7 到 7 和末尾区间 8 到 9。预期只在边界层转换一次，结果分别为 [7,8) 和 [8,10)。",
    "source": [
      "GitHub · 选择编程助手可用的上下文",
      "https://docs.github.com/en/copilot/get-started/best-practices"
    ]
  },
  "1203": {
    "name": "最小改动原则",
    "problem": "重传导致进度超过 100%。助手只把显示值限制到 100%，改了一行，却仍会提前停止下载。",
    "principle": "按需要修复的行为界定范围。找到进度和完成判断共同依赖的错误统计，在这里修复并补回归测试。行数少不能替代行为验证。若公共接口必须变化，要把直接受影响的调用者也算进改动。",
    "example": "长度为 10 的文件先收到 [0,6)，又重传同一段。显示封顶法给出 100%，正确值是 60%。下面用小集合计算测试真值，避免复用被测算法。",
    "code": "parts = [(0, 6), (0, 6)]\ntotal = sum(b-a for a, b in parts)\nseen = {i for a, b in parts for i in range(a, b)}\nprint(min(total, 10), len(seen))  # 10 6",
    "language": "Python · 小样本对照",
    "transfer": "修复重复采样计数时，要同时检查统计显示和下游切换条件。逐字节集合仅作短输入的测试对照，大文件不适合这样存。",
    "check": "让助手列出每个改动文件对应的失败用例。再重传第三次，要求进度仍为 60%，并且完成通知一次也没有发出。",
    "source": [
      "Google 工程实践 · 怎样界定一次小改动",
      "https://google.github.io/eng-practices/review/developer/small-cls.html"
    ]
  },
  "1204": {
    "name": "单一事实来源",
    "problem": "下载工具的 C 扩展最多保留 64 段，Python 界面却允许 128 段。助手只改了提示文字，直到第 65 段才报错。",
    "principle": "让构建配置拥有容量上限，用模板生成两端各自使用的常量。构建过程负责同步数值，独立测试仍要从资源预算推出允许范围。若预期值也只抄生成物，配置本身写错时测试仍会通过。",
    "example": "在 CMake 项目中放置两个模板。配置后检查输出目录内的头文件和 Python 模块。把 64 改为 80，重新配置，两份产物都应变成 80。",
    "code": "# CMakeLists.txt\nset(MAX_PARTS 64)\nconfigure_file(limits.h.in limits.h @ONLY)\nconfigure_file(limits.py.in limits.py @ONLY)\n\n/* limits.h.in */\n#define MAX_PARTS @MAX_PARTS@\n\n# limits.py.in\nMAX_PARTS = @MAX_PARTS@",
    "language": "CMake 与模板片段",
    "transfer": "设备与桌面工具若分开升级，同一套模板仍可能生成两个版本。连接时读取设备实际容量，工具按双方支持的较小值工作。",
    "check": "给每段固定 16 字节、总预算 1024 字节。把配置调到 80，确认生成值一致，但资源检查能拒绝 1280 字节的需求。",
    "source": [
      "CMake · 用 configure_file 生成配置文件",
      "https://cmake.org/cmake/help/latest/command/configure_file.html"
    ]
  },
  "1205": {
    "name": "类型契约先行",
    "problem": "同事写入二元组 (4,8)，助手把第二个数读成长度。原本只该覆盖四个字节，程序却准备写八个。",
    "principle": "用有含义的字段表达区间起止，明确右端不含、空段是否允许及谁检查文件总长。Python 类型标注方便静态检查，但运行时仍要验证外部输入。把单段自身的约束与依赖文件大小的约束分开。",
    "example": "Part(4,8) 表示四字节。下面的构造函数会拒绝空段和布尔值。Part(8,12) 本身合法，但放进长度为 10 的文件仍需外层拒绝。",
    "code": "from dataclasses import dataclass\n@dataclass(frozen=True)\nclass Part:\n    start: int\n    stop: int\n    def __post_init__(self):\n        if type(self.start) is not int or type(self.stop) is not int:\n            raise TypeError(\"端点须为整数\")\n        if not 0 <= self.start < self.stop:\n            raise ValueError(\"区间无效\")",
    "language": "Python · 可运行",
    "transfer": "在 C 中区分起点、长度和上界。无符号整数先检查起点不大于总长，再比较长度与剩余空间，避免加法回绕。",
    "check": "让助手分别验证 (4,8)、(4,4)、(True,4) 和 (8,12)，说明哪一层拒绝、为什么拒绝。文件总长固定为 10。",
    "source": [
      "Python 官方文档 · 类型标注的运行时边界",
      "https://docs.python.org/3/library/typing.html"
    ]
  },
  "1206": {
    "name": "显式报错禁吞错",
    "problem": "下载器恢复任务时读不到记录。助手捕获所有异常并返回空列表，界面看似正常，下一次保存却把已有进度覆盖了。",
    "principle": "为缺文件、无权限和内容损坏分别约定处理方式。只在确实能恢复的分支给默认结果，转换异常时保留原始原因。若无法证明旧进度可用，阻止后续覆盖写入，并在最外层给出可采取的动作。",
    "example": "这里约定首次运行可以没有记录，现有文件必须是有效的文本。空文件和坏文件不等于从未下载过。成功解析后还要另行校验记录结构。",
    "code": "import json\ndef read_progress(path):\n    try:\n        return json.loads(path.read_text(encoding=\"utf-8\"))\n    except FileNotFoundError:\n        return None\n    except (OSError, ValueError) as exc:\n        raise RuntimeError(\"恢复失败，禁止覆盖\") from exc",
    "language": "Python · 读取与解析片段",
    "transfer": "设备配置恢复同理。校验失败、版本不支持和首次初始化应能区分，不能在读失败后立即用默认值覆盖原始数据。",
    "check": "用临时目录分别测试文件缺失、内容为 []、内容为半个左括号。结果应依次为 None、空列表、带原始原因的异常。确认坏文件仍在。",
    "source": [
      "Python 官方教程 · 异常处理与原因链",
      "https://docs.python.org/3/tutorial/errors.html"
    ]
  },
  "1207": {
    "name": "纯函数隔离副作用",
    "problem": "下载进度在后台刷新时偶尔倒退。计算函数会原地排序共享列表，还会写文件，失败后无法用原始输入重演。",
    "principle": "先在外层取得一致的区间快照，核心只根据参数计算覆盖长度。按起点排序后维护已覆盖的最右端，只累计超出旧边界的部分。排序需要额外时间和空间，换来可重复测试和对输入顺序的独立性。",
    "example": "假设所有区间有效、非负且不含右端点。输入 [4,8)、[0,6)、[1,2)，排序后分别新增 6、0、2 字节。若内层区间把最右端退回 2，下一段就会被多算。",
    "code": "def covered(parts):\n    right = total = 0\n    for a, b in sorted(parts):\n        total += max(0, b - max(a, right))\n        right = max(right, b)\n    return total\nprint(covered([(4, 8), (0, 6), (1, 2)]))  # 8",
    "language": "Python · 可运行",
    "transfer": "把滤波器的旧状态作为输入，结果和新状态作为输出。外层控制采样与提交时机。纯函数本身不能保证并发快照一致。",
    "check": "交换三段的顺序，再重复插入任意一段，结果均应为 8。比较调用前后的原列表，确认其顺序和内容均未变。",
    "source": [
      "Python 官方指南 · 函数式编程与副作用",
      "https://docs.python.org/3/howto/functional.html"
    ]
  },
  "1208": {
    "name": "增量小步迭代",
    "problem": "想把下载器从整文件改成分段续传。助手一次改了存储格式、进度算法和恢复流程，出错时难以确定哪一步改变了行为。",
    "principle": "每步只引入一种新风险，写出本步能看见的结果。先让新旧统计旁路对照，再切换读取，最后才改变写入。过渡期要承担两条路径的维护成本，提前定义删除旧路径的条件。",
    "example": "长度为 10 的文件收到 [0,6)、[4,8)。第一步在测试副本看到旧值 10、新值 8。第二步改用 8 判断完成。第三步模拟重启，恢复后仍应是 8。",
    "code": "先回放两段重叠输入，保存新旧统计差异。\n用新值同时驱动进度和完成判断，保留旧文件读取。\n加入保存与恢复，模拟写入中断后重新启动。\n每步跑旧用例和本步反例，失败时定位首个偏差。",
    "language": "给编程助手的任务",
    "transfer": "替换估计算法时先离线回放，再做不接管输出的并行对照。并行阶段要记录额外耗时，避免把测试负担当成算法自身开销。",
    "check": "在恢复阶段故意省掉第二段。如果前两步仍通过、第三步从 8 变成 6，就能把问题缩到持久化或读取路径。",
    "source": [
      "Martin Fowler · 持续集成中的小步变更",
      "https://martinfowler.com/articles/continuousIntegration.html"
    ]
  },
  "1209": {
    "name": "测试先行验收",
    "problem": "助手写完覆盖算法，又按相同的循环写了期望值。两边都把重叠区算了两次，所有测试仍然通过。",
    "principle": "先手算一组能区分正确与错误实现的样本，固定业务期望。让它们先抓住已知错误，再检查修复。测试失败时要辨别是断言揭示了缺陷，还是导入路径等准备工作出了问题。",
    "example": "下面约定 covered 接收合法的右开区间。直接求和能通过相邻区间，却会把重叠样本算成 10、重复样本算成 6。两次失败来自不同输入结构。",
    "code": "import pytest\nfrom coverage_math import covered\n@pytest.mark.parametrize(\"parts,expected\", [\n    ([(0, 6), (6, 10)], 10),\n    ([(0, 6), (4, 8)], 8),\n    ([(2, 5), (2, 5)], 3),\n])\ndef test_coverage(parts, expected):\n    assert covered(parts) == expected",
    "language": "Python · pytest 测试片段",
    "transfer": "算法移植时把手算向量与独立参考模型都留下。设备整数舍入与浮点参考可能不同，先写清逐点误差界限。",
    "check": "增加 [0,6)、[1,2)、[4,8) 三段。让助手把维护最右端的 max 临时换成直接赋值，只在练习副本中确认新测试能抓到 10 对 8 的差异。",
    "source": [
      "pytest 官方文档 · 参数化测试",
      "https://docs.pytest.org/en/stable/how-to/parametrize.html"
    ]
  },
  "1210": {
    "name": "规则文件固化",
    "problem": "每次开始新会话，助手都要重新猜下载器的端点含义。上一次刚修正完成判断，下一次又在导入时多算一个字节。",
    "principle": "把稳定的工程事实、适用范围、可执行的验证命令和禁止事项写入项目规则文件。一次性任务留在当次请求。先确认工具支持该文件并核对生效范围，关键约束仍用自动测试执行。",
    "example": "在含区间适配器和覆盖算法的练习项目根目录加入下列约定。下一次只要求处理单字节记录，看助手能否找到转换边界，补上适配层测试并给出实际结果。",
    "code": "## 文件分段规则\n核心区间左闭右开，只有协议适配层转换右端点。\n完成条件同时检查覆盖范围与内容校验结果。\n运行 python -m pytest -q tests\n仅用合成文件，报告未运行的检查与原因。",
    "language": "AGENTS.md · 练习项目片段",
    "transfer": "固件项目按目录说明可编辑源码、生成文件、构建方式及验证边界。实际接线、日志和私有路径留在受控环境，公开规则只留通用约定。",
    "check": "另开一次会话，让助手处理编号 7 到 7。期望得到 [7,8)，提供测试命令及结果。故意漏写右端转换，确认自动测试也能发现。",
    "source": [
      "AGENTS.md 项目 · 作用范围和示例",
      "https://agents.md/"
    ]
  }
};
