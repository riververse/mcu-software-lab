// 由 test.cjs 调用，也可单独 node test-reading.cjs。全部输入取自公开课程和合成记录。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// 避免把测试对象挂到调用方的 window，保持两个测试独立，且检查普通脚本加载顺序。
const scope = vm.createContext({});
scope.window = scope;
function run(context, file) {
  const code = fs.readFileSync(path.join(__dirname, file), 'utf8');
  vm.runInContext(code, context, {filename:file});
}
for (const file of ['methods-data.js','method-path.js','method-answers.js',
  'read-ab.js','read-cd.js','read-ef.js',
  ...Array.from({length:12},(_,i)=>'workshop-s'+String(i+1).padStart(2,'0')+'.js'),
  'workshops.js','reading-index.js']) run(scope, file);
const {RiverReadingIndex:index, RiverMethodPath:catalog} = scope;
const stories = ['async','contract','bridge','inject','capacity','priority'];
const labs = ['#way-111','#way-105','#way-111','#way-103','#way-507','#cs-priority'];
const rows = require('./updates.json').filter(r => r.href.startsWith('#read-'));
const byHref = new Map(rows.map(r => [r.href,r]));
assert.equal(index.items.length,123);
assert.equal(rows.length,index.items.length);
assert.equal(byHref.size,rows.length);
assert.equal(new Set(index.items.map(a => a.id)).size,index.items.length);
assert.equal(index.cases.length,catalog.groups.length);

// 旧案例中的第二、第三个方法也应能单独定位，不能都指向该组第一篇。
for (const [key,unit] of Object.entries(catalog.units)) {
  const a = index.resolve('#way-'+key);
  assert.equal(a?.method,Number(key),unit.name+' 原锚点');
  assert.ok(index.search(unit.name).some(x => x.id === a.id),unit.name+' 检索');
  assert.ok(index.caseFor(Number(key))?.ids.includes(Number(key)),unit.name+' 组合归属');
}
for (const [query,id] of [['桥接模式','bridge'],['读取成功','async'],['DMA','capacity'],['优先级反转','priority']]) {
  assert.ok(index.search(query).some(x => x.id === id),query+' 搜索结果应包含 '+id);
}
for (const a of index.items) {
  assert.match(a.id,/^[a-z][a-z0-9-]*$/);
  assert.equal(index.get(a.id)?.id,a.id);
  assert.equal(index.resolve('#read-'+a.id)?.id,a.id);
  assert.ok(a.mins>0 && a.version && a.title.trim() && a.topic.trim() && a.summary.trim(),a.id);
  const r = byHref.get('#read-'+a.id);
  assert.ok(r,a.id+' 更新清单缺条目');
  assert.equal(r.id,'read-'+a.id);
  assert.equal(r.title,a.title);
  assert.equal(r.area,a.topic);
  assert.equal(r.context,a.summary);
  assert.equal(r.date,a.date);
  assert.ok(a.sections.length);
  const anchors = new Set(a.sections.map(s => s.id));
  assert.equal(anchors.size,a.sections.length,a.id+' 小节锚点重复');
  for (const s of a.sections) {
    assert.match(s.id,/^[a-z][a-z0-9-]*$/);
    assert.equal(index.resolve('#read-'+a.id+'--'+s.id)?.id,a.id);
    assert.ok(s.html.trim(),a.id+'/'+s.id);
    assert.doesNotMatch(s.html,/<script\b/i);
  }
  assert.ok(a.sources.length,a.id+' 缺资料出处');
  for (const [name,url] of a.sources) {
    assert.ok(name.trim());
    assert.match(url,/^https:\/\//);
  }
  const n = stories.indexOf(a.id);
  if (n<0) {
    const w=scope.RiverWorkshops[a.id];
    assert.ok(w&&anchors.has('workshop')&&a.quiz?.feedback[a.quiz.correct],a.id);
    assert.ok(w.steps.length>=2 && w.steps[w.initial]!=null,a.id);
    for(const x of w.steps){
      const row=w.draw(x);
      assert.ok(row.label&&row.math&&row.explain&&row.lines.length,a.id);
    }
    continue;
  }
  assert.equal(a.lab,labs[n]);
  assert.equal(a.next,stories[n+1] || '#proof-rta');
  assert.ok(a.reason.trim() && a.labMins>0);
  assert.ok(a.sections.some(s => /<figure\b/.test(s.html)),a.id+' 缺机制图');
  const q = a.quiz;
  assert.ok(q.prompt.trim() && q.choices.length>=2);
  assert.ok(Number.isInteger(q.correct) && q.correct>=0 && q.correct<q.choices.length);
  assert.equal(new Set(q.choices).size,q.choices.length);
  assert.equal(q.feedback.length,q.choices.length);
  assert.equal(new Set(q.feedback).size,q.choices.length);
  assert.ok(q.feedback.every(f => f.trim()));
  assert.ok(anchors.has(q.back),a.id+' 答错后缺少可回读的小节');
}
for (const id of stories) assert.ok(index.get(id),id);
assert.equal(index.resolve('#way-111')?.id,'bridge');
assert.equal(index.resolve('#cs-priority')?.id,'priority');
for (const invalid of ['#way-0','#way-111-extra','#read-bridge--../../','#read-bogus']) {
  assert.equal(index.resolve(invalid),null,invalid);
}
console.log('通过 '+index.items.length+' 篇阅读索引、121 个旧锚点映射与 6 篇专栏的图文、衔接、自测检查。');

// 沙箱只暴露本机书签允许访问的接口。模拟北京白天跨日，不改变系统时钟。
// 测试中允许取得旧自评和周课状态，但一旦写入其他键就立即失败。
const key = 'river.reading.v1';
function simulation() {
  const disk = new Map([
    ['river.study.v1','[]'],['river.course.days.v2','["2-2"]'],
    ['river.software.days.v1','[{"key":111}]'],['river.mcu-plan.completed.v1','[1]']
  ]);
  const courses = ['course-1-1','course-1-2'].map(id => ({id,version:1}));
  const env = {day:1,errors:[],disk,blocked:false,feedback:[],target:'1-1'};
  const storage = {
    getItem(k) {
      if (env.blocked) throw new Error('测试禁止存储');
      return disk.get(k) ?? null;
    },
    setItem(k,v) {
      if (k!==key || env.blocked) env.errors.push(k);
      if (env.blocked) throw new Error('测试禁止存储');
      disk.set(k,String(v));
    }
  };
  class Clock extends Date {
    constructor(...args) {super(...(args.length ? args : [Clock.now()]));}
    static now(){return new Date(2026,0,env.day,12).getTime();}
  }
  env.reload = () => {
    const local = vm.createContext({
      localStorage:storage, Date:Clock, Event, addEventListener(){}, document:{dispatchEvent(){}},
      RiverReadingIndex:index,
      RiverLessonReading:{items:courses,get:id => courses.find(x => x.id===id)},
      RiverStudy:{load:() => env.feedback},
      RiverAdaptive:{recommend:() => ({lessonId:env.target})},
      RiverPath:{done:() => ['2-2']}
    });
    local.window = local;
    run(local,'reading-state.js');
    return local.RiverReading;
  };
  return env;
}
const legacy = simulation();
const contract = index.get('contract');
const second = contract.sections[1].id;
let state = legacy.reload();
assert.equal(state.current(),'');
assert.equal(state.record('bridge').status,undefined,'旧推荐曝光不可转为已读');
const start = state.recommend().article;
assert.equal(start.id,'course-1-1');
for (let day=2;day<=4;day++) {
  legacy.day=day;
  state=legacy.reload();
  assert.equal(state.recommend().article.id,start.id);
  assert.equal(state.record(start.id).status,undefined,'仅曝光不可记为在读');
}
state.choose(contract.id);
state.open(contract);
state.save(contract,second);
legacy.day++;
state=legacy.reload();
assert.equal(state.recommend().article.id,contract.id);
assert.equal(state.record(contract.id).section,second);
assert.equal(state.record(contract.id).status,'reading');
state.open(index.get('priority'));
assert.equal(state.current(),contract.id,'临时浏览不得抢占日课');
state.finish(contract);
state=legacy.reload();
assert.equal(state.record(contract.id).status,'read');
assert.equal(state.recommend().closed,true,'当天已读不强制换题');
state.open(contract);
assert.equal(state.record(contract.id).status,'read','重读不撤销已读');
legacy.day++;
state=legacy.reload();
assert.notEqual(state.recommend().article.id,contract.id);
state.choose('async');
state.skip();
assert.equal(state.record('async').status,'skipped');
assert.notEqual(state.recommend().article.id,'async');
assert.deepEqual(legacy.errors,[]);

const feedback = simulation();
feedback.feedback = [{url:'/mcu-software-lab/#way-105',state:'ask',date:'2026-01-01'}];
state=feedback.reload();
assert.equal(state.recommend().article.id,contract.id,'明确的待解问题优先');
state.choose('bridge');
assert.equal(state.recommend().article.id,'bridge','主动选择可以覆盖推荐');
assert.ok(state.history().includes(contract.id),'换题后可以找到原文');
assert.deepEqual(feedback.errors,[]);

// 禁用存储与格式损坏时允许会话暂存，不能以修复为由覆盖不可识别的原记录。
for (const bad of [null,'{坏记录','{"v":20,"marks":{},"history":[]}']) {
  const env = simulation();
  if(bad===null) env.blocked=true;
  else env.disk.set(key,bad);
  state=env.reload();
  state.choose(contract.id);
  state.open(contract);
  state.save(contract,second);
  assert.equal(state.record(contract.id).section,second);
  assert.equal(state.local(),false);
  assert.equal(env.disk.get(key)??null,bad);
  assert.deepEqual(env.errors,[]);
}
console.log('合成书签通过跨日、章节恢复、临时浏览、收尾、跳过、历史反馈与损坏存储检查。');
