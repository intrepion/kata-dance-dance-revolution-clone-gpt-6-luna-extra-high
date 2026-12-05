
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
