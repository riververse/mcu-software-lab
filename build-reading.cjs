/* 从站内公开课程、案例和文章索引生成检索清单。仅 --home 显式指定总首页时，
 * 同步它已有的三个更新位置和文章标题。软件站单独构建不依赖其他仓库。 */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const args=process.argv.slice(2), verify=args.includes('--check');
const proof=['offset','rta','range','grace','cancel'];
global.window={};
for(const file of ['models','chapters','computing-data','computing-path','methods-data','method-path',
  'method-answers',...proof.map(name=>'depth-'+name),'read-ab','read-cd','read-ef','reading-index']){
  require('./'+file+'.js');
}
const {RiverChapters:chapters,RiverTheory:theory,RiverTheoryPath:theoryPath,
  RiverMethodPath:methods,RiverReadingIndex:index,RiverDepth:models}=window;
const file=path.join(__dirname,'updates.json');
// 原来的方向词和编辑摘要有些仅存在于更新清单中。保留这些检索词，不用旧标题覆盖新标题。
const previous=new Map(JSON.parse(fs.readFileSync(file,'utf8')).map(row=>[row.id,row]));
const original='2026-12-18';
const words=(...values)=>[...new Set(values.flat().filter(Boolean))].join(' ');
const rows=chapters.map(({id,href,title,area,letter,date,keywords,context})=>
  ({id,href,title,area,letter,date,keywords,context}));
const theories=new Map(theoryPath.order(theory).map(lesson=>[lesson.id,lesson]));
for(const lesson of theory){
  const id='cs-'+lesson.id;
  const {section,question,caseText}=theories.get(lesson.id);
  const old=previous.get(id);
  rows.push({id,href:'#'+id,title:lesson.title,area:section,date:old?.date||original,
    keywords:old?.keywords||words(section,'软件原理 Python',lesson.subtitle),
    context:words(question,caseText)||lesson.hook});
}
// 旧入口保持原方法编号及组内顺序。案例名与旧问句各有用途，问句留作检索词。
for(const group of index.cases){
  for(const n of group.ids){
    const unit=methods.units[n], id='way-'+n, area=methods.fields[Math.floor(n/100)];
    const title=group.title.startsWith(unit.name)?group.title:unit.name+' · '+group.title;
    rows.push({id,href:'#'+id,title,area,letter:'M',date:previous.get(id)?.date||original,
      keywords:words(area,group.ids.map(i=>methods.units[i].name),group.question,group.software),
      context:methods.practice[group.key]||unit.problem});
  }
}
for(const key of proof){
  const model=models[key], id='proof-'+key;
  rows.push({id,href:'#'+id,title:model.title,area:model.title,letter:'P',
    date:previous.get(id)?.date||original,keywords:words(model.question,'系统推演 C11'),context:model.lead});
}
for(const article of index.items){
  const id='read-'+article.id;
  rows.push({id,href:'#'+id,title:article.title,area:article.topic,date:article.date,
    keywords:words(article.topic,article.kind,article.method,article.aliases),context:article.summary});
}
const keys=new Set();
for(const row of rows){
  assert(/^[a-z0-9][a-z0-9-]{1,100}$/.test(row.id)&&row.href==='#'+row.id&&!keys.has(row.id),row.id);
  assert(row.title&&row.area&&row.context&&/^\d{4}-\d{2}-\d{2}$/.test(row.date),row.id);
  keys.add(row.id);
}
// 防止误删已有公开入口。正式退役条目时需同时迁移旧锚点。
for(const id of previous.keys())assert(keys.has(id),'缺少原入口 '+id);
function sync(target,content){
  const before=fs.readFileSync(target,'utf8');
  if(content.replaceAll('\r\n','\n')===before.replaceAll('\r\n','\n'))return;
  if(verify)throw new Error('请重新生成 '+path.basename(target));
  fs.writeFileSync(target,content,'utf8');
}
sync(file,JSON.stringify(rows,null,2)+'\n');
if(args.includes('--home')){
  const home=args[args.indexOf('--home')+1];
  assert(home&&path.basename(home)==='index.html','--home 后需指定总首页 index.html');
  const page=fs.readFileSync(home,'utf8');
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  // 同日更新优先展示三个不同主题。日期取自课程发布信息，重新运行不改变日期。
  const order=['async','capacity','priority'];
  const rank=article=>order.includes(article.id)?order.indexOf(article.id):order.length;
  const latest=[...index.items].sort((a,b)=>b.date.localeCompare(a.date)||rank(a)-rank(b)).slice(0,3);
  const lines=latest.map(({id,title,date})=>
    '          <li><a href="/mcu-software-lab/#read-'+id+'"><span>'+escape(title)+'</span><time datetime="'+date+'">'+date.slice(5).replace('-','/')+'</time></a></li>');
  const feed=/(<ol data-feed="mcu">)[\s\S]*?(<\/ol>)/;
  assert(feed.test(page),'找不到软件站更新区');
  const eol=page.includes('\r\n')?'\r\n':'\n';
  const byId=new Map(chapters.map(c=>[c.id,c]));
  const targets=new Map(rows.map(row=>[row.id,row.title]));
  const updated=page.replace(feed,(_,start,end)=>start+eol+lines.join(eol)+eol+'        '+end)
    .replace(/(<a href="\/mcu-software-lab\/#((read|way|cs|proof)-[a-z0-9-]+)"><span>)[^<]*(<\/span>)/g,
      (_,start,id,kind,end)=>{
        assert(targets.has(id),'首页引用了未知课程 '+id);
        const label={read:'',way:'实验 · ',cs:'实验 · ',proof:'系统推演 · '}[kind];
        return start+label+escape(targets.get(id))+end;
      })
    .replace(/<li(?: data-keywords="[^"]*")?>(<a href="\/mcu-software-lab\/#([a-z]+)"><span>)[^<]*(<\/span><\/a><\/li>)/g,
      (line,start,id,end)=>{
        const c=byId.get(id);
        if(!c)return line;
        return '<li data-keywords="'+escape(words(c.title,c.keywords))+'">'+start+escape(c.area+' · '+c.scene)+end;
      });
  sync(home,updated);
}
console.log('软件索引已核对，共 '+rows.length+' 项，其中阅读单元 '+index.items.length+' 篇。');
