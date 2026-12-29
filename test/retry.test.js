'use strict';
// What happens when Sarvam is busy, down, slow, or out of credits.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp, passFor } = require('./helpers');

const ask = (app, text = 'ek') => app.api('POST', '/api/which-language', { text });
const quiet = (t) => { const said = []; t.mock.method(console, 'warn', (...a) => said.push(a.join(' '))); return said; };

test('busy or down: tried again, up to 3 times', async (t) => {
  quiet(t);
  const app = await startApp();
  t.after(app.close);
  const s = app.fake.state;
  for (const status of [429, 500, 502, 503]) {
    s.trouble = [{ status }, { status }];
    assert.equal((await ask(app)).status, 200, String(status));
  }
  s.trouble = [{ drop: true }];
  assert.equal((await ask(app)).status, 200, 'a broken connection');
  s.tried = 0;
  s.trouble = Array.from({ length: 5 }, () => ({ status: 503, code: 'model_overloaded' }));
  assert.equal((await ask(app)).json.error, 'sarvam_busy');
  assert.equal(s.tried, 3);
});

test('no credits left: said at once, never tried again, whatever the status', async (t) => {
  const said = quiet(t);
  const app = await startApp();
  t.after(app.close);
  const s = app.fake.state;
  for (const answer of [{ status: 402, code: 'insufficient_quota_error' }, { status: 402 }, { status: 429, code: 'insufficient_quota_error' }, { status: 429, code: 'seat_budget_exhausted_error' }]) {
    s.tried = 0;
    s.trouble = [answer, answer];
    const res = await ask(app);
    assert.equal(res.status, 503);
    assert.deepEqual(res.json, { error: 'no_credits' });
    assert.equal(s.tried, 1);
  }
  assert.ok(said.includes('sarvam error: 402 insufficient_quota_error'));
  assert.ok(!said.join().includes('secret words'), "Sarvam's message is not logged");
});

test('a mistake in the request or the key is not tried again', async (t) => {
  quiet(t);
  const app = await startApp();
  t.after(app.close);
  const s = app.fake.state;
  for (const [answer, error] of [[{ status: 400 }, 'sarvam_failed'], [{ status: 422 }, 'sarvam_failed'], [{ status: 403, code: 'invalid_api_key_error' }, 'no_key']]) {
    s.tried = 0;
    s.trouble = [answer, answer];
    assert.equal((await ask(app)).json.error, error);
    assert.equal(s.tried, 1);
  }
});

test('Retry-After is kept to, or given up if it is too long', async (t) => {
  quiet(t);
  const app = await startApp({ sarvamOptions: { timeoutMs: 3000 } });
  t.after(app.close);
  const s = app.fake.state;
  s.trouble = [{ status: 429, after: 1 }];
  let from = Date.now();
  assert.equal((await ask(app)).status, 200);
  assert.ok(Date.now() - from >= 990);
  s.trouble = [{ status: 429, after: 60 }];
  from = Date.now();
  assert.equal((await ask(app)).json.error, 'sarvam_busy');
  assert.ok(Date.now() - from < 900);
});

test('a slow answer ends at the time limit and is not sent again', async (t) => {
  quiet(t);
  const app = await startApp({ sarvamOptions: { timeoutMs: 300 } });
  t.after(app.close);
  app.fake.state.delay = 1000;
  const from = Date.now();
  assert.equal((await ask(app)).json.error, 'sarvam_unreachable');
  assert.ok(Date.now() - from < 900);
  assert.equal(app.fake.calls.detect, 1);
});

test('a second try at a letter is not a second job, and the word list is saved only once', async (t) => {
  quiet(t);
  const app = await startApp();
  t.after(app.close);
  const s = app.fake.state;
  s.trouble = [{ status: 500 }];
  const data = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1)]).toString('base64');
  assert.equal((await app.api('POST', '/api/letter', { photo: { mime: 'image/jpeg', data }, lang: 'hi-IN', agree: true })).status, 200);
  assert.match(app.fake.last.headers['idempotency-key'], /^[0-9a-f-]{36}$/);
  const text = 'Nani lit a diya.';
  s.dictStatus = 500;
  assert.equal((await app.api('POST', '/api/speak', { text, lang: 'en-IN', elder: 'nani', pass: passFor(text, 'en-IN') })).status, 200);
});
