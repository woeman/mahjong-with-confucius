import test from 'node:test';
import assert from 'node:assert/strict';
import { winWalkthrough } from '../../src/ui/walkthrough.js';
import { speechText } from '../../src/ui/voice.js';
import { scoreHand } from '../../src/engine/scoring.js';

test('walkthrough: sets, winning tile, faan and a tip', () => {
  const score = scoreHand({ concealed: 'm1 m2 m3 m4 m5 m6 m7 m8 m9 m2 m2'.split(' '), melds: [{ type: 'pung', kinds: ['dR', 'dR', 'dR'], exposed: true }], winTile: 'm3', selfDrawn: false, seatWind: 'wS', roundWind: 'wE' });
  const r = { type: 'win', winner: 1, from: 0, selfDrawn: false, winTile: 'm3', score, melds: [[], [{ type: 'pung', kinds: ['dR', 'dR', 'dR'] }], [], []] };
  const steps = winWalkthrough(r, ['You', 'Laozi', 'Zhuangzi', 'Buddha'], 0);
  assert.equal(steps.length, 4);
  assert.match(steps[0].text, /pung/);
  assert.match(steps[1].text, /you threw it/);
  assert.match(steps[2].title, /faan/);
  assert.match(steps[3].text, /Characters/);
});

test('speech text: tiles named once, no markup or Chinese', () => {
  assert.equal(speechText('I would discard the **5 Dots** [[p5]].'), 'I would discard the 5 Dots.');
  assert.equal(speechText('Keep [[dR]] — 好!'), 'Keep Red Dragon!');
  assert.ok(!/[\u3400-\u9fff*\[]/.test(speechText('**Win!** 食糊 [[m5]]')));
});
