/* 站内追问。解答来自课程预设或当前实验计算，不请求模型。
 * 原对话地址与信号实验室共用一个本机设置。草稿只留在本页内存中。 */
(()=>{
  'use strict';
  if(window.RiverAsk)return;
  const key='river.question.chat-url.v1';
  const modes={
    why:'先直接回答问题。沿用这些条件，逐步说明原理、单位和判断边界。条件不足时说清还缺哪项。',
    check:'逐步核对我的推理。指出第一处会改变结论的假设，给出边界反例和修正方法。',
    test:'设计一个最小对照实验。列出固定量、唯一改变量、预期与验收条件，区分模拟和实测。'
  };
  // 旧入口没有传入可计算的讲解时，只匹配已有确定含义的课题。未匹配则直接提问。
  const notes=[
    [/帧龄|数据年龄|位置更新周期|角度误差/,'周期短，位置就一定新吗？',
      '更新周期是两次更新的间隔。帧龄要从同一帧的采样时刻算到主站真正使用。例子里，10 m/s 就是每微秒走 10 μm。若帧龄为 100 μs，运动滞后就是 1 mm。若只知道更新周期为 100 μs，还得再量解算、传输和主站等待的时间。'],
    [/采样混叠|双采样率/,'为什么改采样率能帮我判断原频率？',
      '用 1024 Hz 采样，80 Hz 和 944 Hz 都可能在单边谱中出现 80 Hz 的峰。换到 1200 Hz，前者仍是 80 Hz，后者变为 256 Hz。保持信号源稳定，再看峰有没有移动。'],
    [/采样间隔|日志缺口|np\.diff/,'差分全正常，还可能漏记录吗？',
      '会。把时间戳 [0, 250, 500] 的末行删掉，剩下两项的差仍是 250。差分只能检查相邻的已有记录，首尾缺失要与独立的发送清单或采集区间核对。'],
    [/桥接模式|依赖注入/,'怎么确认业务和平台真的能分开改？',
      '用同一份业务代码先接回放输入，再接真实采集。保持输入、错误约定和有效期不变。如果业务层仍然要判断芯片型号，平台差异就还没有收在接口后面。'],
    [/缓冲区归属|异步读取/,'接口返回成功，为什么还不能读结果？',
      '先辨别成功指的是请求被接受，还是数据已发布。异步提交成功后，生产者可能仍在写缓冲区。检查完成事件能否对应同一请求，以及发布前是否已经校验。']
  ];
  // 只接受原对话。禁止共享快照、冒充主机、参数、片段、转义和重定向。
  function valid(value){
    const s=String(value||'').trim();
    return /^https:\/\/chatgpt\.com\/c\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\/?$/i.test(s)
      && s.includes('/c/') ? s.replace(/\/$/,'') : '';
  }
  // 对复制副本做最小化处理。保留算式和测试数值，原输入留在输入框供核对。
  // 匹配常见凭据、地址、手机号和个人目录；不能判断所有业务信息是否保密。
  function redact(raw){
    return String(raw||'').replace(/\b(?:Authorization\s*:\s*)?Bearer\s+[a-z0-9_\-./+=]+/gi,'[凭据已隐藏]')
      .replace(/(?:\b(?:api[_-]?key|access[_-]?token|password|passwd|secret|token)\b|密钥|密码)["']?\s*[:=：]\s*(?:["'][^"'\n]+["']|[^\s,;，；]+)/gi,'[凭据已隐藏]')
      .replace(/\b(?:sk-|gh[pousr]_|github_pat_)[a-z0-9_-]{12,}\b/gi,'[凭据已隐藏]')
      .replace(/\bhttps?:\/\/[^\s，。！？；）]+/gi,'[网址已隐藏]')
      .replace(/(?:\b[a-z]:[\\/]|\/(?:Users|home)\/)[^\s，。！？；）]+/gi,'[本机路径已隐藏]')
      .replace(/\b(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/g,'[内网地址已隐藏]')
      .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[邮箱已隐藏]')
      .replace(/\b1[3-9]\d{9}\b/g,'[手机已隐藏]');
  }
  /** 只使用调用方提供的题目。未选答案时也必须主动点开才会揭示解法。 */
  function collect(subject,hints,quiz){
    const rows=[];
    const add=(q,a)=>{
      if(typeof q!=='string'||typeof a!=='string'||!q.trim()||!a.trim())return;
      if(!rows.some(r=>r.question===q))rows.push({question:redact(q),answer:redact(a)});
    };
    if(Array.isArray(hints))for(const h of hints.slice(0,3))if(h)add(h.question,h.answer);
    if(!rows.length){
      const n=notes.find(r=>r[0].test(subject));if(n)add(n[1],n[2]);
    }
    if(quiz&&Array.isArray(quiz.feedback)&&Array.isArray(quiz.choices)&&quiz.feedback[quiz.correct]){
      const i=quiz.selected,prior=Number.isInteger(i)&&i!==quiz.correct&&quiz.feedback[i];
      const answer=[quiz.prompt,prior?'先看你的选择。'+prior:'','判断依据是“'+quiz.choices[quiz.correct]+'”。'+quiz.feedback[quiz.correct]].filter(Boolean).join('\n');
      add(prior?'我选的答案差在哪一步？':'这道自测题怎么判断？',answer);
    }
    return rows;
  }
  let dialog,show;
  function setup(){
    dialog=document.createElement('dialog');
    dialog.id='river-ask';
    dialog.setAttribute('aria-labelledby','ra-title');
    dialog.setAttribute('aria-modal','true');
    // 固定模板中不插入课程或用户输入。运行时只用 textContent 和 value 填充。
    dialog.innerHTML=[
      '<header class="ra-head"><h2 id="ra-title" tabindex="-1" autofocus>随课问答</h2>',
      '<button type="button" class="ra-close" aria-label="关闭追问">×</button></header>',
      '<div class="ra-main">',
      '<div class="ra-subject"></div><blockquote class="ra-excerpt"></blockquote>',
      '<section class="ra-instant" aria-label="课内解答"><div class="ra-note">课内解答</div><div class="ra-hints"></div></section>',
      '<label class="ra-label" for="ra-question">想问 GPT 什么？</label>',
      '<textarea id="ra-question" rows="2" maxlength="4000" autocomplete="off" spellcheck="false" placeholder="写下你的判断，或哪一步没想通…"></textarea>',
      '<div class="ra-tools"><label class="ra-topic"><input type="checkbox" id="ra-include"><span>带上当前条件</span></label>',
      '<button class="ra-inspect" type="button" aria-controls="ra-preview" aria-expanded="false">预览问题</button></div>',
      '<div class="ra-preview" id="ra-preview" hidden><textarea class="ra-output" aria-label="完整问题" readonly rows="5"></textarea></div>',
      '<div class="ra-warning" role="status"></div>',
      '<details class="ra-settings"><summary>对话与回答方式</summary>',
      '<div class="ra-modes" role="group" aria-label="回答方式">',
      '<button type="button" data-mode="why">讲清原理</button><button type="button" data-mode="check">检查推理</button><button type="button" data-mode="test">设计实验</button></div>',
      '<label class="ra-desc" for="ra-url">指定已有对话（选填）。在 ChatGPT 网页打开原对话，复制地址栏网址。分享链接无法续聊。</label>',
      '<input type="url" id="ra-url" placeholder="https://chatgpt.com/c/…" autocomplete="off" spellcheck="false" autocapitalize="off">',
      '<div class="ra-links"><button type="button" class="ra-save">保存在本机</button><button type="button" class="ra-clear">移除地址</button></div>',
      '<div class="ra-config" role="status"></div></details></div>',
      '<footer class="ra-bottom"><div class="ra-actions"><a class="ra-route" rel="noopener noreferrer">复制并打开 GPT ↗</a><button type="button" class="ra-copy">只复制</button></div>',
      '<div class="ra-notice"><span class="ra-status" role="status"></span><a class="ra-open" rel="noopener noreferrer" hidden>仅打开 ↗</a></div></footer>'
    ].join('');
    document.body.append(dialog);
    const $=q=>dialog.querySelector(q), question=$('#ra-question'),include=$('#ra-include');
    const output=$('.ra-output'),preview=$('.ra-preview'),settings=$('.ra-settings');
    const input=$('#ra-url'),route=$('.ra-route'),only=$('.ra-open'),status=$('.ra-status'),config=$('.ra-config');
    const main=$('.ra-main'),list=$('.ra-hints'),instant=$('.ra-instant'),inspect=$('.ra-inspect');
    const webview=/RiverReader\//.test(navigator.userAgent);
    route.target=only.target=webview?'_self':'_blank';
    let subject='',mode='why',context='',excerpt='',destination='',ephemeral=false,epoch=0;
    let hint=null,opener,activeKey='',seed='',provided='',mounted=false;
    const drafts=new Map();
    const defaultStatus='请核对隐私，打开后粘贴并发送。';
    // 部分手机弹出键盘时只缩小可见视窗，布局高度保持不变。
    // 同步弹窗的实际可用高度，再只滚动正文区，保证输入框不藏在页脚下。
    let fitting=0;
    function fitField(){
      if(!dialog.open||fitting)return;
      fitting=requestAnimationFrame(()=>{
        fitting=0;
        if(!dialog.open)return;
        const field=document.activeElement,v=window.visualViewport;
        if(v&&v.scale===1&&v.height<innerHeight-70){
          dialog.style.top=v.offsetTop+'px';
          dialog.style.bottom=Math.max(0,innerHeight-v.offsetTop-v.height)+'px';
          dialog.style.maxHeight=v.height+'px';
        }else{
          dialog.style.top=dialog.style.bottom=dialog.style.maxHeight='';
        }
        if(field!==question&&field!==input)return;
        const t=field.getBoundingClientRect(),m=main.getBoundingClientRect();
        if(t.top<m.top+5||t.bottom>m.bottom-5)main.scrollTop+=t.top-m.top-(m.height-t.height)/2;
      });
    }
    dialog.addEventListener('focusin',fitField);
    window.visualViewport?.addEventListener('resize',fitField);
    window.addEventListener('resize',fitField);
    function setTarget(url){
      destination=valid(url);
      input.value=destination;
      input.removeAttribute('aria-invalid');
      route.href=only.href=destination||'https://chatgpt.com/';
      route.textContent=destination?'复制并打开原对话 ↗':'复制并打开 GPT ↗';
      only.title=destination?'仅打开指定对话':'仅打开 ChatGPT 首页';
      $('.ra-settings summary').textContent=destination?'已指定原对话 · 设置':'指定对话与回答方式';
      $('.ra-clear').disabled=!destination;
      status.textContent=defaultStatus;only.hidden=true;
    }
    function load(){
      try{setTarget(localStorage.getItem(key));}
      catch{setTarget('');}
    }
    $('.ra-save').onclick=()=>{
      const url=valid(input.value);
      if(!url){
        input.setAttribute('aria-invalid','true');input.focus();
        config.textContent='只支持 https://chatgpt.com/c/ 加对话编号。请去掉参数或分享地址。';return;
      }
      setTarget(url);
      try{localStorage.setItem(key,url);ephemeral=false;config.textContent='已保存，仅限当前应用或浏览器。';}
      catch{ephemeral=true;config.textContent='无法保存，仅在当前页面中有效。';}
    };
    $('.ra-clear').onclick=()=>{
      setTarget('');
      try{localStorage.removeItem(key);ephemeral=false;config.textContent='已取消关联。';}
      catch{ephemeral=true;config.textContent='本次已移除，无法确认是否从本机清除。';}
    };
    addEventListener('storage',event=>{
      if(event.key!==key&&event.key!==null)return;
      ephemeral=false;
      if(dialog.open){load();config.textContent='已更新其他页面改动的对话设置。';}
    });
    function update(){
      ++epoch;status.textContent=defaultStatus;only.hidden=true;
      const lines=[];
      if(include.checked){
        if(subject)lines.push('我在学习《'+subject+'》。');
        if(excerpt)lines.push('我想弄懂这句话：“'+excerpt+'”');
        if(context)lines.push(context);
        if(hint)lines.push('已看过课内解释：'+hint.question+'\n'+hint.answer);
      }
      const fallback=hint&&include.checked?'请接着这个解释，给出一个换条件就会出错的反例。':
        excerpt&&include.checked?'请解释我选中的内容，再用一个具体数值验证。':'这个判断在哪些条件下成立？';
      question.placeholder=hint&&include.checked?'还想弄懂哪一步？':excerpt&&include.checked?'解释选中这句，或补充疑问…':'写下你的判断，或哪一步没想通…';
      lines.push(question.value.trim()||fallback,modes[mode]);
      const raw=lines.join('\n\n');
      output.value=redact(raw);
      $('.ra-warning').textContent=raw!==output.value?'已在副本中隐藏疑似隐私，请再预览核对。':'';
      for(const b of dialog.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    }
    for(const b of dialog.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;update()};
    include.onchange=question.oninput=update;
    function inspectText(visible){
      preview.hidden=!visible;
      inspect.setAttribute('aria-expanded',String(visible));
      inspect.textContent=visible?'收起预览':'预览问题';
    }
    inspect.onclick=()=>{inspectText(preview.hidden);if(!preview.hidden)preview.scrollIntoView({block:'nearest'})};

    // 同一时刻只展开一个条件解释，防止多个长答案把输入框挤到手机视口之外。
    function setHints(rows){
      hint=null;list.replaceChildren();instant.hidden=!rows.length;
      const pairs=rows.map((r,i)=>{
        const b=document.createElement('button'),a=document.createElement('div');
        b.type='button';b.className='ra-hint';b.textContent=r.question;
        a.className='ra-answer';a.id='ra-answer-'+i;a.textContent=r.answer;a.hidden=true;
        b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',a.id);
        b.onclick=()=>{
          hint=hint===r?null:r;
          for(const group of pairs){
            const on=group.data===hint;
            group.answer.hidden=!on;
            group.button.setAttribute('aria-expanded',String(on));
          }
          update();
          if(hint)b.scrollIntoView({block:'nearest'});
        };
        list.append(b,a);return {data:r,button:b,answer:a};
      });
    }
    function manual(){
      inspectText(true);output.focus();output.select();
      status.textContent='请手动复制已选中的问题。';only.hidden=false;
    }
    /** 保留 Android 当前点击手势。先同步复制再跟随实际链接，避免异步切出导致丢失剪贴板。
     * 同步方式失败时留在本页，等复制成功再提供打开链接，避免丢失问题。 */
    function copy(event,opening){
      update();
      const token=epoch,text=output.value;
      const done=()=>{
        if(epoch!==token)return;
        only.hidden=false;
        status.textContent=opening?'已复制，去 GPT 粘贴并发送。':'问题已复制。';
      };
      if(opening||!navigator.clipboard?.writeText){
        const tmp=document.createElement('textarea');
        tmp.className='ra-temp';tmp.readOnly=true;tmp.value=text;
        dialog.append(tmp);tmp.focus({preventScroll:true});tmp.select();
        let copied=false;
        try{copied=Boolean(document.execCommand?.('copy'));}
        catch{copied=false;}
        finally{tmp.remove();event.currentTarget.focus({preventScroll:true});}
        if(copied){done();return;}
      }
      event.preventDefault();
      try{navigator.clipboard.writeText(text).then(done,()=>{if(epoch===token)manual()});}
      catch{manual();}
    }
    route.onclick=e=>copy(e,true);
    $('.ra-copy').onclick=e=>copy(e,false);
    $('.ra-close').onclick=()=>dialog.close();
    addEventListener('hashchange',()=>{if(dialog.open)dialog.close()});
    function finish(){
      if(dialog.open||!mounted)return;
      mounted=false;
      ++epoch;
      if(question.value!==provided||mode!=='why'||!include.checked){
        drafts.set(activeKey,{value:redact(question.value),mode,include:include.checked,seed});
        if(drafts.size>8)drafts.delete(drafts.keys().next().value);
      }else drafts.delete(activeKey);
      question.value=output.value=input.value='';
      context=excerpt=provided=seed=activeKey='';hint=null;
      $('.ra-subject').textContent=$('.ra-excerpt').textContent='';
      list.replaceChildren();
      if(opener?.isConnected)opener.focus({preventScroll:true});
    }
    dialog.onclose=finish;
    /** 每次使用当前工况，绝不把上次的实验结果当作本次条件。
     * 同课且初始问题未改变时可恢复草稿。来自学习记录的新问题优先。 */
    show=({title='',section='',context:given='',question:initial='',selection='',hints=[],quiz=null})=>{
      if(dialog.open)return;
      // close 事件在下一帧派发。快速关开时先保存旧草稿，忽略随后到达的旧事件。
      finish();mounted=true;
      opener=document.activeElement;
      subject=[title,section].filter(Boolean).join(' · ');
      context=String(given||'').trim();
      excerpt=String(selection||'').trim().slice(0,360);
      provided=String(initial||'').slice(0,4000);
      seed=redact(provided);
      activeKey=redact(subject)+'\n'+redact(excerpt);
      const draft=drafts.get(activeKey),resume=draft&&draft.seed===seed;
      question.value=resume?draft.value:provided;
      mode=resume?draft.mode:'why';include.checked=resume?draft.include:true;
      $('.ra-subject').hidden=!subject;$('.ra-subject').textContent=redact(subject);
      $('.ra-excerpt').hidden=!excerpt;$('.ra-excerpt').textContent=redact(excerpt);
      setHints(collect(subject,hints,quiz));
      $('.ra-topic').hidden=!subject&&!context&&!excerpt&&instant.hidden;
      settings.open=false;inspectText(false);config.textContent='';
      if(ephemeral)setTarget(destination);else load();
      update();dialog.showModal();main.scrollTop=0;
    };
  }
  /** 打开课内问答。只处理调用方传入的文字和预设解答，绝不抓取页面、选区或学习记录。 */
  window.RiverAsk={open(data={}){if(!dialog)setup();show(data)}};
})();
