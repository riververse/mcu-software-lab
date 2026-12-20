/* 读数何时可用，接收区何时可重用。两篇共用第 42 次温度读取。
 * 内容由本站和总首页的静态副本读取，实验只在读者展开时挂载。 */
(() => {
  'use strict';

  // 文章截取和下载的 C 程序复用同一段实现。所有事件在同一任务内依次处理。
  const startCode = `static bool begin(unsigned id) {
    if (slot.phase != IDLE) return false;
    if (submit(id, slot.rx) == REJECTED)
        return false;
    slot.id = id;
    slot.phase = WAITING;
    return true;
}`;
  const endCode = `static void poll_age(unsigned age_us) {
    if (slot.phase == WAITING && age_us > 100) {
        slot.phase = DRAINING;
        request_stop(slot.id);
    }
}

static void returned(unsigned id, enum End end,
                     unsigned bytes, bool valid,
                     unsigned age_us) {
    if (slot.phase == IDLE || id != slot.id)
        return;
    if (slot.phase == WAITING && age_us <= 100 &&
        end == DONE && bytes == 2 && valid) {
        last = (Sample){id,
            256u * slot.rx[0] + slot.rx[1]};
    }
    slot.phase = IDLE;
}`;
  const program = `/* C11 单线程合成回放。不要关闭断言，不连接外设。 */
#ifdef NDEBUG
#error "This replay requires assertions to be enabled"
#endif
#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>

enum Start { REJECTED, ACCEPTED };
enum Phase { IDLE, WAITING, DRAINING };
enum End { DONE, IO_ERROR, ABORTED };
typedef struct { unsigned id, raw; } Sample;
static Sample last;
static struct {
    enum Phase phase;
    unsigned id;
    uint8_t rx[2];
} slot;

/* 用指针模拟平台仍有权写接收区。取消请求只登记，不能撤销借用。 */
static uint8_t *borrowed;
static bool busy, stop_requested;
static unsigned owner;
static enum Start submit(unsigned id, uint8_t *dst) {
    assert(borrowed == NULL);
    if (busy) return REJECTED;
    borrowed = dst;
    owner = id;
    stop_requested = false;
    return ACCEPTED;
}
static void request_stop(unsigned id) {
    assert(borrowed && owner == id);
    stop_requested = true;
}

/* 单笔在途。平台的归还通知排队处理，不能在 submit 内重入。 */
${startCode}

/* 两个入口的 age_us 均从提交算起。returned 只处理平台已归还的事件。
 * valid 是设备状态和数据检查的结果。高字节在前，每计数 0.1 摄氏度。 */
${endCode}

/* 模拟设备返回 0x00ED，经平台处理后归还接收区。 */
static void receive(void) {
    assert(borrowed);
    borrowed[0] = 0;
    borrowed[1] = 237;
}
static void release(enum End end, unsigned n, bool valid, unsigned age) {
    assert(borrowed);
    borrowed = NULL;
    returned(owner, end, n, valid, age);
    assert(slot.phase == IDLE);
}
static void reset(void) {
    assert(!borrowed && slot.phase == IDLE);
    last = (Sample){41, 190};
    busy = stop_requested = false;
}

int main(void) {
    reset();
    busy = true;
    assert(!begin(42) && !borrowed && slot.phase == IDLE);
    assert(last.id == 41);

    /* 正常、恰好到期、迟一微秒。第三次模拟超时轮询还没来得及执行。 */
    const unsigned ages[] = {85, 100, 101};
    for (unsigned i = 0; i != 3; ++i) {
        reset();
        assert(begin(42));
        receive();
        assert(last.id == 41 && !begin(43));
        release(DONE, 2, true, ages[i]);
        assert(last.id == (i == 2 ? 41u : 42u));
        assert(last.raw == (i == 2 ? 190u : 237u));
        printf("%u us: #%u = %.1f C\\n", ages[i], last.id, last.raw / 10.0);
    }
    /* 取消和正常结束可以交错。两种归还都解锁，两种都不再发布。 */
    for (int cancelled = 0; cancelled != 2; ++cancelled) {
        reset();
        assert(begin(42));
        poll_age(100);
        assert(!stop_requested);
        poll_age(101);
        assert(stop_requested && !begin(43));
        returned(41, DONE, 2, true, 85);
        assert(slot.phase == DRAINING);
        receive(); /* 112 微秒，旧写入仍可能落地 */
        release(cancelled ? ABORTED : DONE, 2, true, 117);
        assert(last.id == 41 && last.raw == 190);
        assert(begin(43));
        release(IO_ERROR, 0, false, 50);
        assert(last.id == 41);
    }
    reset();
    assert(begin(42));
    receive();
    release(DONE, 2, false, 85);
    assert(last.id == 41);
    assert(begin(43));
    release(DONE, 1, true, 85);
    assert(last.id == 41);
    puts("checks passed");
    return 0;
}
`;

  /** 将程序片段按纯文本嵌入 HTML，避免 C 的比较运算符被当作标签。 */
  const block = source => '<pre tabindex="0"><code>' +
    source.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') +
    '</code></pre>';

  /** 展开后才创建实验。当前选项和进度仅属于此实例，不记录浏览或掌握状态。
   * 四条路径共享同一截止值。选项变化时保留游标，便于在同一时刻横向比较。 */
  function mountLease(host) {
    const cases = [
      {label:'迟到', rx:112, release:117, ok:true},
      {label:'正常', rx:80, release:85, ok:true},
      {label:'校验失败', rx:80, release:85, ok:false},
      {label:'未受理', rejected:true}
    ];
    let selected = 0;
    host.innerHTML = `
      <div class="lease-run" style="font-size:1rem;line-height:1.75">
        <p>第 42 次读数最迟在 100 μs 通过检查。把时间从 101 μs 拖到 117 μs，观察第 43 次什么时候能借用同一块内存。</p>
        <div role="group" aria-label="选择本次传输结果" style="display:flex;gap:.35em;flex-wrap:wrap;margin-block:1em">
          ${cases.map(c => `<button type="button" style="padding:.45em .7em;border-radius:.4em;border:1px solid currentColor">${c.label}</button>`).join('')}
        </div>
        <label style="display:block">距提交已过 <b></b>
          <input type="range" min="0" max="125" step="1" value="101" style="width:100%;display:block;accent-color:#106354;min-height:2.5em">
        </label>
        <div style="display:flex;flex-wrap:wrap;gap:.8em;font-size:.94em">
          <button type="button" style="text-decoration:underline;padding:.4em 0">跳到截止时刻</button>
          <button type="button" style="text-decoration:underline;padding:.4em 0">跳到归还时刻</button>
          <button type="button" style="text-decoration:underline;padding:.4em 0">复位</button>
        </div>
        <div role="status" aria-atomic="true" style="border-left:3px solid currentColor;padding-left:1em;margin:1em 0">
          <strong></strong><br><span></span><p style="margin:.55em 0 0"></p>
        </div>
        <details class="rr-prose">
          <summary>在电脑上复跑 · 完整 C11 程序</summary>
          <p>用标准库模拟一次借出和归还，保留断言运行。程序固定检查全部边界，与当前滑块位置无关。无需开发板。</p>
          <a download="sensor_lease.c" style="text-decoration:underline">下载 sensor_lease.c ↓</a>
          <button type="button" style="margin-left:1em;text-decoration:underline">复制程序</button>
          <div class="rr-snippet">${block('gcc -std=c11 -Wall -Wextra sensor_lease.c -o sensor_lease\n./sensor_lease')}</div>
          <p>Windows 下最后一行可用 <code>.\\sensor_lease.exe</code>。预期输出如下。</p>
          <div class="rr-snippet">${block('85 us: #42 = 23.7 C\n100 us: #42 = 23.7 C\n101 us: #41 = 19.0 C\nchecks passed')}</div>
          <div class="rr-snippet">${block(program)}</div>
        </details>
      </div>`;
    const el = s => host.querySelector(s);
    const options = [...host.querySelectorAll('[role=group] button')];
    const slider = el('input');
    const [deadline, release, reset, copy] = [...host.querySelectorAll('button')].slice(options.length);
    const output = el('[role=status]');
    el('a[download]').href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(program);
    function draw() {
      const c = cases[selected], t = Number(slider.value);
      const free = c.rejected || t >= c.release;
      const publish = !c.rejected && free && c.ok && c.release <= 100;
      options.forEach((btn,i) => {
        btn.setAttribute('aria-pressed', String(i === selected));
        btn.style.background = i === selected ? '#10594e' : 'transparent';
        btn.style.color = i === selected ? 'white' : 'inherit';
      });
      el('label b').textContent = t + ' μs';
      slider.setAttribute('aria-valuetext', t + ' 微秒');
      release.disabled = c.rejected;
      release.textContent = c.rejected ? '没有借出' : '跳到归还时刻';
      output.querySelector('strong').textContent = free ? '接收区空闲 · 可提交第 43 次' : '接收区借出中 · 暂不能复用';
      output.querySelector('span').textContent = publish ? '最近有效值为第 42 次的 23.7 ℃' : '最近有效值为第 41 次的 19.0 ℃';
      output.querySelector('p').textContent = c.rejected ? '提交当场失败，平台没有拿走缓冲区。下一次能发起申请，但总线仍有可能忙。' :
        free && publish ? '检查通过且按时交付。把场景切到校验失败，看看内存归还和发布结果能否分开。' :
        free && !c.ok ? '两个字节都在，设备状态检查未通过。丢弃读数，归还的内存可以再用。' :
        free ? '晚了 ' + (c.release - 100) + ' μs。即使字节正确也丢弃本次结果。将游标退回 1 μs 比较接收区归属。' :
        t > 100 ? '已超时，取消请求已发出。' + (t < c.rx ? '旧传输仍可能写入。' : '旧数据已写入，平台仍在收尾。') + '还需等 ' + (c.release - t) + ' μs 才归还。' :
        t >= c.rx ? '已收齐，平台还需 ' + (c.release - t) + ' μs 完成检查和归还。试试归还时刻。' :
        '仍等本次数据。' + (t === 100 ? '恰好到截止时刻，再过 1 μs 才会放弃等待。' : '到 ' + c.rx + ' μs 才收齐，届时再看发布条件。');
    }
    options.forEach((btn,i) => btn.onclick = () => { selected = i; draw(); });
    slider.oninput = draw;
    deadline.onclick = () => { slider.value = 100; draw(); };
    release.onclick = () => { slider.value = cases[selected].release; draw(); };
    reset.onclick = () => { selected = 0; slider.value = 101; draw(); };
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(program);
        copy.textContent = '已复制';
      } catch {
        // 本地双击或剪贴板权限受限时仍可手动复制。
        const selection = window.getSelection();
        const code = host.querySelectorAll('pre code');
        selection.selectAllChildren(code[code.length-1]);
        copy.textContent = '已选中，可手动复制';
      }
    };
    draw();
  }

  Object.assign(window.RiverEssays ||= {}, {
    async: {
      id:'async', title:'异步读取中的提交、完成与发布', topic:'驱动设计',
      summary:'换板后，读取返回成功，温度却还停在 19.0 ℃。沿着同一次请求，判断上层从哪一刻起才能使用新值。',
      mins:5, labMins:2, lab:'#way-111', next:'contract',
      reason:'这次找到了可以发布新值的时刻。如果还没等到它就超时，接收区能立刻借给下一次读取吗？',
      sections:[
        {id:'slow', title:'', html:`
          <p>给温度探头加热。旧板上，读函数返回成功，紧跟着打印出 23.7 ℃。同一只探头换到新板上，日志先打出 19.0 ℃，下一轮才出现 23.7 ℃。给打印语句前面加一点延时，故障又消失了。</p>
          <p>可以先做一次比加延时更有用的改动。给每一轮读取编号，在打印温度的同时，打印<strong>刚提交的请求号</strong>和<strong>这份温度所属的请求号</strong>。如果看到“请求 42，读到 41”，先查是谁把第 41 次的结果交给了第 42 次的调用方。</p>`},
        {id:'time', title:'跟着第 42 次请求走一遍', html:`
          <p>旧板的函数等到拿到有效值才返回。新板改成异步读取，驱动受理后先把执行权交回调用方，总线在后台继续传输。两处代码里代表成功的整数都是 0，能兑现的承诺却差了整段传输和检查时间。</p>
          <p>假设一次只允许一个请求在途。上层有一份独立保存的有效样本，里面是第 41 次读到的 19.0 ℃。另有两字节的接收区，专供第 42 次传输。下面是一组合成时间戳，从提交开始计时，单位是微秒（μs）。</p>
          <figure>
            <svg viewBox="0 0 350 214" width="100%" role="img" aria-label="第42次在0微秒提交，80微秒收齐数据，85微秒检查通过后，上层有效样本从第41次切换到第42次。" style="max-width:33rem;margin:auto;display:block">
              <rect width="350" height="214" rx="9" fill="#eff3e9"/>
              <g fill="#123d3b" font-size="14" text-anchor="middle">
                <text x="38" y="27">0 μs</text><text x="189" y="27">80 μs</text><text x="279" y="27">85 μs</text>
                <text x="38" y="51">提交</text><text x="189" y="51">收齐</text><text x="279" y="51">发布</text>
                <path d="M38 66V160M189 66V121M279 66V146" stroke="#647e7b" stroke-dasharray="2 3" fill="none"/>
                <path d="M38 66H326" stroke="#215d55" stroke-width="1.4"/>
                <circle cx="38" cy="66" r="4"/><circle cx="189" cy="66" r="4"/><circle cx="279" cy="66" r="4"/>
                <rect x="38" y="80" width="150" height="34" rx="3" fill="#d1e6df"/>
                <rect x="190" y="80" width="89" height="34" rx="3" fill="#fae3b9"/>
                <text x="113" y="102">传输第 42 次</text><text x="234" y="102">检查</text>
                <text x="44" y="142" text-anchor="start">上层读到的有效样本</text>
                <path d="M38 160H279V146H333" fill="none" stroke="#166a5c" stroke-width="3"/>
                <circle cx="279" cy="146" r="4" fill="#166a5c"/>
                <text x="134" y="186" font-weight="bold">第 41 次 · 19.0 ℃</text>
                <text x="306" y="171" font-weight="bold">第 42 次</text>
                <text x="306" y="192" font-weight="bold">23.7 ℃</text>
              </g>
            </svg>
            <figcaption>图中把最后 5 μs 放宽了。即便 80 μs 时已收齐，上层的有效样本还要再等一次检查才更新。</figcaption>
          </figure>
          <p><strong>0 μs，提交。</strong>驱动接受第 42 次请求。此时查询“最近一次有效读数”可以返回 19.0 ℃，但调用者若等的是“本次结果”，只能得到处理中（<code>PENDING</code>）。</p>
          <p><strong>80 μs，传输完成。</strong>平台收齐两个字节。按高字节在前解释，十六进制的 <code>00 ED</code> 等于 0 × 256 + 237，原始值是 237。每个计数代表 0.1 ℃，于是候选温度为 237 × 0.1 ℃ = 23.7 ℃。这一步只算出字节代表的温度。</p>
          <p><strong>85 μs，发布。</strong>驱动确认传输成功、长度足够、设备状态正常，完成记录也属于本次仍有效的请求。它把编号和温度一起换入上层可读的那份样本。此刻对第 42 次查询才能返回就绪（<code>READY</code>）。</p>`},
        {id:'gate', title:'两个字节都到了，为什么还会丢弃？', html:`
          <p>保留 <code>00 ED</code>，只把设备状态改成“本次转换无效”。算术依然给出 23.7 ℃。如果程序只数收了几个字节，就会把一次采样失败写成一次成功升温。再换一种故障，旧请求的完成通知滞留在队列里，轮到它执行时，当前等待的编号已经变了。传输即使成功，也不能拿这份结果交差。</p>
          <p>下面的 C11 片段只演示发布判断。平台把完成事件和数据副本交给一个任务，任务串行处理，<code>active</code> 表示当前还在等待的请求号。事件中的 <code>raw</code> 已按平台字节序拼好，<code>last</code> 保存最近有效样本，单位仍是 0.1 ℃。</p>
          ${block(`typedef struct { unsigned id, raw; } Sample;
typedef struct {
    unsigned id, bytes, raw;
    int bus_ok, sensor_ok;
} Event;

static Sample last = {41, 190};

static int publish(unsigned active, Event e) {
    if (e.id != active) return 0;
    if (!e.bus_ok || e.bytes != 2 || !e.sensor_ok)
        return 0;
    last = (Sample){e.id, e.raw};
    return 1;
}`)}
          <p>调用方只在请求有效期间处理相符的终态事件，处理后结束这一轮。返回 0 表示这次没有改写样本，错误原因仍由调用方单独记录。若中断和另一个任务都能访问 <code>last</code>，还要提供同步保护，不能假定结构体赋值天然原子。</p>`},
        {id:'same', title:'温度没变，样本也可能已经更新', html:`
          <p>现在让探头保持恒温。第 41 次和第 42 次分别在两个时刻采样，都得到 190。若以“读数变了”作为成功条件，一台工作正常的恒温设备反而会一直超时。此时要看的是发布记录有没有从 41 前进到 42。</p>
          <p>编号也有边界。它能证明第 42 次读取已被处理。如果器件内部转换较慢，两次读取可能取到同一个寄存器快照。想证明物理上又采了一次，还得核对器件的数据就绪标志、采样计数或采样时间。把发布时间填成采样时间会漏算前面的等待。</p>
          <p>回到最初那条日志。把打印动作移到<strong>本次请求检查通过并更新样本之后</strong>，再单独记录失败分支的请求号。这样即使总线变慢，日志也能分清“第 42 次还没好”和“第 42 次仍是 19.0 ℃”。</p>`}
      ],
      sources:[
        ['Zephyr 两线串行总线（I²C）接口 · 对读 i2c_transfer 与 i2c_transfer_cb','https://docs.zephyrproject.org/latest/doxygen/html/group__i2c__interface.html'],
        ['libusb 异步传输 · 提交、回调中的状态与实际传输长度','https://libusb.sourceforge.io/api-1.0/group__libusb__asyncio.html']
      ],
      quiz:{
        prompt:'第 56 次正在等结果。刚收到一份传输成功、两字节齐全、设备状态正常的完成记录，编号为 55。第 56 次查询该怎么返回？',
        choices:['返回就绪，字节和状态都正确','仍返回处理中，继续等待第 56 次','判第 56 次传输失败，立刻重试'],
        correct:1, back:'gate',
        feedback:[
          '检查了数据，还漏了归属。把等待中的编号和完成记录的编号并排看。',
          '完成记录只证明第 55 次的传输结果。第 56 次还没有自己的完成证据，既不能发布，也没有依据宣告它失败。',
          '旧通知晚到，尚不能推断新请求失败。先找一条属于第 56 次的错误或超时证据。'
        ]
      }
    },
    contract: {
      id:'contract', title:'传感器读取接口的返回值与缓冲区归属', topic:'软件架构与接口',
      summary:'温度读取超时了，下一轮能复用同一块内存吗？沿提交、取消和归还三条路径，写出不会让旧传输覆盖新数据的调用约定。',
      mins:6, labMins:3, lab:'#way-105', mountLab:mountLease, next:'bridge',
      reason:'把返回值和接收区的归属约定清楚，接下来就能分开传感器型号与平台实现，换板时保留业务代码。',
      sections:[
        {id:'race', title:'', html:`
          <p>第 42 次温度读取超时，程序记了一条错误，清空接收区，立即用原地址发起第 43 次读取。偶尔，新请求还没来得及收数据，接收区里已经有两个字节。谁写的？</p>
          <p>先复原正常过程。第 41 次的有效样本是 19.0 ℃，独立保存在 <code>last</code>。第 42 次在 0 微秒（μs）提交，80 μs 收齐原始值 237，85 μs 检查通过，发布 23.7 ℃。负责传输的平台在这期间借用两字节接收区 <code>rx</code>。这块内存由应用分配，借出后暂时只有平台能使用它。</p>
          <p>现在把总线拖慢。我们约定提交后 100 μs 内交付有效结果，恰好 100 μs 仍接受。第 101 μs，应用决定放弃。第 112 μs，平台才写入那两个字节。第 117 μs，它确认不再访问这块内存。<strong>业务停止等待和缓冲区可以复用之间，隔了 16 μs。</strong></p>`},
        {id:'loan', title:'同一次超时，两条各自推进的时间线', html:`
          <figure>
            <svg viewBox="0 0 350 185" width="100%" role="img" aria-label="业务在第101微秒放弃。平台第112微秒仍写入数据，第117微秒归还缓冲区。两者间隔16微秒。" style="max-width:33rem;margin:auto;display:block">
              <rect width="350" height="185" rx="9" fill="#eff3e9"/>
              <g font-size="14" fill="#113e38">
                <text x="15" y="25">已用时间（μs）</text>
                <g text-anchor="middle"><text x="140" y="25">101</text><text x="243" y="25">112</text><text x="290" y="25">117</text></g>
                <rect x="140" y="35" width="150" height="105" fill="#f7e5c5"/>
                <path d="M140 34V148M243 34V135M290 34V148" fill="none" stroke="#766850" stroke-dasharray="2 3"/>
                <text x="13" y="62" font-weight="bold">业务</text>
                <path d="M62 58H140" stroke="#225a50" stroke-width="3"/>
                <circle cx="140" cy="58" r="4"/><text x="151" y="63">放弃读数</text>
                <text x="13" y="113" font-weight="bold">平台</text>
                <path d="M62 109H290" stroke="#225a50" stroke-width="3"/>
                <circle cx="243" cy="109" r="4"/><circle cx="290" cy="109" r="4"/>
                <text x="222" y="97">写入</text><text x="296" y="114">归还</text>
                <path d="M140 144v5H290v-5" fill="none" stroke="#906339"/>
                <text x="215" y="171" text-anchor="middle">还要等 16 μs</text>
              </g>
            </svg>
            <figcaption>迟到路径的合成回放，图中只画收尾阶段。第 112 μs 的旧写入发生在下次申请内存之前还是之后，直接决定它会污染哪一轮。</figcaption>
          </figure>
          <p>若外设由直接存储器访问控制器（DMA）搬运数据，应用结束等待时，硬件可能还握着目标地址。给新请求换个编号，可以拦住旧回调发布读数，却拦不住硬件向旧地址写入。防止覆盖需要另一条约束，<strong>看见平台的归还凭据，再把地址交给下一轮。</strong></p>
          <p>下面给这个驱动定一份具体约定。平台只接收一笔在途请求。提交返回拒绝（<code>REJECTED</code>）时，平台没有取得地址的使用权，也不会为这次提交发通知。返回受理（<code>ACCEPTED</code>）时，平台借走接收区，承诺最终送来一次带编号的归还通知。即使传输失败或被取消，也必须归还。</p>
          <div class="rr-scroll" tabindex="0" role="region" aria-label="不同阶段的接收区和样本权限">
            <table>
              <thead><tr><th scope="col">事件</th><th scope="col">谁能访问 rx</th><th scope="col">上层的 last</th></tr></thead>
              <tbody>
                <tr><td>空闲时提交被拒</td><td>应用可复用</td><td>保留第 41 次</td></tr>
                <tr><td>已受理，正在收</td><td>仅平台</td><td>保留第 41 次</td></tr>
                <tr><td>超时，已请求取消</td><td>仍仅平台</td><td>保留第 41 次</td></tr>
                <tr><td>按时成功归还</td><td>驱动取值后可复用</td><td>检查通过才更新</td></tr>
                <tr><td>失败、取消或迟到后归还</td><td>应用可复用</td><td>保留第 41 次</td></tr>
              </tbody>
            </table>
          </div>
          <p>还有一个容易漏写的分支。如果第 42 次还占着接收区，第 43 次申请会在驱动本地被挡下。被拒的是 43，借用者仍是 42。用“新申请失败”判断缓冲区空闲，会再次弄错归属。</p>`},
        {id:'fix', title:'把释放接收区的那行代码移到归还通知里', html:`
          <p>下面这段 C 伪代码使用固定地址。<code>wait_until</code> 等待本轮完成，超时就返回。错误发生在最后两行，它们都让应用提前重新取得写权限。</p>
          ${block(`if (!wait_until(100)) {
    request_stop(42);
    memset(rx, 0, sizeof rx);  /* 旧传输可能还在写 */
    submit(43, rx);            /* 过早复用同一地址 */
}`)}
          <p>修正后用三种状态管理同一块接收区。空闲（<code>IDLE</code>）时可借出，等待（<code>WAITING</code>）时还要结果，收尾（<code>DRAINING</code>）时只等归还。后两种都不许重新提交。下面的 C11 片段来自文末完整程序，平台事件排队交给同一个任务处理，提交函数内不会重入回调。</p>
          ${block(startCode)}
          <p><code>slot</code> 持有长期有效的接收区、编号和状态。<code>begin</code> 返回真只承诺受理。接下来用 <code>age_us</code> 表示距本次提交已过的微秒数。超时处理只把状态改为收尾并请求停止。平台确认不再读写后，任务才处理 <code>returned</code>，其中 <code>end</code> 表示传输结果，<code>bytes</code> 表示实收字节数，<code>valid</code> 表示设备状态及数据检查通过。</p>
          ${block(endCode)}
          <p>把手指放在最后一行。归还编号不对，函数直接返回，绝不会替另一笔请求释放接收区。编号匹配，哪怕传输失败，也能回到空闲。只有仍在等、没过期、成功收满两个字节且检查通过，才按高字节在前拼出原始值并更新样本。</p>
          <p>为什么已经有超时检查，还要在归还时再比较一次？假如 101 μs 时先处理归还、后执行超时轮询，状态还停在等待。只看状态就会接纳迟到的结果。两处判断用同一个起点和截止规则，才能让这个先后顺序不影响结论。</p>`},
        {id:'port', title:'移植时，找出平台给的归还凭据', html:`
          <p>具体驱动给出的凭据各不相同。例如 Zephyr 的异步串口（UART）接口可对同一块接收区多次发出数据就绪事件 <code>UART_RX_RDY</code>，让应用处理已收到的片段。驱动明确释放这块内存的事件是 <code>UART_RX_BUF_RELEASED</code>。如果上层还在读那份数据，还得等这些读者也退出。</p>
          <p>这个教学接口把归还和最终结果放在一个事件中。接入实际平台时，要核实回调上下文、缓冲寿命和取消完成条件。若平台一直不归还，应报告通道故障、隔离这块内存，沿驱动规定的停止或复位流程确认旧写入已停止。单纯再等一个固定时长，无法补齐这项保证。</p>
          <p>再看第 43 次申请。业务在 101 μs 就能报告本轮失败，但同一块接收区最早要等 117 μs 归还并处理完才能重新借出。用这两个时刻分别安排错误上报和下一次提交，就能保住原来的有效样本，也能避免旧传输改坏新数据。</p>`}
      ],
      sources:[
        ['Zephyr 异步串口 · 数据就绪、缓冲区释放与再次借用','https://docs.zephyrproject.org/latest/doxygen/html/group__uart__async.html'],
        ['Zephyr 异步总线传输 · i2c_transfer_cb 的消息数组寿命','https://docs.zephyrproject.org/latest/doxygen/html/group__i2c__interface.html'],
        ['libusb 异步传输 · 取消请求、最终回调与部分传输','https://libusb.sourceforge.io/api-1.0/group__libusb__asyncio.html']
      ],
      quiz:{
        prompt:'第 63 次已经超时。第 64 次申请因接收区忙被拒，随后第 63 次带着成功状态归还，已用 128 μs。截止值仍为 100 μs。现在该怎么办？',
        choices:['丢弃迟到结果，归还处理完后再申请第 64 次','第 63 次传输成功，先发布再重试','第 64 次被拒时就能清空接收区'],
        correct:0, back:'loan',
        feedback:[
          '第 63 次迟到 28 μs，结果作废。它的归还通知结束了借用，先前被拒的第 64 次需要重新提交。',
          '传输成功只满足了一项条件。再把这次结果的交付时间与调用方接受的上限相减。',
          '把两个编号拆开看。被拒的是新申请，持有写权限的仍是上一次请求。'
        ]
      }
    }
  });
})();
