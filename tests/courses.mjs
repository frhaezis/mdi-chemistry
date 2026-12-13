import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const load=async file=>JSON.parse(await readFile(new URL('../site/data/'+file+'.json',import.meta.url)));
for(const name of ['biology-oge','biology-ege','chemistry-ege','physics-ege']){
  const lessons=await load(name+'-lessons'),topics=await load(name+'-topics');
  const ids=topics.flatMap(section=>section.topics.map(([id])=>id));
  assert.deepEqual(ids.sort(),Object.keys(lessons).sort());
  const prompts=new Set();
  for(const [id,lesson] of Object.entries(lessons)){
    assert.ok(lesson.theory && lesson.example && lesson.tasks.length>=2,id);
    for(const {q,options,correct,why} of lesson.tasks){
      assert.ok(q && why && !prompts.has(q),id);
      assert.ok(Number.isInteger(correct)&&options[correct],q);
      assert.equal(options.length,new Set(options).size,q);
      prompts.add(q);
    }
  }
  if(name.endsWith('ege')){
    for(const ex of await load(name+'-workshop')){
      assert.ok(ex.criteria?.length||ex.hint&&ex.diagnosis,ex.name);
      assert.ok(ex.transfer?.why&&ex.transfer?.hint&&Number.isFinite(ex.transfer?.answer),ex.name);
      for(const correct of ex.answers??[])assert.ok(!Object.hasOwn(ex.diagnosis,correct),ex.name);
    }
  }
  console.log(name,ids.length,prompts.size);
}
