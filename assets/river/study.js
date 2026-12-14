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
  const states={review:'再练一次',ask:'有疑问',done:'已学会',resolved:'已解决'};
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
        ['title','question','answer','date'].every(k=>typeof t[k]==='string'));
    }catch{return []}
  }
  const notify=()=>document.dispatchEvent(new Event('river-study-change'));
  /** 更新单个知识点。每次重新取最新列表，避免从旧标签页写回整份旧进度。
   * 同一知识点的追问附在原问题后。保留旧解答，只有读者本人能标记已解决。 */
  function save(item,state,fields={}){
    if(!allowed(item.url))return '无法识别此学习地址。请先复制文字。';
    const rows=load(),old=rows.find(r=>r.url===item.url);
    if(old?.state==='ask'&&state&&state!=='resolved'&&state!=='ask')return '还有疑问，请先验证并标记解决。';
    const next=rows.filter(r=>r.url!==item.url);
    if(state){
      // 保留作答当时的周次，日后若用户已主动切换计划，就不再用旧的已学记录抢占新课。
      let weeks='';
      try{
        const list=JSON.parse(localStorage.getItem('river.mcu-plan.completed.v1')||'[]');
        if(Array.isArray(list))weeks=list.map(Number).filter(n=>n>=1&&n<=12).sort((a,b)=>a-b).join(',');
      }catch{}
      const record={url:item.url,title:item.title.slice(0,160),state,date:date(),weeks,
        question:fields.question??old?.question??'',answer:fields.answer??old?.answer??''};
      if(state==='ask'&&!record.question.trim())return '请写下具体的疑问。';
      next.unshift(record);
    }
    try{localStorage.setItem(key,JSON.stringify(next))}
    catch{return '当前浏览器无法保存，请复制文字后再试。'}
    notify();return '';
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
    const done=el('button'),review=el('button','再练一次'),ask=el('button'),more=el('a','每日规划 ↗');
    // 保持按钮本身及其文字不变，状态图标交给 CSS 绘制。键盘焦点和读屏名称都由按钮承载。
    done.className='rv-check';review.className='rv-retry';ask.className='rv-question';
    const edit=el('div','','rv-edit'),msg=el('span','','rv-msg');
    msg.setAttribute('role','status');
    more.href=target(home+'#today');line.append(done,review,ask);
    if(!list&&path!==home)line.append(more);
    if(!list&&item.url.startsWith(home+'#week-'))box.append(el('small','本周自评 · 不影响整周勾选','rv-caption'));
    if(!list&&item.url.startsWith(home+'#exercise-'))box.append(el('small','这道题的反馈','rv-caption'));
    box.append(line,edit,msg);edit.hidden=true;
    const label=()=>{
      const curr=get(item.url),active=curr?.state;
      done.textContent=active==='ask'?'标记解决':active==='resolved'?'已解决':active==='done'?'已学会':'我懂了';
      review.hidden=active==='ask';
      review.setAttribute('aria-pressed',String(active==='review'));
      done.setAttribute('aria-pressed',String(['done','resolved'].includes(active)));
      ask.textContent=edit.hidden?(curr?.question?(curr.answer?'查看解答':'查看疑问'):'记疑问'):'收起';
      ask.setAttribute('aria-expanded',String(!edit.hidden));
      ask.classList.toggle('rv-pending',active==='ask');
    };
    function change(state,fields){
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
      const curr=get(item.url);
      const q=el('textarea'),a=el('textarea'),qLabel=el('label','我卡在哪里？'),aLabel=el('label','解答与我的验证（选填）');
      q.value=curr?.question||'';a.value=curr?.answer||'';
      q.rows=2;q.maxLength=1600;a.rows=4;a.maxLength=6000;
      for(const f of [q,a]){f.autocomplete='off';f.spellcheck=false}
      q.placeholder='写下输入、预期和实际现象。可分行追加追问。';
      a.placeholder='可以粘贴 GPT 的解释，记下自己换条件后的结果。';
      const submit=el('button','保存疑问'),reset=el('button','删除本条记录'),actions=el('div','','rv-line');
      const hint=el('small','只存在当前浏览器，不会自动发给 GPT。');
      qLabel.append(q);aLabel.append(a);aLabel.hidden=!curr?.question;
      reset.hidden=!curr;submit.textContent=curr?.question?'保存修改':'保存疑问';
      submit.onclick=()=>change(curr?.state==='resolved'&&curr.question===q.value.trim()?'resolved':'ask',{question:q.value.trim(),answer:a.value.trim()});
      reset.onclick=()=>{if(reset.textContent==='确认删除')change(null);else reset.textContent='确认删除'};
      actions.append(submit,reset);edit.replaceChildren(qLabel,aLabel,hint,actions);
      edit.hidden=false;msg.textContent='';label();q.focus({preventScroll:true});
    }
    ask.onclick=()=>{if(edit.hidden)open();else{edit.hidden=true;label()}};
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
  window.RiverStudy={load,date,canonical,save,get,bar,el,target,states,home};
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
