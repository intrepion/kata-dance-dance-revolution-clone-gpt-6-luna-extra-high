const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),ts=require('typescript');
const {createInstrumenter}=require('istanbul-lib-instrument'),{createCoverageMap}=require('istanbul-lib-coverage');
const src='game.ts',i=createInstrumenter({esModules:false,parserPlugins:['typescript']});
const js=ts.transpileModule(i.instrumentSync(fs.readFileSync(require('node:path').join(__dirname,'..',src),'utf8'),src),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
const map=JSON.parse(JSON.stringify(i.lastFileCoverage())),combined=createCoverageMap({});
function fixture({audio=false,denied=false,saved='1000',hidden=false,missing,observeResize=false}={}){
  class N extends EventTarget{
    classes=new Set();dataset={};attrs={};children=[];clientHeight=500;
    style={setProperty(k,v){this[k]=v}};
    classList={add:(...k)=>k.forEach(x=>this.classes.add(x)),remove:(...k)=>k.forEach(x=>this.classes.delete(x)),toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};
    setAttribute(k,v){this.attrs[k]=v} appendChild(o){this.children.push(o)} remove(){this.removed=true}
  }
  const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,new N());return nodes.get(id)};
  const collect=(k,n,attr,values)=>Array.from({length:n},(_,j)=>{const b=get(k+j);if(attr)b.dataset[attr]=values?values[j]:String(j);return b;});
  const selectors={'.lane':collect('lane',4),'.receptor':collect('receptor',4),'.chart-option':collect('opt',3,'difficulty',['basic','standard','expert']),'[data-touch-lane]':collect('touch',4,'touchLane')};
  const doc=new N(),win=new N(),frames=new Map(),timers=new Map(),writes=[],osc=[];
  let handle=0,now=1000,resizeCallback,observed;
  class FixtureResizeObserver {
    constructor(cb){resizeCallback=cb;}
    observe(node){observed=node;}
  }
  if(observeResize)win.ResizeObserver=FixtureResizeObserver;
  Object.assign(doc,{hidden,getElementById:id=>id===missing?null:get(id),querySelectorAll:x=>selectors[x],documentElement:new N(),createElement:()=>new N()});
  const timer=(cb,ms,repeat)=>{const id=++handle;timers.set(id,{cb,ms,repeat,time:now+ms});return id};
  const start=(cb,ms)=>timer(cb,ms,false);
  win.setTimeout=start;
  if(audio)win.webkitAudioContext=class{
    state='suspended';sampleRate=8000;get currentTime(){return now/1000} resume(){this.state='running';osc.push('resume');}
    createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect:(x)=>x}}
    createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect:(x)=>x,start(){osc.push(this.type)},stop(){}}}
    createBuffer(_n,count){return {getChannelData:()=>new Float32Array(count)}} createBufferSource(){return {connect:(x)=>x,start(){osc.push('noise')},stop(){}}}
    createBiquadFilter(){return {frequency:{},connect:(x)=>x}}
  };
  const ctx=vm.createContext({window:win,document:doc,ResizeObserver:FixtureResizeObserver,performance:{now:()=>now},localStorage:{getItem(){if(denied)throw Error('denied');return saved},setItem(k,v){if(denied)throw Error('denied');writes.push([k,v]);}},setInterval:(cb,ms)=>timer(cb,ms,true),clearInterval:id=>timers.delete(id),clearTimeout:id=>timers.delete(id),requestAnimationFrame:cb=>{const id=++handle;frames.set(id,cb);return id},cancelAnimationFrame:id=>frames.delete(id)});
  const anchor=js.lastIndexOf("})();");assert.ok(anchor>0);
  const fixtureAccess=`
    globalThis.observe=()=>({chart,state,songStart,audioContext});
    globalThis.playFixtureTone=()=>tone(440,1,0.2);
    globalThis.playFixtureDrum=()=>drum(1,"kick");
    globalThis.clearFixtureNotes=()=>clearNotes();
    globalThis.finishEmptyFixtureChart=()=>{chart=[];finishGame(false);};
  `;
  vm.runInContext(js.slice(0,anchor)+fixtureAccess+js.slice(anchor),ctx);
  function time(to,render=false){
    assert.ok(to>=now);
    while(true){
      const next=[...timers].filter(([,v])=>v.time<=to).sort((a,b)=>a[1].time-b[1].time)[0];if(!next)break;
      const [id,v]=next;now=v.time;if(v.repeat)v.time+=v.ms;else timers.delete(id);v.cb();
    }
    now=to;
    if(render){const pending=[...frames];frames.clear();for(const [,cb] of pending)cb(now);}
  }
  const emit=(who,type,props={})=>{const e=Object.assign(new Event(type,{cancelable:true}),props);who.dispatchEvent(e);return e};
  return {get,doc,win,time,writes,osc,observe:ctx.observe,emit,
    nextFrame:()=>frames.values().next().value,
    audioSchedule:()=>[...timers.values()].find(slot=>slot.repeat&&slot.ms===45)?.cb,
    resize(node){assert.equal(node,observed);resizeCallback();},
    fixtureTone:ctx.playFixtureTone,fixtureDrum:ctx.playFixtureDrum,
    clearFixtureNotes:ctx.clearFixtureNotes,finishEmptyFixtureChart:ctx.finishEmptyFixtureChart,
    key:(key,repeat=false)=>emit(doc,'keydown',{key,repeat}),
    click:id=>emit(get(id),'click'),start(){time(now+2531);assert.equal(ctx.observe().state,'playing')},
    record(){const data=JSON.parse(JSON.stringify(ctx.__coverage__));for(const k of ['statementMap','fnMap','branchMap'])assert.deepEqual(data[src][k],map[k]);combined.merge(data);}
  };
}
const keys=['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'];
test('expert chart, early judge timing, touch, and visibility pause preserve score and song time',()=>{
  const f=fixture({audio:true});const {get,click,time,doc,emit,key}=f;
  const basic=+get('note-total').textContent;click('opt1');assert.ok(+get('note-total').textContent>basic);click('opt2');
  assert.match(get('difficulty-label').innerHTML,/EXPERT/);assert.equal(get('opt2').attrs['aria-pressed'],'true');
  key('Enter');click('opt0');assert.match(get('difficulty-label').innerHTML,/EXPERT/);
  f.start();const m=f.observe(),[a,b,c]=m.chart;
  time((m.songStart+a.time-.03)*1000,true);assert.ok(key(keys[a.lane]).defaultPrevented);
  assert.equal(get('perfect-count').textContent,'1');assert.equal(f.writes.at(-1)[0],'pulse-step-best');
  time((m.songStart+b.time+.08)*1000);key(keys[b.lane],true);assert.equal(get('great-count').textContent,'0');key(keys[b.lane]);assert.equal(get('great-count').textContent,'1');
  time((m.songStart+c.time+.13)*1000);const touch=get('touch'+c.lane);emit(touch,'pointerdown');assert.ok(touch.classes.has('is-pressed'));emit(touch,'pointercancel');assert.ok(!touch.classes.has('is-pressed'));assert.equal(get('good-count').textContent,'1');
  doc.hidden=true;emit(doc,'visibilitychange');assert.equal(f.observe().state,'paused');assert.ok(!get('pause-overlay').classes.has('hidden'));
  const before=f.observe().songStart;time((before+c.time+.13+2)*1000,true);click('resume-button');assert.ok(Math.abs(f.observe().songStart-before-2)<1e-9);
  assert.ok(get('pause-overlay').classes.has('hidden'));assert.ok(f.osc.includes('noise'));
  f.record();
});
test('no audio or storage still supports a full perfect run, failure, and replay',()=>{
  const f=fixture({denied:true});const {get,click,time,key}=f;
  click('start-button');f.start();
  let m=f.observe();for(const n of m.chart){time((m.songStart+n.time)*1000,true);key(keys[n.lane]);}
  time((m.songStart+30.2)*1000,true);assert.equal(get('result-grade').textContent,'AAA');assert.equal(get('result-accuracy').textContent,'100%');
  assert.ok(+get('best-score').textContent>0);
  click('replay-button');f.start();assert.equal(get('score').textContent,'0000000'); m=f.observe(); const replayNote=m.chart[0]; time((m.songStart+replayNote.time)*1000,true); key(keys[replayNote.lane]); assert.equal(get('perfect-count').textContent,'1'); const loss=fixture();loss.click('opt1');loss.click('start-button');loss.start();m=loss.observe();loss.time((m.songStart+29)*1000,true);
  assert.equal(loss.get('result-grade').textContent,'F');assert.equal(loss.get('result-title').textContent,'KEEP PRACTICING.'); loss.click('replay-button');loss.start();m=loss.observe();const retry=m.chart[0];loss.time((m.songStart+retry.time)*1000,true);loss.key(keys[retry.lane]);assert.equal(loss.get('perfect-count').textContent,'1');loss.record();
  f.record();
});
test.after(()=>{const {lines,branches}=combined.getCoverageSummary().toJSON();console.log('Whole authored game: '+lines.covered+'/'+lines.total+' lines, '+branches.covered+'/'+branches.total+' branches.');});

test('mixed timing can clear with C, while false taps and paused inputs do not score',()=>{
  const f=fixture(),{click,get,key,time,emit,doc,win}=f;
  click('opt0');click('start-button');f.start();
  const m=f.observe();
  time((m.songStart+1)*1000,true);
  key('ArrowLeft');assert.equal(get('score').textContent,'0000000');
  emit(doc,'keyup',{key:'ArrowLeft'});assert.equal(get('receptor0').classes.has('is-lit'),false);
  click('pause-button');assert.equal(f.observe().state,'paused');key('ArrowUp');assert.equal(get('score').textContent,'0000000');
  click('pause-button');assert.equal(f.observe().state,'playing');
  get('playfield').clientHeight=350;emit(win,'resize');assert.equal(doc.documentElement.style['--hit-line'],'280px');
  const count=Math.ceil(m.chart.length*.65);
  for(const n of m.chart.slice(0,count)){time((m.songStart+n.time+.08)*1000,true);key(keys[n.lane]);}
  time((m.songStart+30.2)*1000,true);
  assert.equal(get('result-title').textContent,'NICE MOVES.');assert.equal(get('result-grade').textContent,'C');
  assert.equal(Number(get('great-count').textContent),count);assert.equal(Number(get('miss-count').textContent),m.chart.length-count);
  const life=Number(get('life-text').textContent.slice(0,-1));assert.ok(life>20&&life<=40);
  f.record();
});
