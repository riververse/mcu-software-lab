// 离线检查专题、引用、站内路由和模型边界。加 --cc 时另用本机 C 编译器逐个验证示例。
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
global.window={};
require('./models.js');require('./chapters.js');require('./sources.js');
const {RiverChapters:lessons,RiverModel:models,RiverReferences:refs}=window;
const manifest=require('./updates.json');
assert.equal(lessons.length,9);
assert.equal(new Set(lessons.map(t=>t.letter)).size,lessons.length);
assert.equal(new Set(lessons.map(t=>t.id)).size,lessons.length);
require('./computing-data.js');
const theory=window.RiverTheory;
assert.equal(theory.length,16);
require('./computing-path.js');
const reading=window.RiverTheoryPath.order(theory);
assert.deepEqual(reading.map(x=>x.id).sort(),theory.map(x=>x.id).sort());
assert.deepEqual(reading.slice(0,2).map(x=>x.id),['priority','rcu']);
assert.equal(reading.filter(x=>!x.reference).length,12);
for(const [n,unit] of reading.entries()){
  assert.equal(unit.reference,n>=12);
  assert(manifest.some(x=>x.href==='#'+unit.target));
}
require('./methods-data.js');require('./method-path.js');require('./method-answers.js');
const {units,groups}=window.RiverMethodPath;
const deep=['offset','rta','range','grace','cancel'];
// 独立阅读条目追加在旧索引之后。保留旧路由总数和逐项核验，另核对所有新增条目。
assert.equal(manifest.length,lessons.length+theory.length+Object.keys(units).length+deep.length+123);
require('./test-reading.cjs');
assert.equal(groups.length,48);assert.equal(Object.keys(units).length,121);
assert.deepEqual(groups.flatMap(g=>g.ids).sort((a,b)=>a-b),Object.keys(units).map(Number));
for(const g of groups){
  assert(g.ids.length===2||g.ids.length===3);
  assert(window.RiverMethodAnswers[g.key]?.length>70);
  for(const id of g.ids){
    const unit=units[id];
    assert.match(unit.source[1],/^https:\/\//);
    assert(['example','problem','principle','code','transfer','check','language','name'].every(k=>unit[k]?.trim()));
    assert(manifest.some(x=>x.href==='#way-'+id&&x.title.startsWith(unit.name)));
    assert.equal(g.week===0,[4,6].includes(Math.floor(id/100)));
  }
}
for(const id of deep){
  require('./depth-'+id+'.js');
  const l=window.RiverDepth[id];
  // 知识名作主标题，原问题仍必须能被关键词检索。
  assert(manifest.some(x=>x.href==='#proof-'+id&&x.title===l.title&&x.keywords.includes(l.question)));
  const code=fs.readFileSync(path.join(__dirname,'lab','depth-'+id+'.c'),'utf8');
  assert(l.snippet.trim().split('\n').every(line=>code.includes(line.trim())));
  for(const [,args] of l.presets){
    const out=l.run(args);
    assert(out.rows.length&&out.plot.includes('<svg')&&out.verdict&&out.summary);
  }
}
console.log('软件方法 121 项、48 组推演题与 5 个系统模型核对通过');
assert.equal(new Set(manifest.map(r=>r.id)).size,manifest.length);
for(const [i,t] of theory.entries()){
  const row=manifest[lessons.length+i];
  assert.equal(row.href,'#cs-'+t.id);
  assert.equal(row.title,t.title);
  assert.match(t.source[1],/^https:\/\//);
  assert(t.steps.length>=4&&t.idea.length>=2&&t.code&&t.output);
  assert.equal(t.quiz.length,5);assert.notEqual(t.quiz[1],t.quiz[2]);
  for(const [name,op,cells,pos,note] of t.steps){
    assert(name&&op&&note&&Number.isInteger(pos)&&pos>=0&&pos<cells.length);
  }
  if(process.argv.includes('--python')){
    const result=execFileSync('python',['-I','-X','utf8','-c',t.code],{encoding:'utf8',timeout:6000});
    assert.equal(result.replaceAll('\r','').trimEnd(),t.output.trimEnd(),t.id);
  }
}
const compile=process.argv.includes('--cc');
let count=0;
for(const [i,t] of lessons.entries()){
  for(const [key,value] of Object.entries(manifest[i]))assert.equal(t[key],value);
  assert.equal(manifest[i].context,t.context);
  assert(lessons.some(c=>c.id===t.related[0]));
  assert.match(t.id,/^[a-z][a-z-]+$/);
  assert.equal(t.href,'#'+t.id);
  assert(lessons.some(c=>c.id===t.to));assert(t.sources.length);
  for(const [j,desc] of t.sources){
    const ref=refs[j];
    assert.match(ref.repo,/^https:\/\/github\.com\//);
    assert.match(ref.sha,/^[a-f0-9]{40}$/);
    assert(ref.path&&ref.line>0&&ref.license&&ref.licensePath&&desc.length>30);
  }
  for(const s of ['context','problem','why','goal','port','practice','trade','test','interview','next'])assert(t[s].length>10,t.id+'/'+s);
  assert(t.principle.length>=3);
  const [,lo,hi,initial,challenge]=t.lab;
  assert(lo<=initial&&initial<=hi&&lo<=challenge&&challenge<=hi);
  for(let n=lo;n<=hi;++n){
    // 两路时延独立变化，遍历回写和复制截止的临界组合。
    for(let s=0;s<=(t.id==='dma'?5:0);s++){
      const r=models[t.id](n,s);count++;
      assert(r.value&&r.note);
      assert.doesNotMatch(r.picture,/NaN|Infinity|undefined|<script/i);
      if(t.id==='dma'){
        assert.equal(r.frame,n<4?1:n>=8&&n<12?3:null);
        assert.equal(r.accepted,s<3);
        assert.equal(r.consumeAt,s<3?Math.max(n+4,s+5):null);
      }
    }
  }
  const file=path.join(__dirname,'lab',t.id+'.c');
  assert(fs.existsSync(file));
  // 页面节选必须能从下载源码直接找到，读者复制后不会碰到另一份实现。
  const lesson=t.learn;
  for(const k of ['start','heading','code','transfer'])assert(lesson[k].trim(),t.id+' / '+k);
  for(const k of ['terms','walk','notes'])assert(lesson[k].length>=2&&lesson[k].every(row=>row.length===2&&row.every(v=>v.trim())));
  assert(lesson.quiz.length===5&&lesson.quiz.every(v=>v.trim())&&lesson.quiz[1]!==lesson.quiz[2]);
  assert(t.answer.length>10&&fs.readFileSync(file,'utf8').replaceAll('\r','').includes(lesson.code),t.id+' / 代码片段');
  if(t.id==='arena')assert(lesson.start.includes('风扇')&&t.trade.includes('0 字节'));
  if(compile){
    // 每次使用操作系统生成的私有临时目录。只清理本次构建的单个可执行文件。
    const temp=fs.mkdtempSync(path.join(os.tmpdir(),'river-mcu-'));
    const exe=path.join(temp,'run'+(process.platform==='win32'?'.exe':''));
    try{
      execFileSync(process.env.CC||'gcc',['-std=c11','-Wall','-Wextra','-Werror','-pedantic',file,'-o',exe]);
      const data=execFileSync(exe,{encoding:'utf8'}).replaceAll('\r\n','\n');
      assert(data.includes(t.output),t.id+' 输出与课程不符');
      if(t.id==='dma'){
        for(const [n,s] of [[0,2],[3,1],[4,2],[8,1],[9,3],[12,5]]){
          const r=models.dma(n,s),d=4+n;
          const output=execFileSync(exe,[String(n),String(s)],{encoding:'utf8'}).replaceAll('\r\n','\n').trim().split('\n');
          assert.equal(output[1],r.frame?'ptr@'+d+'ms frame='+r.frame+' value='+r.frame*101+(r.frame===1?' OK':' MISMATCH'):'ptr@'+d+'ms WRITING');
          assert.equal(output[2],r.accepted?'copy@'+r.consumeAt+'ms frame=1 value=101 drops=0':'copy DROP drops=1');
        }
      }
    }finally{
      if(fs.existsSync(exe))fs.unlinkSync(exe);
      fs.rmdirSync(temp);
    }
  }
}
assert.deepEqual(Array.from({length:6},(_,i)=>models.arena(i+1).peak),[5,7,7,9,9,9]);
assert.deepEqual(models.arena(3).base,[0,4,0]);assert.deepEqual(models.arena(4).base,[0,4,7]);
assert.equal(models.reclaim(4).value,'过早复用');assert.equal(models.reclaim(5).value,'可以回收');
assert.equal(models.clock(20).value,'+300 µs');assert.equal(models.clock(-10).value,'0 µs');
assert.equal(models.isolate(16).value,'允许');assert.equal(models.isolate(17).value,'跨界');
assert.equal(models.check(1).value,'发现反例');assert.equal(models.check(2).value,'符合预期');
assert.equal(models.replay(0).value,'未报警');assert.equal(models.replay(8).value,'触发报警');
assert.equal(models.logical(2).value,'统一为 12');
assert.equal(models.budget(4).value,'发布 7');assert.equal(models.budget(5).value,'发布 11');
console.log('通过 '+lessons.length+' 个专题、'+count+' 组模型状态和引用结构'+(compile?'、'+lessons.length+' 个 C 实验输出':'')+'。');
