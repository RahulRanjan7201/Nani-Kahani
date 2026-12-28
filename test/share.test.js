'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp, piece, webm, SAMPLE_LESSON, sealFor } = require('./helpers');
const { createMemoryShares, createShares } = require('../db');
const { hashKey } = require('../share-routes');

const DAY = 24 * 60 * 60 * 1000;

function shareBody(extra = {}) {
  return {
    lesson: SAMPLE_LESSON, translation: null, storyLang: 'hi-IN', childLang: 'en-IN',
    elder: 'nani', nickname: 'Aarav', recording: [piece()],
    seal: sealFor({ lesson: SAMPLE_LESSON, storyLang: 'hi-IN', childLang: 'en-IN' }), ...extra,
  };
}

async function setup(t, opts = {}) {
  const clock = { t: Date.UTC(2026, 11, 27) };
  const shares = opts.shares || createMemoryShares();
  const app = await startApp({ shares, now: () => clock.t });
  t.after(app.close);
  return { app, shares, clock };
}

test('create a share, then open it on another phone', async (t) => {
  const { app, shares } = await setup(t);
  const made = await app.api('POST', '/api/share', shareBody());
  assert.equal(made.status, 201);
  assert.match(made.json.id, /^[A-Za-z0-9_-]{22}$/);
  assert.match(made.json.ownerKey, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(made.json.id, made.json.ownerKey);
  assert.equal(made.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(made.headers.get('cache-control'), 'no-store');

  // Only a hash of the owner key is stored.
  const doc = shares.docs.get(made.json.id);
  assert.equal(doc.ownerHash, hashKey(made.json.ownerKey));
  assert.ok(!JSON.stringify(doc).includes(made.json.ownerKey));

  const before = { ...app.fake.calls };
  const opened = await app.api('GET', `/api/share/${made.json.id}`);
  assert.equal(opened.status, 200);
  assert.equal(opened.json.lesson.title, SAMPLE_LESSON.title);
  assert.equal(opened.json.nickname, 'Aarav');
  assert.equal(opened.json.elder, 'nani');
  assert.equal(opened.json.recording[0].data, piece().data);
  assert.equal(opened.json.ownerHash, undefined);
  assert.equal(opened.json.result, undefined);
  assert.equal(opened.headers.get('x-robots-tag'), 'noindex, nofollow');
  // Opening a link never makes a lesson again.
  assert.deepEqual(app.fake.calls, before);

  const page = await app.api('GET', `/s/${made.json.id}`);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(page.headers.get('cache-control'), 'no-store');
});

test('wrong and odd ids look like a missing story', async (t) => {
  const { app } = await setup(t);
  assert.equal((await app.api('GET', '/api/share/AAAAAAAAAAAAAAAAAAAAAA')).status, 404);
  assert.equal((await app.api('GET', '/api/share/short')).status, 404);
  assert.equal((await app.api('GET', '/api/share/%7B%22%24ne%22%3A1%7D')).status, 404);
});

test('an expired link is gone even before MongoDB deletes it', async (t) => {
  const { app, clock } = await setup(t);
  const made = await app.api('POST', '/api/share', shareBody());
  clock.t += 7 * DAY - 1000;
  assert.equal((await app.api('GET', `/api/share/${made.json.id}`)).status, 200);
  clock.t += 2000;
  const late = await app.api('GET', `/api/share/${made.json.id}`);
  assert.equal(late.status, 404);
  assert.equal(late.json.error, 'not_found');
  assert.equal((await app.api('POST', `/api/share/${made.json.id}/result`, { heard: 1, right: 1, total: 3 })).status, 404);
});

test('result: the child sends counts, only the owner can read them', async (t) => {
  const { app, shares, clock } = await setup(t);
  const made = await app.api('POST', '/api/share', shareBody());
  const { id, ownerKey } = made.json;

  const empty = await app.api('GET', `/api/share/${id}/result`, undefined, { 'x-owner-key': ownerKey });
  assert.equal(empty.status, 200);
  assert.equal(empty.json.result, null);

  clock.t += 60 * 1000;
  const told = await app.api('POST', `/api/share/${id}/result`, { heard: 4, right: 2, total: 3, transcript: 'child said this', finishedAt: 'x' });
  assert.equal(told.status, 200);
  const stored = shares.docs.get(id).result;
  assert.deepEqual(Object.keys(stored).sort(), ['finishedAt', 'heard', 'right', 'total']);
  assert.equal(stored.finishedAt, new Date(clock.t).toISOString());

  const read = await app.api('GET', `/api/share/${id}/result`, undefined, { 'x-owner-key': ownerKey });
  assert.deepEqual(read.json.result, stored);

  // Bad counts are refused.
  for (const bad of [{ heard: 1, right: 4, total: 3 }, { heard: 9, right: 1, total: 3 }, { heard: '1', right: 1, total: 3 }, { heard: 1, right: { $gt: 0 }, total: 3 }]) {
    assert.equal((await app.api('POST', `/api/share/${id}/result`, bad)).status, 400);
  }
});

test('wrong owner key cannot read the result or stop sharing', async (t) => {
  const { app } = await setup(t);
  const { id } = (await app.api('POST', '/api/share', shareBody())).json;
  const other = 'B'.repeat(43);
  assert.equal((await app.api('GET', `/api/share/${id}/result`)).status, 403);
  assert.equal((await app.api('GET', `/api/share/${id}/result`, undefined, { 'x-owner-key': other })).status, 403);
  assert.equal((await app.api('DELETE', `/api/share/${id}`, undefined, { 'x-owner-key': other })).status, 403);
  assert.equal((await app.api('GET', `/api/share/${id}`)).status, 200);
});

test('stop sharing deletes the share', async (t) => {
  const { app, shares } = await setup(t);
  const { id, ownerKey } = (await app.api('POST', '/api/share', shareBody())).json;
  const del = await app.api('DELETE', `/api/share/${id}`, undefined, { 'x-owner-key': ownerKey });
  assert.equal(del.status, 200);
  assert.equal(shares.docs.size, 0);
  assert.equal((await app.api('GET', `/api/share/${id}`)).status, 404);
  assert.equal((await app.api('DELETE', `/api/share/${id}`, undefined, { 'x-owner-key': ownerKey })).status, 404);
});

test('bad and oversized audio are refused', async (t) => {
  const { app, shares } = await setup(t);
  const fake = Buffer.from('<script>alert(1)</script> not audio').toString('base64');
  assert.equal((await app.api('POST', '/api/share', shareBody({ recording: [{ mime: 'audio/webm', data: fake }] }))).json.error, 'bad_audio');
  assert.equal((await app.api('POST', '/api/share', shareBody({ recording: [{ mime: 'video/mp4', data: piece().data }] }))).json.error, 'bad_audio');
  assert.equal((await app.api('POST', '/api/share', shareBody({ recording: [] }))).json.error, 'bad_audio');
  const big = await app.api('POST', '/api/share', shareBody({ recording: [piece(webm(2 * 1024 * 1024)), piece(webm(1024 * 1024 + 1))] }));
  assert.equal(big.status, 413);
  const huge = await app.api('POST', '/api/share', shareBody({ recording: [piece(webm(5 * 1024 * 1024))] }));
  assert.equal(huge.status, 413);
  assert.equal(shares.docs.size, 0);
});

test('other bad input is refused and only strings are accepted', async (t) => {
  const { app, shares } = await setup(t);
  const cases = [
    shareBody({ lesson: { ...SAMPLE_LESSON, title: { $ne: '' } } }),
    shareBody({ nickname: { $gt: '' } }),
    shareBody({ elder: 'boss' }),
    shareBody({ childLang: { $in: ['en-IN'] } }),
    shareBody({ translation: { title: 'x' } }),
  ];
  for (const body of cases) assert.equal((await app.api('POST', '/api/share', body)).status, 400);
  assert.equal(shares.docs.size, 0);
});

test('no database: sharing is off, lessons still work', async (t) => {
  const app = await startApp({ shares: createShares({ uri: '' }) });
  t.after(app.close);
  assert.equal((await app.api('GET', '/api/config')).json.sharing, false);
  const res = await app.api('POST', '/api/share', shareBody());
  assert.equal(res.status, 503);
  assert.equal(res.json.error, 'sharing_off');
  assert.equal((await app.api('GET', '/api/share/AAAAAAAAAAAAAAAAAAAAAA')).json.error, 'sharing_off');
  const made = await app.api('POST', '/api/lesson', { transcript: 'एक कहानी', childLang: 'hi-IN', elder: 'nani' });
  assert.equal(made.status, 200);
});

test('database down: a clear error, nothing leaks', async (t) => {
  const { app } = await setup(t, { shares: createMemoryShares({ down: true }) });
  assert.equal((await app.api('GET', '/api/config')).json.sharing, true);
  const res = await app.api('POST', '/api/share', shareBody());
  assert.equal(res.status, 503);
  assert.deepEqual(res.json, { error: 'share_unavailable' });
  assert.equal((await app.api('GET', '/api/share/AAAAAAAAAAAAAAAAAAAAAA')).status, 503);
});

test('a real MongoDB address that is down fails cleanly', async (t) => {
  const shares = createShares({ uri: 'mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=300' });
  const app = await startApp({ shares });
  t.after(app.close);
  const res = await app.api('GET', '/api/share/AAAAAAAAAAAAAAAAAAAAAA');
  assert.equal(res.status, 503);
  assert.ok(!res.text.includes('127.0.0.1'));
});
