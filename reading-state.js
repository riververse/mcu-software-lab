/* 两个独立站点共用的本机书签。只保存逻辑编号和小节，不写学习证据、问题、网址或同步队列。 */
(()=>{
  'use strict';
  const key='river.reading.v1';
  const valid=id=>typeof id==='string'&&/^[a-z][a-z0-9-]{0,79}$/.test(id);
  const software=id=>valid(id)&&window.RiverReadingIndex?.get(id);
  const find=id=>valid(id)&&(software(id)||window.RiverLessonReading?.get(id));
  const dict=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const today=()=>{
    const d=new Date();
    return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
  };
  // 每次写入先合并其他标签页的最新结果。无法判断版本或文件损坏时只用内存，保留原始内容。
  let memory={v:1,marks:{},history:[]},locked=false;
  function read(){
    if(!locked)try{
      const raw=localStorage.getItem(key);
      if(raw==null)return {v:1,marks:{},history:[]};
      const data=JSON.parse(raw);
      if(data?.v===1&&dict(data.marks)&&Array.isArray(data.history)&&data.history.every(valid)&&
        (data.current==null||valid(data.current))&&(data.software==null||valid(data.software))&&
        Object.entries(data.marks).every(([id,v])=>valid(id)&&dict(v)&&
          ['reading','read','skipped'].includes(v.status)&&(!v.section||valid(v.section)))){
        memory=data;
      }else locked=true;
    }catch{locked=true}
    return memory;
  }
  function write(s,notify=true){
    memory=s;
    if(!locked)try{localStorage.setItem(key,JSON.stringify(s))}catch{locked=true}
    if(notify)document.dispatchEvent(new Event('river-reading-change'));
  }
  // 章节断点与阅读结论分开。再次浏览已读文章只更新断点，不能撤销读完记录。
  function mark(article,kind,section){
    if(!article||!valid(article.id))return;
    const s=read(),id=article.id,prev=s.marks[id]||{};
    if(kind==='position'&&(!prev.status||prev.section===section||!valid(section)))return;
    const status=kind==='open'?(prev.status==='read'?'read':'reading'):kind==='position'?prev.status:kind;
    const row={...prev,status,version:article.version||1};
    if(kind==='position')row.section=section;
    else row.touched=Date.now();
    if(kind==='open'&&software(id))s.software=id;
    if(status==='read'&&kind==='read'){
      row.finished=today();
      if(s.current===id){s.closed=row.finished;s.pin=false}
    }
    s.marks[id]=row;
    write(s,kind!=='position');
  }
  // 主动换题才置顶。被换走的条目进入回看栈，不用勾选课程也能找回。
  function select(s,id,reason){
    if(!find(id))return;
    if(s.current!==id&&valid(s.current))s.history=[s.current,...s.history.filter(x=>x!==s.current)].slice(0,20);
    s.current=id;s.reason=reason;s.pin=reason==='chosen';s.closed='';
    if(s.pin&&software(id))s.software=id;
    // 从回看栈找回跳过的推荐时，只撤销跳过，打开文章才记为在读。
    if(s.pin&&s.marks[id]?.status==='skipped'){
      if(s.marks[id].section)s.marks[id].status='reading';
      else delete s.marks[id];
    }
    write(s,false);
  }
  function choose(id){
    if(!find(id))return;
    select(read(),id,'chosen');
    document.dispatchEvent(new Event('river-reading-change'));
  }
  // 只接受明确的单课/方法反馈。组合题、行业资料、其他站点不会被拆成个人能力。
  function feedbackId(url){
    if(typeof url!=='string')return '';
    const match=url.match(/^\/signal-learning-lab\/start\/#(course-(?:[1-9]|1[0-2])-[1-6])$/);
    if(match)return match[1];
    const hit=url.match(/^\/mcu-software-lab\/(#(?:way-\d+|cs-priority|read-[a-z0-9-]+))$/);
    if(!hit)return '';
    return window.RiverReadingIndex?.resolve(hit[1])?.id||'';
  }
  /** 只由总首页决定当天选读。软件站始终只读 current。用户关注、在读、再练和先修优先于未读主线。 */
  function recommend(){
    const s=read(),day=today(),all=window.RiverLessonReading?.items||[],old=find(s.current);
    const record=id=>s.marks[id]||{};
    const free=id=>find(id)&&!['read','skipped'].includes(record(id).status);
    const a=window.RiverAdaptive?.recommend(),course=a?.lessonId?'course-'+a.lessonId:'';
    const snap=window.RiverAdaptive?.read?.()||{};
    const held=id=>id?.startsWith('course-')&&(snap.deferred?.[id.slice(7)]===day||!!snap.skips?.[id.slice(7)]);
    const feedback=window.RiverStudy?.load()||[];
    function request(state){
      for(const r of feedback){
        if(r.state!==state)continue;
        const id=feedbackId(r.url);
        if(!find(id)||record(id).status==='skipped')continue;
        if(id.startsWith('course-')&&(!a?.blocking||id!==course))continue;
        if(record(id).finished&&record(id).finished>=r.date)continue;
        return id;
      }
    }
    const ask=request('ask'),review=request('review');
    let id,reason;
    if(old&&s.closed===day)return {article:old,closed:true};
    if(old&&s.pin&&!held(s.current)&&record(s.current).status!=='read'){id=s.current;reason='chosen'}
    else if(a?.focused&&free(course)){id=course;reason='focus'}
    else if(ask){id=ask;reason='ask'}
    else if(old&&!held(s.current)&&record(s.current).status==='reading'){id=s.current;reason='resume'}
    else if(review){id=review;reason='review'}
    else if(old&&!held(s.current)&&free(s.current)&&!['ask','review'].includes(s.reason)){id=s.current;reason=s.reason}
    else{
      // 手动查资料不成为新日课。被疑问或新选题暂时打断的阅读优先回到原断点。
      const back=s.history.find(x=>!held(x)&&free(x)&&record(x).status==='reading');
      const next=software(s.current)?.next;
      const start=Math.max(0,all.findIndex(x=>x.id===course));
      const upcoming=all.slice(start).concat(all.slice(0,start));
      const checked=new Set(window.RiverPath?.done?.()||[]);
      const pending=x=>!held(x.id)&&free(x.id)&&!checked.has(x.id.slice(7));
      id=back||(free(next)&&next)||(a?.action!=='transfer'&&free(course)&&course)||
        upcoming.find(pending)?.id||window.RiverReadingIndex?.items.find(x=>free(x.id))?.id;
      reason=back?'resume':a?.returnTo&&id===course?'prerequisite':'route';
    }
    if(!id)return {article:old||all[0]||software('async'),closed:true};
    if(id!==s.current||reason!==s.reason||s.closed)select(s,id,reason);
    return {article:find(id),reason};
  }
  function skip(){
    const s=read(),art=find(s.current);
    if(!art)return;
    if(s.marks[art.id]?.status!=='read')s.marks[art.id]={...s.marks[art.id],version:art.version||1,status:'skipped',touched:Date.now()};
    s.pin=false;s.closed='';write(s);
  }
  // 在源码目录和发布副本中都可双击阅读。跨文件存储能力取决于浏览器，不能以此暗示已同步。
  function address(isHome,hash){
    const inHome=!!document.getElementById('today');
    const tail=/^#[\w/-]*$/.test(hash)?hash:'';
    if(inHome===isHome)return tail||'#';
    if(location.protocol!=='file:')return (isHome?'/signal-learning-lab/start/':'/mcu-software-lab/')+tail;
    if(isHome)return '../首页/index.html'+tail;
    return (location.pathname.includes('/signal-learning-lab/start/')?'../../':'../')+'mcu-software-lab/index.html'+tail;
  }
  window.RiverReading=Object.freeze({
    record:id=>valid(id)?{...read().marks[id]}:{}, local:()=>{read();return !locked},
    current:()=>read().current||'',software:()=>software(read().software)?.id||'',
    isDaily:id=>read().current===id, history:()=>read().history.filter(x=>find(x)),
    recent:()=>Object.entries(read().marks).filter(([id])=>find(id)).sort((a,b)=>b[1].touched-a[1].touched).map(([id])=>id),
    open:article=>mark(article,'open'),save:(article,section)=>mark(article,'position',section),
    finish:article=>mark(article,'read'),choose,skip,recommend,
    homeHref:hash=>address(true,hash),softwareHref:hash=>address(false,hash)
  });
  addEventListener('storage',e=>{if(e.key===key)document.dispatchEvent(new Event('river-reading-change'))});
})();
