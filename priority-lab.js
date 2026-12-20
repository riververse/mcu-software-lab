/* 单核抢占模型。先比较两次调度的控制完成时刻，再检查日志最终有没有执行。
 * 图中的一拍固定取 10 微秒，与后文纯软件示例中排队的 2 拍和 4 拍对照。
 * 参数只属于本次阅读。切换课程后释放整块 DOM，不保存、不评价读者。 */
(() => {
  'use strict';
  const deadline=60, control=30, span=150;
  const jobs={H:'控制',M:'日志',L:'标定'};
  const cases=[[40,20],[40,30],[40,40]];

  /** 输入两个已就绪任务的剩余工作量（微秒）。控制已被阻塞，解锁后立即抢占。
   * 当前只有一把锁，无嵌套、挂起或新任务到达，因此每个任务只需要一个运行片段。 */
  function schedule(log,lock,inherit){
    const cost={L:lock,M:log,H:control};
    let time=0;
    const slots=(inherit?['L','H','M']:['M','L','H']).map(id=>{
      const start=time;
      time+=cost[id];
      return {id,start,end:time};
    });
    const h=slots.find(s=>s.id==='H');
    return {slots,wait:h.start,finish:h.end};
  }

  /** C 示例逐拍挑选就绪任务，独立核对按整段求和的网页结果。 */
  const source=String.raw`#include <stdio.h>

/* 每次调用都从控制任务申请锁的那一刻开始计时。 */
static void check(int log_us, int lock_us, int inherit) {
    int t = 0, ctrl_us = 30;
    while (ctrl_us > 0) {
        if (lock_us == 0) ctrl_us -= 10;      // 控制已经可以运行
        else if (inherit || log_us == 0) lock_us -= 10;
        else log_us -= 10;                    // 日志抢占持锁者
        t += 10;
    }
    printf("wait=%d us, finish=%d us, %s\n",
           t - 30, t, t <= 60 ? "OK" : "LATE");
}

int main(void) {
    check(LOG_US, LOCK_US, 0);
    check(LOG_US, LOCK_US, 1);
    return 0;
}`;

  /** 在原理课文章内挂载。host 为独立容器，不依赖其他课程或全局元素编号。 */
  function mount(host){
    const root=document.createElement('section');
    root.className='rpl';
    root.setAttribute('aria-label','单片机任务优先级继承对照实验');
    const row=name=>`<div class="rpl-row">
      <div class="rpl-label"><strong>${name}</strong><span></span></div>
      <div class="rpl-lane" role="img">${Object.keys(jobs).map(id=>'<b class="rpl-'+id+'">'+id+'</b>').join('')}</div></div>`;
    root.innerHTML=`
      <p class="rpl-lead">控制任务要读标定参数，锁还在标定任务手里。日志任务此时也就绪了。控制拿到锁后还要算 30&nbsp;μs，能在第 60&nbsp;μs 前算完吗？恰好到期也算通过。</p>
      <div class="rpl-scope">
        <div class="rpl-key"><span><b class="rpl-H">H</b>高 · 控制</span><span><b class="rpl-M">M</b>中 · 日志</span><span><b class="rpl-L">L</b>低 · 标定</span></div>
        <div class="rpl-axis" aria-hidden="true"><span>0</span><span>截止 60 μs</span><span>150 μs</span></div>
        ${row('普通互斥锁')}${row('优先级继承')}
        <div class="rpl-knobs">
          <label>日志耗时 <output></output><input type="range" min="0" max="70" step="10" value="40" aria-label="日志耗时，微秒"></label>
          <label>剩余持锁 <output></output><input type="range" min="10" max="50" step="10" value="20" aria-label="标定任务剩余持锁时间，微秒"></label>
        </div>
        <div class="rpl-presets" role="group" aria-label="对照条件"><button type="button">初始条件</button><button type="button">刚好到期</button><button type="button">继承仍超时</button></div>
      </div>
      <p class="rpl-note" role="status" aria-atomic="true"></p>
      <details>
        <summary>查看调度假设与 C 代码</summary>
        <p>单核、固定优先级、可抢占。三项工作各释放一次，标定持一把互斥锁，日志不用锁。发生继承时，标定临时升至控制的优先级，解锁后恢复。模型忽略中断、上下文切换和锁操作开销。每拍 10 μs。真机需核对锁是否支持继承，并记录请求锁、取得锁、控制完成三个时刻。</p>
        <p>下面的程序按当前滑块逐拍推演，到控制完成时停止。图里的日志仍会继续。保存为 priority.c，用 <code>gcc -std=c11 priority.c -o priority</code> 编译。</p>
        <div class="rpl-source"><button type="button">复制当前代码</button><a download="priority.c">下载 priority.c ↓</a></div>
        <pre tabindex="0" aria-label="当前参数的 C 程序"><code></code></pre><p>预期输出，先普通锁，再启用继承</p><pre tabindex="0"></pre>
        <a href="https://docs.kernel.org/locking/rt-mutex-design.html" target="_blank" rel="noopener">参考 Linux 内核文档中的优先级继承原理 ↗</a>
      </details>`;
    host.replaceChildren(root);
    const all=sel=>Array.from(root.querySelectorAll(sel));
    const inputs=all('input'),presets=all('.rpl-presets button');
    const copy=root.querySelector('.rpl-source button'),code=root.querySelector('pre code');
    function draw(){
      const [log,lock]=inputs.map(e=>e.valueAsNumber);
      const runs=[schedule(log,lock,false),schedule(log,lock,true)];
      all('output').forEach((o,i)=>o.textContent=inputs[i].value+' μs');
      presets.forEach((b,i)=>b.setAttribute('aria-pressed',String(log===cases[i][0]&&lock===cases[i][1])));
      all('.rpl-row').forEach((line,i)=>{
        const {slots,wait,finish}=runs[i],lane=line.querySelector('.rpl-lane');
        const message=line.querySelector('span');
        message.dataset.late=String(finish>deadline);
        message.textContent='等 '+wait+' μs · '+finish+' μs 完成 · '+(finish>deadline?'超期':finish===deadline?'压线':'通过');
        lane.setAttribute('aria-label',slots.filter(s=>s.end>s.start).map(s=>jobs[s.id]+'从 '+s.start+' 到 '+s.end+' 微秒').join('，'));
        for(const s of slots){
          const bar=lane.querySelector('.rpl-'+s.id);
          bar.style.left=(100*s.start/span)+'%';
          bar.style.width=(100*(s.end-s.start)/span)+'%';
          bar.title=jobs[s.id]+'　'+s.start+'–'+s.end+' μs';
        }
      });
      const left=deadline-runs[1].finish;
      const reason=log?'日志移到控制之后，控制少等 '+log+' μs。':'日志没工作可抢占，两次都要等标定解锁。';
      const limit=left<0?'仍超出 '+(-left)+' μs。'+(log?'把日志调到 0 再试。':'日志已经为零。')+'必须缩短持锁段或控制计算才能达标。':
        left===0?'时间刚好用完。若再计入 1 μs 的切换开销，结论就会改变。':
        '还剩 '+left+' μs。保持日志耗时不变，试着找出持锁时间的上限。';
      root.querySelector('.rpl-note').textContent=reason+'继承后用时 '+lock+' + '+control+' = '+runs[1].finish+' μs。'+limit;
      code.textContent=source.replaceAll('LOG_US',log).replaceAll('LOCK_US',lock);
      root.querySelector('.rpl-source a').href='data:text/plain;charset=utf-8,'+encodeURIComponent(code.textContent);
      copy.textContent='复制当前代码';
      all('pre')[1].textContent=runs.map(r=>'wait='+r.wait+' us, finish='+r.finish+' us, '+(r.finish>deadline?'LATE':'OK')).join('\n');
    }
    inputs.forEach(e=>e.oninput=draw);
    presets.forEach((b,i)=>b.onclick=()=>{inputs.forEach((e,j)=>e.value=cases[i][j]);draw()});
    // 文件预览可能无法直接访问剪贴板。仅选中本次程序，保留读者当前设置。
    copy.onclick=async()=>{
      const current=code.textContent;
      try{
        await navigator.clipboard.writeText(current);
        if(current===code.textContent)copy.textContent='已复制';
      }catch{
        if(current!==code.textContent)return;
        const range=document.createRange(),selection=window.getSelection();
        range.selectNodeContents(code);selection.removeAllRanges();selection.addRange(range);
        copy.textContent='已选中，请复制';
      }
    };
    draw();
  }
  window.RiverPriorityLab={mount};
})();
