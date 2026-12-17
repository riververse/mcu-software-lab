/* 每一帧都是可独立阅读的矢量图。课程切换、跳步或回看时从教学状态重新构图，
 * 不依赖上一帧的 DOM，也不在全局挂计时器。动效只追踪这一步中的数据变化。 */
(() => {
  'use strict';
  const mint='#82e4c8',gold='#ffc180',white='#faf4df',sky='#a7daff',muted='#a0c4c4',edge='#517985',dark='#102d39',panel='#1a414d',red='#ff9b86';
  const safe=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const line=(d,c=edge,w=1.5,fill='none',extra='')=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="${fill}" ${extra}/>`;
  const rect=(x,y,w,h,fill=panel,c=edge,r=6)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${c}" stroke-width="1.4"/>`;
  const dot=(x,y,r,fill=mint,c='none',w=1.5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${c}" stroke-width="${w}"/>`;
  const txt=(x,y,t,c=white,size=15,weight=600,align='middle')=>`<text x="${x}" y="${y+size*.345}" text-anchor="${align}" font-size="${size}" font-weight="${weight}" fill="${c}">${safe(t)}</text>`;
  const g=(s,a='')=>`<g ${a}>${s}</g>`,fade=(s,on)=>g(s,`opacity="${on?1:.46}"`);
  const pop=(s,on=true)=>on?g(s,'class="csa-pop"'):s;
  const flow=(d,c=mint)=>line(d,c,.9)+line(d,c,2.7,'none','class="csa-flow" stroke-dasharray="8 7"');
  const arrow=(x,y,angle=0,c=mint)=>g(line('M-6 -5L0 0 -6 5',c,2.4),`transform="translate(${x} ${y}) rotate(${angle})"`);
  const pulse=(x,y,c=mint)=>dot(x,y,9,c+'30')+g(dot(x,y,9,'none',c),'class="csa-pulse"')+dot(x,y,4,c);
  const disk=(x,y,t,on=false,col=gold,r=20)=>dot(x,y+4,r,dark)+dot(x,y,r,on?col:panel,on?white:edge,1.6)+txt(x,y,t,on?dark:white,19,700);
  const paper=(x,y,label,col=mint)=>line(`M${x} ${y}h40l12 12v50h-52z`,col,1.6,panel)+line(`M${x+40} ${y}v12h12M${x+10} ${y+45}h32m-32 7h19`,col,1.5)+txt(x+26,y+25,label,col,18);
  const lock=(x,y,col,open=false)=>line(`M${x-8} ${y-6}v-5a8 8 0 0 1 16 0v${open?0:5}`,col,3)+rect(x-13,y-6,26,21,col,col,4)+dot(x,y+2,3,dark)+line(`M${x} ${y+3}v5`,dark,2.7);
  const scenes={
    // 比分牌沿用同一个物理位置。只有另存的 B 是独立记录。
    address(i){
      const win=(y,p,active)=>{
        const c=active?mint:muted;
        return fade(rect(16,y,75,53,dark,c)+line(`M16 ${y+14}h75`,c)+times(3,j=>dot(25+j*7,y+7,1.6,c))+txt(53,y+31,p,c,21),active);
      };
      const value=i===4?42:41;
      const number=(x,n)=>rect(x,72,36,57,white,white,4)+txt(x+18,100,n,dark,43,800)+line(`M${x} 100h36`,'#a1ac9f',1);
      return win(28,'p',i>0)+win(128,'q',i>1)+times(2,j=>{
        let y=54+100*j,active=i>j,c=j===0&&i===4?gold:mint;
        let d=`M91 ${y}Q118 ${y} 119 ${y+(j?-16:16)}T142 ${j?116:90}`;
        return active?flow(d,c)+arrow(142,j?116:90,0,c):line(d,edge,1,'none','stroke-dasharray="3 6"');
      })+txt(189,39,'A · 实时比分',mint,15)+rect(145,61,90,80,dark,mint,9)+number(152,4)+pop(number(192,value%10),i===0||i===4)+
        (i===4?pop(txt(189,168,'写入 +1',gold,17)):txt(189,168,'一份数据',muted,14))+
        fade(txt(304,39,'B · 快照',gold,15)+rect(271,72,66,72,panel,gold,4)+rect(277,78,54,47,dark,'none',2)+txt(304,101,i>=3?41:'· ·',gold,24)+line('M284 134h20m4 0h6',gold),i>=3)+
        (i===3?flow('M236 102h30',gold)+arrow(266,102,0,gold):'');
    },
    stack(i,cells){
      const cursor=[0,1,2,1,0,0][i],isReturn=i>2;
      const card=j=>{
        let y=145-j*57,on=j===cursor,c=on?(isReturn?gold:mint):edge,exists=j<=cursor;
        const seats=times(3-j,n=>{
          const x=66+n*18;
          return rect(x,y+12,12,14,on?c:muted,'none',3)+line(`M${x-1} ${y+23}v7h14v-7m-12 8v3m10-3v3`,on?c:muted,2);
        });
        return fade(pop(rect(48,y+4,256,44,'#0d2531',c,6)+rect(48,y,256,44,panel,c,6)+seats+txt(164,y+22,`第 ${3-j} 排`,on?c:muted)+line(`M210 ${y+7}v30`,edge)+txt(257,y+22,exists?cells[j]:'空',on?c:white,17),on),exists);
      };
      return times(3,card)+(!i?pulse(30,167):!isReturn?flow(`M30 167V${167-cursor*57}`)+arrow(30,167-cursor*57,-90)+pulse(30,167):flow(`M324 53V${167-cursor*57}`,gold)+arrow(324,167-cursor*57,90,gold))+
        txt(176,15,i===5?'全部返回':isReturn?'交还小计 ↓':'暂存每层的计算 ↑',isReturn?gold:mint,14);
    },
    heap(i,cells){
      const at=[[182,37],[101,103],[260,103],[59,170],[142,170],[220,170]];
      const index=[0,5,2,0,0][i],prev=[0,5,5,2,0][i];
      let links=times(5,j=>{
        const [x,y]=at[j+1],[u,v]=at[Math.floor(j/2)],d=`M${x} ${y}L${u} ${v}`;
        return i>=2&&i<=3&&j+1===prev?flow(d,gold):line(d,j===4&&!i?edge:muted,1.6,'none',j===4&&!i?'stroke-dasharray="3 5"':'');
      });
      return links+times(6,j=>{
        const [x,y]=at[j];
        if(cells[j]==='空')return dot(x,y,19,dark,edge);
        const node=disk(x,y,cells[j],j===index);
        // 上浮同时交换父子两个节点。先做位移再落定，让读者看见被替换的值去了哪里。
        if((i===2||i===3)&&(j===index||j===prev)){
          const [u,v]=at[j===index?prev:index];
          return g(node,`class="csa-swap" style="--csa-x:${u-x}px;--csa-y:${v-y}px;--csa-bend:${j===index?-15:15}px"`);
        }
        return pop(node,j===index);
      // 新提醒尚在上浮时，根节点仍是旧值，不能用它决定下一次响铃时间。
      })+line('M209 36h27m-7 -5l7 5 -7 5',mint)+txt(247,36,i===1||i===2?'根待更新':'最早提醒',mint,15,500,'start')+
        dot(34,35,15,'none',gold)+line('M34 25v10l7 5m-19 -20l-5 5m29 -5l5 5M26 48l-4 6m20 -6l4 6',gold,2)+txt(64,35,'分钟',muted,14,500,'start');
    },
    hash(i,cells){
      const key=[4,9,9,14,14,19][i],stop=[4,4,0,1,1,2][i],c=i===1||i===5?gold:mint;
      const x=j=>54+63*j;
      return txt(25,28,`书号 ${key}`,white,17,600,'start')+txt(202,28,`${key} ÷ 5　余 4`,gold,16)+flow('M263 28H306V84',gold)+arrow(306,84,90,gold)+
        (i>1?flow(`M306 78Q306 57 284 57H74Q54 57 54 80H${x(stop)}V93`,c)+arrow(x(stop),92,90,c):'')+
        rect(13,159,335,8,edge,'none',2)+times(5,j=>{
          const xj=x(j),active=stop===j,book=cells[j]!=='空';
          return pop(rect(xj-26,101,52,57,book?panel:dark,active?c:edge,3)+
            (book?rect(xj-17,108,34,49,active?c:muted,'none',2)+line(`M${xj-13} 115h26m-26 34h26`,dark,1.6)+txt(xj,132,cells[j],dark,20,800):txt(xj,132,'空',muted,14))+txt(xj,185,j,active?c:muted,16),active);
        });
    },
    scheduler(i,cells){
      // 圆盘一圈十毫秒，扇区宽度取决于实际占用的时长，而非简单按任务均分。
      const polar=(t,r)=>[106+Math.sin(t*Math.PI/5)*r,104-Math.cos(t*Math.PI/5)*r];
      const timesAt=[0,2,4,6,8,9,10],colors=[mint,gold,sky],order=[0,1,2,0,1,0];
      return dot(106,104,66,'none',edge,28)+times(6,j=>{
        const k=order[j],a=timesAt[j]+.046,b=timesAt[j+1]-.046;
        if(j>i)return '';
        return pop(line(`M${polar(a,66)}A66 66 0 0 1 ${polar(b,66)}`,colors[k],27,'none','stroke-linecap="butt"')+
          txt(...polar((a+b)/2,66),'ABC'[k],dark,16,800),j===i);
      })+times(10,j=>line(`M${polar(j,82)}L${polar(j,88)}`,muted))+pulse(...polar(timesAt[i+1],86),colors[order[i]])+
        txt(106,96,timesAt[i+1],white,31,750)+txt(106,123,'毫秒',muted,14)+
        times(3,j=>{
          let x=217,y=49+j*56,n=[5,3,2][j],left=Number(cells[j].slice(-1))||0;
          return txt(x,y-6,['A  检索','B  格式','C  字数'][j],colors[j],15,650,'start')+
            txt(335,y-6,left?'余 '+left:'完成',white,14,500,'end')+times(n,k=>rect(x+24*k,y+10,20,9,k<n-left?colors[j]:panel,colors[j],2));
        });
    },
    capability(i){
      const write=i===3,allowed=i===2,denied=i>=3,y=i===4?146:60,c=allowed?mint:denied?red:gold;
      return rect(16,34,87,56,dark,muted)+txt(59,51,'编辑器')+txt(59,73,'读 + 写',muted,14)+
        rect(16,120,87,56,dark,i?gold:edge)+txt(59,137,'预览插件')+txt(59,159,i?'只读 7':'无凭据',i?gold:muted,14)+
        (i?flow('M59 91v24',gold)+arrow(59,115,90,gold):'')+
        paper(286,26,'7')+paper(286,115,'8',muted)+txt(312,101,'原稿',mint,14)+txt(312,190,'私稿',muted,14)+
        rect(183,26,55,161,dark,edge,27)+
        times(2,j=>{
          const cy=j?146:60,is=i>1&&y===cy;
          return pop(lock(210,cy,is?c:muted,is&&allowed),is);
        })+
        (i>1?flow(i===4?'M103 146H180':`M103 148H126Q143 148 143 132V${y}H180`,c)+arrow(180,y,0,c)+
          txt(143,y-19,write?'写 7':i===4?'读 8':'读 7',c,14)+
          (allowed?flow('M239 60H279')+arrow(279,60):pop(line(`M253 ${y-8}l16 16m0-16l-16 16`,red,3))):txt(210,102,'权限',muted,14));
    },
    rcu(i){
      const x=i>1?263:97;
      return rect(144,8,72,29,dark,mint,14)+txt(180,22,'入口',mint,15)+flow(`M180 38V42Q180 49 ${x} 49V65`)+arrow(x,65,90)+
        times(2,j=>{
          const active=j?i>=1:i<5,c=j?gold:sky,cx=j?263:97;
          let t=j?(i>=3?'乙 · 读 30':'乙 · 未读'):(i>=4?'甲 · 退出':'甲 · 读 25');
          let reads=j?i>=3:i<4;
          return pop(fade(rect(cx-59,72,118,54,dark,c)+txt(cx,85,'v'+(j+1),c,14)+txt(cx,108,active?(j?'30 元':'25 元'):j?'待创建':'已回收',white,18),active),j?i===1:i===5)+
            (reads?flow(`M${cx} 161V131`,c)+arrow(cx,131,-90,c):'')+txt(cx,180,t,reads?c:muted,16);
        })+(i===1?flow('M158 100h41',gold)+arrow(199,100,0,gold):'');
    },
    priority(i){
      const group=(row,start,wait)=>{
        let y=row?147:69,focus=row?i>=3:i<3,c=focus?gold:muted;
        return fade(txt(19,y-38,row?'优先级继承':'普通锁',c,16,650,'start')+
          txt(335,y-38,'H 已等 '+wait+' 拍',c,15,550,'end')+
          times(6,j=>{
            const active=j<wait,tag=row||j>=4?'L':'M',col=tag==='L'?mint:sky;
            return rect(20+41*j,y-15,36,30,active?col:dark,active?col:edge,4)+
              (active?txt(38+41*j,y,tag,dark,16,750):dot(38+41*j,y,1.8,edge));
          })+pop(lock(300,y,wait===start?mint:c,wait===start),focus),focus||i===5);
      };
      return group(0,6,[0,4,6,6,6,6][i])+group(1,2,i>=4?2:0)+txt(177,190,'M  全文索引       L  自动保存',muted,14);
    },
    parse(i){
      if(!i)return times(5,j=>disk(56+j*62,99,[20,'−',3,'×',4][j],j===0,mint,23))+
        txt(180,38,'先识别完整的数字',mint,16)+line('M33 137v9h46v-9',mint,2)+txt(56,168,'20',mint,18);
      const mirror=i===4,at=[[178,36],[mirror?251:104,101],[mirror?104:251,101],[mirror?52:199,170],[mirror?155:302,170]];
      const labels=mirror?['×',4,'−',20,3]:['−',20,'×',3,4];
      const lit=i===1?[2,3,4]:i===2?[2]:[0],res=mirror?68:8;
      return times(4,j=>{
        const parent=j>1?2:0,d=`M${at[j+1]}L${at[parent]}`;
        return i>=2&&lit.includes(parent)?flow(d,gold):line(d,muted);
      })+times(5,j=>pop(disk(...at[j],labels[j],lit.includes(j),gold),lit.includes(j)))+
        (i>1?txt(mirror?47:307,100,mirror?'= 17':'= 12',mint,18):'')+
        (i>=3?pop(txt(243,36,'= '+res,mint,23)):'')+txt(mirror?253:95,173,i===1?'先分组':i===2?'先乘':mirror?'先减后乘':'先乘后减',muted,14);
    },
    bytecode(i,cells){
      const p=[0,2,4,6,7,8],n=[1,2,3,2,1][i];
      return times(8,j=>{
        const x=19+j*41,on=j>=p[i]&&j<p[i+1],lit=j===p[i];
        return txt(x+17,19,j,muted,14)+pop(rect(x,34,34,34,on?(lit?gold:mint):panel,on?white:edge,4)+txt(x+17,51,[1,20,1,3,1,4,2,3][j],on?dark:white,17),on);
      })+flow(`M${36+p[i]*41} 71V98H${89+(n-1)*91}V129`,gold)+arrow(89+(n-1)*91,129,90,gold)+
        times(3,j=>pop(rect(48+91*j,135,82,38,j<n?mint:dark,j<n?mint:edge)+txt(89+91*j,154,cells[j],j<n?dark:muted,18),j===n-1))+
        txt(180,191,'运算栈',muted,14);
    },
    coloring(i){
      const data=[['a = 20','空'],['a = 20','b = 3'],['a = 20','c = 12'],['d = 8','空'],['已交付','空']][i];
      return line('M82 56L179 32M82 56L179 100',edge,1,'none','stroke-dasharray="4 5"')+
        (i>0?line('M82 56L179 32',white,2):'')+(i>1?line('M82 56L179 100',white,2):'')+
        times(4,j=>{let [x,y]=[[82,56],[179,32],[179,100],[282,56]][j];return pop(disk(x,y,'abcd'[j],i>=j,j===1||j===2?gold:mint,19),i===j)})+
        times(2,j=>{
          const x=26+j*163,c=j?gold:mint;
          return pop(rect(x,144,145,49,dark,c)+rect(x+7,151,39,35,c,c,4)+txt(x+26,169,'R'+j,dark)+txt(x+95,169,data[j],white,17),j===Number(i===1||i===2));
        });
    },
    runtime(i){
      const values=i===5?[10,20,1,1]:[8,16,'−3',0];
      return times(3,j=>{
        const x=69+103*j,on=j+2<=i;
        return rect(x-32,38,79,39,on?mint:panel,on?mint:edge)+txt(x+7,58,['× 2','− 19','负值归零'][j],on?dark:white,16)+
          (on?flow(`M${x-44} 110L${x+7} 77L${x+55} 110`):line(`M${x-44} 110L${x+7} 77L${x+55} 110`));
      })+times(4,j=>{
        let on=i>j,c=j===3?gold:mint;
        return pop(disk(26+j*103,119,on?values[j]:'?',on,c,21)+txt(26+j*103,165,['输入','乘积','平移','输出'][j],on?c:muted,14),j===i-1||i===5);
      });
    },
    'logical-time'(i){
      const tx=[76,138,168,241,311],ty=[53,53,151,151,151];
      return times(2,j=>{
        const y=53+j*98;
        return txt(25,y,j?'乙':'甲',j?sky:mint,17)+line(`M46 ${y}H337`,edge,2)+arrow(337,y,0,edge);
      })+(i?flow(i>=3?'M138 53L241 151':i===2?'M138 53L205 117':'M138 53L172 85',gold)+
        (i>=3?arrow(224,135,44,gold):pulse(i===2?205:172,i===2?117:85,gold))+txt(248,91,'标题 · 2',gold,14):'')+
        times(i+1,j=>pop(disk(tx[j],ty[j],[1,2,1,3,4][j],true,j<2?mint:sky,17)+
          txt(tx[j],ty[j]+(j<2?-32:34),['改标题','发送','换字体','接收','修改'][j],white,14),j===i));
    },
    reactive(i,cells){
      const stable=i===0||i===4,wait=i===3,c=stable?mint:gold;
      return times(2,j=>{
        const y=56+95*j,col=wait||j===i-1?gold:mint;
        return rect(17,y-26,104,52,dark,col)+txt(69,y-10,j?'单价':'数量',muted,14)+txt(69,y+10,cells[j].split(' ')[1],col,19)+
          (wait?line(`M121 ${y}H157`,gold,2)+line(`M160 ${y-9}v18m6-18v18`,gold,3):flow(`M121 ${y}C158 ${y} 154 104 182 104`,col));
      })+disk(202,104,'×',!wait,c,21)+(wait?'':flow('M224 104H254',c)+arrow(254,104,0,c))+
        pop(rect(261,56,85,97,panel,c)+txt(303,77,'总价',muted,15)+txt(303,110,cells[2].split(' ')[1],c,27)+
          line('M271 135h6m6 0h6m6 0h6m6 0h6m6 0h6',c,2),!wait)+txt(202,183,stable?'整组一致':wait?'等待整组':'混入旧值',c,14);
    },
    invariant(i,cells){
      const held=i>0&&i<5,at=held?1:0;
      return times(3,j=>{
        const x=59+j*121,on=j===at,c=j?gold:mint;
        return rect(x-46,61,92,84,on?panel:dark,on?c:edge)+txt(x,82,['可售','锁定','已售'][j],on?c:muted)+
          (on?pop(rect(x-31,99,62,32,c,c,3)+line(`M${x+14} 99v32`,dark,1,'none','stroke-dasharray="3 3"')+txt(x-7,115,'1',dark,19)):txt(x,115,'0',edge,19));
      })+(i===5?flow('M181 58V38H59V54')+arrow(59,54,90):held?flow('M59 58V38H181V54',gold)+arrow(181,54,90,gold):'')+
        txt(179,177,cells[3]+'　·　总数 1',held?gold:mint,16);
    },
    checking(i){
      const x=[39,109,181,253,323],y=[101,52,153,52,153],c=i===4?red:mint;
      return txt(33,52,'甲',mint,17)+txt(33,153,'乙',sky,17)+
        times(4,j=>{
          const d=`M${x[j]} ${y[j]}L${x[j+1]} ${y[j+1]}`;
          return i===j+1?flow(d,c):line(d,i>j?muted:edge,1.4,'none',i>j?'':'stroke-dasharray="4 5"');
        })+times(5,j=>fade(pop(disk(x[j],y[j],j===0?1:j<=2?'查':'发',i>=j,j===4?red:j%2?mint:sky,17),i===j),j<=i))+
          txt(39,132,'余票',muted,14)+txt(275,17,'已发 '+Math.max(0,i-2)+' 张',c,15)+
          (i===4?pop(txt(260,191,'超卖 1 张',red,16)):'');
    }
  };
  // 路径亮段指示数据传递方向，终点和数字即刻可见，关闭动画时保留全部信息。
  const css=`<style>
    @media(prefers-reduced-motion:no-preference){
      .csa-pop{transform-box:fill-box;transform-origin:center;animation:csa-in .48s ease-out}
      .csa-swap{animation:csa-shift .84s cubic-bezier(.32,.05,.16,1)}
      .csa-flow{animation:csa-travel 1.6s linear 2}
      .csa-pulse{transform-box:fill-box;transform-origin:center;animation:csa-beat 1s ease-out 3}
    }
    @keyframes csa-in{0%{transform:translateY(3px) scale(.95);opacity:.7}66%{transform:scale(1.025)}}
    @keyframes csa-shift{
      0%{transform:translate(var(--csa-x),var(--csa-y))}
      50%{transform:translate(calc(var(--csa-x) / 2 + var(--csa-bend)),calc(var(--csa-y) / 2))}
    }
    @keyframes csa-travel{to{stroke-dashoffset:-45}}
    @keyframes csa-beat{to{transform:scale(1.65);opacity:0}}
  </style>`;
  /** 输入为课程对象和从 0 开始的帧号，返回教学图。新增课程暂无插图时保留原有文字步骤。 */
  window.computingArt=(lesson,frameIndex)=>{
    const draw=scenes[lesson.id],cells=lesson.steps[frameIndex]?.[2];
    if(!Object.hasOwn(scenes,lesson.id)||!cells)return '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 210" aria-hidden="true" font-family="system-ui, sans-serif" stroke-linecap="round" stroke-linejoin="round">${css}${draw(frameIndex,cells)}</svg>`;
  };
})();
