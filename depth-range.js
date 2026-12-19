/* 定点低通的候选位宽审计。所有输入合成，计算均处于 JS 精确整数范围内。 */
(() => {
  'use strict';
  const gains = [64, 128, 129, 192];
  const limit = [-32768, 32767];
  const outside = v => v < limit[0] || v > limit[1];
  const format = pair => '[' + pair.join(', ') + ']';
  const plus = (u, v) => [u[0]+v[0], u[1]+v[1]];

  /* 用系数对 [a,b] 表示 a·s+b·x。合并同源项以后，
   * 只在最后一步根据系数的正负选择各变量端点，求闭区间极值。 */
  function bounds([a,b], n) {
    const low = c => c*(c < 0 ? n-1 : -n);
    const high = c => c*(c < 0 ? -n : n-1);
    return [low(a)+low(b), high(a)+high(b)];
  }

  /* 独立枚举每个状态与样本的有序对，不使用区间传播结果。
   * 即使中间值放不进候选位宽，也保留数学真值继续检查后续节点。 */
  function replay(delta, k, n) {
    const extrema = Array.from({length:3}, () => [Infinity, -Infinity]);
    let bad = 0, changed = 0, first = '';
    for (let s = -n; s < n; s++) {
      for (let x = -n; x < n; x++) {
        const a = (delta ? 256 : 256-k)*s;
        const b = k*(delta ? x-s : x);
        const p = a+b;
        const values = [a,b,p];
        for (let i=0; i<3; i++) {
          extrema[i][0] = Math.min(extrema[i][0], values[i]);
          extrema[i][1] = Math.max(extrema[i][1], values[i]);
        }
        if (outside(a) || outside(b) || outside(p)) {
          if (bad === 0) first = 's = '+s+'、x = '+x+' 时，B = '+b;
          bad++;
        }
        if (Math.trunc(p/256) !== s + Math.trunc(k*(x-s)/256)) changed++;
      }
    }
    return {bad, changed, first, extrema};
  }

  /* P 的外包和可达范围放在同一标尺上，另外画出中间乘积。
   * 超出候选位宽的两段单独着色，区分“可能”与“实际”。 */
  function chart(box, extrema) {
    const series = [box, extrema[2], extrema[1]];
    const scale = 238 / Math.max(36000, ...series.flat().map(Math.abs));
    const pos = v => 377 + v*scale;
    const band = (l,r,y,h,c) => '<rect x="'+pos(l)+'" y="'+y+'" width="'+(r-l)*scale+'" height="'+h+'" fill="'+c+'"/>';
    const text = (x,y,t,c='#d6eee9',anchor='start') => '<text x="'+x+'" y="'+y+'" font-size="13" text-anchor="'+anchor+'" fill="'+c+'">'+t+'</text>';
    let drawing = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 200" role="img" aria-label="浅色带是有符号十六位范围，橙色标出越界部分。具体数值见表。"><rect width="680" height="200" fill="#102d39"/>';
    drawing += band(...limit, 33, 151, '#224654');
    for (const v of [limit[0], 0, limit[1]]) {
      drawing += '<path d="M'+pos(v)+' 33v151" stroke="#88aaa9" stroke-dasharray="3 4"/>';
      drawing += text(pos(v), 23, v, '#a6d1cf', 'middle');
    }
    drawing += text(16,23,'有符号 16 位');
    series.forEach(([l,r],i) => {
      const y = 69+i*49;
      const color = i === 0 ? '#9ab6cc' : '#77deba';
      drawing += text(16,y+4,['P 区间外包','P 实际可达','B 乘积可达'][i]);
      drawing += band(l,r,y-4,8,color);
      if (l < limit[0]) drawing += band(l,limit[0],y-4,8,'#ffac74');
      if (r > limit[1]) drawing += band(limit[1],r,y-4,8,'#ffac74');
      for (const v of [l,r]) drawing += text(pos(v),y-9,v,outside(v) ? '#ffba85' : '#e1f7f3','middle');
    });
    return drawing+'</svg>';
  }

  /* 三个选项索引分别切换表达式、反馈权重和输入域。
   * 同时输出独立区间分析、保留同源项的分析与穷举结果。 */
  function run([mode, gain, half]) {
    const delta = mode === 0, k = gains[gain], n = half ? 64 : 128;
    const a = [delta ? 256 : 256-k, 0], b = [delta ? -k : 0, k];
    const exact = [a,b,plus(a,b)].map(pair => bounds(pair,n));
    // 单个乘积内没有同一变量的重复引用，两种分析直到加法才分叉。
    const box = [exact[0], exact[1], plus(exact[0],exact[1])];
    const {bad, changed, first, extrema} = replay(delta,k,n);
    const warn = box[2].some(outside);
    const labels = delta ? ['A = 256s','B = k(x−s)','P = A + B'] : ['A = (256−k)s','B = kx','P = A + B'];
    return {
      verdict: bad ? '乘积真越界，和仍安全' : warn ? '加法误报，三步均安全' : '区间足以证明安全',
      summary: (delta ? '残差式' : '加权式')+'，k = '+k+'，s 与 x 都取自 '+format([-n,n-1])+'。'+
        (bad ? first+'，已经超过 32767。虽然 P 在界内，B 仍需加宽或改写。'
          : warn ? '让 A 最大要取 s = '+(n-1)+'，让 B 最大却要取 s = −'+n+'。两者无法同时出现。'
          : delta ? '即便允许两个乘积独立取极值，外包也没有越过边界。' : '两个乘积分别只读 s 和 x，区间相加得到了恰好可达的两端。'),
      columns:['计算节点','独立区间','合并同源项','穷举极值','16 位判断'],
      rows:labels.map((label,i) => [label,format(box[i]),format(exact[i]),format(extrema[i]),
        extrema[i].some(outside) ? '真越界' : box[i].some(outside) ? '误报' : '安全']),
      highlight:bad ? 1 : 2,
      metrics:[['输入组合',String(4*n*n)],['真越界',String(bad)],['提前除法差异',String(changed)]],
      plot:chart(box[2],extrema)
    };
  }

  (window.RiverDepth??={}).range = {
    id:'range',
    title:'静态分析与定点范围证明',
    question:'分析器报越界，为什么 65,536 组输入都没复现？',
    lead:'把低通滤波器改成整数运算，想让两个乘积和它们的和都装进有符号 16 位。按区间推算，最后一步可能算出 48832，超过上限 32767。遍历所有输入却连一组失败都找不到。试把权重从 128 调到 129，留意究竟是哪一步先出错。',
    value:'移植滤波器或量化分类器时，你要能为每个中间量选位宽。这里用同一个递推式练习三件事，解释静态警告、找出最小越界权重、验证修复是否改变舍入结果。',
    controls:[
      {label:'表达式',options:['残差式','加权式']},
      {label:'权重 k',options:gains.map(String)},
      {label:'状态和输入',options:['全幅','半幅']}
    ],
    presets:[['加法误报',[0,0,0]],['最后安全值',[0,1,0]],['两组反例',[0,2,0]],['扩大权重',[0,3,0]],['改写修复',[1,3,0]]],
    run,
    sections:[
      ['先约定每一步存什么',
        '用 s 表示上次输出，x 表示新样本。每次只把差值 x−s 的一部分加回去，得到的新值就是下次的 s。权重 k/256 决定跟随速度。取 k = 64 时，旧值 20、新样本 60，下一步走四分之一的距离，得到 30。这样就把一次突变分摊到了多次更新里。',
        '全幅用有符号 8 位整数保存 s 和 x，范围 [−128, 127]。实际物理量归一化后等于存储值除以 128，最低一位代表 1/128。表中一律显示存储值。半幅把两个变量都约束在 [−64, 63]。',
        '先保留 256 倍的精度。残差式计算 A = 256s，B = k(x−s)，P = A+B。最后只做一次整数除法 P/256，向零截断。差值最多为 ±255，也要先扩宽。图中浅色带表示有符号 16 位容量，第一行画推算范围，后两行画实际极值。'],
      ['第一步，用区间代替所有可能的输入',
        '静态分析可以不跑样本，直接沿代码传播范围。把一组具体值概括成一个闭区间，每个运算都产生一个包含所有可能结果的区间，这是抽象解释的一种做法。做减法时，最小值用左下界减右上界。做加法时，分别把两端相加。',
        '全幅、k = 64 时，x−s 落在 [−255, 255]。A 的范围是 [−32768, 32512]，B 是 [−16320, 16320]。独立相加得到 [−49088, 48832]。落在边界内就足以证明安全，越出边界则需要继续调查。',
        '试着构造 48832。A 要等于 32512，s 必须为 127。B 要等于 16320，s 又必须为 −128。这是同一次更新中的同一个 s，独立区间在加法时忘掉了这层约束。'],
      ['第二步，保留变量的来源，证明每一轮都成立',
        '暂时用系数对 (a,b) 表示 a×s+b×x。A 对应 (256,0)，B 对应 (−k,k)，相加得 (256−k,k)。这一步仍然知道两项读的是同一个 s。固定 k 后，两个变量彼此独立，各取一次恰当端点就能给出精确极值。',
        '只要 0 ≤ k ≤ 256，两个系数都非负且总和为 256。P 最小是 −128×256，最大是 127×256，分别在两个变量同时最小或最大时达到。除以 256 再向零截断，结果仍落在原范围。只要初始状态满足范围，输入始终满足范围，并且中间计算正确，就可以归纳到任意多轮。',
        '这里的系数表示适用于常系数线性组合。若权重也由样本决定，直接把 k 当成独立区间会再次丢失关联。可以按权重分支拆开状态集合，再分别验证。'],
      ['第三步，检查和之前的乘积',
        '全幅残差式中，B 的最大值是 255k。正端上限更严，因此 k 最大取 ⌊32767/255⌋ = 128。调成 129，只有差值达到 ±255 的两组输入越界。取 s = −128、x = 127，B = 32895，P 却只有 127。最后一步的正确范围掩盖了前一步的危险。',
        '改成加权式，直接算 (256−k)s 和 kx，再相加。两个乘积现在分别只引用一个变量，各自都能放进 16 位。最终 P 完全相同，保留了原来的舍入时机。另一个选择是保留残差式、把乘积和累加都加宽。需要结合目标指令与性能预算选方案。'],
      ['再过一关，整数运算能否提前除法',
        '有人把公式写成 s + k(x−s)/256。取 s = 1、x = 0、k = 64。原式算 192/256 得到 0。新式先把 −64/256 向零截成 0，加回 1 后得到 1。若输入持续为零，新式会卡在 1。',
        '「提前除法差异」统计两种舍入顺序得到不同输出的输入组合数，两边都用足够宽的整数计算。默认有一半组合不同。它与 16 位越界是两个独立问题，换成加权式后仍可用这个数判断提前舍入的代价。']
    ],
    snippet:'            const int32_t a = (delta ? 256 : 256 - k) * s;\n            const int32_t b = k * (delta ? x - s : x);\n            const int32_t p = a + b;\n            const int32_t next = p / 256;',
    codeNote:'第一个参数 delta 选残差式，blend 选加权式。第二个参数是 k，第三个是范围宽度的一半 n，允许值为 −n 到 n−1。box_sum 传播区间，audit 用 32 位参考值逐个检查 A、B、P，越界时记录首个反例。退出码 0 表示参考计算通过一致性检查。验收候选 16 位方案还要检查 violations 是否为零。',
    command:'delta 64 128',
    output:'box(P)=[-49088,48832]\nexact(P)=[-32768,32512]\nviolations=0/65536\nearly_division_mismatch=32768/65536',
    sources:[
      ['LLVM · ConstantRange.cpp 第 1879–1907 行','https://github.com/llvm/llvm-project/blob/3b5b5c1ec4a3095ab096dd780e84d7ab81f3d7ff/llvm/lib/IR/ConstantRange.cpp#L1879-L1907','Apache-2.0 许可，附 LLVM 例外条款。读 signedAddMayOverflow 如何根据两个操作数的有符号极值区分必然、可能和不会越界。LLVM 的区间可回绕，端点约定也不同。本课独立实现闭区间模型，未运行编译器诊断。'],
      ['Frama-C · Eva 值分析手册','https://www.frama-c.com/download/frama-c-eva-manual.pdf#page=74','对照符号等式与表达式关联的讨论，思考怎样让分析器保留同一个变量多次出现的信息。本例只实现常系数线性表达式。'],
      ['C11 委员会草案 N1570','https://www.open-std.org/jtc1/sc22/wg14/www/docs/n1570.pdf#page=110','查 6.5.5 第 6 段的整数除法，再读 6.3.1.1 的整数提升、6.5 第 5 段的表示范围和 6.5.7 的移位条件。']
    ],
    experiment:'先在全幅运行 delta 128 128 和 delta 129 128，要求越界数从 0 变成 2。再运行 delta 192 128 与 blend 192 128，越界数应从 7310 降到 0。交付时同时证明两式的 P 逐点相同。只比较极值无法发现某两个输入的结果相互交换，去看 audit 对每一对输入做的等式检查。',
    quiz:['改用 k = 192，新样本已经限到半幅。若滤波器刚从全幅模式切入，旧状态还没清空，能沿用半幅的安全结论吗？','不能。旧状态 s = −128、新样本 x = 63 时，差为 191，乘积为 36672。半幅证明要求 s 也已进入半幅。可以在过渡期保留宽计算，待状态进入半幅后再切换，或始终用加权式。'],
    bridge:'第 4～7 周把浮点滤波移到 C 时，先列出每个节点的输入范围、缩放和舍入顺序。C 的整数提升由目标类型决定，必须在乘法前确保运算足够宽。有符号运算溢出后再强转已经太迟。按 C11，负数右移依实现而定，也不能直接用负数左移代替乘 256。第 11 周做量化分类时，把同样的检查移到每个乘积、累加前缀和偏置处。这里没有验证实际指令、饱和模式与设备耗时。'
  };
})();
