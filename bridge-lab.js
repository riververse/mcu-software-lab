/* 一组可互换的业务规则和实现。页面只操作合成数据，不会发信、访问设备或写入学习记录。 */
(() => {
  'use strict';

  const python = `"""Python 3.8 及以上版本，仅用标准库。直接运行，保留断言。"""
from typing import Protocol


class Channel(Protocol):
    def submit(self, body: str) -> int:
        """成功返回本地排队号。最终送达需要另外的回执。"""
        ...


class Notice:
    def __init__(self, channel: Channel):
        self.channel = channel

    def format(self, count: int) -> str:
        raise NotImplementedError

    def send(self, count: int) -> int:
        return self.channel.submit(self.format(count))


class Day(Notice):
    def format(self, count):
        return f"今日完成 {count} 项"


class Alert(Notice):
    def format(self, count):
        return f"有 {count} 项超时"


class Week(Notice):
    def format(self, count):
        return f"本周完成 {count} 项"


# 三种本地队列。各渠道独立决定存储格式。
class Mail:
    def __init__(self):
        self.queue = []

    def submit(self, body):
        self.queue.append({"subject": "进度", "body": body})
        return len(self.queue)


class Inbox:
    def __init__(self):
        self.queue = []

    def submit(self, body):
        self.queue.append((body, "未读"))
        return len(self.queue)


class Sms:
    def __init__(self):
        self.queue = []

    def submit(self, body):
        self.queue.append(body.encode("utf-8"))
        return len(self.queue)


# 组合在入口处装配。预期值单独提供，避免调用被测函数生成答案。
rules = [(Day, 8, "今日完成 8 项"), (Alert, 2, "有 2 项超时"),
         (Week, 36, "本周完成 36 项")]
for kind, n, expected in rules:
    cases = [(Mail(), {"subject": "进度", "body": expected}),
             (Inbox(), (expected, "未读")),
             (Sms(), expected.encode("utf-8"))]
    for backend, item in cases:
        ticket = kind(backend).send(n)
        assert ticket == 1 and backend.queue == [item]
print("9 pairs passed")

# 反例：下游拒绝。排队号仍然有效，不能据此将业务标为已送达。
mail = Mail()
ticket = Day(mail).send(8)
receipts = {ticket: "rejected"}
print("queued", ticket, "delivery", receipts[ticket])
`;

  const c = String.raw`/* C11，使用合成寄存器和两种字节顺序。无外设依赖。 */
#include <assert.h>
#include <stdint.h>
#include <stdio.h>

enum Status { READY, PENDING, ERROR };
typedef struct {
    enum Status status;
    uint16_t value; /* 仅 READY 有效 */
} Result;

/* reg 为本例约定的寄存器号 0、1、2。返回本次读操作的状态和值。 */
typedef Result (*Read)(unsigned reg);
typedef struct { Read read; } Bus;

static Result platform_a(unsigned reg) {
    static const uint8_t raw[][2] = {{0,237},{1,164},{3,240}};
    return (Result){READY, raw[reg][0] * 256u + raw[reg][1]};
}

static Result platform_b(unsigned reg) {
    static const uint8_t raw[][2] = {{237,0},{164,1},{240,3}};
    return (Result){READY, raw[reg][1] * 256u + raw[reg][0]};
}

static Result platform_c(unsigned reg) {
    static const uint16_t words[] = {237,420,1008};
    return (Result){READY, words[reg]};
}

/* 模拟操作刚受理。接收区的内容无效，上一份有效样本独立保存在 last。 */
static Result deferred(unsigned reg) {
    (void)reg;
    return (Result){PENDING, 190};
}

/* 即使收全了 237，检查失败也不能交给上层使用。 */
static Result invalid(unsigned reg) {
    (void)reg;
    return (Result){ERROR, 237};
}

/* 平台交付统一的原始值，各驱动只负责寄存器和单位。
 * 未就绪则保持输出不变，调用者必须等到完成后才能发布。 */
typedef struct { unsigned reg; double scale; } Driver;
static enum Status sample(Driver driver, Bus bus, double *out) {
    Result r = bus.read(driver.reg);
    if (r.status != READY) return r.status;
    *out = r.value * driver.scale;
    return READY;
}

int main(void) {
    Driver drivers[] = {{0,0.1}, {1,1.0}, {2,0.1}};
    Bus buses[] = {{platform_a}, {platform_b}, {platform_c}};
    double expected[] = {23.7, 420, 100.8};
    for (int d = 0; d < 3; d++) {
        for (int b = 0; b < 3; b++) {
            double x = -1;
            enum Status s = sample(drivers[d], buses[b], &x);
            assert(s == READY);
            assert(x > expected[d]-1e-6 && x < expected[d]+1e-6);
        }
    }
    puts("9 pairs passed");
    double last = 19.0;
    enum Status s = sample(drivers[0], (Bus){deferred}, &last);
    assert(s == PENDING && last == 19.0);
    printf("PENDING, last=%.1f\n", last);
    s = sample(drivers[0], (Bus){invalid}, &last);
    assert(s == ERROR && last == 19.0);
    printf("ERROR, last=%.1f\n", last);
    return 0;
}
`;

  const cases = [{
    axes: ['消息规则', '发送渠道'], method: 'submit()', guarantee: '成功即入队',
    sides: [['日报', '告警', '周报'], ['邮件', '站内信', '短信']],
    values: ['今日完成 8 项', '有 2 项超时', '本周完成 36 项'],
    fault: '模拟下游拒收', normal: '已排队，尚未确认送达。',
    bad: '排队号仍为 1，但下游拒收。若凭排队号标成已送达，就漏掉了这次失败。',
    code: python, language: 'Python 3.8+', filename: 'bridge.py',
    command: 'python bridge.py', output: '9 pairs passed\nqueued 1 delivery rejected',
    guide: '从 Day(mail).send(8) 读起。日报生成正文，邮件负责包装，两端只共享 submit 的约定。试着把“已排队”当成“已送达”，用末尾那条拒收回执推翻它。',
    source: ['Python 文档 · 结构化接口', 'https://docs.python.org/3/library/typing.html#typing.Protocol']
  }, {
    axes: ['传感器驱动', '平台实现'], method: 'read()', guarantee: '就绪才取值',
    sides: [['温度', '光照', '气压'], ['平台 A', '平台 B', '平台 C']],
    values: ['237 × 0.1 = 23.7 ℃', '420 × 1 = 420 lx', '1008 × 0.1 = 100.8 kPa'],
    previous: ['19.0 ℃', '190 lx', '19.0 kPa'],
    fault: '模拟只提交', normal: '读取完成，驱动换算单位后发布。',
    bad: '只受理了请求。旧缓存为 190，先等完成通知，再取本次结果。只改函数签名无法保证这点。',
    code: c, language: 'C11', filename: 'bridge.c',
    command: 'gcc -std=c11 bridge.c -o bridge\n./bridge', output: '9 pairs passed\nPENDING, last=19.0\nERROR, last=19.0',
    guide: '从 sample 读起。平台 A 高字节在前，B 低字节在前，C 直接交付整字。两种传感器与三种平台要测六组，程序再加气压测满九组，另测只提交和校验失败。这里用返回值模拟各次调用，未启动真实的异步任务。时限判定可在依赖注入一文里单独复跑。',
    source: ['Zephyr 文档 · 异步传输回调', 'https://docs.zephyrproject.org/latest/doxygen/html/group__i2c__interface.html']
  }];

  /** 还原当前实现的中间数据，解释为何平台不同、上层结果却能相同。
   * 异步受理时不转换旧缓存。短信示例模拟本地发送队列，未涉及运营商传输编码。 */
  function trace(kind, left, right, fault) {
    if (kind) {
      if (fault) return 'PENDING · 上次的 190 不参与新一轮换算';
      const raw = [237, 420, 1008][left];
      const bytes = [raw >> 8, raw & 255];
      if (right === 2) return '直接读数 → ' + raw + ' · READY';
      if (right === 1) bytes.reverse();
      const hex = bytes.map(v => v.toString(16).toUpperCase().padStart(2, '0')).join(' ');
      return (right === 0 ? '高字节在前' : '低字节在前') + ' · ' + hex + ' → ' + raw + ' · READY';
    }
    const body = cases[0].values[left];
    if (right === 0) return '邮件队列 · ' + JSON.stringify({subject: '进度', body});
    if (right === 1) return '站内队列 · ("' + body + '", "未读")';
    const bytes = new TextEncoder().encode(body);
    const head = Array.from(bytes.slice(0, 3), v => v.toString(16).toUpperCase().padStart(2, '0'));
    return '短信队列 · UTF-8 共 ' + bytes.length + ' 字节，首字 ' + head.join(' ');
  }

  /** 温度示例沿用一笔在途请求。时间线模式复看同一笔传输的三个时刻。
   * 注入模式则固定请求和成功状态，每次独立替换发布前读到的时钟。
   * 校验优先于时限，任意一项未通过都不覆盖上次的独立快照。 */
  function temperature(now, invalid) {
    if (now === 0) return ['PENDING', '请求已受理。接收区仍归底层，不能复用。点 80 μs 看字节收齐后能否发布。'];
    if (now === 80) return ['PENDING', '原始值 237 已收齐，驱动还要核对状态和请求编号。此刻上层只能读旧快照。再看 85 μs。'];
    if (invalid) return ['ERROR', '校验未通过，即使收到了 237 也不能发布。恢复正常，比较同一时刻的结果。'];
    if (now > 100) return ['TIMEOUT', '晚了 '+(now-100)+' μs。有效数据也会过期。改到 100 μs 再试。超时判定本身不能证明底层已释放缓冲区。'];
    if (now === 85) return ['READY', '状态正常，结果属于第 42 次请求。现在可以换算并发布。试着让校验失败，看旧值是否被覆盖。'];
    return ['READY', (now === 100 ? '恰好到期仍有效。' : '距截止还剩 '+(100-now)+' μs。')+'状态和归属均通过，可以发布。改到 101 μs，检查时限能否单独挡住这笔结果。'];
  }

  /** 在首页或软件站的空容器中创建一个独立实例。可用文章 ID 指定首个观察条件。
   * 复位回到入口时的条件。展开源码或更换平台时保留当前观察点。 */
  function mount(host, startWithDriver = false, context = 'bridge') {
    const root = document.createElement('div');
    root.className = 'rv-bridge';
    const find = sel => root.querySelector(sel);
    const list = sel => Array.from(root.querySelectorAll(sel));
    // 行距由网格统一分为三份。连线用归一化坐标，让窄屏上仍对齐按钮中线。
    const paths = [0,1].map(side => [0,1,2].map(i => {
      const y = 1 + i * 2;
      const d = side ? 'M60 3 C68 3 66 '+y+' 74 '+y : 'M26 '+y+' C34 '+y+' 32 3 40 3';
      return '<path data-leg="'+side+i+'" d="'+d+'" vector-effect="non-scaling-stroke" pathLength="100"/>';
    }).join('')).join('');
    const buttons = side => [0,1,2].map(i => '<button type="button" data-side="'+side+'" data-slot="'+i+'"></button>').join('');
    root.innerHTML = `
      <div class="rb-board">
        <div class="rb-head" role="group" aria-label="比较两种应用场景">
          <button type="button" data-case="0">消息投递</button>
          <button type="button" data-case="1">MCU 驱动</button>
          <button type="button" class="rb-reset">复位 ↺</button>
        </div>
        <div class="rb-labels"><span></span><span>共同约定</span><span></span></div>
        <div class="rb-wiring">
          <svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>
          <div class="rb-side" role="group">${buttons(0)}</div>
          <div class="rb-port"><code></code><span></span></div>
          <div class="rb-side" role="group">${buttons(1)}</div>
        </div>
        <div class="rb-time">
          <div class="rb-question"><span></span><button type="button" class="rb-clock">注入时钟</button></div>
          <div class="rb-ticks" role="group" aria-label="第 42 次测温的观察时刻">
            <button type="button"></button><button type="button"></button><button type="button"></button>
          </div>
        </div>
        <div class="rb-run">
          <div role="status" aria-atomic="true"><b></b><code class="rb-trace"></code><div></div></div>
          <div class="rb-events">
            <button type="button" class="rb-break"></button>
            <button type="button" class="rb-error">模拟校验失败</button>
          </div>
        </div>
        <div class="rb-metrics" aria-live="polite" aria-atomic="true">
          <div><small>逐对写实现</small><b></b></div>
          <div><small>桥接两端</small><b></b></div>
          <div><small>全组合测试</small><b></b></div>
        </div>
      </div>
      <div class="rb-take"></div>
      <details class="rb-source">
        <summary></summary>
        <div class="rb-guide"></div>
        <div class="rb-actions"><b></b><button type="button">复制源码</button><a>下载</a></div>
        <pre tabindex="0" aria-label="完整源码"><code></code></pre>
        <div class="rb-output"><b>在文件所在目录运行</b><pre></pre><b>预期输出</b><pre></pre></div>
        <div class="rb-refs">本站原创模拟　·　<a href="https://refactoring.guru/design-patterns/bridge" target="_blank" rel="noopener">桥接模式原理 ↗</a>　<a target="_blank" rel="noopener"></a></div>
      </details>`;
    host.replaceChildren(root);
    let kind = startWithDriver ? 1 : 0, fault = false;
    // 文章只改变一个条件。原组页保留两端扩展、消息对照与所有源码。
    const inline = startWithDriver && !!host.closest('.rr-model');
    const focused = inline && (context === 'async' || context === 'inject');
    const comparePlatforms = inline && context === 'bridge';
    if (focused) {
      list('.rb-head [data-case],.rb-labels,.rb-wiring,.rb-metrics,.rb-take,.rb-source,.rb-clock').forEach(n => n.hidden = true);
      const label = document.createElement('strong');
      label.textContent = context === 'async' ? '第 42 次测温' : '第 42 次测温 · 固定总线结果';
      find('.rb-head').prepend(label);
      find('.rb-events').hidden = context === 'inject';
      root.classList.add('rb-focused');
    }
    const initial = context === 'inject' ? 100 : context === 'contract' ? 0 : 85;
    let moment = initial, invalid = false;
    const size = [2, 2], selected = [0, 0];
    function updateSource() {
      const item = cases[kind];
      find('summary').textContent = item.language + ' 源码与 9 组测试';
      find('.rb-guide').textContent = item.guide;
      find('.rb-actions b').textContent = item.filename;
      find('.rb-actions button').textContent = '复制源码';
      const link = find('.rb-actions a');
      link.download = item.filename;
      link.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(item.code);
      link.textContent = '下载 .' + item.filename.split('.')[1] + ' ↓';
      find('pre code').textContent = item.code;
      find('.rb-source pre').scrollTo(0, 0);
      const [cmd, result] = list('.rb-output pre');
      cmd.textContent = item.command;
      result.textContent = item.output;
      const ref = find('.rb-refs a:last-child');
      ref.textContent = item.source[0] + ' ↗';
      ref.href = item.source[1];
    }
    function render() {
      const item = cases[kind], [left, right] = selected, [n, m] = size;
      list('[data-case]').forEach((b,i) => b.setAttribute('aria-pressed', String(i===kind)));
      list('.rb-side').forEach((group, side) => {
        const label = item.axes[side];
        group.setAttribute('aria-label', label);
        list('.rb-labels span')[side * 2].textContent = label;
        Array.from(group.children).forEach((button,i) => {
          const add = i >= size[side];
          button.textContent = (add ? '＋ ' : '') + item.sides[side][i];
          button.classList.toggle('rb-add', add);
          const on = selected[side] === i;
          if (add) button.removeAttribute('aria-pressed');
          else button.setAttribute('aria-pressed', String(on));
          const path = find('[data-leg="'+side+i+'"]');
          path.classList.toggle('rb-missing', add);
          path.classList.toggle('rb-on', on);
        });
      });
      find('.rb-port code').textContent = item.method;
      find('.rb-port span').textContent = item.guarantee;
      const isTemp = kind === 1 && left === 0;
      find('.rb-time').hidden = find('.rb-error').hidden = !isTemp || comparePlatforms;
      const [status, explanation] = isTemp ? temperature(moment,invalid) : ['',fault ? item.bad : item.normal];
      const waiting = isTemp ? moment === 0 : fault;
      const stale = isTemp ? status !== 'READY' : fault;
      if (isTemp) {
        const injected = moment >= 99;
        find('.rb-clock').setAttribute('aria-pressed',String(injected));
        find('.rb-clock').textContent = injected ? '回看传输' : '注入时钟';
        find('.rb-question span').textContent = injected ? '发布前读时钟 · 截止 100 μs' : focused ? '切换时刻，观察上层最近的有效样本' : '第 42 次测温 · 单笔模拟';
        list('.rb-ticks button').forEach((b,i) => {
          const now = injected ? 99+i : [0,80,85][i];
          b.dataset.time = now;
          b.setAttribute('aria-pressed',String(now===moment));
          b.textContent = (injected ? '' : ['提交 ','收齐 ','检查 '][i]) + now + ' μs';
        });
        find('.rb-error').textContent = invalid ? '恢复正常' : '模拟校验失败';
        find('.rb-error').setAttribute('aria-pressed',String(invalid));
      }
      const value = stale && kind ? '旧值 ' + item.previous[left] : item.values[left];
      const sample = isTemp ? (stale ? '第 41 次 · ' : '第 42 次 · ') : '';
      find('.rb-run b').textContent = (focused ? '' : item.sides[0][left] + ' → ' + item.sides[1][right] + '　') + sample + value;
      const raw = trace(kind,left,right,waiting);
      find('.rb-trace').textContent = isTemp ? raw.replace('READY',status) : raw;
      find('.rb-run [role=status] div').textContent = comparePlatforms && isTemp
        ? waiting ? item.bad : '试着只换平台。温度换算沿用同一条规则，观察原始值 237 在不同平台上如何取得。'
        : explanation;
      find('.rb-break').textContent = waiting ? '恢复正常' : item.fault;
      find('.rb-break').setAttribute('aria-pressed',String(waiting));
      root.classList.toggle('rb-failed', stale);
      const labels = [n+' × '+m+' = '+n*m, n+' + '+m+' = '+(n+m), n*m+' 组'];
      list('.rb-metrics b').forEach((node,i) => {node.textContent = labels[i]});
      // 两轴只有可独立替换时才可相加。统计具体实现，不把公共接口算作一个组合。
      find('.rb-take').textContent = (n===2 && m===2 ?
        '点「＋ '+item.sides[1][2]+'」试试。两边各两项时，两种写法都有四个具体实现。差异出现在扩展时。' :
        '保持共同约定不变，'+(m===3 ? '增加'+item.sides[1][2]+'只需写一个实现，沿用左边的 '+n+' 项规则。' :
          '增加'+item.sides[0][2]+'只需写一个实现，沿用右边的 '+m+' 个实现。')) +
        '共同约定与组装代码另计。按每对至少测一条成功路径计算，仍需 '+n*m+' 组测试，异常另测。';
    }
    // 切换应用领域时保留两端选择，便于在同一条路径上对照两份契约。
    list('[data-case]').forEach((b, i) => b.onclick = () => {
      if (kind === i) return;
      kind = i; fault = false; updateSource(); render();
    });
    list('[data-side]').forEach(b => b.onclick = () => {
      const side = +b.dataset.side, index = +b.dataset.slot;
      size[side] = Math.max(size[side], index+1);
      selected[side] = index; render();
    });
    const observe = now => {moment = now; invalid = false; render()};
    list('.rb-ticks button').forEach(b => b.onclick = () => observe(Number(b.dataset.time)));
    find('.rb-clock').onclick = () => observe(moment >= 99 ? 85 : 100);
    find('.rb-error').onclick = () => {
      if (moment < 85) moment = 85;
      invalid = !invalid; render();
    };
    find('.rb-break').onclick = () => {
      if (kind === 1 && selected[0] === 0) return observe(moment === 0 ? 85 : 0);
      fault = !fault; render();
    };
    find('.rb-reset').onclick = () => {fault = false; size.fill(2); selected.fill(0); observe(initial)};
    find('.rb-actions button').onclick = async e => {
      const active = cases[kind], btn = e.currentTarget;
      try {
        await navigator.clipboard.writeText(active.code);
        if (active === cases[kind]) btn.textContent = '已复制';
      } catch {
        if (active !== cases[kind]) return;
        const r = document.createRange(), selection = window.getSelection();
        r.selectNodeContents(find('pre code')); selection.removeAllRanges(); selection.addRange(r);
        btn.textContent = '已选中，请复制';
      }
    };
    updateSource(); render();
  }
  window.RiverBridgeLab = {mount};
})();
