import {test} from 'node:test';
import assert from 'node:assert/strict';
import {d1Bucket} from './d1.js';
import {sqliteD1} from './sqlite.mjs';

test('D1 preserves conditional writes, report metadata and cursor boundaries',async()=>{
  const storage=d1Bucket(sqliteD1()),prefix='submission/v1/demo/';
  const key=prefix+'x', create=new Headers({'If-None-Match':'*'});
  assert.equal(await storage.get(key),null);
  const a=await storage.put(key,'{"test":1}',{onlyIf:create,customMetadata:{report:'initial'}});
  assert.equal(await storage.put(key,'{}',{onlyIf:create}),null);
  assert.deepEqual(await (await storage.get(key)).json(),{test:1});
  assert.equal((await storage.head(key)).customMetadata.report,'initial');
  const match=new Headers({'If-Match':a.httpEtag});
  const candidates=await Promise.all([
    storage.put(key,'{"test":2}',{onlyIf:match}),
    storage.put(key,'{"test":3}',{onlyIf:match})
  ]);
  assert.equal(candidates.filter(Boolean).length,1);
  await storage.put(prefix+'y','{}');await storage.put(prefix+'z','{}');
  await storage.put('submission/v1/demo-other/x','{}');
  const page=await storage.list({prefix,limit:2});
  assert.deepEqual(page.objects.map(x=>x.key),[prefix+'x',prefix+'y']);
  assert.equal(page.truncated,true);
  const next=await storage.list({prefix,limit:2,cursor:page.cursor});
  assert.deepEqual(next.objects.map(x=>x.key),[prefix+'z']);
  assert.equal(next.truncated,false);
});
