'use strict';
// Where shared stories live. MongoDB in real use; an in-memory store for tests.
// Without MONGODB_URI, sharing is simply off and the rest of the app works.

class StoreError extends Error {
  constructor() { super('share_unavailable'); this.code = 'share_unavailable'; }
}

function createShares({ uri, dbName = 'nanikahani' } = {}) {
  if (typeof uri !== 'string' || !uri.trim()) return { enabled: false };

  let ready = null;
  function collection() {
    if (!ready) {
      ready = (async () => {
        const { MongoClient } = require('mongodb');
        const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000 });
        await client.connect();
        const col = client.db(dbName).collection('shares');
        // MongoDB deletes a share soon after expiresAt. That can be late,
        // so every read also checks expiresAt in code.
        await col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
        return col;
      })();
      ready.catch(() => { ready = null; }); // try again on the next request
    }
    return ready;
  }

  // Never pass the driver's error on: its message can contain the address.
  async function run(fn) {
    try { return await fn(await collection()); } catch { throw new StoreError(); }
  }

  return {
    enabled: true,
    insert: (doc) => run((c) => c.insertOne(doc)),
    find: (id) => run(async (c) => {
      const doc = await c.findOne({ _id: id });
      if (doc && Array.isArray(doc.recording)) {
        doc.recording = doc.recording.map((p) => ({ mime: p.mime, buf: Buffer.from(p.buf.buffer ?? p.buf) }));
      }
      return doc;
    }),
    setResult: (id, result, now) => run(async (c) => (await c.updateOne({ _id: id, expiresAt: { $gt: new Date(now) } }, { $set: { result } })).matchedCount === 1),
    remove: (id, ownerHash) => run(async (c) => (await c.deleteOne({ _id: id, ownerHash })).deletedCount === 1),
  };
}

// Same shape as the MongoDB store. `down: true` acts like a broken database.
function createMemoryShares({ down = false } = {}) {
  const docs = new Map();
  const check = () => { if (store.down) throw new StoreError(); };
  const store = {
    enabled: true,
    down,
    docs,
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
