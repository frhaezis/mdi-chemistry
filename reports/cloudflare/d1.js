// Adapt the application's existing storage contract to D1. Conditions are
// part of individual SQL statements, so concurrent writes cannot lose updates.
export function d1Bucket(db) {
  const table = 'elementarium_records';
  const descriptor = row => ({
    key: row.record_key,
    etag: row.etag,
    httpEtag: JSON.stringify(row.etag),
    customMetadata: JSON.parse(row.metadata_json),
  });
  return {
    async head(key) {
      const row = await db.prepare(`SELECT record_key, etag, metadata_json FROM ${table} WHERE record_key = ?`).bind(key).first();
      return row ? descriptor(row) : null;
    },
    async get(key) {
      const row = await db.prepare(`SELECT record_key, value_json, etag, metadata_json FROM ${table} WHERE record_key = ?`).bind(key).first();
      return row ? {...descriptor(row), json: async () => JSON.parse(row.value_json)} : null;
    },
    async put(key,value,{onlyIf,customMetadata={}} = {}) {
      const etag = crypto.randomUUID(), metadata = JSON.stringify(customMetadata);
      const expected = onlyIf?.get('if-match'), absent = onlyIf?.get('if-none-match');
      let result;
      if(expected){
        if(!/^"[0-9a-f-]{36}"$/.test(expected))return null;
        result = await db.prepare(`UPDATE ${table} SET value_json = ?, etag = ?, metadata_json = ?
          WHERE record_key = ? AND etag = ?`).bind(value,etag,metadata,key,expected.slice(1,-1)).run();
      }else if(absent === '*'){
        result = await db.prepare(`INSERT INTO ${table} (record_key,value_json,etag,metadata_json) VALUES (?,?,?,?)
          ON CONFLICT(record_key) DO NOTHING`).bind(key,value,etag,metadata).run();
      }else{
        if(absent)throw new Error('Unsupported storage precondition');
        result = await db.prepare(`INSERT INTO ${table} (record_key,value_json,etag,metadata_json) VALUES (?,?,?,?)
          ON CONFLICT(record_key) DO UPDATE SET value_json=excluded.value_json,etag=excluded.etag,metadata_json=excluded.metadata_json`)
          .bind(key,value,etag,metadata).run();
      }
      return result.meta.changes===1?{key,etag,httpEtag:JSON.stringify(etag),customMetadata}:null;
    },
    async list({prefix,limit=250,cursor}) {
      const take = Math.max(1,Math.min(Number(limit)||250,1000));
      const {results} = cursor === undefined
        ? await db.prepare(`SELECT record_key, etag, metadata_json FROM ${table}
          WHERE record_key >= ? AND record_key < ? ORDER BY record_key LIMIT ?`).bind(prefix,prefix+'\uffff',take+1).all()
        : await db.prepare(`SELECT record_key, etag, metadata_json FROM ${table}
          WHERE record_key >= ? AND record_key < ? AND record_key > ? ORDER BY record_key LIMIT ?`).bind(prefix,prefix+'\uffff',cursor,take+1).all();
      const truncated = results.length>take, objects = results.slice(0,take).map(descriptor);
      return {objects,truncated,...(truncated?{cursor:objects.at(-1).key}:{})};
    }
  };
}
