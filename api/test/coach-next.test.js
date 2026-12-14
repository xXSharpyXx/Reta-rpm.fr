/* The `next` job: the payload of a finished workout, the prompt that reaches the provider, and
 * the pipeline from answer to proposal. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { tempData } from './helpers.mjs';

tempData();
const payloadLib = await import('../coach/core/payload.js');
const { runPipeline } = await import('../coach/core/pipeline.js');
const { SCHEMAS } = await import('../coach/core/schemas.js');

const set = (w, r, extra = {}) => ({ w, r, done: true, ...extra });
const past = d => ({ id: 'p' + d, d, name: 'Push', entries: [{ id: '0025', sets: [set(55, 8), set(55, 8), set(55, 7)] }] });
const S = {
  unit: 'kg',
  routines: [{ id: 'r1', name: 'Push', ex: [{ id: '0025', sets: 3, reps: 8, repsMin: 8, repsMax: 10, weight: 60, inc: 2.5 }] }],
  workouts: [
    past('2026-11-20'), past('2026-11-24'),
    { id: 'w3', d: '2026-11-28', name: 'Push', note: 'tired', entries: [
      { id: '0025', note: 'mal de dos', sets: [set(60, 8), set(60, 8), set(50, 6, { type: 'drop' })] },
      { id: '0300', sets: [{ min: 20, done: true }] },
    ] },
  ],
};
const build = () => payloadLib.build(S, { handle: 'h'.repeat(16), kind: 'next', workoutId: 'w3' });

test('next payload: each exercise with mode, top, plan, notes and earlier sessions', () => {
  const p = build();
  assert.equal(p.task, 'next');
  assert.equal(p.library, undefined);
  const bench = p.session.entries.find(e => e.id === '0025');
  assert.equal(bench.mode, 'reps');
  assert.equal(bench.top, 60, 'the drop set does not set the top weight');
  assert.equal(bench.inc, 2.5);
  assert.equal(bench.plan.repsMax, 10);
  assert.equal(bench.note, 'mal de dos');
  assert.equal(bench.today[2].type, 'drop');
  assert.equal(bench.previous.length, 2);
  assert.equal(p.session.note, 'tired');
  assert.equal(p.session.entries.find(e => e.id === '0300').mode, 'cardio');
});

test('next payload: no workout means no session', () => {
  assert.equal(payloadLib.build({ ...S, workouts: [] }, { handle: 'h'.repeat(16), kind: 'next' }).session, null);
});

test('next pipeline: the next rules and schema reach the provider, a proposal comes back', async () => {
  const calls = [];
  const answer = { coach_contract: 1, summary: 'Up a step.', exercises: [{ id: '0025', weight: 62.5, reps: 8, sets: 3, reason: 'all reps at RIR 1' }, { id: '0300', minutes: 22, reason: 'easy' }] };
  const adapter = { spawns: false, async invoke(req) { calls.push(req); return { code: 0, text: JSON.stringify(answer) }; } };
  const r = await runPipeline({ adapter, cfg: {}, kind: 'next', payload: build() });
  assert.equal(r.ok, true);
  assert.equal(r.result.exercises.length, 2);
  assert.match(calls[0].system, /# Task: decide the next session/);
  assert.equal(calls[0].schema, SCHEMAS.next);
});

test('next pipeline: a swap is refused, one repair round, then a failure', async () => {
  let n = 0;
  const bad = { coach_contract: 1, summary: 's', exercises: [{ id: '0025', weight: 60, replaceWith: '9999' }] };
  const adapter = { spawns: false, async invoke() { n++; return { code: 0, text: JSON.stringify(bad) }; } };
  const r = await runPipeline({ adapter, cfg: {}, kind: 'next', payload: build() });
  assert.equal(r.ok, false);
  assert.equal(n, 2);
});
