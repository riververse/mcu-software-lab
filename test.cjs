// 离线检查八个专题、引用、站内路由和模型边界。加 --cc 时另用本机 C 编译器逐个验证示例。
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
global.window={};
require('./models.js');require('./chapters.js');require('./sources.js');
const {RiverChapters:lessons,RiverModel:models,RiverReferences:refs}=window;
const manifest=require('./updates.json');
assert.equal(lessons.length,8);
assert.equal(new Set(lessons.map(t=>t.letter)).size,8);
assert.equal(new Set(lessons.map(t=>t.id)).size,8);
assert.equal(manifest.length,lessons.length);
const compile=process.argv.includes('--cc');
let count=0;
for(const [i,t] of lessons.entries()){
  for(const [key,value] of Object.entries(manifest[i]))assert.equal(t[key],value);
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
    const {picture,value,note}=models[t.id](n);count++;
    assert(value&&note);
    assert.doesNotMatch(picture,/NaN|Infinity|undefined|<script/i);
  }
  const file=path.join(__dirname,'lab',t.id+'.c');
  assert(fs.existsSync(file));
  if(compile){
    // 每次使用操作系统生成的私有临时目录。只清理本次构建的单个可执行文件。
    const temp=fs.mkdtempSync(path.join(os.tmpdir(),'river-mcu-'));
    const exe=path.join(temp,'run'+(process.platform==='win32'?'.exe':''));
    try{
      execFileSync(process.env.CC||'gcc',['-std=c11','-Wall','-Wextra','-Werror','-pedantic',file,'-o',exe]);
      const data=execFileSync(exe,{encoding:'utf8'}).replaceAll('\r\n','\n');
      assert(data.includes(t.output),t.id+' 输出与课程不符');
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
console.log('通过 8 个专题、'+count+' 组模型状态和引用结构'+(compile?'、8 个 C 实验输出':'')+'。');
