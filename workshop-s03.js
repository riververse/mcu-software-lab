// 软件方法 301～310。共享阅读器传入当前选项，推演均使用本地合成记录。
// 每次从同一份初始状态重算，切换条件只改变当前一处变量，不写入个人进度。
Object.assign(window.RiverWorkshops ||= {}, {
  'method-301': {
    title: '把超时拆成两段，数一数后台多了几份报表',
    intro: '导出第 7 页时，客户端先记下请求键 K。假设任务表为空，下一个编号是 42。客户端等了 3 秒没收到应答，准备再发一次。先猜哪种情况会生成两份报表，再看任务表。这里一行任务只触发一次导出，重试都在去重记录有效期内。',
    axis: '首次请求与重试', unit: '', steps: ['提交前断线', '应答丢失', '重试换键', '重试改页'], initial: 1,
    draw(x) {
      const committed = x !== '提交前断线';
      const changedKey = x === '重试换键';
      const changedPage = x === '重试改页';
      const added = !committed || changedKey;
      const count = Number(committed) + Number(added);
      const outcome = changedPage ? '参数冲突' : changedKey ? '新建 43' : committed ? '沿用 42' : '新建 42';
      return {
        value: count + ' 份', label: '最终导出量', kind: 'flow',
        lines: [['首次事务', committed ? '已提交 42' : '已回滚'], ['再次提交', changedKey ? '键 L · 页 7' : changedPage ? '键 K · 页 8' : '键 K · 页 7'], ['任务表裁决', outcome]],
        math: '首次写入 ' + Number(committed) + ' 行 + 重试新增 ' + Number(added) + ' 行 = ' + count + ' 行。第二次请求的结果为' + outcome + '。',
        explain: changedPage ? '同一账户的导出键 K 已绑定页码 7。直接返回 42 会让用户把第 7 页当成第 8 页，因此先比较业务参数，发现改变就拒绝。'
          : changedKey ? '两个键各通过一次唯一性检查。两次点击导出相同的页也可能是两份独立需求，服务端无法靠页码猜出哪次是补发。'
          : committed ? '应答在提交后丢失，客户端看不到 42，数据库里却留着它。重试命中原记录，返回任务编号即可。'
          : '这一次假定服务已明确回滚。键 K 尚未占用，重试可以创建任务。客户端在两种断线下看到的都是超时，所以应在第一次发送前就保存键。'
      };
    },
    insight: '再把故障点移到任务表提交后、消息入队前。若任务表有一行而队列为空，去重再准确也没有报表。可以把“待投递”与任务一起提交，由后台补投，并按任务号核对最终产物。',
    quiz: {
      prompt: '客户端离线两天，服务只保留去重键一天。上次导出有没有成功还不清楚，恢复后先做什么？',
      choices: ['沿用原键直接重发', '查持久化的业务记录，无法核实时提示确认', '换个键以绕开过期记录'], correct: 1,
      feedback: ['键的保护期已过，重发有可能创建第二份。', '先判断用户要的结果是否已存在。缺少可靠记录时，超时本身不足以决定重发。', '新键会被当成新意图，无法排除上次已经成功。'], back: 'workshop'
    }
  },
  'method-302': {
    title: '同样是 1 毫秒，截 44 个点还是 45 个点？',
    intro: '把音频换成每秒 44 100 个采样点的单声道。约定从第 0 点开始，保留时间戳小于结束时刻的所有点。第 n 点出现在 n ÷ 44 100 秒。试着先算最后一个合格的编号，再数点，看看直接向下取整会丢掉什么。',
    axis: '截取时长', unit: 'ms', steps: [1, 5, 10, 11], initial: 0,
    draw(ms) {
      const bound = 44100 * ms;
      const end = bound / 1000;
      const count = Math.ceil(end);
      const time = n => (n * 1000 / 44100).toFixed(4);
      return {
        value: count + ' 点', label: '半开区间内的点数', kind: 'flow',
        lines: [['最后保留', '第 ' + (count - 1) + ' 点'], ['时间戳', time(count - 1) + ' ms'], ['首个排除', time(count) + ' ms']],
        math: 'n ÷ 44 100 < ' + ms + ' ÷ 1 000，因此 n < ' + end + '。整数编号从 0 到 ' + (count - 1) + '，共 ' + (count - 1) + ' − 0 + 1 = ' + count + ' 点。',
        explain: Number.isInteger(end) ? '第 ' + count + ' 点恰好位于右端点，留给下一段。此时向下和向上取整恰好相同。只用这组数据验收，错误的取整实现也会通过。'
          : '若只取 ' + Math.floor(end) + ' 点，最后一个编号就是 ' + (count - 2) + '。编号 ' + (count - 1) + ' 的时间戳仍小于 ' + ms + ' 毫秒，会被漏掉。若产品要求只取完整的采样周期，答案又会变化。'
      };
    },
    insight: '把前 10 毫秒切为十段，每段分别向上取整会得到 450 点，完整窗口只有 441 点。用同一时间原点换算每个边界，相邻边界的编号相减，逐段拼接才不会漂移。再断言合计点数等于整窗。',
    code: `# 毫秒边界转换为首个时间不早于该边界的点号
def boundary(ms):
    return (44100 * ms + 999) // 1000

sizes = [boundary(i + 1) - boundary(i) for i in range(10)]
print(sizes)  # 第一段 45 点，其余各 44 点
assert sum(sizes) == boundary(10) == 441`, lang: 'Python 3',
    quiz: {
      prompt: '把采样率改为 2 500 点/秒。仍从零编号，保留 1 毫秒到 2 毫秒之间的点，含左端、不含右端。保留哪些编号？',
      choices: ['2、3、4', '3、4、5', '3、4'], correct: 2,
      feedback: ['第 2 点在 0.8 毫秒，早于左端。', '第 5 点恰在 2 毫秒，应交给下一段。', '2.5 ≤ n < 5，只有 3 和 4。它们分别落在 1.2 和 1.6 毫秒。'], back: 'workshop'
    }
  },
  'method-303': {
    title: '在第一页和第二页之间插一条日志',
    intro: '每页只读两条。按时间和编号从大到小排，原始记录为 (100, 9)、(100, 8)、(100, 7)、(99, 6)、(98, 5)。括号内依次是时刻与唯一编号。已读编号 9、8，接着读第二页。翻页前改变日志，比较三种规则各会拿到谁。',
    axis: '翻页前的变化', unit: '', steps: ['无变化', '顶部新增', '删除首条', '补旧记录'], initial: 1,
    draw(x) {
      const rows = [[100,9], [100,8], [100,7], [99,6], [98,5]];
      if (x === '顶部新增') rows.unshift([101,10]);
      if (x === '删除首条') rows.shift();
      if (x === '补旧记录') rows.splice(3, 0, [99,11]);
      const pair = rows.filter(([t,id]) => t < 100 || (t === 100 && id < 8));
      const ids = list => list.slice(0,2).map(row => row[1]).join('、');
      const change = {'无变化':'保持原顺序', '顶部新增':'加入 (101, 10)', '删除首条':'删除 (100, 9)', '补旧记录':'补入 (99, 11)'}[x];
      return {
        value: ids(pair), label: '按游标读到的编号', kind: 'flow',
        lines: [['跳过两行', ids(rows.slice(2))], ['只看时间', ids(rows.filter(row => row[0] < 100))], ['时间与编号', ids(pair)]],
        math: change + ' 后，编号顺序为 ' + rows.map(row => row[1]).join(' → ') + '。先取时刻等于 100 且编号小于 8 的行，再接时刻小于 100 的行，取前两条。',
        explain: {'无变化':'同一时刻还有一条 7。把条件写成时间小于 100 会跳过它。编号提供了同一时刻的先后关系。',
          '顶部新增':'原来的第二行被挤到第三行。按行数翻页又读了一次 8。排序键没有变，游标仍能找到 8 之后的行。',
          '删除首条':'编号 7 升到了第二行。按行数跳过两行恰好漏掉它。即使删除的是编号 8，客户端保存的那对数也仍可用于比较。',
          '补旧记录':'补录的 11 落在游标之后，会提前出现在这一页。游标能定位顺序，但无法冻结第一次查询时的记录集合。'}[x]
      };
    },
    insight: '若服务允许修改排序时间，把尚未读到的编号 6 从 99 改成 101，看看下一页是否还能找到它。实时浏览可按不变的入库顺序翻页，审计导出则要从固定快照连续读取。',
    quiz: {
      prompt: '改为时间降序、同一时刻编号升序。末行为 (100, 8)，余下候选有 (99, 2)、(100, 7)、(100, 9)。下一条是谁？',
      choices: ['(100, 9)', '(100, 7)', '(99, 2)'], correct: 0,
      feedback: ['同一时刻先找编号大于 8 的最小值，再进入更早时刻。混合排序方向要分别写条件。', '同一时刻编号升序，7 在 8 前面。', '要先读完时刻 100 中排在 8 后面的记录。'], back: 'workshop'
    }
  },
  'method-304': {
    title: '同一个 409，为什么一个要合并，一个要改名？',
    intro: '编辑器提交文档，收到网络响应状态 409，表示本次修改与当前资源有冲突。团队约定两类问题分别对应“版本冲突”和“名字已占用”。界面需要自动给出下一步，同时保留草稿。切换响应，找出哪些字段真正影响动作。',
    axis: '服务返回', unit: '', steps: ['版本过旧', '更换文案', '标题重名', '新类型'], initial: 0,
    draw(x) {
      const [type, detail] = {
        '版本过旧':['revision-conflict', '请刷新'], '更换文案':['revision-conflict', '修改未保存'],
        '标题重名':['name-taken', '请刷新'], '新类型':['locked-section', '请刷新']
      }[x];
      const action = type === 'revision-conflict' ? '取新版合并' : type === 'name-taken' ? '请改标题' : '保留并提示';
      const matches = detail.includes('刷新');
      return {
        value: action, label: '当前可执行的动作', kind: 'flow',
        lines: [['实际状态', '409'], ['说明文字', detail], ['匹配“刷新”', matches ? '打开合并' : '无动作'], ['按类型', action]],
        math: '状态 409 对应 2 种已知冲突。此次类型标识的末段是 ' + type + '，已知映射命中 ' + Number(type !== 'locked-section') + ' 项。实际代码按完整标识匹配。',
        explain: {'版本过旧':'当前文案和类型都能引导合并。把说明文字替换掉，再看依赖文字的代码会怎样。合并前需把本地草稿与服务器新版本分开留存。',
          '更换文案':'文案只负责说明。这次删掉两个关键字，问题类型仍然相同。若据此隐藏合并入口，用户会失去恢复编辑的路径。',
          '标题重名':'“请刷新”也可能指刷新可用标题。取回新版本并不能释放已用的名字，继续提交同名标题仍会失败。',
          '新类型':'客户端不认识该类型。沿用已知冲突的自动动作可能破坏草稿，应保留内容与本次问题编号，供用户核查。'}[x]
      };
    },
    insight: '把失败处理写成“实际响应状态、完整问题类型 → 允许的动作”的表。保持类型不变，分别删除说明文字和替换语言，再把状态改成 403。前两次动作应相同，最后一次必须停止自动写入。',
    quiz: {
      prompt: '网关实际返回 403，正文还留着 status=409 和旧的版本冲突类型。编辑器如何处理？',
      choices: ['按正文打开自动合并并保存', '保留草稿，停写并记录状态不一致', '从说明文字猜真正的错误'], correct: 1,
      feedback: ['正文的状态副本无法让本次被拒绝的写入获得许可。', '以实际响应判断操作是否被允许。状态与正文不一致应单独记录，方便排查网关。', '文案可更换语言，无法解决两个状态来源的矛盾。'], back: 'workshop'
    }
  },
  'method-305': {
    title: '缓存已更新，手里这份草稿还能直接保存吗？',
    intro: '你从配置 v7 开始编辑，只把标题从甲改成乙，草稿里仍有旧的采样率 100。另一人把采样率改成 200，生成 v8。切回窗口时先复查缓存，再整体提交草稿。试着改变对方保存的时机，分开跟踪缓存标签和草稿基准。',
    axis: '另一人的保存时机', unit: '', steps: ['无人修改', '复查之前', '复查之后'], initial: 2,
    draw(x) {
      const fresh = x === '复查之前';
      const changed = x !== '无人修改';
      const cache = fresh ? 'v8' : 'v7';
      const server = changed ? 'v8' : 'v7';
      return {
        value: changed ? '412' : '允许写入', label: '以草稿基准提交', kind: 'flow',
        lines: [['复查响应', fresh ? '200 · 取 v8' : '304 · 沿用 v7'], ['缓存标签', cache], ['草稿基准', 'v7'], ['写前服务端', server]],
        math: '提交需满足 If-Match 携带的强标签 v7 与当前 ' + server + ' 相同。' + (changed ? '两者不同，拒绝写入，采样率保留 200。' : '两者相同，写入标题乙，采样率仍为 100。'),
        explain: fresh ? '最容易漏掉的是这一步。缓存虽然已更新，草稿却从 v7 派生。若把新标签 v8 贴给旧草稿，服务端会允许覆盖，采样率从 200 退回 100。'
          : changed ? '304 只描述复查时的结果。对方随后写入，提交时还要重新核对，且核对和修改之间不能插入其他写入。'
          : '缓存与草稿来自同一版，保存可以通过。成功后要获取已保存表示的新标签，供下一轮编辑使用。'
      };
    },
    insight: '用三份内容做合并。先比较原稿与草稿，得到你只改了标题。再把这个变化施加到 v8，并带 v8 的标签提交。若对方也改了标题，让人决定保留哪个值。合并期间再有写入，仍要重新检查。',
    quiz: {
      prompt: '你已经把草稿合入 v8，按下保存前服务器又变为 v9。哪种做法能保留并发修改？',
      choices: ['直接把标签改为 v9', '去掉写入条件提交一次', '带 v8 提交，收到 412 后用 v9 重新合并'], correct: 2,
      feedback: ['草稿没有吸收 v9 的改动，替换标签会掩盖冲突。', '无条件写入可能覆盖 v9 新增的内容。', '草稿的依据仍是 v8。拒绝旧基准的写入后，重新比较差异才能决定下一步。'], back: 'workshop'
    }
  },
  'method-306': {
    title: '只改字幕颜色，起点为什么也提前了？',
    intro: '服务内部用整数微秒保存起点。旧插件只看得懂整毫秒，读取时向下取整。用户把字幕改成白色，插件连同起点一起回写。试几组跨越毫秒边界的数，看看来回转换损失的精度。',
    axis: '原始起点', unit: 'μs', steps: [999, 1000, 1001, 1501, 1999], initial: 3,
    draw(us) {
      const ms = Math.floor(us / 1000);
      const restored = ms * 1000;
      const loss = us - restored;
      return {
        value: loss + ' μs', label: '整份回写导致的提前量', kind: 'bar', axisUnit: 'μs', cap: 2000,
        lines: [['原始起点', us], ['整份回写', restored], ['只改颜色', us]],
        math: us + ' = ' + ms + ' × 1 000 + ' + loss + '。旧插件读到 ' + ms + ' 毫秒，写回换算成 ' + restored + ' 微秒。差值为 ' + us + ' − ' + restored + ' = ' + loss + ' 微秒。',
        explain: '从 ' + restored + ' 到 ' + (restored + 999) + ' 微秒的 1 000 个整数都会显示为 ' + ms + ' 毫秒。' + (loss ? '余数在第一次转换时就丢了，写回时乘一千也恢复不了。' : '这个样本恰好没有余数。只拿整毫秒做兼容测试，无法暴露往返损失。')
      };
    },
    insight: '给旧插件保留原单位，同时让它只提交实际修改的字段。若旧协议只能整份回写，就无法区分“沿用旧显示值”和“刻意对齐到整毫秒”。给精确编辑增加明确的操作或新版本，回归测试应断言改颜色前后精确起点相同。',
    code: `# 对比两条保存路径。颜色变更不应引入时间变更。
original = {"us": 1501, "color": "black"}
legacy_ms = original["us"] // 1000
whole = dict(original, us=legacy_ms * 1000, color="white")
patch = dict(original, color="white")
print(whole["us"], patch["us"])  # 整份回写 1000，仅改颜色 1501
assert whole["us"] == 1000
assert patch["us"] == original["us"]`, lang: 'Python 3',
    quiz: {
      prompt: '某设备内部按 0.1 度存非负角度，旧工具向下取整到整度。旧工具显示 23 度，再原样写回时最多损失多少？',
      choices: ['0.9 度', '1.0 度', '0.5 度'], correct: 0,
      feedback: ['23.0 到 23.9 都映射成 23，最大的余数是 0.9 度。', '24.0 已显示为 24，不在原区间内。', '这里按向下取整处理，直接截掉了所有小数位。'], back: 'workshop'
    }
  },
  'method-307': {
    title: '收到了三条响应，为什么还要逐个对编号？',
    intro: '发出 a、b、c 三次只读查询，装在一次请求里。返回的前两项固定为 c 成功、a 成功。外层请求成功只说明批次有响应。改变最后一项，先核对是谁的响应，再决定谁值得重查。这里每个子请求都应恰有一条结果。',
    axis: '批次最后一项', unit: '', steps: ['b 限流', 'b 成功', '又一个 c', '陌生的 d'], initial: 0,
    draw(x) {
      const [id,status] = {'b 限流':['b',429], 'b 成功':['b',200], '又一个 c':['c',429], '陌生的 d':['d',200]}[x];
      const returned = ['c','a',id];
      const counts = ['a','b','c'].map(k => returned.filter(r => r === k).length);
      const complete = counts.every(n => n === 1);
      return {
        value: complete ? (status === 429 ? '仅重查 b' : '全部成功') : '配对异常', label: '处置结果', kind: 'flow',
        lines: [['实际响应', 'c、a、' + id], ['a 的条数', String(counts[0])], ['b 的条数', String(counts[1])], ['c 的条数', String(counts[2])]],
        math: '返回 3 条，按 a、b、c 计数得到 [' + counts.join(', ') + ']。' + (complete ? '三个编号各一次，可以检查各自状态。' : '缺少 b，另外还出现了' + (id === 'c' ? '重复的 c。' : '未请求的 d。')),
        explain: {'b 限流':'按顺序配对会把最后的 429 记到 c，结果错过真正被限流的 b。按编号定位后，遵守等待提示，只补 1 项，少发 2 项。',
          'b 成功':'编号一致且三个状态都是 200。仍要把各自的结果交回对应的缩略图。三个状态相同反而容易掩盖图片错位。',
          '又一个 c':'第一条说 c 成功，最后一条却说 c 被限流。直接转成字典会用后一条盖掉前一条。先留存原始条目次序，标记矛盾，核对 b 与 c。',
          '陌生的 d':'去重后恰好也是三个编号，却混入了 d。把它当成 b 的结果会污染缓存。先隔离异常批次，再单独核对缺失项。'}[x]
      };
    },
    insight: '把同样的场景改成三次扣减库存。缺失的 b 有可能写入成功却丢了应答。要补发，就要先查原操作结果或依赖有效的幂等键。把“收到什么”和“能否重试”分成两次判断。',
    quiz: {
      prompt: '读取 p、q、r，收到 p、q、r、q 四条成功结果。仅比较双方的编号集合会发现什么？',
      choices: ['能准确指出第二个 q', '集合相等，漏掉重复项', '集合不等，误报缺少 r'], correct: 1,
      feedback: ['集合会抹掉同一编号的出现次数。', '两边集合都是 p、q、r。额外比较逐项计数，才能知道 q 多出现了一次。', 'r 在两个集合中都存在，问题出在 q 的次数。'], back: 'workshop'
    }
  },
  'method-308': {
    title: '断线后还剩最后一条，能把进度条补到 100% 吗？',
    intro: '客户端最后显示事件 41，进度是 70%。服务器随后发出 42、43、44，依次增加 5、10、15 个百分点。这里约定同一任务的编号连续，历史只保留末尾一段。比较两种载荷，一种写“增加多少”，另一种写“当前是多少”。',
    axis: '最早还保留的编号', unit: '', steps: [41, 42, 43, 44], initial: 2,
    draw(oldest) {
      const needed = 42;
      const gap = Math.max(0, oldest - needed);
      const increments = [5,10,15].slice(gap);
      const partial = increments.reduce((total,add) => total + add, 70);
      return {
        value: gap ? '缺 ' + gap + ' 条' : '可续算', label: '增量记录完整性', kind: 'bar', cap: 100, axisUnit: '%',
        lines: [['断开时', 70], ['只加保留项', partial], ['最后快照', 100]],
        math: '下一个需要 41 + 1 = 42。丢失 max(0, ' + oldest + ' − 42) = ' + gap + ' 条。若忽略缺口，按百分点计算得到 70 + ' + increments.join(' + ') + ' = ' + partial + '。',
        explain: gap ? '事件 44 的增量只说明最后增加了 15 个百分点。直接累加还差 ' + (100-partial) + ' 个百分点。若 44 携带当前状态 100%，可以恢复显示，早先各步耗时却无法由它还原。'
          : '从 42 开始的增量仍完整。即使重放了 41，也应跳过已应用的编号，再依次处理 42、43、44，避免重复相加。'
      };
    },
    insight: '重连时先约定编号的范围和含义。浏览器的 Last-Event-ID 可以帮助服务器定位事件，但它不能证明应用已把状态写入磁盘。若要从断电处续算，把业务状态与已处理编号一起持久化。编号不连续的协议还需要显式的前序标识。',
    quiz: {
      prompt: '本地已应用到 80，接下来收到 82 的增量，稍后才收到 81。要求每条增量只加一次。收到 82 时如何做？',
      choices: ['立刻累加并把进度编号设为 82', '丢掉 82，等下一次自然恢复', '暂存 82，补齐 81 后顺序应用'], correct: 2,
      feedback: ['一旦把已处理位置越过 81，迟到的 81 可能被当作重复项丢弃。', '若没有重放机制，丢掉 82 后又会形成一个缺口。', '保持最后连续位置为 80。补齐后依次推进到 81、82。等待超时或缓存超限时改取完整快照。'], back: 'workshop'
    }
  },
  'method-309': {
    title: '三次回调，两条待办，最终该有几个文件？',
    intro: '渲染任务 j3 可以输出视频和封面。来自同一来源的事件 e7 报告视频完成，因应答丢失又投递一次 e7。现在再到一条已通过校验的通知。分别数网络投递、唯一事件、唯一产物，理解接收端和后台为什么需要不同的键。',
    axis: '第三次通知', unit: '', steps: ['e7 再投', 'e8 同视频', 'e9 新封面'], initial: 1,
    draw(x) {
      const [event,asset] = {'e7 再投':['e7','视频'], 'e8 同视频':['e8','视频'], 'e9 新封面':['e9','封面']}[x];
      const events = new Set(['e7','e7',event]).size;
      const assets = new Set(['视频','视频',asset]).size;
      return {
        value: assets + ' 件', label: '最终入库产物', kind: 'bar', axisUnit: '', cap: 3,
        lines: [['网络投递', 3], ['唯一事件', events], ['唯一产物', assets]],
        math: 'e7、e7、' + event + ' 去重后有 ' + events + ' 个事件。对任务 j3，视频、视频、' + asset + ' 按产物标识去重后有 ' + assets + ' 件产物。',
        explain: {'e7 再投':'同一事件连续送达三次，持久化待办只需一条。若第一次响应未到，发送端无法知道接收端已经保存，重复投递是可预期的。',
          'e8 同视频':'接收端遇到新编号 e8 应收下。后台发现任务和视频标识已登记，便沿用已有记录。如果只按事件编号去重，素材库里会多一份视频。',
          'e9 新封面':'新产物与视频属于同一个任务。若只按任务编号去重，封面就会被当成重复结果误删。实际系统用稳定的产物编号区分多个文件。'}[x]
      };
    },
    insight: '在后台写完素材、还没标记待办完成时模拟断电。恢复后同一待办会再被处理一次。分别断言产物没有重复、待办能够完成。若还要通知另一个系统，给那次副作用也安排独立的去重依据。',
    code: `# 同一来源和任务内，对比事件与产物两个去重维度
deliveries = [("e7", "video"), ("e7", "video"),
              ("e8", "video"), ("e9", "cover")]
inbox = {}
for event, product in deliveries:
    saved = inbox.setdefault(event, product)
    assert saved == product
products = {("j3", product) for product in inbox.values()}
print(len(deliveries), len(inbox), len(products))  # 4 3 2`, lang: 'Python 3',
    quiz: {
      prompt: '服务先返回成功，再打算把通知写进内存队列，却在写入前掉电。此时最需要调整什么？',
      choices: ['先持久化完整待办，成功后再应答', '把内存队列加长一倍', '让素材表的唯一键更长'], correct: 0,
      feedback: ['成功应答后发送方可能不再重投。恢复进程必须能找到已接收的待办。', '掉电发生在入队之前，队列容量没有作用。', '这里丢失的是待处理任务，素材表尚未收到任何写入。'], back: 'workshop'
    }
  },
  'method-310': {
    title: '新增“排队中”，旧客户端会开始下载吗？',
    intro: '旧下载器只判断 state 是否不等于 running，缺字段时取空值。新下载器只在明确收到 done 时才下载。把同一份响应分别交给两代客户端，先看文件会不会被下载，再判断哪种变化值得记录到日志里。',
    axis: '返回的状态字段', unit: '', steps: ['字段缺失', '值为 null', '陌生 queued', '明确 done'], initial: 2,
    draw(x) {
      const value = {'字段缺失':undefined, '值为 null':null, '陌生 queued':'queued', '明确 done':'done'}[x];
      const oldDownload = value !== 'running';
      const newDownload = value === 'done';
      const raw = value === undefined ? '缺失' : String(value);
      return {
        value: newDownload ? '允许下载' : '保留任务', label: '新客户端的选择', kind: 'flow',
        lines: [['收到 state', raw], ['旧端', oldDownload ? '开始下载' : '继续等'], ['新端', newDownload ? '开始下载' : '先核对']],
        math: '两代客户端中，触发下载的有 ' + Number(oldDownload) + ' + ' + Number(newDownload) + ' = ' + (Number(oldDownload) + Number(newDownload)) + ' 个。明确的完成标记有 ' + Number(newDownload) + ' 个。',
        explain: {'字段缺失':'服务没有传这个字段。若契约要求必填，应标记“缺少状态”，检查是否收到了错误结构。把缺失值默认填成完成会掩盖问题。',
          '值为 null':'字段存在，服务明确给出空值。若契约不允许空值，应单独记录。许多读取函数会把缺字段和空值合并，排查时就失去了这条信息。',
          '陌生 queued':'服务知道任务在排队，旧端却把所有陌生状态都判成完成。若旧端能跳过新字段，可沿用 running 表示尚未完成，用 reason=queued 补充细分原因。',
          '明确 done':'两代客户端在正常路径上看起来完全一致。用例只覆盖运行、完成两种值，无法验证遇到新状态时的行为。'}[x]
      };
    },
    insight: '用真实旧版解析器跑一次带新字段的响应。若它严格拒绝额外字段，就算保留了 running 仍然无法读取。要先协商能力或保留旧版响应。测试同时检查能否解析、是否误启动下载。',
    code: `# 独立记录缺失、空值和未知值，避免丢掉演进线索
missing = object()
def classify(reply):
    state = reply.get("state", missing)
    if state is missing:
        return "缺字段"
    if state is None:
        return "空值"
    if state not in ("running", "done"):
        return "未知状态"
    return "可下载" if state == "done" else "等待"

for row in [{}, {"state": None}, {"state": "queued"}, {"state": "done"}]:
    print(classify(row))`, lang: 'Python 3',
    quiz: {
      prompt: '旧设备只认识“忙”和“完成”，遇到额外字节直接拒绝。现在要增加“排队”提示，哪种方案能照顾旧设备？',
      choices: ['所有回复尾部加一个可选字节', '旧设备仍收原长度的“忙”，支持扩展时再发详细原因', '把排队编码成第三个状态并保留长度'], correct: 1,
      feedback: ['可选字段依然会改变消息长度，旧设备在解析前就可能拒绝。', '先维持旧设备可识别的长度和语义，再让有能力的设备读取细分原因。', '长度相同也可能触发错误动作。旧设备对第三个状态的处理没有保证。'], back: 'workshop'
    }
  }
});
