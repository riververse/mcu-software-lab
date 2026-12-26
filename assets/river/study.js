/* 各站共用同源浏览器的学习记录。只存公开课程路径、学习者自己填的文字与自评。
 * 课程勾选、实验成绩和私人笔记各有原存储，不能从浏览行为推断掌握程度。 */
(()=>{
  'use strict';
  if(window.RiverStudy||new URLSearchParams(location.search).get('embed')==='1')return;
  const $=(s,el=document)=>el.querySelector(s),all=(s,el=document)=>[...el.querySelectorAll(s)];
  const key='river.study.v1',home='/signal-learning-lab/start/';
  // 三个独立站均为单页应用。单独托管在站点根目录时，仍按正式课程地址读写；
  // 不带标记的旧站继续使用原路径。只有同源页面能够共享浏览器内的记录。
  const repo=document.documentElement.dataset.riverSite;
  const publicPath=['mcu-software-lab','culinary-learning-lab','photography-learning-lab'].includes(repo)?'/'+repo+'/':'';
  const hostPath=location.pathname.replace(/index\.html$/,'');
  const separate=!!publicPath&&hostPath!==publicPath;
  const path=separate?publicPath:hostPath;
  const route=(path.split('/').pop()||'index.html'),date=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
  const independent=/^\/(mcu-software-lab|culinary-learning-lab|photography-learning-lab)\//.test(path);
  const sitePattern=/^\/(?:signal-learning-lab|sensor-engineering-lab|hardware-learning-lab|ai-fieldnotes|mcu-software-lab|culinary-learning-lab|photography-learning-lab)\/[a-z0-9./_-]*(?:\?(?:topic|category|view|issue)=[\w&=-]+)?(?:#[\w/-]+)?$/i;
  const allowed=url=>typeof url==='string'&&sitePattern.test(url)&&!url.includes('..');
  const states={review:'再练一次',ask:'有疑问',done:'已看懂',resolved:'已解决'};
  // 只在本次联合排查用到的五个实验旁提供回程。地址固定，避免携带个人笔记和来源参数。
  const trailStops=new Set(['/signal-learning-lab/math-path.html#fourier','/sensor-engineering-lab/encoder/#ripple',
    '/hardware-learning-lab/#chain/ripple','/mcu-software-lab/#dma','/ai-fieldnotes/#post/mcu-log-replay-bench']);
  const realLabel=url=>url.startsWith('/culinary-learning-lab/')?'下厨验证':
    url.startsWith('/photography-learning-lab/')?'实拍验证':
    url.startsWith('/ai-fieldnotes/')?'实际任务验证':'实机验证';
  const daysSince=day=>Math.round((Date.parse(date())-Date.parse(day))/86400000);
  const recent=day=>daysSince(day)>=0&&daysSince(day)<90;
  // 旧条目只表示当时的自评，不能从阅读时间、点击或解答文字推断实际做过。
  function validProof(proof){
    return proof&&['solo','field'].includes(proof.stage)&&
      ['conditions','result','date'].every(k=>typeof proof[k]==='string'&&proof[k].trim())&&
      Number.isFinite(Date.parse(proof.date));
  }
  function el(tag,text,cls){
    const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;
    if(tag==='button')n.type='button';
    return n;
  }
  // 路由统一到同一个站内地址。忽略预览版本、跟踪参数，绝不把问题拼入 URL。
  function canonical(link){
    const url=new URL(link,location.href);
    const query=new URLSearchParams();
    for(const k of ['topic','category','view','issue']){
      const val=url.searchParams.get(k);
      if(val&&/^[\w-]+$/.test(val))query.set(k,val);
    }
    let page=url.pathname.replace(/index\.html$/,'');
    if(separate&&page===hostPath&&url.origin===location.origin)page=publicPath;
    return page+(query.size?'?'+query:'')+url.hash;
  }
  function load(){
    try{
      const rows=JSON.parse(localStorage.getItem(key)||'[]');
      if(!Array.isArray(rows))return [];
      return rows.filter(t=>t&&allowed(t.url)&&Object.hasOwn(states,t.state)&&
        ['title','question','answer','date'].every(k=>typeof t[k]==='string')).map(t=>{
          if(!validProof(t.proof))delete t.proof;
          if(!Array.isArray(t.followUps))delete t.followUps;
          return t;
        });
    }catch{return []}
  }
  const notify=()=>document.dispatchEvent(new Event('river-study-change'));
  function completedWeeks(){
    try{
      const list=JSON.parse(localStorage.getItem('river.mcu-plan.completed.v1')||'[]');
      if(Array.isArray(list))return list.map(Number).filter(n=>n>=1&&n<=12).sort((a,b)=>a-b).join(',');
    }catch{}
    return '';
  }
  function writeRows(next){
    try{localStorage.setItem(key,JSON.stringify(next))}
    catch{return '当前浏览器无法保存，请复制文字后再试。'}
    notify();return '';
  }
  /** 更新单个知识点。每次重新取最新列表，避免从旧标签页写回整份旧进度。
   * 同一知识点的追问附在原问题后。保留旧解答，只有读者本人能标记已解决。 */
  function save(item,state,fields={}){
    if(!allowed(item.url))return '无法识别此学习地址。请先复制文字。';
    const rows=load(),old=rows.find(r=>r.url===item.url);
    if(old?.state==='ask'&&state&&state!=='resolved'&&state!=='ask')return '还有疑问，请先验证并标记解决。';
    const next=rows.filter(r=>r.url!==item.url);
    if(state){
      // 保留作答当时的周次，日后若用户已主动切换计划，就不再用旧的已学记录抢占新课。
      const record={url:item.url,title:item.title.slice(0,160),state,date:date(),weeks:completedWeeks(),
        question:fields.question??old?.question??'',answer:fields.answer??old?.answer??''};
      if(state==='ask'&&!record.question.trim())return '请写下具体的疑问。';
      if(old?.proof)record.proof=old.proof;
      // 只有明确追加的问题才计入追问。修正错字、填写解答、取消已解决均不增加次数。
      if(old?.followUps)record.followUps=old.followUps;
      if(fields.followUp&&old?.question&&record.question!==old.question)
        record.followUps=[...(record.followUps||[]),date()].slice(-100);
      next.unshift(record);
    }
    return writeRows(next);
  }
  /** 仅替换本知识点最近一份实践记录。撤回时还原原先的自评和问题，
   * 若之前只有这份实践，删除空条目，避免把撤回解读为读者点过「我看懂了」。 */
  function recordPractice(item,proof){
    if(!allowed(item.url))return '当前地址无法关联课程。';
    if(proof&&!validProof(proof))return '请写下做了什么，以及实际看到的结果。';
    const rows=load(),old=rows.find(r=>r.url===item.url);
    const next=rows.filter(r=>r.url!==item.url);
    if(proof){
      const base=old||{url:item.url,title:item.title.slice(0,160),state:'done',date:date(),
        weeks:completedWeeks(),question:'',answer:'',proofOnly:true};
      next.unshift({...base,proof});
    }else if(old&&!old.proofOnly){
      delete old.proof;
      return writeRows(rows);
    }
    return writeRows(next);
  }
  // 每个方向用不同的迁移练习，给出可观察的判断依据，不把浏览时长当成分数。
  function practiceHint(url){
    if(url.startsWith('/photography-learning-lab/'))return '固定机位拍两张，只改一处构图或参数。请另一人指出先看见哪里，和你的预期对照。';
    if(url.startsWith('/culinary-learning-lab/'))return '合上菜谱写出投料顺序。下厨时记录一道判断火候的信号和实际口感。';
    if(url.startsWith('/mcu-software-lab/'))return '不看示例，重写关键判断。换一组边界输入，记录预期与程序实际输出。';
    if(url.startsWith('/sensor-engineering-lab/'))return '为同一现象写出两个可能原因。只改一个条件，记录哪条观测能排除其中之一。';
    if(url.startsWith('/hardware-learning-lab/'))return '只替换一个元件。先估算读数的变化方向，再核对测量值，并注明测量点。';
    if(url.startsWith('/ai-fieldnotes/'))return '找一句关键判断。对照原文，指出它成立的条件和一项仍然缺少的证据。';
    if(url.startsWith(home))return '合上示例，写出输入和预期结果。自己做一遍，再换一个条件检查结论是否仍成立。';
    return '先手算一组输入对应的输出，再用实验对照。改一个参数，解释差异来自哪一步。';
  }
  /** 每日规划在疑问与主动重练之后调用。自评满三天、独立练习满七天才建议重试。
   * 读者切换学习周次后，旧记录仅出现在档案中。没有合适任务时交回原有计划。 */
  function nextPractice(){
    const weeks=completedWeeks();
    const due=load().filter(r=>['done','resolved'].includes(r.state)&&
      r.proof?.stage!=='field'&&(r.weeks||'')===weeks).map(r=>({
        row:r,age:Math.min(daysSince(r.date),daysSince(r.proof?.date||r.date))
      })).filter(({row,age})=>age<90&&age>=(row.proof?7:3)).sort((a,b)=>b.age-a.age)[0];
    if(!due)return null;
    const {url,title}=due.row;
    return {url,title,why:'隔了 '+due.age+' 天 · 再试一次',step:practiceHint(url)};
  }
  function target(url){
    if(separate){
      if(url.startsWith(publicPath))return './'+url.slice(publicPath.length);
      if(url.startsWith('/'))return 'https://riververse.github.io'+url;
    }
    return path===home&&url.startsWith(home+'#')?url.slice(home.length):url;
  }
  const get=url=>load().find(row=>row.url===url);
  /** 创建一条简洁反馈栏。课程页、今日任务和记录列表均通过同一入口编辑，表单默认收起。 */
  function bar(item,{list=false}={}){
    const box=el('div','','rv-study'),line=el('div','','rv-line');
    box.dataset.lesson=item.url;box.setAttribute('role','group');box.setAttribute('aria-label',item.title+' · 学习反馈');
    const done=el('button'),review=el('button','再练一次'),ask=el('button'),proof=el('button','','rv-proof'),more=el('a','每日规划 ↗');
    // 保持按钮本身及其文字不变，状态图标交给 CSS 绘制。键盘焦点和读屏名称都由按钮承载。
    done.className='rv-check';review.className='rv-retry';ask.className='rv-question';
    const edit=el('div','','rv-edit'),msg=el('span','','rv-msg');
    msg.setAttribute('role','status');
    more.href=target(home+'#today');line.append(done,review,ask,proof);
    if(!list&&path!==home)line.append(more);
    if(!list&&trailStops.has(item.url)){
      const back=el('a','五站排查 · 测速波动 ↗');
      back.href=target(home+'#speed-trail');line.append(back);
    }
    if(!list&&item.url.startsWith(home+'#week-'))box.append(el('small','本周自评 · 不影响整周勾选','rv-caption'));
    if(!list&&item.url.startsWith(home+'#exercise-'))box.append(el('small','这道题的反馈','rv-caption'));
    box.append(line,edit,msg);edit.hidden=true;
    const label=()=>{
      const curr=get(item.url),active=curr?.state;
      done.textContent=active==='ask'?'标记解决':active==='resolved'?'已解决':active==='done'?'已看懂':'我看懂了';
      review.hidden=active==='ask';
      review.setAttribute('aria-pressed',String(active==='review'));
      done.setAttribute('aria-pressed',String(['done','resolved'].includes(active)));
      const practicing=!edit.hidden&&edit.classList.contains('rv-proof-editor');
      ask.textContent=!edit.hidden&&!practicing?'收起':curr?.question?(curr.answer?'查看解答':'查看疑问'):'记疑问';
      ask.setAttribute('aria-expanded',String(!edit.hidden&&!practicing));
      ask.classList.toggle('rv-pending',active==='ask');
      proof.textContent=practicing?'收起':curr?.proof?(curr.proof.stage==='solo'?'独立完成':realLabel(item.url)):'记实践';
      proof.setAttribute('aria-expanded',String(practicing));
      proof.classList.toggle('rv-proven',!!curr?.proof);
    };
    function change(state,fields){
      if(!state&&!fields?.confirmed&&get(item.url)?.proof){
        msg.textContent='已有实践记录。若要清空，请在疑问栏中确认删除。';return;
      }
      const error=save(item,state,fields);
      if(!error){edit.hidden=true;label()}
      msg.textContent=error||(!state?'已清除':separate?'已保存在本浏览器的当前站点':'已保存到每日规划');
    }
    done.onclick=()=>{
      const row=get(item.url);
      if(row?.state==='done'||row?.state==='resolved')return change(row.question?'ask':null);
      change(row?.state==='ask'?'resolved':'done');
    };
    review.onclick=()=>change(get(item.url)?.state==='review'?null:'review');
    function open(){
      edit.classList.remove('rv-proof-editor');
      const curr=get(item.url);
      const q=el('textarea'),a=el('textarea'),qLabel=el('label','我卡在哪里？'),aLabel=el('label','解答与我的验证（选填）');
      q.value=curr?.question||'';a.value=curr?.answer||'';
      q.rows=2;q.maxLength=1600;a.rows=4;a.maxLength=6000;
      for(const f of [q,a]){f.autocomplete='off';f.spellcheck=false}
      q.placeholder='写下输入、预期和实际现象。可分行追加追问。';
      a.placeholder='可以粘贴 GPT 的解释，记下自己换条件后的结果。';
      const submit=el('button','保存疑问'),reset=el('button','删除本条记录'),actions=el('div','','rv-line');
      const hint=el('small','只存在当前浏览器，不会自动发给 GPT。');
      const extra=el('textarea'),append=el('button','追加追问'),follow=el('label','新的追问');
      extra.rows=2;extra.maxLength=600;extra.placeholder='换了哪些条件后，又卡在了哪里？';
      follow.hidden=true;follow.append(extra);append.hidden=!curr?.question;
      append.onclick=()=>{follow.hidden=!follow.hidden;append.textContent=follow.hidden?'追加追问':'取消追问';if(!follow.hidden)extra.focus()};
      qLabel.append(q);aLabel.append(a);aLabel.hidden=!curr?.question;
      reset.hidden=!curr;submit.textContent=curr?.question?'保存修改':'保存疑问';
      submit.onclick=()=>{
        const followUp=!follow.hidden&&extra.value.trim();
        if(!follow.hidden&&!followUp){msg.textContent='请填写追问，或先取消追问。';extra.focus();return}
        const question=q.value.trim()+(followUp?'\n追问 · '+followUp:'');
        if(question.length>1600){msg.textContent='合并后超过 1600 字，请精简后保存。';return}
        change(curr?.state==='resolved'&&curr.question===question?'resolved':'ask',{question,answer:a.value.trim(),followUp:!!followUp});
      };
      reset.onclick=()=>{if(reset.textContent==='确认删除')change(null,{confirmed:true});else{
        reset.textContent='确认删除';msg.textContent='将同时清除本条自评、疑问及实践记录。';
      }};
      actions.append(submit,append);
      // 只在读者点击后带入问题和追问，答案与实践记录不加入提问草稿。
      if(window.RiverAsk){
        const chat=el('button','问 GPT');chat.type='button';
        chat.onclick=()=>window.RiverAsk.open({title:item.title,section:'学习疑问',
          question:[q.value.trim(),follow.hidden?'':extra.value.trim()].filter(Boolean).join('\n')});
        actions.append(chat);
      }
      actions.append(reset);edit.replaceChildren(qLabel,follow,aLabel,hint,actions);
      edit.hidden=false;msg.textContent='';label();q.focus({preventScroll:true});
    }
    function openPractice(){
      const previous=get(item.url)?.proof;
      const level=el('select'),kind=el('label','我做到了哪一步？');
      level.append(new Option('独立完成 · 不看示例也能做','solo'),new Option(realLabel(item.url)+' · 在真实条件下复现','field'));
      level.value=previous?.stage||'solo';
      kind.append(level);
      const conditions=el('textarea'),result=el('textarea');
      conditions.placeholder='写下对象、条件和自己做的关键一步';
      result.placeholder='写下对照结果、实际差异和仍不确定的地方';
      conditions.value=previous?.conditions||'';result.value=previous?.result||'';
      for(const field of [conditions,result]){field.maxLength=600;field.rows=2;field.autocomplete='off';field.spellcheck=false}
      const context=el('label','在什么条件下做了什么？'),observation=el('label','预期与结果一致吗？');
      context.append(conditions);observation.append(result);
      const hint=el('small'),actions=el('div','','rv-line');
      level.onchange=()=>{hint.textContent=level.value==='field'?
        '请记录真实设备或实际任务中的观察。仅在网页上模拟时，选择「独立完成」。':practiceHint(item.url)};
      level.onchange();
      const submit=el('button','保存实践','rv-proof-save'),remove=el('button','撤回实践','rv-proof-remove');
      remove.hidden=!previous;
      function commit(data){
        const error=recordPractice(item,data);
        if(!error){edit.hidden=true;label();proof.focus({preventScroll:true})}
        msg.textContent=error||(data?'已记入本机能力档案。':'已撤回实践，原有自评和疑问保持不变。');
      }
      submit.onclick=()=>{
        for(const field of [conditions,result]){
          if(!field.value.trim()){msg.textContent='请补充条件和实际结果。';field.focus();return}
        }
        commit({stage:level.value,conditions:conditions.value.trim(),result:result.value.trim(),date:date()});
      };
      remove.onclick=()=>{if(remove.textContent==='确认撤回')commit(null);else remove.textContent='确认撤回'};
      actions.append(submit,remove);
      edit.classList.add('rv-proof-editor');
      edit.replaceChildren(kind,hint,context,observation,el('small','每个知识点只保留最近一份实践。仅存本机，不写入 GPT 摘要。'),actions);
      edit.hidden=false;msg.textContent='';label();level.focus({preventScroll:true});
    }
    ask.onclick=()=>{if(edit.hidden||edit.classList.contains('rv-proof-editor'))open();else{edit.hidden=true;label()}};
    proof.onclick=()=>{if(edit.hidden||!edit.classList.contains('rv-proof-editor'))openPractice();else{edit.hidden=true;label()}};
    box.refresh=label;box.openEditor=open;label();return box;
  }
  // 页面只给真实可访问的知识单元挂钩。复用章节容器时替换旧路由的控件，避免写错课时。
  function mount(parent,title,href,before=null){
    if(!parent||!title?.trim())return;
    const url=canonical(href),prev=$(':scope > .rv-study',parent);
    if(!allowed(url)||prev?.dataset.lesson===url)return;
    prev?.remove();
    parent.insertBefore(bar({url,title:title.trim()}),before);
  }
  function bind(){
    if(independent){
      for(const slot of all('[data-river-lesson]')){
        if(!slot.closest('[hidden]'))mount(slot,slot.dataset.riverLesson,slot.dataset.riverPath||location.href);
      }
      return;
    }
    const heading=(node,sel='h2,h1,h3')=>$(sel,node)?.textContent.trim();
    if(path===home){
      all('.weeks>li[id]').forEach(n=>{
        const task=$('.task>details',n);
        mount(task,n.dataset.studyTitle||heading(n),'#'+n.id,$('.week-reflection',task));
      });
      all('[data-study-title]:not(.weeks>li)').forEach(n=>mount(n,n.dataset.studyTitle,'#'+n.id));
      all('.plan-chapter:not(#weeks)').forEach(ch=>{
        // 每节原有小标题下方的示例和表格归属同一知识点，保持原锚点兼容。
        const headings=all(':scope>h2,:scope>h3',ch);
        headings.forEach((h,i)=>{
          if(ch.id==='python'&&!i)return;
          if(i&&!h.id)h.id=ch.id+'-part-'+i;
          if(h.dataset.boundStudy||!h.nextElementSibling)return;
          const holder=el('div','','rv-slot');
          ch.insertBefore(holder,headings[i+1]||null);
          mount(holder,h.textContent,'#'+(h.id||ch.id));
          h.dataset.boundStudy='1';
        });
      });
      mount($('#biss-lab'),'BiSS-C 通信闭环实验','#biss-lab');
    }else if(path===home+'note.html'){
      const base=location.hash.split('/').slice(0,2).join('/');
      all('.concepts details[id]').forEach((n,i)=>mount($(':scope>div',n),heading(n,'h3'),base+'/'+i));
    }else if(route==='industry.html'||route==='ic-tw39.html'){
      mount($('article:not([hidden])'),$('article h1')?.textContent,location.href);
    }else if(path.includes('/ai-fieldnotes/')&&route==='index.html'){
      const paper=$('.article-paper'),next=$('.reading-links');
      if(paper&&location.hash.startsWith('#post/'))mount(paper,$('#article-title')?.textContent,location.href,next?.parentNode===paper?next:null);
    }else if(path.includes('/hardware-learning-lab/')){
      const lab=$('#labs:not([hidden])'),url=(location.hash||'#chain').replace(/\/(test|practice|principle)$/,'');
      const owner=lab||$('#book');
      mount(owner,$(lab?'#question':'#chapterTitle')?.textContent,url,lab?null:$('#turnPage')?.parentElement||null);
    }else if(path.includes('/encoder/')){
      all('main section[id]').forEach(n=>mount(n,heading(n),'#'+n.id));
    }else if(path==='/sensor-engineering-lab/'){
      if(/^#(case\/|lesson\/|scope\/|timing)/.test(location.hash)){
        const root=$('#main');
        const native=$('.lesson-complete',root);
        mount(native?.parentElement||$('article',root)||root,heading(root,'h1')||document.title.split(' · ')[0],location.href,native);
        // 原课的勾选保留历史语义，学过只记录阅读。允许读者同时标记仍有疑问。
        if(native){
          const first=$('#complete',native);
          const caption=$('p',native);
          if(first&&caption){
            caption.textContent='这里记录已经读过。上方的自评和疑问会影响每日规划。';
            native.previousElementSibling?.classList.add('rv-lesson');
          }
        }
      }
    }else if(route==='index.html'||route==='knowledge.html'){
      if(/^#lesson-\d/.test(location.hash))mount($('.course-reader'),$('.lesson-title')?.textContent,location.hash);
      mount($('#encoder-speed'),$('#es-title')?.textContent,'#encoder-speed');
      const unit=$('.topic-panel:not([hidden])');
      if(unit)mount(unit,document.title.split(' · ')[0],location.href);
      const wave=$('.wave-background');
      mount(wave,'信号的分解与合成','#wave-lab');
    }else{
      const parts=all('article.case-study[id],article.radar-case[id],section.nl-plan[id],main>section.lab[id],main>section.hw-section[id],main>section[role=tabpanel][id],main.reading-main section[id]:not([id$="sources"]),main>article[id]');
      if(parts.length)parts.forEach(n=>mount(n,heading(n),'#'+n.id));
      else mount($('main'),$('main h1')?.textContent||document.title.split(' · ')[0],path+location.search);
    }
  }
  /** 选一题与近期记录相关的迁移练习。交卷后呈现推理与回看入口，
   * 只用于即时核对，浏览器不据此更改自评、实践或课程勾选。 */
  function quickCheck(rows){
    const checks=[
      ['/mcu-software-lab/#arena','A 占 4 KiB，B 占 3 KiB，C 占 2 KiB。如果第 4 步三块都要保留，至少需要多少空间？',
        ['7 KiB','9 KiB'],1,'同时存活的三份数据不能共用地址。不计对齐开销，下限是 4 + 3 + 2 = 9 KiB。'],
      ['/signal-learning-lab/knowledge.html?topic=spectrum','采样率 1 024 Hz，记录 256 个点。原始频谱的频点间隔是多少？',
        ['4 Hz','0.25 Hz'],0,'按采样率除以点数得到 4 Hz。只做补零会加密频点，原始观测时长没有改变。'],
      ['/sensor-engineering-lab/encoder/#vernier','两条码道每圈分别产生 4 个和 3 个电周期。机械轴转一圈，相位差累计变化多少？',
        ['7 圈','1 圈'],1,'两路沿同一方向累加。相减后每机械圈相差 4 − 3 = 1 个电周期。'],
      ['/hardware-learning-lab/#chain','一阶 RC 低通保持电阻不变，电容加倍。截止频率如何变化？',
        ['变为原来的一半','变为原来的两倍'],0,'截止频率等于 1 / (2πRC)。电容加倍，时间常数加倍，截止频率减半。'],
      ['/ai-fieldnotes/#post/mcu-log-replay-bench','串口日志里少了三行，哪条结论有足够依据？',
        ['传感器漏采三次','需要检查采样与日志两侧的计数'],1,'采样成功后日志也可能被丢弃。比较采样序号与发送队列丢弃计数，才能区分这两种情形。'],
      ['/photography-learning-lab/#practice/aperture','光圈由 f/4 收到 f/5.6，感光度不变。要保持原来亮度，1/250 秒应改成多少？',
        ['1/125 秒','1/500 秒'],0,'进光量约减半，曝光时间需要加倍。留意运动物体的拖影也可能变长。'],
      ['/culinary-learning-lab/#lamb','小锅一次下三人份羊肉后锅底积水。下次用相同的锅，先改哪项做对照？',
        ['再多加一勺料汁','分批下锅'],1,'单批肉量减少，锅温下降幅度会小一些。用同样厚度的肉片，对比下锅后锅底积水的程度。']
    ];
    const first=rows.map(r=>checks.findIndex(([url])=>url.split('/')[1]===r.url.split('/')[1])).find(i=>i>=0);
    let index=first??0;
    const area=el('div','','rv-quiz'),task=el('p'),options=el('div'),result=el('p'),next=el('button','换一题 ↻'),back=el('a','回看实验 ↗');
    result.setAttribute('role','status');
    function show(){
      const [url,title,choices,correct,reason]=checks[index];
      task.textContent=title;result.textContent='';back.href=target(url);back.hidden=true;
      const buttons=choices.map((choice,i)=>{
        const b=el('button',choice);
        b.onclick=()=>{
          for(const other of buttons)other.setAttribute('aria-pressed',String(other===b));
          result.textContent=(i===correct?'判断正确。':'再想想。')+reason;
          back.hidden=false;
        };
        return b;
      });
      options.replaceChildren(...buttons);
    }
    next.onclick=()=>{index=(index+1)%checks.length;show()};
    const top=el('div');top.append(el('strong','换个条件，自测一次'),next);
    area.append(top,task,options,result,back,el('small','答题只用于核对思路，不改变你的学习记录。'));
    show();return area;
  }
  /** 档案按知识点归集最近一次自评和实践。问题与证据可以同时存在，
   * 所以筛选项彼此独立，不用相加，也不折算为虚假的总分。 */
  function mountProfile(){
    const panel=$('#td-profile'),root=$('#td-profile-body');
    if(!panel||!root)return;
    let selected='all',period='recent';
    function render(){
      if(!panel.open)return;
      const rows=load();
      const stamp=r=>r.proof&&r.proof.date>r.date?r.proof.date:r.date;
      const recentRows=rows.filter(r=>recent(stamp(r)));
      const source=(period==='recent'?recentRows:rows).sort((a,b)=>stamp(b).localeCompare(stamp(a)));
      const seen=r=>['done','resolved'].includes(r.state)&&!r.proof;
      const repeat=r=>(r.followUps||[]).filter(d=>period!=='recent'||recent(d)).length;
      const groups=[
        ['all','全部',()=>true],['seen','待独立练习',seen],['solo','独立完成',r=>r.proof?.stage==='solo'],
        ['field','实机与实作',r=>r.proof?.stage==='field'],['ask','待解决',r=>r.state==='ask'],['again','有追问',r=>repeat(r)>0]
      ];
      const head=el('div','','rv-period'),when=el('select');
      when.setAttribute('aria-label','档案时间范围');when.append(new Option('近 90 天','recent'),new Option('全部时间','all'));
      when.value=period;when.onchange=()=>{period=when.value;selected='all';render();$('.rv-period select',root).focus({preventScroll:true})};
      head.append(el('strong','我的实践记录'),when);
      const intro=el('p','每个知识点保留最新自评与一份实践。可以做过实验，也仍有疑问。','rv-privacy');
      const records=el('div','','rv-records'),tabs=el('div','','rv-filters'),items=el('div','','rv-items');
      const buttons=[];
      function list(){
        const filter=groups.find(g=>g[0]===selected)[2];
        for(const b of buttons)b.setAttribute('aria-pressed',String(b.value===selected));
        items.replaceChildren();
        if(!source.length){
          items.append(el('p',rows.length?'这段时间没有更新。切换到「全部时间」可以查看较早的记录。':
            '在课程下点「我看懂了」，这里会列出待独立练习的内容。做过一次后，点「记实践」写下条件和结果。'));
          return;
        }
        for(const row of source.filter(filter)){
          const item=el('details','','rv-record'),title=el('summary'),name=el('span',row.title),body=el('div');
          const status=[row.proof?(row.proof.stage==='solo'?'独立完成':realLabel(row.url)):states[row.state]];
          if(row.proof&&['ask','review'].includes(row.state))status.push(states[row.state]);
          if(repeat(row))status.push('追问 '+repeat(row)+' 次');
          title.append(name,el('small',status.join(' · ')));
          const course=el('a','回到知识点 ↗');course.href=target(row.url);
          body.append(el('small',stamp(row)+' 更新'),course);
          if(row.question)body.append(el('p','疑问　'+row.question));
          if(row.answer)body.append(el('p','解答　'+row.answer));
          if(row.proof)body.append(el('p',row.proof.date+' 实践　'+row.proof.conditions),el('p','结果　'+row.proof.result));
          const step=repeat(row)&&row.state==='ask'?'把原问题与追问并排比较。只改动上一次不确定的条件，记下结论在哪一步开始不同。':practiceHint(row.url);
          body.append(el('p','下次试试　'+step,'rv-practice-tip'),bar(row,{list:true}));
          item.append(title,body);items.append(item);
        }
      }
      for(const [id,label,test] of groups){
        const count=source.filter(test).length;
        if(!count&&id===selected)selected='all';
        const btn=el('button',label+' '+count);
        btn.disabled=!count;btn.value=id;btn.onclick=()=>{selected=id;list()};
        buttons.push(btn);tabs.append(btn);
      }
      list();tabs.hidden=!source.length;
      records.append(head,intro,tabs,items,el('small','只保存在本机当前浏览器。实践由你自己记录，网页无法核验实物。'));
      root.replaceChildren(records,quickCheck(source));
    }
    panel.addEventListener('toggle',render);
    function openProfile(){
      if(location.hash!=='#td-profile')return;
      panel.open=true;
      requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}));
    }
    addEventListener('hashchange',openProfile);openProfile();
    document.addEventListener('river-study-change',render);
    render();
  }
  window.RiverStudy={load,date,canonical,save,get,bar,el,target,states,home,nextPractice};
  mountProfile();
  document.addEventListener('river-study-change',()=>all('.rv-study').forEach(n=>n.refresh?.()));
  addEventListener('storage',e=>{if(!e.key||e.key===key||e.key==='river.mcu-plan.completed.v1')notify()});
  addEventListener('pageshow',e=>{if(e.persisted)notify()});
  let scheduled=false;
  function schedule(){
    if(scheduled)return;
    scheduled=true;requestAnimationFrame(()=>{scheduled=false;bind()});
  }
  // 只观察单页路由的换页容器，不监听波形重绘与逐帧数值更新。
  const watch=path.includes('ai-fieldnotes')?$('#article-view'):path.includes('hardware-learning')?$('#chapterTag'):
    path==='/sensor-engineering-lab/'||route==='note.html'?$('#main'):null;
  if(watch)new MutationObserver(schedule).observe(watch,{childList:true});
  // 只处理课程挂载点进入文档和路由切换。动画、时间读数与图形更新不触发重绑。
  if(independent)new MutationObserver(records=>{
    if(records.some(r=>r.type==='attributes'||[...r.addedNodes].some(el=>
      el.nodeType===1&&(el.hasAttribute('data-river-lesson')||el.querySelector('[data-river-lesson]')))))schedule();
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-river-lesson','data-river-path']});
  document.addEventListener('learning-topic-change',schedule);
  document.addEventListener('river-industry-loaded',schedule);
  if(path==='/sensor-engineering-lab/')document.addEventListener('click',e=>{
    if(e.target.closest('.scope-topic [data-scope]'))schedule();
  });
  addEventListener('hashchange',schedule);
  document.addEventListener('DOMContentLoaded',schedule);
  bind();
})();
