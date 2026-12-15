
test('keyboard shortcuts pause/resume, lock chart selection and allow recovery after a missed tap', () => {
  const f = fixture({audio: true});
  const {get, key, click, emit, doc, time} = f;
  const keysByLane = ['A', 's', 'W', 'd'];
  get('opt0').dataset.difficulty = 'invalid';
  click('opt0');
  assert.match(get('difficulty-label').innerHTML, /BASIC/);
  key('p');
  assert.equal(f.observe().state, 'ready');
  key('Enter');
  key('Escape');
  assert.equal(f.observe().state, 'countdown');
  f.start();
  const {chart, songStart} = f.observe();
  const first = chart[0];
  time((songStart - .02)*1000, true);
  key('P');
  assert.equal(f.observe().state, 'paused');
  click('opt2');
  assert.match(get('difficulty-label').innerHTML, /BASIC/);
  doc.hidden = false;
  emit(doc, 'visibilitychange');
  assert.equal(f.observe().state, 'paused');
  key('Escape');
  assert.equal(f.observe().state, 'playing');
  emit(doc, 'keyup', {key: 'Escape'});
  time((songStart + first.time - .25)*1000, true);
  key(keysByLane[first.lane]);
  assert.equal(get('score').textContent, '0000000');
  time((songStart + first.time)*1000, true);
  key(keysByLane[first.lane]);
  assert.equal(get('perfect-count').textContent, '1');
  assert.equal(get('miss-count').textContent, '0');
  f.record();
});

test('result grades and performance feedback follow mixed judgment weights', () => {
  for (const [hitFraction, delay, weight, grade] of [[.93, 0, 1, 'AA'], [.89, 0, 1, 'AA'], [1, .08, .75, 'A'], [.8, .08, .75, 'B']]) {
    const f = fixture();
    f.key('Enter');
    f.start();
    const {chart, songStart} = f.observe();
    const hitCount = Math.round(chart.length * hitFraction);
    for (const note of chart.slice(0, hitCount)) {
      f.time((songStart + note.time + delay)*1000, true);
      f.key(keys[note.lane]);
    }
    f.time((songStart + 30.2)*1000, true);
    const accuracy = Math.round(100 * hitCount * weight / chart.length);
    assert.equal(f.get('result-accuracy').textContent, accuracy + '%');
    assert.equal(f.get('result-grade').textContent, grade);
    assert.equal(f.get('result-title').textContent, accuracy >= 90 ? 'FLOOR DESTROYED.' : 'NICE MOVES.');
    assert.equal(Number(f.get('result-combo').textContent), hitCount);
    f.record();
  }
});


test('missing markup and ResizeObserver exercise browser bootstrap boundaries', () => {
  assert.throws(()=>fixture({missing:'playfield'}), /Missing element #playfield/);
  const f=fixture({saved:null,hidden:true,observeResize:true});
  assert.equal(f.get('best-score').textContent,'0000000');
  const field=f.get('playfield');
  field.clientHeight=420;
  f.resize(field);
  assert.equal(f.doc.documentElement.style['--hit-line'],'336px');
  f.record();
});

test('audio ends even if the display stalls, and old callbacks ignore a pause', () => {
  const f=fixture({audio:true});
  f.click('resume-button');
  f.click('start-button');
  f.click('start-button'); // A queued duplicate must not restart countdown.
  f.start();
  const {songStart,audioContext}=f.observe();
  const queuedFrame=f.nextFrame(),queuedAudio=f.audioSchedule();
  assert.equal(typeof queuedFrame,'function');
  assert.equal(typeof queuedAudio,'function');
  f.key('Enter');
  assert.equal(f.observe().state,'playing','Enter must not reset a live stage');
  f.key('Escape');
  const visibleScore=f.get('score').textContent,scheduled=f.osc.length;
  queuedFrame();queuedAudio();
  assert.equal(f.get('score').textContent,visibleScore);
  assert.equal(f.osc.length,scheduled);
  audioContext.state='suspended';
  f.click('resume-button');
  assert.equal(audioContext.state,'running');
  f.time((songStart+30.3)*1000);
  assert.equal(f.audioSchedule(),undefined,'scheduler stops without relying on animation frames');
  f.time((songStart+30.3)*1000,true);
  assert.equal(f.observe().state,'finished');
  f.key('Enter');
  assert.equal(f.observe().state,'countdown');
  const noteNode=f.get('lane'+f.observe().chart[0].lane).children.at(-1);
  assert.ok(parseFloat(noteNode.style['--note-phase-delay']) < -f.observe().chart[0].time);
  f.record();
});

test('sound helpers are silent without audio and use a default sine with audio', () => {
  const mute=fixture();
  mute.fixtureTone(); mute.fixtureDrum();
  assert.deepEqual(mute.osc,[]);
  mute.record();
  const sound=fixture({audio:true});
  sound.key('Enter');
  sound.fixtureTone();
  assert.equal(sound.osc.at(-1),'sine');
  sound.record();
});

test('a zero-height field remeasures and judgments survive absent visual notes', () => {
  const f=fixture();
  f.get('playfield').clientHeight=0;
  f.click('start-button'); f.start();
  const {chart,songStart}=f.observe();
  f.get('playfield').clientHeight=300;
  f.time((songStart+0.4)*1000,true);
  assert.equal(f.doc.documentElement.style['--hit-line'],'240px');
  f.clearFixtureNotes();
  f.time((songStart+chart[0].time)*1000,true);
  f.key(keys[chart[0].lane]);
  assert.equal(f.get('perfect-count').textContent,'1');
  f.time((songStart+30.5)*1000,true);
  assert.ok(Number(f.get('miss-count').textContent)>0);
  assert.equal(f.get('result-combo').textContent,'1');
  f.record();
  const empty=fixture();
  empty.finishEmptyFixtureChart();
  assert.equal(empty.get('result-accuracy').textContent,'0%');
  empty.record();
});
