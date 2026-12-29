import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { findMapping,validateMapping,mappingSuggestions,mappingKey } from '../src/core/activityMapper.ts';
import { initializeActivityMappings,writeActivityMapping,removeActivityMapping } from '../src/core/activityMappingStorage.ts';
import { decodeCloudResult,extractActivities,categorizeNamedActivity } from '../src/core/extraction.ts';
import { subcategoryTotals,storedSubcategory } from '../src/core/subcategories.ts';
import { DEFAULT_CATEGORIES as cats,type Activity } from '../src/core/domain.ts';
const date='2026-12-29',key='gsk_mock';
const sleep=validateMapping({activity:'Sleep',categoryId:'productive',subcategory:'Recovery & Rest'},cats);
const code=validateMapping({activity:'Coding',categoryId:'personal',subcategory:'Deep Work'},cats);
const noFetch:typeof fetch=async()=>{throw new Error('Unexpected network call');};
const mock=(activities:object[])=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({activities,question:null})}}]}));
test('mapping is case-insensitive and handles common inflections, without matching unrelated phrases',()=>{
 assert.equal(findMapping('I slept',[sleep],cats),sleep);
 assert.equal(findMapping('CODED',[code],cats),code);
 assert.equal(findMapping('coding interview',[code],cats),undefined);
 assert.equal(findMapping('Coding',[code],cats.filter(c=>c.id!=='personal')),undefined);
 assert.equal(mappingKey('constructor'),'constructor');
});
test('all mapped natural-language logs bypass cloud including exact subcategories',async()=>{
 const rows=await extractActivities('1am to 5am I slept then coded for 1hr',date,cats,{},key,noFetch,{lastEnd:null,nowMinute:600,isToday:true},[sleep,code]);
 assert.deepEqual(rows.map(d=>[d.categoryId,d.subcategory,d.minutes,d.startMinute]),[['productive','Recovery & Rest',240,60],['personal','Deep Work',60,300]]);
});
test('mixed local parse sends only unmapped activity to Groq, preserving mapping and times',async()=>{
 let calls=0;
 const fetcher:typeof fetch=async(_,init)=>{calls++;const body=JSON.parse(String(init?.body));const given=JSON.parse(body.messages[1].content);assert.equal(given.text,'Walking for 30 minutes');return mock([{title:'Walking',minutes:30,startMinute:null,categoryId:'personal',subcategory:'Walking'}]);};
 const rows=await extractActivities('Coding for 1 hour then Walking for 30 minutes',date,cats,{},key,fetcher,{lastEnd:540,nowMinute:700,isToday:true},[code]);
 assert.equal(calls,1);assert.deepEqual(rows.map(d=>[d.categoryId,d.subcategory,d.startMinute]),[['personal','Deep Work',540],['personal','Walking',600]]);
});
test('complex cloud extraction cannot override explicit mapping and custom subcategory',async()=>{
 const rows=await extractActivities('I eventually fell asleep until the morning',date,cats,{'sleep':'timepass'},key,async()=>mock([{title:'Sleep',minutes:90,startMinute:0,categoryId:'personal',subcategory:'Sleep'}]),undefined,[sleep]);
 assert.equal(rows[0].categoryId,'productive');assert.equal(rows[0].subcategory,'Recovery & Rest');
 assert.equal(decodeCloudResult({activities:[{title:'Coding',minutes:60,startMinute:null,categoryId:'productive',subcategory:'Coding'}],question:null},date,cats,{'coding':'timepass'},[code])[0].categoryId,'personal');
});
test('manual and Live Log classification bypass Groq for mapped titles and call it for unknown titles',async()=>{
 assert.deepEqual(await categorizeNamedActivity('Coded',20,date,cats,{},[code],key,noFetch),{categoryId:'personal',subcategory:'Deep Work'});
 let calls=0;
 const result=await categorizeNamedActivity('Chores',20,date,cats,{},[code],key,async()=>{calls++;return mock([{title:'Chores',minutes:20,startMinute:null,categoryId:'personal',subcategory:'Cleaning'}]);});
 assert.equal(calls,1);assert.equal(result.categoryId,'personal');
});
test('custom subcategory is stored and reported verbatim; suggestions exclude existing mappings',()=>{
 const a:Activity={id:'1',title:'Coding',categoryId:'personal',subcategory:'Deep Work',date,startMinute:null,minutes:60,createdAt:1};
 assert.equal(storedSubcategory(a.title,a.subcategory),'Deep Work');
 assert.equal(subcategoryTotals([a],cats)[0].name,'Deep Work');
 assert.equal(mappingSuggestions([a],{},[code],cats).length,0);
 assert.deepEqual(mappingSuggestions([a],{},[],cats),[{activity:'Coding',categoryId:'personal',subcategory:'Deep Work'}]);
});
test('SQLite migration is additive, mappings persist and can be edited/deleted; duplicate normalized names rejected',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE categories(id TEXT PRIMARY KEY,name TEXT,color TEXT); CREATE TABLE activities(id TEXT PRIMARY KEY); INSERT INTO activities VALUES ('old')");
  for(const c of cats)db.prepare('INSERT INTO categories VALUES (?,?,?)').run(c.id,c.name,c.color);
  const adapter={execAsync:async(sql:string)=>db.exec(sql),getFirstAsync:async(sql:string,...args:string[])=>db.prepare(sql).get(...args)??null,getAllAsync:async(sql:string,...args:string[])=>db.prepare(sql).all(...args),runAsync:async(sql:string,...args:string[])=>db.prepare(sql).run(...args)} as unknown as Parameters<typeof initializeActivityMappings>[0];
  await initializeActivityMappings(adapter);
  await writeActivityMapping(adapter,code);
  await initializeActivityMappings(adapter);
  assert.equal(db.prepare('SELECT count(*) AS n FROM activities').get()?.n,1);
  assert.equal(db.prepare('SELECT subcategory FROM activity_mappings').get()?.subcategory,'Deep Work');
  await assert.rejects(writeActivityMapping(adapter,{...code,activity:'Coded'}),/already has a mapping/);
  await writeActivityMapping(adapter,{activity:'Code',categoryId:'productive',subcategory:'Focused Programming'},code.key);
  assert.equal(db.prepare('SELECT subcategory FROM activity_mappings').get()?.subcategory,'Focused Programming');
  await removeActivityMapping(adapter,code.key);
  assert.equal(db.prepare('SELECT count(*) AS n FROM activity_mappings').get()?.n,0);
  await writeActivityMapping(adapter,sleep);
  db.prepare('DELETE FROM categories WHERE id=?').run('productive');
  assert.equal(db.prepare('SELECT count(*) AS n FROM activity_mappings').get()?.n,0);
 }finally{db.close();}
});
