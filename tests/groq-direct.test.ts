import test from 'node:test';
import assert from 'node:assert/strict';
import { extractActivities,GROQ_MODELS } from '../src/core/extraction.ts';
import { DEFAULT_CATEGORIES } from '../src/core/domain.ts';
const date='2026-12-27';
const key='gsk_mock_test_only';
const payload={activities:[{title:'Sleep',minutes:240,startMinute:60,categoryId:'personal'},{title:'Exercise',minutes:60,startMinute:null,categoryId:'personal'}],question:null};
const ok=(content:unknown)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(content)},finish_reason:'stop'}]}),{status:200});
test('calls Groq directly with a supplied key, structured output and no server',async()=>{
 let calls=0;
 const fake:typeof fetch=async(url,init)=>{
  calls++;assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(new Headers(init?.headers).get('authorization'),'Bearer '+key);
  const body=JSON.parse(String(init?.body));assert.equal(body.model,GROQ_MODELS[0]);
  assert.equal(body.response_format.json_schema.strict,true);
  assert.equal(body.messages[1].content.includes(key),false);
  return ok(payload);
 };
 const result=await extractActivities('1am to 5am I slept then exercise for 1hr',date,DEFAULT_CATEGORIES,{},key,fake);
 assert.equal(calls,1);assert.deepEqual(result.map(a=>[a.minutes,a.startMinute]),[[240,60],[60,null]]);
});
test('rate limit falls back to GPT-OSS without using local parser',async()=>{
 const models:string[]=[];
 const fake:typeof fetch=async(_,init)=>{
  models.push(JSON.parse(String(init?.body)).model);
  return models.length===1?new Response('{}',{status:429}):ok(payload);
 };
 assert.equal((await extractActivities('my daily activities',date,DEFAULT_CATEGORIES,{},key,fake)).length,2);
 assert.deepEqual(models,[...GROQ_MODELS]);
});
test('invalid key stops immediately and never exposes key in errors',async()=>{
 let calls=0;
 const fake:typeof fetch=async()=>{calls++;return new Response('bad '+key,{status:401});};
 await assert.rejects(extractActivities('1 hour coding',date,DEFAULT_CATEGORIES,{},key,fake),e=>e instanceof Error&&e.message.includes('API key')&&!e.message.includes(key));
 assert.equal(calls,1);
});
test('cloud failures are not silently converted to local activities',async()=>{
 let calls=0;
 const fake:typeof fetch=async()=>{calls++;return new Response('{}',{status:503});};
 await assert.rejects(extractActivities('1 hour coding',date,DEFAULT_CATEGORIES,{},key,fake),/Groq/);
 assert.equal(calls,2);
});
test('clarification asks user instead of retrying or saving activities',async()=>{
 let calls=0;
 const fake:typeof fetch=async()=>{calls++;return ok({activities:[],question:'Was that 4 AM or 4 PM?'});};
 await assert.rejects(extractActivities('slept 4 to 3',date,DEFAULT_CATEGORIES,{},key,fake),/4 AM or 4 PM/);
 assert.equal(calls,1);
});
test('no key keeps simple offline entries working without network access',async()=>{
 const fake:typeof fetch=async()=>{throw new Error('network must not be used');};
 const rows=await extractActivities('1 hour coding',date,DEFAULT_CATEGORIES,{},null,fake);
 assert.equal(rows[0].minutes,60);
});
