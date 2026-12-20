/* 驱动设计连读 · 桥接与依赖注入。
 * 静态内容由两个站点共用。桥接实验沿用 bridge-lab.js 的寄存器、量纲和状态。
 * 先让读者沿着同一个调用现场推导，再按需挂载实验。加载本文不会写入学习状态。 */
(() => {
  'use strict';

  // 只编码本文自带的源码。文内摘录、复跑程序与下载使用同一份判断，避免改漏一个边界。
  const code = text => '<pre><code>' + text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;') + '</code></pre>';

  const decision = `typedef struct {
    uint32_t (*now_us)(void *ctx);
    void *ctx;
} Clock;

enum Decision { PUBLISH, TOO_LATE };

/* 已确认读数有效且属于本次请求。
 * 超过时限则保留上一次有效温度。 */
static enum Decision publish(
    Clock clock, uint32_t sent_us,
    uint32_t limit_us, uint16_t raw,
    double *last_c)
{
    uint32_t now = clock.now_us(clock.ctx);
    uint32_t age = now - sent_us;
    if (age > limit_us) return TOO_LATE;

    *last_c = raw * 0.1;
    return PUBLISH;
}`;

  const fake = `typedef struct {
    uint32_t tick;
    unsigned reads;
} Fake;

/* 记录取时次数，让一次判定意外读钟两次也能被测试发现。 */
static uint32_t fake_now(void *ctx)
{
    Fake *f = ctx;
    ++f->reads;
    return f->tick;
}`;

  const program = String.raw`/* C11 主机实验。模拟单笔在途，收齐并校验后的温度原始值为 237。
 * 时间戳来自同一个单调微秒计数器，实际间隔必须小于一次完整回绕。 */
#include <stdint.h>
#include <stdio.h>

${decision}

${fake}

/* 预期结果由调用者逐项给出，避免用被测分支重新算一遍答案。 */
static int check(uint32_t sent, uint32_t now,
                 enum Decision expected, double want)
{
    Fake f = { now, 0 };
    Clock clock = { fake_now, &f };
    double last = 19.0;
    enum Decision got = publish(clock, sent, 100u, 237u, &last);
    int ok = f.reads == 1 && got == expected &&
             last > want - 1e-6 && last < want + 1e-6;
    printf("%lu us  %s  %.1f C  %s\n",
           (unsigned long)(uint32_t)(now - sent),
           got == PUBLISH ? "PUBLISH" : "TOO_LATE",
           last, ok ? "OK" : "FAIL");
    return !ok;
}

int main(void)
{
    int failures = check(0, 99, PUBLISH, 23.7);
    failures += check(0, 100, PUBLISH, 23.7);
    failures += check(0, 101, TOO_LATE, 19.0);
    /* 提交后 50 微秒归零，再走 50 微秒，恰好到达上限。 */
    failures += check(UINT32_MAX - 49u, 50, PUBLISH, 23.7);
    failures += check(UINT32_MAX - 49u, 51, TOO_LATE, 19.0);
    return failures != 0;
}
`;

  Object.assign(window.RiverEssays ||= {}, {
    bridge: {
      id: 'bridge', version: 1, method: 111, kind: '专栏',
      title: '桥接模式与 MCU 跨平台驱动设计', topic: '设计模式',
      summary: '换板后，光照读数从 420 跳到 41,985。顺着两个字节找到写错的位置，判断哪些代码随传感器变，哪些随平台变。',
      aliases: ['桥接模式', 'Bridge', '换一种消息渠道，要重写所有通知吗？', '温度和光照', '字节序', '换一颗 MCU，驱动的「读取成功」还算数吗？'],
      mins: 5, labMins: 3, lab: '#way-111', next: 'inject',
      reason: '现在可以独立替换平台。再把时钟也换掉，就能让同一次读数准确落在超时边界上，检查它究竟该不该发布。',
      sections: [{
        id: 'bytes', title: '',
        html: `<p>同一份光照记录，原来的板子读出 420 勒克斯（lx），换一颗微控制器（MCU）却读出 41,985 lx。你打开温度驱动，也看到了和光照驱动一模一样的两行拼字节代码。眼下可以把两处都改掉。下个月再接一块板，谁能保证每个驱动都会跟着改对？</p>
          <p>先看这个合成故障。平台 A 的接收接口把高字节放在前面，给出十六进制的 <code>01 A4</code>。一个字节能表示 256 种取值，<code>A4</code> 等于十进制 164，所以原始计数是 1 × 256 ＋ 164 ＝ <strong>420</strong>。平台 B 的接口把低字节放在前面，交给程序的是 <code>A4 01</code>。套用原来的拼法，164 × 256 ＋ 1 恰好得到 <strong>41,985</strong>。</p>
          <p>换算比例没变，错已经发生在换算之前。只修光照驱动，温度驱动还会把 <code>ED 00</code> 拼成 60,672，尽管它本该读到 237。</p>`
      }, {
        id: 'axes', title: '把两种改动分到接口两边',
        html: `<p>先固定平台，换传感器。温度取寄存器 0，每个计数是 0.1 ℃。光照取寄存器 1，每个计数是 1 lx。这两条规则属于型号，换板时应该原封不动。</p>
          <p>再固定传感器，换平台。A、B 各自把收到的两个字节拼回计数。平台 C 的接口能直接返回一个 16 位整数，连拼接都省了。型号层只要求平台回答两个问题。<strong>这次读数就绪了吗？就绪的话，原始计数是多少？</strong></p>
          <figure>
            <svg viewBox="0 0 344 176" width="100%" style="display:block;max-width:510px;margin:auto" role="img" aria-label="温度和光照各自选择寄存器，通过同一个读取接口，任选平台 A、B 或 C 获取统一计数。">
              <g fill="currentColor" font-family="inherit" text-anchor="middle" font-size="13">
                <text x="49" y="16">型号规则</text><text x="161" y="16">共同约定</text><text x="282" y="16">平台实现</text>
                <path d="M97 68 C113 68 110 99 123 99 M97 130 C113 130 110 99 123 99 M199 99 C217 99 205 48 223 48 M199 99 H223 M199 99 C217 99 205 150 223 150" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1.25"/>
                <g fill="#398875" fill-opacity=".1" stroke="#398875" stroke-opacity=".58">
                  <rect x="1" y="42" width="96" height="52" rx="6"/><rect x="1" y="104" width="96" height="52" rx="6"/>
                  <rect x="223" y="28" width="119" height="40" rx="6"/><rect x="223" y="79" width="119" height="40" rx="6"/><rect x="223" y="130" width="119" height="40" rx="6"/>
                </g>
                <rect x="123" y="71" width="76" height="56" rx="7" fill="#10584f"/>
                <text x="49" y="63" font-weight="bold">温度 · 0</text><text x="49" y="83">× 0.1 ℃</text>
                <text x="49" y="125" font-weight="bold">光照 · 1</text><text x="49" y="145">× 1 lx</text>
                <text x="161" y="94" fill="white" font-family="monospace">read(reg)</text><text x="161" y="114" fill="white">状态与值</text>
                <text x="282" y="53">A　高字节先</text><text x="282" y="104">B　低字节先</text><text x="282" y="155">C　直接取整字</text>
              </g>
            </svg>
            <figcaption>从左往右选一条调用路径，从右往左带回原始计数。一次调用只走一个平台。</figcaption>
          </figure>
          <p>这就是桥接模式（Bridge）要保住的两种独立变化。抽象一侧提供“取一个有单位的测量值”，实现一侧提供“从指定寄存器读回统一的整数”。上层用后者完成前者。这里把两种简单型号写成两份配置，复杂型号可以各有校准和换算函数。</p>`
      }, {
        id: 'call', title: '从一次光照采样看调用关系',
        html: `<p>下面是实验中的 C11 局部片段。<code>Result</code> 里只有状态为 <code>READY</code> 时才允许使用 <code>value</code>。<code>reg</code> 是模型内约定好的寄存器号，<code>scale</code> 是每个计数对应的物理量。假设初始化已经核对了函数指针、寄存器范围和输出地址。</p>
          ${code(`typedef Result (*Read)(unsigned reg);
typedef struct { Read read; } Bus;
typedef struct {
    unsigned reg;
    double scale;
} Driver;

static enum Status sample(
    Driver driver, Bus bus, double *out)
{
    Result r = bus.read(driver.reg);
    if (r.status != READY) return r.status;
    *out = r.value * driver.scale;
    return READY;
}`)}
          <p>把板子的选择留在组装处。下面的 <code>platform_b</code> 是已经写好的平台 B 读取函数，<code>lux</code> 先保存上次的有效光照值。</p>
          ${code(`Driver light = {1, 1.0};
Bus board = {platform_b};
double lux = 190.0;
enum Status s = sample(light, board, &lux);`)}
          <p>跟着这次调用走一遍。<code>light.reg</code> 把 1 交给 <code>platform_b</code>，后者按低字节在前的约定还原 420。<code>sample</code> 见到就绪，才做 420 × 1 并写回 420 lx。换到 C，只需把组装处的函数改为 <code>platform_c</code>。如果平台仅受理了请求，返回 <code>PENDING</code>，函数提前返回，<code>lux</code> 仍是 190 lx。调用方还得检查 <code>s</code>，否则照样会把旧值当成新值。</p>`
      }, {
        id: 'coverage', title: '少维护哪些代码，仍要测哪些组合',
        html: `<p>按“温度 A、温度 B、光照 A、光照 B”逐对写，加 C 时要新增两份读数代码。桥接以后，只需要新增一次 C 的取数实现，再装配到两种型号。逐对写有 2 × 3 ＝ 6 份组合实现。现在维护 2 份型号规则和 3 份平台实现，<strong>另有共同约定、采样函数和组装代码</strong>。不能只看 6 和 5 就断言代码更短。</p>
          <figure>
            <div class="rr-scroll"><table>
              <thead><tr><th scope="col">平台</th><th scope="col">温度输入</th><th scope="col">光照输入</th></tr></thead>
              <tbody>
                <tr><th scope="row">A</th><td>00 ED</td><td>01 A4</td></tr>
                <tr><th scope="row">B</th><td>ED 00</td><td>A4 01</td></tr>
                <tr><th scope="row">C</th><td>237</td><td>420</td></tr>
              </tbody>
            </table></div>
            <figcaption>A、B 两行是十六进制字节，C 行是十进制整数。纵向核对，每行都应得到 23.7 ℃ 和 420 lx。</figcaption>
          </figure>
          <p>假设 B 的组装代码只给光照选错了读取函数。单测温度和单测 B 的拼接都可能通过，只有让光照实际走一次 B 才能捕获错误。所以依然要覆盖 <strong>6 组</strong>成功路径，未就绪和失败要另测。原实验点「＋ 平台 C」就能看到这六组。可下载程序还纳入气压，覆盖 3 × 3 ＝ 9 组。</p>`
      }, {
        id: 'boundary', title: '哪一层真正决定字节顺序',
        html: `<p>这个模型刻意让平台接口交出不同排列的字节。真实移植时要先查清楚，差异究竟来自接收接口，还是传感器自身的通信协议。即使换了处理器，线上字节顺序也可能完全相同。如果顺序由传感器型号规定，平台就应交付原始字节串，由型号驱动去拆。沿用本文的整数接口反而会逼着平台去辨认型号。</p>
          <p>若产品只有一种传感器、一块板，差异仅在启动配置，直接调用往往更清楚。间接调用可能妨碍内联，保留函数表也可能使不用的实现被链接进来。可以先比较两版固件的体积和最坏执行时间，再决定是否需要运行时切换。</p>
          <p>回到那次异常光照，验证拆分是否有效有个具体办法。再接一个平台时，检查温度和光照的换算代码能否一行不动，同时让新平台通过两列测试。这比数项目里有几个函数指针更能说明问题。</p>`
      }],
      sources: [
        ['Shalloway 与 Trott《设计模式解析》桥接模式的意图与参与者', 'https://www.informit.com/articles/article.aspx?p=1398603&seqNum=6'],
        ['Zephyr 官方文档 · 设备驱动接口表、函数调用与链接代价', 'https://docs.zephyrproject.org/latest/kernel/drivers/index.html#subsystems-and-api-structures']
      ],
      quiz: {
        prompt: '在两种型号、三种平台的基础上，再接入平台 D。D 能满足原来的读取约定。最少新增哪些具体实现和成功路径测试？',
        choices: ['写一份平台实现，任选一种传感器测一次', '写一份平台实现，温度和光照各增加一次组合测试', '给温度和光照各写一份 D 专用换算，再测两次'],
        correct: 1,
        feedback: [
          '平台代码能共享，但另一种型号的组装还没验证。想一想，只有光照接错函数指针时，这个测试能发现吗？',
          '新增一份 D 的读取实现即可。组合数从 2 × 3 增至 2 × 4，多出的两条成功路径都要跑，旧六组继续回归。',
          'D 仍交付同样的原始计数。先找出变化的是读数方式还是物理单位，看看哪两份规则可以直接沿用。'
        ],
        back: 'coverage'
      }
    },

    inject: {
      id: 'inject', version: 1, method: 103, kind: '专栏',
      title: '依赖注入与驱动超时的可重复测试', topic: '工程验证与工具',
      summary: '温度读取限时 100 微秒，恰好到点还能用吗？把取时函数交给测试控制，稳定复现相差一微秒的三种结果。',
      aliases: ['依赖注入', '可控时钟', '超时边界', '确定性回放中的时间依赖', 'Dependency Injection', 'DI'],
      mins: 5, labMins: 3, lab: '#way-103', next: 'capacity',
      reason: '一笔请求的超时边界已经可以复验。若几笔结果同时就绪，排队还会引入等待，先算出队列在最忙的瞬间能否装下它们。',
      sections: [{
        id: 'miss', title: '',
        html: `<p>给温度驱动加了一条规则，提交后最多等 100 微秒（μs）。你在测试里等了 99 μs 才让结果就绪，程序偶尔还是报告超时。加一条打印再跑，失败次数反而更多了。</p>
          <p>要判断驱动有没有写错，得知道它<strong>作决定时究竟读到了几点</strong>。让测试线程等 99 μs，唤醒、调度、调用驱动还要花时间。等到驱动取时，计数器可能已经到了 101。此时即使处理完全正确，也验证不了第 99 微秒该走哪条分支。</p>`
      }, {
        id: 'deadline', title: '先说清是哪两个时刻相减',
        html: `<p>沿用第 42 次读数。提交时刻为 0 μs，原始值 237，每个计数 0.1 ℃。上一笔确认有效的温度是 19.0 ℃。正常情况下，80 μs 收齐，85 μs 完成检查并准备发布。本次实验只改变最后这个判定时刻。假定接收状态和请求编号都已经检查通过，一次只有一笔请求在途。</p>
          <p>把“最多等 100 μs”写精确一些。从提交请求到<strong>准备把值交给上层</strong>，经过的时间允许等于 100 μs。新鲜度只按本次请求的等待时间判断，未计入传感器内部转换前的时间。这里也不要求屏幕必须在 100 μs 前刷新完毕。</p>
          <figure>
            <svg viewBox="0 0 340 166" width="100%" style="display:block;max-width:490px;margin:auto" role="img" aria-label="上图从零微秒提交，到八十微秒收齐，再到一百微秒上限。下图放大上限附近，九十九和一百微秒发布，一百零一微秒保留旧值。">
              <g fill="currentColor" font-family="inherit" font-size="13">
                <text x="10" y="20">提交</text><text x="248" y="20" text-anchor="middle">收齐</text><text x="330" y="20" text-anchor="end">上限</text>
                <path d="M14 34 H314" stroke="currentColor" opacity=".5" stroke-width="1.5"/>
                <circle cx="14" cy="34" r="4"/><circle cx="254" cy="34" r="4"/><circle cx="314" cy="34" r="4"/>
                <text x="9" y="55">0 μs</text><text x="254" y="55" text-anchor="middle">80</text><text x="314" y="55" text-anchor="middle">100</text>
                <text x="10" y="80" font-weight="bold">放大最后几微秒</text>
                <path d="M10 113 H170" stroke="#358476" stroke-width="3"/><path d="M170 113 H330" stroke="#c2793e" stroke-dasharray="5 3" stroke-width="3"/>
                <circle cx="53" cy="113" r="5" fill="#358476"/><circle cx="170" cy="113" r="5" fill="#358476"/><path d="M282 108 L292 118 M282 118 L292 108" stroke="#c2793e" stroke-width="3"/>
                <g text-anchor="middle">
                  <text x="53" y="102">99 μs</text><text x="170" y="102">100 μs</text><text x="287" y="102">101 μs</text>
                  <text x="53" y="140">发布 23.7 ℃</text><text x="170" y="140">发布 23.7 ℃</text><text x="287" y="140">保留 19.0 ℃</text>
                </g>
              </g>
            </svg>
            <figcaption>三次独立回放，每次从 19.0 ℃ 起步。101 μs 那一次没有沿用前一组的测试结果。</figcaption>
          </figure>
          <p>于是判定式是 <code>经过时间 &gt; 100</code> 才超时。写成 <code>&gt;=</code> 时，99 和 101 两次测试依然通过，<strong>只有恰好 100 的测试能抓住这个错误</strong>。另一种产品若要求到点立即失效，等号的归属就要相应调整。</p>`
      }, {
        id: 'clock', title: '让同一段驱动代码读两种钟',
        html: `<p>保留驱动何时取时的决定，把“从哪里拿时间”交给调用者。上板传一个读取单调计数器的函数，主机测试传一个返回指定数字的函数。这样的组装方式叫依赖注入。这里传入的依赖只有两个成员，<code>now_us</code> 是取时函数，<code>ctx</code> 指向它要读的那份状态。</p>
          <p>下面是可下载程序中的 C11 判定函数。<code>sent_us</code> 是提交时刻，<code>limit_us</code> 是允许经过的微秒数。<code>last_c</code> 指向上次有效结果。假设输入地址均有效，调用过程由一个执行上下文独占。</p>
          ${code(decision)}
          <p>真正把时钟换掉的地方在调用端。下面这块模拟时钟留了一个读数和一个计数器。测试只要在调用前填好 <code>tick</code>，就能精确指定驱动这次会看到哪个时刻。</p>
          ${code(fake + `

/* 在测试函数里组装，复现恰好到点 */
Fake f = {100, 0};
Clock clock = {fake_now, &f};
double last = 19.0;
enum Decision got =
    publish(clock, 0, 100, 237, &last);`)}
          <p>此时 <code>got</code> 应为允许发布（<code>PUBLISH</code>），<code>last</code> 更新为 23.7，<code>f.reads</code> 恰好是 1。把初始读数改成 101 重跑，程序应报告太迟（<code>TOO_LATE</code>），对应实验中的超时（<code>TIMEOUT</code>）。</p>
          <p>程序只读一次钟，后面用同一份读数作决定。假如先读到 100 并发布，写日志时再读一次变成 101，把第二个数填进“判定时刻”一栏，事后回放就会让一次正确发布看起来像违规。日志真正要带走的是当时保存的 <code>now</code>。</p>
          <p>如果调用者本来就握有需要的时间戳，直接把整数传进一个纯判定函数更简单。这里保留取时函数，是为了同时检查驱动在这条路径上<strong>取了几次时间</strong>。</p>`
      }, {
        id: 'counter', title: '比改一个大于号更隐蔽的错',
        html: `<p>上面的测试都从零开始。假如有人把 <code>age</code> 错写成 <code>now</code>，三次照样通过。把起点挪到计数器快归零的地方，能再检验一层假设。</p>
          <p>这里使用 32 位无符号微秒计数。令提交时刻为 2³² − 50。再过 50 μs，计数器回到 0。又过 50 μs，读到 50。把差值存回 32 位无符号量，结果按 2³² 取模，得到 50 − (2³² − 50) ＋ 2³² ＝ <strong>100 μs</strong>。再往后走 1 μs，读到的绝对数字虽然只有 51，这一笔却已经超时。</p>
          <p>这种减法要求两次读数来自同一时基，计数没有意外重置，而且真实间隔短于一整圈。若驱动睡眠中停表，或者把毫秒时钟和微秒时钟混在一起，算出的差即使看起来很小也靠不住。</p>`
      }, {
        id: 'evidence', title: '测试通过后，还缺哪条证据',
        html: `<p>现在把两次记录分开。驱动在 101 μs 才被唤醒，传输硬件却可能在 80 μs 已经收齐。如果产品约定限制的是总线传输时间，这笔合格。如果限制的是上层能否及时拿到值，按本文的约定它已迟到 1 μs。换一只可控时钟，能反复检查软件采用哪条规则。要知道板上时间花在了哪里，还要分别记录提交、收齐和准备发布的实际时刻，必要时拿总线波形作对照。</p>
          <p>三件事各有用处。接口契约写清何时允许用值，桥接让型号和平台能独立更换，依赖注入让测试能指定这次用哪只钟。以后遇到“偶尔卡在超时线上”，先固定驱动实际看到的输入，再去量真实系统为何给出那个输入。</p>
          <details>
            <summary>在本机复跑 · 完整 C11 程序与预期输出</summary>
            <p>只用标准库。保存为 <code>deadline.c</code>，在文件所在目录用 GCC 编译。Windows 下的运行命令可换成 <code>.\\deadline.exe</code>。</p>
            <p><a download="deadline.c" href="data:text/plain;charset=utf-8,${encodeURIComponent(program)}">下载 deadline.c</a></p>
            ${code('gcc -std=c11 -Wall -Wextra deadline.c -o deadline\n./deadline')}
            ${code(program)}
            <p>前三行核对普通计数，最后两行重测跨过计数器零点的临界值和超时。程序出错时返回非零退出码。</p>
            ${code('99 us  PUBLISH  23.7 C  OK\n100 us  PUBLISH  23.7 C  OK\n101 us  TOO_LATE  19.0 C  OK\n100 us  PUBLISH  23.7 C  OK\n101 us  TOO_LATE  19.0 C  OK')}
            <p>试改 <code>age &gt; limit_us</code> 为 <code>age &gt;= limit_us</code>，两条 100 μs 记录应报错。还原后把 <code>age</code> 错写成 <code>now</code> 再比较，最后一条跨零超时记录才会暴露问题。主机实验不连接开发板。</p>
          </details>`
      }],
      sources: [
        ['Martin Fowler · 依赖注入与组装职责', 'https://martinfowler.com/articles/injection.html#SeparatingConfigurationFromUse'],
        ['微软技术文档 · 用可控时钟复现时间边界', 'https://learn.microsoft.com/zh-cn/dotnet/core/extensions/timeprovider-testing'],
        ['C11 委员会草案 N1570 · 6.2.5 第 9 段，无符号值与模运算', 'https://www.open-std.org/jtc1/sc22/wg14/www/docs/n1570.pdf#page=58']
      ],
      quiz: {
        prompt: '另一笔请求在 6,000 μs 提交，允许等待 120 μs。硬件在 6,118 μs 收齐，准备发布时为 6,121 μs。沿用本文的时限含义，怎样写这一条测试？',
        choices: ['注入 6,118，预期发布', '注入 6,121，预期发布并额外记录 1 μs 延迟', '注入 6,121，预期超时并保持旧值'],
        correct: 2,
        feedback: [
          '你取了硬件收齐的时间。先找出哪一步负责把数据交给上层，再选择那一步应该读到的时刻。',
          '判定时刻选对了。把它减去提交时刻，再对照上限。允许恰好到点，是否也允许额外宽限？',
          '6,121 − 6,000 ＝ 121 μs，超过上限 1 μs。除了检查超时状态，还要核对输出没有被迟到的结果改写。'
        ],
        back: 'deadline'
      }
    }
  });
})();
