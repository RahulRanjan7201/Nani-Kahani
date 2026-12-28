'use strict';
// Where shared stories live. MongoDB in real use; an in-memory store for tests.
// Without MONGODB_URI, sharing is simply off and the rest of the app works.

class StoreError extends Error {
  constructor() { super('share_unavailable'); this.code = 'share_unavailable'; }
}

function createShares({ uri, dbName = 'nanikahani' } = {}) {
  if (typeof uri !== 'string' || !uri.trim()) return { enabled: false };

  let ready = null;
  function collections() {
    if (!ready) {
      ready = (async () => {
        const { MongoClient } = require('mongodb');
        const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000 });
        await client.connect();
        const shares = client.db(dbName).collection('shares');
        const counts = client.db(dbName).collection('dailyCounts');
        // MongoDB deletes a share soon after expiresAt. That can be late,
        // so every read also checks expiresAt in code.
        await shares.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
        await counts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
        return { shares, counts };
      })();
      ready.catch(() => { ready = null; }); // try again on the next request
    }
    return ready;
  }

  // Never pass the driver's error on: its message can contain the address.
  async function run(fn, name = 'shares') {
    try { return await fn((await collections())[name]); } catch { throw new StoreError(); }
  }

  return {
    enabled: true,
    insert: (doc) => run((c) => c.insertOne(doc)),
    find: (id) => run(async (c) => {
      const doc = await c.findOne({ _id: id });
      for (const part of ['recording', 'copy']) {
        if (doc && Array.isArray(doc[part])) doc[part] = doc[part].map((p) => ({ mime: p.mime, buf: Buffer.from(p.buf.buffer ?? p.buf) }));
      }
      return doc;
    }),
    setResult: (id, result, now) => run(async (c) => (await c.updateOne({ _id: id, expiresAt: { $gt: new Date(now) } }, { $set: { result } })).matchedCount === 1),
    remove: (id, ownerHash) => run(async (c) => (await c.deleteOne({ _id: id, ownerHash })).deletedCount === 1),
    // Adds to a daily count (see budget.js) and returns the new total.
    countUp: (id, n, expiresAt) => run(async (c) => (await c.findOneAndUpdate({ _id: id }, { $inc: { n }, $setOnInsert: { expiresAt } }, { upsert: true, returnDocument: 'after' })).n, 'counts'),
  };
}

// Same shape as the MongoDB store. `down: true` acts like a broken database.
function createMemoryShares({ down = false } = {}) {
  const docs = new Map();
  const counts = new Map();
  const check = () => { if (store.down) throw new StoreError(); };
  const store = {
    enabled: true,
    down,
    docs,
    async countUp(id, n) { check(); counts.set(id, (counts.get(id) || 0) + n); return counts.get(id); },
    async insert(doc) { check(); docs.set(doc._id, structuredClone(doc)); },
    async find(id) { check(); const d = docs.get(id); return d ? structuredClone(d) : null; },
    async setResult(id, result, now) {
      check();
      const d = docs.get(id);
      if (!d || d.expiresAt.getTime() <= now) return false;
      d.result = result;
      return true;
    },
    async remove(id, ownerHash) {
      check();
      const d = docs.get(id);
      if (!d || d.ownerHash !== ownerHash) return false;
      docs.delete(id);
      return true;
    },
  };
  return store;
}

module.exports = { createShares, createMemoryShares, StoreError };
