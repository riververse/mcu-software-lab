// 这十个推演沿用原课软件场景。数值来自题设，只计明示的工作量，不能当作数据库实测耗时。
Object.assign(window.RiverWorkshops ||= {}, {
  'method-401': {
    title: '取最新 20 条，翻到第几条才停？',
    intro: '作者 7 发布了 1 万条素材。先按作者定位，再按发布时间和编号从大到小读。现在编辑只看审核通过的作品。假设从最新一条算起，每组连续记录只有最后一条通过。试着改变每组的条数，比较把审核状态放入索引排序键前后的差别。',
    axis: '每组条数', unit: '条', steps: [1, 2, 5, 20, 100], initial: 2,
    draw(x) {
      const scanned = x * 20
      return {
        value: scanned + ' 条', label: '沿时间检查的条目',
        lines: [['沿时间筛查', scanned], ['先限定状态', 20]], kind: 'bar', axisUnit: '条',
        math: '第 1 条通过在第 ' + x + ' 位，第 20 条在第 20 × ' + x + ' = ' + scanned + ' 位。沿时间顺序要略过 ' + (scanned - 20) + ' 条。',
        explain: '按作者、状态、时间、编号排，先用两个等值条件定位，接着的 20 条就够了。这里只数定位后经过的有效索引条目。' + (x === 1 ? '全部通过时，两套顺序读得一样多。多维护一列还有写入成本。' : '原顺序已经排好了时间，额外工作花在逐条判断审核状态上。')
      }
    },
    insight: '如果编辑要看所有状态混排的时间线，按状态分组反会打断时间顺序。保留两种查询，在原例中分别加上和去掉状态条件，检查执行计划里的排序和过滤行数。回放采样日志时，也要先分清常查的是异常片段还是完整波形。',
    code: 'gap = 5\nhits = []\nfor pos in range(1, 10001):\n    if pos % gap == 0:  # 改为 (pos - 1) % gap == 0 再试\n        hits.append(pos)\n    if len(hits) == 20:\n        break\nprint(hits[:3], hits[-1])',
    lang: 'Python 3',
    quiz: {
      prompt: '现在每组 5 条，第一条通过，其余未通过。只沿时间向后读，拿到第 20 条合格记录时读了多少条？',
      choices: ['95 条', '96 条', '100 条'], correct: 1,
      feedback: ['95 条只走完 19 组。', '通过的位置是 1、6、11……第 20 次命中在 1 + 19 × 5 = 96。', '不必读完最后一组，第一条已经凑满 20 条。'], back: 'workshop'
    }
  },

  'method-402': {
    title: '省掉地区条件，要多找几次起点？',
    intro: '把事件索引想成按地区装订的册子，每册内部才按设备、时间排序。查设备 23 在时刻 900 以后的记录，可能需要逐册定位。用一个简化模型比较两条路。完整顺读花 120 份工作量，每次定位花 3 份，读完所有命中段共花 12 份。固定表大小和命中量，只改地区数。',
    axis: '地区数量', unit: '个', steps: [2, 12, 35, 36, 37, 60], initial: 2,
    draw(x) {
      const cost = x * 3 + 12
      return {
        value: cost + ' 份', label: '逐区查找总量',
        lines: [['逐区定位', 3 * x], ['定位加读取', cost], ['完整顺读', 120]], kind: 'bar', axisUnit: '份',
        math: x + ' 个地区 × 3 份 + 12 份 = ' + cost + ' 份。两种代价相等时，地区数为 (120 − 12) ÷ 3 = 36。',
        explain: (cost < 120 ? '此时跳过无关段省下的工作量更多。' : cost === 120 ? '两种方式在模型中打平。缓存命中率变化就可能改变实际选择。' : '虽然每区都能定位设备，重复查找已抵消跳过无关段的收益。') + '这里假设每区定位一次。PostgreSQL 18 可尝试跳跃扫描，实际定位次数与代价由数据分布和执行方式决定。'
      }
    },
    insight: '把同一条查询放到地区数不同的两份实验表，先刷新统计信息，再对比分页读取量与用时。若总在跨地区查一台设备，试建以设备、时间开头的目录，再比较增加的写入开销。',
    code: 'def first_tie_or_worse(hit, seek, scan):\n    # 枚举第一个跳跃扫描不再占优的地区数\n    for regions in range(1, 101):\n        if regions * seek + hit >= scan:\n            return regions\nprint(first_tie_or_worse(12, 3, 120))',
    lang: 'Python 3',
    quiz: {
      prompt: '命中段增到 30 份，定位仍花 3 份，顺读仍花 120 份。多少个地区刚好打平？',
      choices: ['36 个', '40 个', '30 个'], correct: 2,
      feedback: ['36 用的是原来的命中量。现在总量会到 138 份。', '120 ÷ 3 漏计了读取命中段的代价。', '预留 30 份给命中段，余下 90 份刚好容纳 30 次定位。'], back: 'workshop'
    }
  },

  'method-403': {
    title: '同样改动一页，为什么可能多查 70 次？',
    intro: '索引上有文件编号和状态，仍要确认每个版本对这次查询可见。PostgreSQL 给数据表的每一页维护“全部可见”标记。假设命中的 100 个索引条目分布在甲、乙、丙、丁四页，各有 70、20、8、2 个。选择丢失标记的页，看看有多少候选要回到表里核对。',
    axis: '标记缺失', unit: '', steps: ['无', '丁页', '甲页', '甲和丁'], initial: 1,
    draw(x) {
      const a = x.includes('甲') ? 70 : 0
      const d = x.includes('丁') ? 2 : 0
      const checks = a + d
      return {
        value: checks + ' 次', label: '回表核验',
        lines: [['甲页核验', a], ['丁页核验', d], ['可跳过', 100 - checks]], kind: 'bar', cap: 100, axisUnit: '条',
        math: '乙、丙的标记完整。甲要核对 ' + a + ' 条，丁要核对 ' + d + ' 条，合计 ' + checks + ' 次。另有 ' + (100 - checks) + ' 条可直接用索引结果。',
        explain: (checks ? '页标记缺失只表示不能凭整页担保。假定这些候选最终都可见，每条各核验一次。' : '所有页都能担保可见，索引又带齐了查询列，这一轮可以省去全部回表。') + '执行计划的 Heap Fetches 统计回表次数。同一页可以被反复访问，甚至已在缓存里，不能据此推断磁盘读了几次。'
      }
    },
    insight: '先保证查询确实选用仅索引扫描，再看回表次数和缓冲区读数。日志目录若按整块维护有效标记，改一条就可能让整块重验。把频繁变化的状态与只读历史分开，实测一下重验条目数。',
    code: 'hits = {"甲": 70, "乙": 20, "丙": 8, "丁": 2}\nfor missing in [set(), {"丁"}, {"甲"}, {"甲", "丁"}]:\n    checks = sum(hits[p] for p in missing)\n    print("失去标记的页数", len(missing), "核验次数", checks)',
    lang: 'Python 3',
    quiz: {
      prompt: '乙、丙两页失去标记，其余页不变。每个候选仍只查一次，能从题设确定什么？',
      choices: ['核验 28 个候选', '核验 2 个候选', '磁盘必读 28 次'], correct: 0,
      feedback: ['乙有 20 个，丙有 8 个。页标记影响该页每个候选。', '2 是受影响的页数，每页有多个命中条目。', '28 是回表核验次数，实际磁盘读取还取决于缓存。'], back: 'workshop'
    }
  },

  'method-404': {
    title: '把 50 次关联查询装进几批？',
    intro: '先查出 50 本相册，再取每本的 4 张候选封面。新会话中逐本访问会再发 50 次请求。改为一次提交一组相册编号，每组只发一次查询。假设每次往返固定 4 毫秒，串行等待，先忽略执行和传输内容的时间。这里手动分批，方便看清预取的代价。',
    axis: '每批上限', unit: '本', steps: [1, 10, 16, 25, 50], initial: 2,
    draw(x) {
      const batches = Math.ceil(50 / x)
      const last = 50 - (batches - 1) * x
      const trips = batches + 1
      return {
        value: trips + ' 次', label: '总查询次数',
        lines: [['逐本查询', 204], ['当前分批', trips * 4], ['一次预取', 8]], kind: 'bar', axisUnit: 'ms',
        math: '50 ÷ ' + x + ' 向上取整得 ' + batches + ' 批，末批 ' + last + ' 本。算上列表，(1 + ' + batches + ') × 4 = ' + trips * 4 + ' 毫秒。',
        explain: '末批要返回 ' + last * 4 + ' 张封面的信息。' + (x === 1 ? '一次只装一本，等价于原来的逐本读取。' : '往返少了，但所有批次仍传回 50 × 4 = 200 张封面的信息。') + '只显示数量时，可以让数据库按相册计数。要显示缩略图时，聚合结果就不够用了。'
      }
    },
    insight: '单次联表能减少往返，却可能把同一本相册的长说明重复传四遍。测查询次数时一起记录字节数。上位机批读设备参数也要先算单包能容纳多少条，再检查末包和空响应。',
    code: 'ids = list(range(1, 51))\nsize = 16\nbatches = [ids[i:i+size] for i in range(0, len(ids), size)]\nprint([len(b) for b in batches])  # [16, 16, 16, 2]\nprint(1 + len(batches))  # 含列表查询',
    lang: 'Python 3',
    quiz: {
      prompt: '改为 33 本，每批最多 16 本，最后一本没有封面，事前不知道。串行查询共几次？',
      choices: ['3 次', '4 次', '5 次'], correct: 1,
      feedback: ['3 次只够取完封面，还得先拿到相册编号列表。', '列表 1 次，分批 16、16、1 共 3 次。最后一次返回空集合仍需一次往返。', '空集合已经回答最后一本的查询，无需再发一遍。'], back: 'workshop'
    }
  },

  'method-405': {
    title: '乙拿到锁了，怎么还是丢了甲的修改？',
    intro: '两人打开文章 9 的第 7 版，标题是“指南”。甲加前缀“新版”，先提交为第 8 版。乙只想加后缀“上册”，但手里整行草稿还是“指南上册”。在读已提交隔离下，改变乙的保存方式。观察数据库能否识别乙写入时依据的旧内容。',
    axis: '乙的操作', unit: '', steps: ['直接覆盖', '加锁写旧稿', '检查版本', '锁内重算'], initial: 1,
    draw(x) {
      const blocked = x === '检查版本'
      const merged = x === '锁内重算'
      const title = blocked ? '新版指南' : merged ? '新版指南上册' : '指南上册'
      const reason = {
        '直接覆盖': '只按文章编号写整行，数据库接受乙的旧底稿。版本虽然升到 9，甲的前缀已经丢了。',
        '加锁写旧稿': '行锁能让两个写操作排队。乙拿到锁后仍把手里的整行旧稿写回，排队并没有更新草稿。',
        '检查版本': '旧版本条件失配，保留乙的草稿供比较。更新零行也可能是文章被删，要重读后再给出原因。',
        '锁内重算': '乙在短事务里先锁定并读取当前标题，再追加后缀。这里操作含义明确。若两人都重写同一句，应展示差异让人决定。'
      }
      return {
        value: '第 ' + (blocked ? 8 : 9) + ' 版', label: '最终版本',
        lines: [['共同底稿', '指南'], ['甲提交', '新版指南'], ['乙尝试后', title]], kind: 'flow',
        math: blocked ? '乙要求版本 7，实际 8。匹配 0 行，版本仍为 8。' : '乙匹配文章 9 的 1 行，版本 8 + 1 = 9。最终标题为“' + title + '”。',
        explain: reason[x]
      }
    },
    insight: '用两个独立会话同时读一次，交替保存，验收时核对最终正文和双方收到的响应。迁移到设备配置时，让按键与上位机共用同一版本递增路径。若按键修改绕过版本，远端检查就会误放行。',
    code: '# 单线程重放写入顺序，真实数据库要在同一条更新中比较并递增\ncurrent = ("新版指南", 8)\ndraft, base = "指南上册", 7\ntitle, revision = current\nprint("整行覆盖", (draft, revision + 1))\nprint("检查版本", "请核对差异" if base != revision else "可保存")\nprint("重读后追加", (title + "上册", revision + 1))',
    lang: 'Python 3',
    quiz: {
      prompt: '甲改完正文却没有递增版本。乙仍带版本 7 提交完整旧稿，文章还在，其他条件都满足。会怎样？',
      choices: ['写入被拒绝', '自动合并正文', '检查通过且可能覆盖甲'], correct: 2,
      feedback: ['版本仍为 7，条件会匹配。', '版本比较只负责判断是否相等，没有定义合并办法。', '甲绕过了版本递增。数据库看到的版本与乙手里的相同，旧稿可以被写入。'], back: 'workshop'
    }
  },

  'method-406': {
    title: '通知已经送到，为什么重启后还要再发？',
    intro: '文章 9 第一次发布，同一笔事务写入发布状态和待发事件 31。发送进程只取已提交的待办，接收方把事件编号与站内通知一同保存，处理完才回执。假设进程崩溃一次，重启后待办都能送达。移动故障点，看看哪一方掌握了送达证据。',
    axis: '崩溃时刻', unit: '', steps: ['提交前', '已提交未发', '送达未记账', '已记完成'], initial: 2,
    draw(x) {
      // 发送端完成标记和接收端通知属于不同的提交边界，两个事实要分开计数。
      const published = x !== '提交前'
      const done = x === '已记完成'
      const sent = done || x === '送达未记账' ? 1 : 0
      const retry = published && !done ? 1 : 0
      return {
        value: sent + retry + ' 次', label: '累计送达',
        lines: [['崩溃前送达', sent], ['重启后送达', retry], ['最终通知', published ? 1 : 0]], kind: 'bar', axisUnit: '次',
        math: '重启时文章' + (published ? '已发布' : '仍是草稿') + '，待发 ' + retry + ' 条。累计送达 ' + sent + ' + ' + retry + ' = ' + (sent + retry) + ' 次。',
        explain: !published ? '提交前崩溃，两项修改都没有留下。要重新提交发布请求，发送进程不会替用户发布。' :
          done ? '发送端已有持久的完成标记，重启时无需补发。' :
          sent ? '发送端看不出上次是否成功，只能再投递。接收端发现事件 31 已经处理，不再新增通知，并再次回执。' :
          '提交让发布和待办一同生效。即使发送进程当时没运行，重启也能从待办找到该发的通知。'
      }
    },
    insight: '测试时故意丢掉一次回执，核对投递次数、接收端记录数和发送端待办数。设备重发命令也要复用同一操作编号。若动作是驱动电机转一圈，掉电后仍需位置反馈来判定实际动作，单靠数据库记录不够。',
    code: '# 只演示接收端的去重规则，字典不具备断电持久性\nfor deliveries in [(31, 31), (31, 32)]:\n    inbox = {}\n    for event_id in deliveries:\n        inbox.setdefault(event_id, "文章 9 发布")\n    print(deliveries, "最终通知", len(inbox))',
    lang: 'Python 3',
    quiz: {
      prompt: '接收端已保存通知，但回执丢了。发送端把重试的事件编号从 31 改成 32，接收端只按事件编号去重。会留下几条通知？',
      choices: ['2 条', '1 条', '0 条'], correct: 0,
      feedback: ['两个编号都第一次出现。重试时要保留同一个业务事件编号。', '编号发生变化，接收端无法认出这是同一次发布。', '回执丢失不会撤回已经提交的通知。'], back: 'workshop'
    }
  },

  'method-407': {
    title: '旧模板恢复时，谁有权继续叫“周报”？',
    intro: '甲团队的模板 4 已归档，模板 9 接手“周报”。唯一索引只登记未删除的“团队、名称”组合。恢复 4 就要把它重新登记。试试改名字、改团队或先归档 9，观察活跃名称有没有撞车。假设其他名字都空闲，转组已获准。',
    axis: '恢复方式', unit: '', steps: ['原名恢复', '改名为月报', '转到乙团队', '先归档 9'], initial: 0,
    draw(x) {
      const archive = x === '先归档 9'
      const conflict = x === '原名恢复'
      const key = x === '改名为月报' ? '甲·月报' : x === '转到乙团队' ? '乙·周报' : '甲·周报'
      const count = (archive ? 0 : 1) + (conflict ? 0 : 1)
      return {
        value: conflict ? '名称冲突' : '恢复成功', label: '模板 4',
        lines: [['9 占用', archive ? '已释放' : '甲·周报'], ['4 申请', key], ['最终活跃', count + ' 项']], kind: 'flow',
        math: '恢复前活跃 ' + (archive ? 0 : 1) + ' 项，申请“' + key + '”' + (conflict ? '已有 1 项占用，本次增加 0 项。' : '时占用数为 0，本次增加 1 项。'),
        explain: conflict ? '恢复会让旧行重新进入受约束的集合。让数据库拒绝此次冲突，保留模板 4 的归档状态，让操作者选新名字。' :
          archive ? '先释放名称再恢复，两个动作放进同一事务，免得恢复失败却已撤走现用模板。' :
          '只要团队或名称不同，两个组合就能同时存在。过去引用模板 4 的报表仍按编号追溯，不能按今天的名称去找。'
      }
    },
    insight: '用两个会话先后检查同一个空名字，都能查到空，再同时尝试登记。检查最终只成功一笔，另一笔收到可解释的冲突。离线设备配置同步时保留删除记录，等副本确认后再清理，避免旧副本把模板重新带回来。',
    code: '# 用 Python 自带的 SQLite 内存库复现部分唯一索引冲突\nimport sqlite3\ndb = sqlite3.connect(":memory:")\ndb.execute("CREATE TABLE t(id INT, team TEXT, name TEXT, live INT)")\ndb.execute("CREATE UNIQUE INDEX active ON t(team, name) WHERE live=1")\ndb.executemany("INSERT INTO t VALUES (?, ?, ?, ?)",\n               [(4, "甲", "周报", 0), (9, "甲", "周报", 1)])\ntry:\n    db.execute("UPDATE t SET live=1 WHERE id=4")\nexcept sqlite3.IntegrityError:\n    print("同名冲突，仍保留原归档")\nprint(db.execute("SELECT id FROM t WHERE live=1").fetchall())\ndb.close()',
    lang: 'Python 3',
    quiz: {
      prompt: '乙团队也有活跃的“周报”。甲团队把 9 归档后，在原团队原名恢复 4，会被乙挡住吗？',
      choices: ['会，名称相同', '不会，组合不同', '会，9 仍在表内'], correct: 1,
      feedback: ['约束的范围包含团队，乙团队占用的组合不同。', '甲的名称已释放。乙的同名项不占甲的名额。', '已归档的 9 不参加活跃行索引。'], back: 'workshop'
    }
  },

  'method-408': {
    title: '今天查到的名字，能用来重印旧证书吗？',
    intro: '讲师 7 先后签发编号 13 到 20 的八张证书，期间或全部签完后从“甲”改名“乙”。选择最后一张用旧名签发的证书编号，再重印第 16 号。课程列表关心当前姓名，证书关心签发那一刻。把两者都改成查询讲师表，看有多少张重印件会改变。',
    axis: '旧名最后签发', unit: '号', steps: [13, 15, 16, 18, 20], initial: 2,
    draw(x) {
      const old = x - 13 + 1
      return {
        value: old + ' / 8 张', label: '按现名会误改',
        lines: [['原签名为甲', old], ['原签名为乙', 8 - old]], kind: 'bar', cap: 8, axisUnit: '张',
        math: '第 13 到 ' + x + ' 号都签作“甲”，共 ' + x + ' − 13 + 1 = ' + old + ' 张。其余 ' + (8 - old) + ' 张签作“乙”。',
        explain: '第 16 号签名为“' + (x >= 16 ? '甲' : '乙') + '”。' + (x >= 16 ? '用现在的姓名重印会悄悄改变原件。' : '只检查第 16 号会以为重印没问题，再看第 13 号就能发现差错。') + '课程页用讲师编号查当前姓名，证书在签发时保存文字快照。两个字段回答的时间点不同。'
      }
    },
    insight: '以相同原始码值 120 回放两次。原标定每码 0.5 毫伏，复现当时输出是 60 毫伏。新标定每码 0.6 毫伏，重新分析会得 72 毫伏。保存原始值和可追溯的系数版本，把复现和重算分成两个入口。',
    code: 'last_old = 16\nsigned = {n: "甲" if n <= last_old else "乙" for n in range(13, 21)}\ncurrent = "乙"\nchanged = [n for n, name in signed.items() if name != current]\nprint("误改编号", changed)\nprint("第 16 号原名", signed[16])',
    lang: 'Python 3',
    quiz: {
      prompt: '原始码值 80，当时每码 0.5 毫伏，今天每码 0.6 毫伏。若要解释当时为何没有超过 45 毫伏，采用哪个结果？',
      choices: ['48 毫伏', '44 毫伏', '40 毫伏'], correct: 2,
      feedback: ['48 是用新系数重算的结果，不能解释当时的判断。', '44 来自两个系数的均值，当时并未使用。', '80 × 0.5 = 40 毫伏，低于当时门限。新系数下是否需要修订判断可另做分析。'], back: 'workshop'
    }
  },

  'method-409': {
    title: '副本第 5 毫秒追上，页面第几毫秒能看见？',
    intro: '文章保存返回版本 8，副本原先只有 7。编辑页每隔 4 毫秒发起一次新读取，最多等到第 12 毫秒。最后一次仍读到旧版，就回主库。假设版本只增不复用、主库未切换，副本在追上时刻立即可见。先忽略查询本身的耗时，只算做出选择前的等待。',
    axis: '副本追上时间', unit: 'ms', steps: [0, 4, 5, 12, 13, 40], initial: 2,
    draw(x) {
      const polls = [0, 4, 8, 12]
      const hit = polls.find(t => t >= x)
      // 第 0 毫秒命中也属于有效读取，只有没有一次命中才转向主库。
      const fallback = hit === undefined
      const wait = fallback ? 12 : hit
      const seen = polls.filter(t => t <= wait)
      return {
        value: wait + ' ms', label: fallback ? '转主库前等待' : '等到可读副本',
        lines: [['副本追上', x], ['结束等待', wait], ['等待上限', 12]], kind: 'bar', axisUnit: 'ms',
        math: '在 ' + seen.join('、') + ' 毫秒读取，共 ' + seen.length + ' 次。' + (fallback ? '12 < ' + x + '，最后仍是版本 7，再读主库。' : '第一个不早于 ' + x + ' 毫秒的读取点是 ' + wait + ' 毫秒，读到版本 8。'),
        explain: fallback ? '不再加长等待。主库查询仍会耗时，12 毫秒只限制了等副本的部分。主库不可用时应标明尚未确认。' :
          '副本追上到被发现相差 ' + (wait - x) + ' 毫秒。更密地查询可以缩短发现延迟，也会增加请求量。只查这一篇的版本，无法保证关联评论也已同步。'
      }
    },
    insight: '把主库和副本换成参数写入与周期上报。记录命令受理、参数实际生效、首次上报新版三个时刻。若回读仍是旧值，先检查生效代号和上报周期，再判断是否重发。',
    code: 'def choose(delay_ms):\n    for t in (0, 4, 8, 12):\n        revision = 8 if t >= delay_ms else 7\n        if revision >= 8:\n            return t, "副本"\n    return 12, "主库"\nfor delay in (0, 5, 12, 13):\n    print(delay, choose(delay))',
    lang: 'Python 3',
    quiz: {
      prompt: '改为第 0、5、10 毫秒读取，最后期限 10 毫秒。副本恰在第 10 毫秒可见第 9 版，最低要求仍是 8。怎么处理？',
      choices: ['采用第 9 版', '必须回主库', '等副本回到第 8 版'], correct: 0,
      feedback: ['第 10 毫秒仍允许一次读取，且 9 ≥ 8。', '期限包含最后一次检查，已满足最低要求。', '只需不早于第 8 版。版本单调递增，等它回到 8 会一直等不到。'], back: 'workshop'
    }
  },

  'method-410': {
    title: '空值已经清零，为什么还不能切换单位？',
    intro: '音频片段原长 250 毫秒。脚本新增微秒列，把旧值乘 1,000 填成 250,000 微秒。迁移还没结束，旧版编辑器又保存了一次，只写毫秒列。假定这段过渡期仍以旧列为准，改变最后一次写入的值，看看新程序会把片段读长还是读短。',
    axis: '旧程序最后写入', unit: 'ms', steps: [0, 249, 250, 251, 300], initial: 3,
    draw(x) {
      const expected = x * 1000
      const diff = 250000 - expected
      return {
        value: Math.abs(diff) + ' μs', label: diff > 0 ? '新程序多读' : diff < 0 ? '新程序少读' : '两列偏差',
        lines: [['应有长度', expected], ['新列现值', 250000]], kind: 'bar', axisUnit: 'μs',
        math: '应有 ' + x + ' × 1,000 = ' + expected + ' 微秒。新列减去应有值为 250000 − ' + expected + ' = ' + diff + ' 微秒。',
        explain: (diff === 0 ? '本行正好一致，但这不能证明旧程序已经停写。' : '检查空值会漏掉这一行，因为新列已经有数字。') + '先让旧写入者退出，或让所有写入在同一事务同步两列。再按单位换算核对每行，补齐差异，复查后才能切读。'
      }
    },
    insight: '把空库升级、旧库升级、旧程序最后一次写入和回退分别跑一遍。旧格式只有整数毫秒，回退窗口内先限制写入精度。设备参数从毫秒改微秒时，也要验证目标整数范围，保留旧区直到试读通过。',
    code: 'rows = [(250, None), (251, 250000), (0, 0)]\nfor ms, us in rows:\n    expected = ms * 1000\n    if us != expected:\n        print(ms, us, "应修正为", expected)',
    lang: 'Python 3',
    quiz: {
      prompt: '切换后允许写入 251125 微秒。回退到只能保存整数毫秒的版本，直接向下取整，再升级。会丢掉多少？',
      choices: ['0 微秒', '125 微秒', '875 微秒'], correct: 1,
      feedback: ['整数毫秒无法保留全部精度。', '向下取整得到 251 毫秒，再乘 1,000 得 251000 微秒，少 125 微秒。', '875 是向上取整到 252 毫秒多出的量。'], back: 'workshop'
    }
  }
})
