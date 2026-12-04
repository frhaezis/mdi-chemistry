// Use real SQLite for local tests and map its prepared statements to the D1 API.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

export function sqliteD1(){
  const local=new DatabaseSync(':memory:');
  local.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
  return {prepare(sql){
    const stmt=local.prepare(sql);
    return {bind(...args){return {
      async first(){return stmt.get(...args)??null},
      async run(){return {meta:{changes:Number(stmt.run(...args).changes)}}},
      async all(){return {results:stmt.all(...args)}},
    }}};
  }};
}
