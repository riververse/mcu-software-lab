/* 各实验都使用与 lab/ 内 C 程序一致的教学约定。每次拖动只改变一个参数。
 * 各图返回图形、结果、解释。图形仅使用固定文本和范围受限的数值。 */
(() => {
  'use strict';
  const white='#e5f3ff', teal='#73efcc', blue='#74b5ff', gold='#ffb86c', gray='#96acbf';
  const txt=(x,y,s,c=gray,size=16,align='middle',more='')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+size+'" text-anchor="'+align+'" '+more+'>'+s+'</text>';
  const path=(d,c,width=1,attr='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+width+'" '+attr+'/>';
  const dot=(x,y,c,r=5)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
  const rect=(x,y,w,h,c,attr='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="4" fill="'+c+'" '+attr+'/>';
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const tag=(x,y,s,c=teal,w=115)=>rect(x-w/2,y-21,w,42,c,'opacity=".14"')+txt(x,y+6,s,c,18);
  const pointer=(x,y,c)=>path('M'+(x-9)+' '+y+'h18l-9 11Z',c,2)+'<g class="guide">'+dot(x,y+5,c,3)+'</g>';
  const result=(picture,value,note)=>({picture,value,note});
  const lineLabels=(labels,x,y,step)=>labels.map((t,i)=>txt(x+i*step,y,t,white,16)).join('');
  const trace=(xs,ys,c,w=3)=>path(xs.map((x,i)=>(i?'L':'M')+x+' '+ys[i]).join(''),c,w,'class="trace" stroke-linejoin="round"')+xs.map((x,i)=>dot(x,ys[i],c)).join('');
  const signed=n=>n>0?'+'+n:String(n).replace('-','−');

  /** 固定尺寸从大到小分配，按整 KiB 查找第一个可用偏移。
   * 时间用闭区间，地址用半开区间。本例不需要处理对齐和保留区。 */
  function layout(last){
    const blocks=[{a:1,b:last,w:4},{a:2,b:5,w:3},{a:4,b:6,w:2}];
    blocks.forEach((p,i)=>{
      p.base=0;
      const overlap=q=>q.a<=p.b&&p.a<=q.b&&q.base<p.base+p.w&&p.base<q.base+q.w;
      while(blocks.slice(0,i).some(overlap))p.base++;
    });
    return blocks;
  }
  // 坐标轴是执行步骤与 RAM 偏移。立体厚度仅用于区分不同色块。
  const point=(a,b,h=0)=>[319+55*a-29*b,62+18*a+14*b-h];
  const poly=(ps,fill,stroke='none')=>'<polygon stroke-linejoin="round" points="'+ps.map(p=>p.join(',')).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.5"/>';
  function arena(n){
    const colors=[[teal,'#167867','#154b52'],[blue,'#2e68ac','#233e77'],[gold,'#b26032','#784326']];
    const blocks=layout(n),peak=Math.max(...blocks.map(p=>p.base+p.w));
    const outline=[point(0,0),point(6,0),point(6,9),point(0,9)];
    let grid=poly(outline,'#142e43','#5d8293');
    grid+=repeat(10,i=>path('M'+point(0,i)+'L'+point(6,i),i===7?gold:'#538398',i===7?1.6:.7,i===7?'stroke-dasharray="4 4"':'')+txt(...point(-.38,i,18),i,i===7?gold:gray,15));
    grid+=repeat(7,i=>path('M'+point(i,0)+'L'+point(i,9),'#538398',.7)+(i<6?txt(...point(i+.5,-.8,30),i+1,gray,16):''));
    grid+=txt(34,48,'偏移 / KiB',gray,16,'start')+path('M34 58h87l16 12','#7296aa')+txt(551,30,'执行步骤 →',gray,16)+path('M479 41h89l18 7','#7296aa');
    const components=blocks.map((p,i)=>{
      const [face,side,cap]=colors[i],d=27;
      const x=p.a-1,y=p.base,v=p.b,z=y+p.w;
      const corner=(a,b,h=d)=>point(a,b,h);
      let g=poly([corner(x,z),corner(v,z),corner(v,z,0),corner(x,z,0)],side,face);
      g+=poly([corner(v,y),corner(v,z),corner(v,z,0),corner(v,y,0)],cap,face);
      g+=poly([corner(x,y),corner(v,y),corner(v,z),corner(x,z)],'url(#mcu-face-'+i+')',face);
      g+=repeat(v-x-1,j=>path('M'+corner(x+j+1,y)+'L'+corner(x+j+1,z),face,1,'opacity=".55" stroke-dasharray="3 4"'));
      g+=repeat(p.w-1,j=>path('M'+corner(x,y+j+1)+'L'+corner(v,y+j+1),face,.8,'opacity=".5"'));
      // 模块侧面的短接点与顶层铭牌。
      g+=repeat((v-x)*6,j=>path('M'+corner(x+.08+j/6,z,12)+'v7',face,1.3,'opacity=".6"'));
      const [cx,cy]=corner((x+v)/2,(y+z)/2);
      g+='<g transform="translate('+cx+' '+cy+') rotate(18)">'+rect(-19,-16,38,32,'#09223b')+txt(0,7,'ABC'[i],face,23,'middle','font-weight="700"')+'</g>';
      return '<g data-block="'+i+'">'+g+'</g>';
    });
    grid+='<g opacity=".38">'+path('M30 183l300 100M30 190l300 100M399 298l243-118M399 304l243-118',gray)+'</g>';
    const defs=colors.map(([c,b],i)=>'<linearGradient id="mcu-face-'+i+'" x2=".8" y2="1"><stop stop-color="'+c+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>').join('');
    const picture='<defs>'+defs+'</defs>'+grid+components.join('')+
      '<g class="pulse">'+dot(...point(n,0,27),teal,6)+dot(...point(n,0,27),white,2.8)+'</g>'+
      [[24,'A  采样 4 KiB'],[254,'B  计算 3 KiB'],[490,'C  发送 2 KiB']].map(([x,s],i)=>dot(x,330,colors[i][0])+txt(x+15,336,s,colors[i][0],17,'start')).join('');
    const note=n===1?'A 在第 1 步结束，B 从地址 0 开始。B 和 C 同时有效，需要 5 KiB。':n<=3?'读完 A 后，发送区 C 就能用 A 的前 2 KiB。原来要 9 KiB，现在刚好装下，最忙时还剩 0 字节。':'第 4 步还在读 A，发送区 C 只好排在 A 和 B 后面。4 + 3 + 2 = 9 KiB，差 2 KiB。';
    return {...result(picture,peak+' KiB',note),peak,base:blocks.map(p=>p.base)};
  }
  function reclaim(n){
    const early=n<=4;
    const axis=repeat(6,i=>path('M'+(160+i*84)+' 55v217','#31556d')+txt(160+i*84,40,i+1,gray,18));
    const g=axis+txt(65,96,'旧读者',white,19)+txt(65,167,'新入口',white,19)+txt(65,239,'复用旧块',white,18)+
      rect(145,69,285,46,teal,'opacity=".2"')+tag(165,92,'读 x',teal,72)+tag(332,92,'读 y',teal,74)+txt(416,98,'退出',teal,17)+
      path('M245 161H610',blue,3)+tag(245,161,'发布',blue,80)+tag(160+(n-1)*84,232,'写回',early?gold:teal,80)+
      path('M'+(160+(n-1)*84)+' 208V56',early?gold:teal,2,'stroke-dasharray="4 4"')+txt(344,309,'读到的系数    (10, '+(n<=3?60:20)+')',early?gold:teal,24);
    return result(g,early?'过早复用':'可以回收',n<=3?'约定在该步读操作前复用。第二项已经变成 60，首项仍是 10。':n===4?'即使读到了旧的第二项，也尚未确认读者退出。等到第 5 步。':'第 4 步结束，旧读者离开。新读者已走新入口。');
  }
  function clock(n){
    const xs=[92,194.6,297.2,399.8,502.4,605],y=d=>187-d*.26;
    const ys=xs.map(x=>y(100+n*(x-92)/51.3));
    const delta=100+10*n;
    let g=[-400,-200,0,200,400].map(k=>path('M90 '+y(k)+'H605','#385267')+txt(72,y(k)+5,k,gray,16,'end')).join('');
    g+=txt(91,35,'B 比 A 多走的时间 / µs',white,18,'start')+txt(600,35,signed(n)+' µs/s',teal,21,'end')+trace(xs,ys,teal)+path('M605 187V'+y(delta),gold,2,'stroke-dasharray="5 4"')+
      lineLabels(['0 s','2 s','4 s','6 s','8 s','10 s'],92,326,102.6);
    return result(g,signed(delta)+' µs','初始偏移 +100 µs，加上 10 秒累计的 '+signed(10*n)+' µs。假设每秒快慢的差值保持不变。');
  }
  function isolate(n){
    const end=325+(n-16)*16;
    const g=rect(68,93,257,142,teal,'opacity=".12"')+rect(325,93,257,142,blue,'opacity=".15"')+
      txt(195,73,'窗口 1 / 只读',teal,20)+txt(466,73,'窗口 2 / 读写',blue,20)+
      repeat(32,i=>rect(70+i*16,132,12,62,i<n?(i<16?teal:gold):'#305675'))+pointer(end,105,n>16?gold:teal)+
      path('M325 84v179',white,2,'stroke-dasharray="4 4"')+txt(69,263,'240',gray)+txt(322,286,'256',white,20)+txt(581,263,'272',gray)+txt(325,332,'起始位置 240，末字节 '+(239+n),white,21);
    return result(g,n<=16?'允许':'跨界','只授权第一个窗口内的读请求。'+(n<=16?'本次访问还剩 '+(16-n)+' 字节余量。':'后 '+(n-16)+' 字节落在另一个窗口中。'));
  }
  function replay(n){
    const states=init=>{const a=[init];for(let i=0;i<3;i++)a.push(Math.floor((a[i]*3+16)/4));return a};
    const xs=[85,251,417,583],y=v=>268-v*12.4,seq=states(n);
    const g=txt(65,37,'参考路径',blue,18,'start')+txt(583,37,'本次回放',teal,18,'end')+
      path('M56 '+y(11)+'H615',gold,2,'stroke-dasharray="4 4"')+txt(618,y(11)+5,'11',gold,16,'start')+
      trace(xs,states(0).map(y),blue,7)+trace(xs,seq.map(y),teal)+xs.map((x,i)=>txt(x,y(seq[i])-13,seq[i],teal,20)).join('')+lineLabels(['初值','第 1 帧','第 2 帧','第 3 帧'],85,314,166);
    return result(g,seq[3]>=11?'触发报警':'未报警','状态路径 '+seq.join(' → ')+'。末值达到 11 就报警；蓝线是从 0 启动的参考。');
  }
  function check(n){
    const labels=['请求 1','超时','请求 2','确认 '+n];
    const g=labels.map((s,i)=>tag(96+i*157,70,s,i===3?gold:blue,128)+(i<3?path('M'+(163+i*157)+' 70h21l-6 -5m6 5l-6 5',gray,2):'')).join('')+
      path('M567 95v30H295v161M295 182h71M295 280h71',gray,2,'class="trace"')+
      txt(80,189,'只要收到就接受',white,18,'start')+txt(80,286,'核对当前事务号',white,18,'start')+tag(478,182,n===1?'误收旧确认':'正确提交',n===1?gold:teal,210)+tag(478,280,n===1?'继续等待':'正确提交',teal,210);
    return result(g,n===1?'发现反例':'符合预期',n===1?'第一笔已超时，确认 1 不能用来提交第二笔。':'收到的编号与当前等待的编号相同，两条路径都提交。');
  }
  function logical(n){
    const g=txt(35,43,'比较同一拍的两条到达路径',white,19,'start')+
      lineLabels(['先到','后到','即到即算','统一提交'],97,99,155)+
      [0,1].map(i=>{const y=164+92*i;return tag(97,y,i?'配置 ×'+n:'读数 6',blue)+tag(252,y,i?'读数 6':'配置 ×'+n,blue)+tag(407,y,i?n*6:6,i||n===1?teal:gold,90)+tag(562,y,n*6,teal,90)}).join('')+path('M334 116v185M486 116v185',gray,1,'stroke-dasharray="3 6"');
    return result(g,'统一为 '+n*6,n===1?'增益没有发生变化，这组输入暴露不了顺序依赖。':'等这一轮的读数和倍数都收到再乘，谁先来都得到同一个数。');
  }
  function budget(n){
    const labels=['装入 2','加 3','乘 2','加 1','停止'];
    const vals=[2,5,10,11,11];
    const g=txt(44,55,'固定操作序列',white,22,'start')+txt(630,55,'已执行 '+Math.min(n,5)+' / 5',gray,18,'end')+
      labels.map((s,i)=>{const x=92+i*123,c=i<n?teal:gray;return tag(x,131,s,c,102)+txt(x,214,i<n?vals[i]:'—',c,25)+(i<n?dot(x,178,c,3):'')}).join('')+
      (n<5?pointer(92+123*n,79,gold):'')+rect(45,253,584,56,'#1b3b50')+txt(337,289,n<5?'没有执行停止，保留上次的值':'本轮正常结束，可以提交',n<5?gold:teal,20);
    return result(g,'发布 '+(n<5?7:11),n===4?'临时值已经算出 11，还差一步停止才能提交。':n>=5?'第 5 步提交完毕，剩余预算不再消耗。':'没有走到第 5 步，外部仍读到旧值 7。');
  }
  /** 双缓冲教学模型，只追踪帧 1 通知。两个延迟均从 t=4 ms 算起。
   * 直接读取的时刻由任务决定。快照在另一条执行路径完成，先到的读者会等它。
   * 虚线表示任务读 A 的时刻。图上的稳定区间与 C 版本使用相同的左闭右开边界。
   */
  function dma(delay,copyDelay=1){
    const ready=4,overwrite=8,t=ready+delay,begin=ready+copyDelay,end=begin+1;
    const old=t<overwrite,third=t>=12&&t<16;
    const frame=old?1:third?3:null;
    const accepted=end<overwrite,consumeAt=accepted?Math.max(t,end):null;
    const state=old?'同帧':third?'错帧':'写入中';
    const tint=old?teal:gold,copyTint=accepted?teal:gold;
    const x=ms=>94+ms*34;
    const timeline=repeat(5,i=>path('M'+x(4*i)+' 49V198','#50768a',1)+txt(x(4*i),40,i*4,white,21));
    const slot=(ms,y,label,fill)=>rect(x(ms)+2,y,132,46,fill,'opacity=".18"')+txt(x(ms+2),y+31,label,fill,21);
    const read=frame?'帧 '+frame+'  /  '+frame*101:'正在写入';
    const snapshot=accepted?'帧 1  /  101':'拒收  /  丢 1 帧';
    const cursor=x(t);
    const picture=txt(39,40,'ms',gray,21)+timeline+
      txt(40,89,'A',white,24)+txt(40,147,'B',white,24)+
      slot(0,58,'写帧 1',blue)+slot(4,58,'保留 1',teal)+slot(8,58,'写帧 3',blue)+slot(12,58,'保留 3',gold)+
      slot(4,116,'写帧 2',blue)+slot(12,116,'写帧 4',blue)+
      txt(42,201,'复制',gray,21)+path('M'+x(4)+' 193H'+x(8),teal,2)+
      rect(x(begin),184,34,18,copyTint,'opacity=".85"')+
      path('M'+x(8)+' 172V215',gold,2)+txt(626,201,accepted?'余量 '+(overwrite-end)+' ms':'晚于安全窗口',copyTint,21,'end')+
      path('M'+cursor+' 51V168',tint,3,'stroke-dasharray="5 4"')+pointer(cursor,47,tint)+
      path('M36 224H646','#597384')+
      txt(33,270,'传指针',white,23,'start')+txt(236,270,t+' ms 取数',gray,21)+
      txt(421,270,read,tint,23)+txt(639,270,state,tint,23,'end')+
      txt(33,328,'做快照',white,23,'start')+txt(236,328,accepted?consumeAt+' ms 取数':'不交付',gray,21)+
      txt(421,328,snapshot,copyTint,23)+txt(639,328,accepted?'同帧':'超时',copyTint,23,'end');
    const pointerNote=old?'A 还保留帧 1，4 ms 的时间戳配对正确。':third?'A 已换成帧 3，排队的时间戳仍属于帧 1。':'A 已开始写帧 '+(t===16?'5':'3')+'，此时不能取用。';
    const copyNote=accepted?'快照在 '+end+' ms 完成，'+(end>t?'任务多等 '+(end-t)+' ms。':'保住了帧 1。'):'预计 '+end+' ms 才能复制完，必须早于 8 ms，故放弃复制。';
    return {...result(picture,state+' / '+(accepted?'保留':'拒收'),pointerNote+copyNote),frame,consumeAt,accepted,warn:!old||!accepted};
  }
  window.RiverModel={arena,reclaim,clock,isolate,replay,check,logical,budget,dma};
})();
