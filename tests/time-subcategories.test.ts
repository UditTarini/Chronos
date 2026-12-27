import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeContext,inferClockRanges,inferMissingStarts } from '../src/core/timeInference.ts';
import { subcategoryFor,subcategoryTotals } from '../src/core/subcategories.ts';
import { extractActivities } from '../src/core/extraction.ts';
import { DEFAULT_CATEGORIES,type Activity,type Draft } from '../src/core/domain.ts';
const date='2026-12-27';
const row=(title:string,minutes:number,startMinute:number|null,createdAt:number):Activity=>({id:String(createdAt),title,minutes,startMinute,createdAt,date,categoryId:'personal'});
test('local device clock and last created timed entry infer AM/PM',()=>{
 const c=buildTimeContext([row('Breakfast',30,510,1),row('Walk',60,780,2),row('Untimed',15,null,3)],date,new Date(2026,11,27,18,0));
 assert.equal(c.lastEnd,840);assert.equal(c.nowMinute,1080);
 assert.equal(inferClockRanges('I slept ten to five',c),'I slept 10:00 AM to 5:00 PM');
 assert.equal(inferClockRanges('I worked 10 AM to 5 PM',c),'I worked 10 AM to 5 PM');
 assert.equal(inferClockRanges('I walked 10 to 15 minutes',c),'I walked 10 to 15 minutes');
});
test('duration-only activities continue after prior activity and then each other',()=>{
 const drafts:Draft[]=[{title:'Study',minutes:60,startMinute:null,date,categoryId:'productive'},{title:'Walk',minutes:30,startMinute:null,date,categoryId:'personal'}];
 assert.deepEqual(inferMissingStarts(drafts,{lastEnd:540,nowMinute:720,isToday:true}).map(x=>x.startMinute),[540,600]);
 assert.equal(inferMissingStarts(drafts,{lastEnd:null,nowMinute:600,isToday:true})[0].startMinute,510);
 assert.equal(inferMissingStarts(drafts,{lastEnd:1430,nowMinute:1435,isToday:true})[0].startMinute,null);
});
test('subcategory groups synonyms and percentages of all logged minutes',()=>{
 assert.equal(subcategoryFor('I slept'),'Sleep');assert.equal(subcategoryFor('walked'),'Walking');assert.equal(subcategoryFor('studied'),'Studying');
 const groups=subcategoryTotals([row('Slept',60,0,1),row('Nap',30,60,2),row('Cooking',30,90,3)],DEFAULT_CATEGORIES);
 assert.deepEqual(groups.map(g=>[g.name,g.minutes,g.percentage]),[['Sleep',90,75],['Cooking',30,25]]);
});
test('cloud gets current time context and returns duration-only rows with inferred start',async()=>{
 const fake:typeof fetch=async(_,init)=>{const body=JSON.parse(String(init?.body));const given=JSON.parse(body.messages[1].content);assert.equal(given.timeContext.lastEnd,540);assert.equal(given.text,'I studied for one hour');return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({activities:[{title:'Study',minutes:60,startMinute:null,categoryId:'productive',subcategory:'Studying'}],question:null})}}]}));};
 const result=await extractActivities('I studied for one hour',date,DEFAULT_CATEGORIES,{},'gsk_mock',fake,{lastEnd:540,nowMinute:720,isToday:true});
 assert.equal(result[0].startMinute,540);assert.equal(result[0].subcategory,'Studying');
});
test('model start-time question is resolved without discarding valid extraction',async()=>{
 const fake:typeof fetch=async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({activities:[{title:'Study',minutes:60,startMinute:null,categoryId:'productive',subcategory:'Studying'}],question:'What time did you start?'})}}]}));
 const result=await extractActivities('I studied for one hour',date,DEFAULT_CATEGORIES,{},'gsk_mock',fake,{lastEnd:540,nowMinute:720,isToday:true});
 assert.equal(result[0].startMinute,540);
});
