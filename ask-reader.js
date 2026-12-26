/* 站内追问。只接收调用方明确给出的课程文字，不采集整页、选区、学习档案或当前地址。
 * 对话地址与信号实验室共用本机设置。问题留在当前页内存，只有主动复制后才进剪贴板。 */
(()=>{
  'use strict';
  if (window.RiverAsk) return;
  const key='river.question.chat-url.v1';
  const modes={
    why:'请直接回答我的疑问，沿用上面的条件逐步推导，说明关键假设、单位和失效边界。若条件不足，指出最影响判断的缺口。',
    check:'请检查我的推理，定位第一处会改变结论的假设，给出贴近边界的数值反例，再说明怎样修正。',
    test:'请把问题转成一个最小对照实验，说明固定量、唯一改变量、预期结果、验收标准和足以推翻结论的反例。区分模拟与实测。'
  };
  let dialog,show;
  // 严格匹配原会话，避免把分享快照、查询参数或伪装域名写成跳转目标。
  function valid(value){
    const s=String(value||'').trim();
    return /^https:\/\/chatgpt\.com\/c\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\/?$/i.test(s)
      && s.includes('/c/') ? s.replace(/\/$/,'') : '';
  }
  function setup(){
    dialog=document.createElement('dialog');
    dialog.id='river-ask';
    dialog.setAttribute('aria-labelledby','ra-title');
    dialog.innerHTML=`
      <div class="ra-head"><h2 id="ra-title" tabindex="-1" autofocus>带着问题问 ChatGPT</h2>
        <button type="button" class="ra-close" aria-label="关闭追问">×</button></div>
      <label class="ra-topic"><input type="checkbox" id="ra-include"><span>附上课题与当前条件<small></small></span></label>
      <label class="ra-label" for="ra-question">你想弄清什么？</label>
      <textarea id="ra-question" rows="3" maxlength="4000" placeholder="写下你的判断，或哪一步没想通…"></textarea>
      <div class="ra-modes" role="group" aria-label="回答方式">
        <button type="button" data-mode="why">讲清原理</button>
        <button type="button" data-mode="check">检查推理</button>
        <button type="button" data-mode="test">设计实验</button>
      </div>
      <details class="ra-preview"><summary>预览要复制的内容</summary>
        <textarea class="ra-output" aria-label="完整问题" readonly rows="6"></textarea>
      </details>
      <details class="ra-settings"><summary></summary>
        <label class="ra-desc" for="ra-url">在 ChatGPT 网页中打开已有对话，复制地址栏里的原对话网址。请勿使用分享链接。</label>
        <input type="url" id="ra-url" placeholder="https://chatgpt.com/c/…" autocomplete="off" spellcheck="false" autocapitalize="off">
        <div class="ra-links"><button type="button" class="ra-save">保存在本机</button><button type="button" class="ra-clear">移除地址</button></div>
        <div class="ra-config" role="status"></div>
      </details>
      <div class="ra-desc">请先去掉敏感信息。打开后由你粘贴、发送，在 ChatGPT 中看回复。</div>
      <div class="ra-actions"><a class="ra-route" target="_blank" rel="noopener noreferrer">复制并打开对话 ↗</a>
        <button type="button" class="ra-copy">复制</button>
        <a class="ra-open" target="_blank" rel="noopener noreferrer">仅打开 ↗</a></div>
      <div class="ra-status" role="status"></div>`;
    document.body.append(dialog);
    const $=q=>dialog.querySelector(q), question=$('#ra-question'),include=$('#ra-include');
    const output=$('.ra-output'),preview=$('.ra-preview'),settings=$('.ra-settings');
    const input=$('#ra-url'),route=$('.ra-route'),only=$('.ra-open'),status=$('.ra-status'),config=$('.ra-config');
    let subject='',mode='why',context='',destination='',ephemeral=false,epoch=0;
    const drafts=new Map();
    function setTarget(url){
      destination=valid(url);
      input.value=destination;
      input.removeAttribute('aria-invalid');
      route.href=only.href=destination||'https://chatgpt.com/';
      route.textContent=destination?'复制并打开对话 ↗':'复制并打开 ChatGPT ↗';
      only.title=destination?'仅打开指定对话':'仅打开 ChatGPT 首页';
      $('.ra-settings summary').textContent=destination?'已关联对话 · 更换或移除':'指定已有对话';
      status.textContent='';
    }
    function load(){
      try {setTarget(localStorage.getItem(key));}
      catch {setTarget('');}
    }
    $('.ra-save').onclick=()=>{
      const url=valid(input.value);
      if(!url){
        input.setAttribute('aria-invalid','true');input.focus();
        config.textContent='地址应为 https://chatgpt.com/c/ 加对话编号，不能带参数。';return;
      }
      setTarget(url);
      try{localStorage.setItem(key,url);ephemeral=false;config.textContent='已关联。地址只保存在此应用或浏览器。';}
      catch{ephemeral=true;config.textContent='无法保存地址，仅在本次页面中生效。';}
    };
    $('.ra-clear').onclick=()=>{
      setTarget('');
      try{localStorage.removeItem(key);ephemeral=false;config.textContent='已取消关联。';}
      catch{ephemeral=true;config.textContent='本页已停用，无法确认已从本机移除。';}
    };
    addEventListener('storage',event=>{
      if(event.key!==null&&event.key!==key)return;
      ephemeral=false;
      if(dialog.open){load();config.textContent='已更新其他页面改动的对话设置。';}
    });
    function update(){
      ++epoch;status.textContent='';
      const lines=[];
      if(include.checked&&subject)lines.push('我在学习《'+subject+'》。');
      if(include.checked&&context)lines.push(context);
      lines.push(question.value.trim()||'这里的判断在什么条件下成立？',modes[mode]);
      output.value=lines.join('\n\n');
      for(const b of dialog.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    }
    for(const b of dialog.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;update()};
    include.onchange=question.oninput=update;
    function manual(){
      preview.open=true;output.focus();output.select();
      status.textContent='系统未允许自动复制。已选中问题，请手动复制后点「仅打开」。';
    }
    // 保留原生链接和这一次点击的用户手势。Android WebView 切出应用后可能失去焦点，
    // 因此优先在当前事件内复制，再由原生链接跳转；无可用剪贴板时停留在本页。
    function copy(event,opening){
      update();
      const token=epoch,text=output.value;
      const done=()=>{if(epoch===token)status.textContent=opening?'已复制，请到 ChatGPT 粘贴并发送。':'已复制完整问题。'};
      const legacy=()=>{
        const tmp=document.createElement('textarea');
        tmp.className='ra-temp';tmp.readOnly=true;tmp.value=text;
        dialog.append(tmp);tmp.focus({preventScroll:true});tmp.select();
        try{return Boolean(document.execCommand?.('copy'));}
        catch{return false;}
        finally{tmp.remove();event.currentTarget?.focus({preventScroll:true});}
      };
      if((opening||!navigator.clipboard?.writeText)&&legacy()){done();return;}
      try{
        navigator.clipboard.writeText(text).then(done,()=>{if(epoch===token)manual()});
      }catch{event.preventDefault();manual();}
    }
    route.onclick=e=>copy(e,true);
    $('.ra-copy').onclick=e=>copy(e,false);
    $('.ra-close').onclick=()=>dialog.close();
    dialog.onclose=()=>{
      ++epoch;
      drafts.set(subject,{value:question.value,mode,include:include.checked});
      if(drafts.size>8)drafts.delete(drafts.keys().next().value);
      question.value=output.value=input.value='';
    };
    show=({title='',section='',context:given='',question:initial=''})=>{
      if(dialog.open)return;
      subject=[title,section].filter(Boolean).join(' · ');
      context=String(given||'').trim();
      const draft=drafts.get(subject);
      question.value=draft?.value??initial;
      mode=draft?.mode||'why';
      include.checked=draft?.include??true;
      $('.ra-topic').hidden=!subject&&!context;
      $('.ra-topic small').textContent=[subject,context].filter(Boolean).join('\n');
      settings.open=preview.open=false;config.textContent='';
      if(ephemeral)setTarget(destination);else load();
      update();dialog.showModal();dialog.scrollTop=0;
    };
  }
  /** 打开当前文章的提问草稿。除显式保存对话网址，不写持久存储。 */
  window.RiverAsk={open(data={}){if(!dialog)setup();show(data)}};
})();
