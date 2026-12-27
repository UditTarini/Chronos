import test from 'node:test';
import assert from 'node:assert/strict';
import { wheelTime,minuteOf,elapsedMinutes,manualDrafts } from '../src/core/manual.ts';
import { decodeCloudResult } from '../src/core/extraction.ts';
import { DEFAULT_CATEGORIES } from '../src/core/domain.ts';
import { parseActivities } from '../src/core/parser.ts';
const date='2026-12-26';
test('all 1440 minutes round trip through AM/PM wheels',()=>{
 for(let m=0;m<1440;m++)assert.equal(minuteOf(wheelTime(m)),m);
 assert.equal(elapsedMinutes(540,630),90);
 assert.equal(elapsedMinutes(1380,30),90);
});
test('manual time wheels produce exact positioned activity and reject zero duration',()=>{
 assert.deepEqual(manualDrafts('Coding',date,540,630,'productive',date),[{title:'Coding',date,startMinute:540,minutes:90,categoryId:'productive'}]);
 assert.throws(()=>manualDrafts('Coding',date,540,540,'productive',date),/same/);
});
test('cross-midnight splits exactly across dates and rejects tomorrow',()=>{
 const entries=manualDrafts('Sleep',date,1380,90,'personal','2026-12-27');
 assert.deepEqual(entries.map(x=>[x.date,x.startMinute,x.minutes]),[[date,1380,60],['2026-12-27',0,90]]);
 assert.throws(()=>manualDrafts('Sleep',date,1380,90,'personal',date),/tomorrow/);
});
test('example speech recognizes sleep time and leaves duration-only exercise unassigned',()=>{
 const entries=parseActivities('1am to 5am i slept then excercise for 1hr',date);
 assert.deepEqual(entries.map(x=>[x.title,x.startMinute,x.minutes,x.categoryId]),[['Sleep',60,240,'personal'],['Exercise',null,60,'personal']]);
});
test('natural reverse durations and ambiguous ranges',()=>{
 assert.equal(parseActivities('I slept for 1hr',date)[0].minutes,60);
 assert.throws(()=>parseActivities('I slept for 1hr from 4 to 3',date),/clarify/i);
 assert.throws(()=>parseActivities('I slept for 1hr from 4pm to 3pm',date),/disagree/);
});
test('cloud result validation preserves null start times and requires known categories',()=>{
 const x=decodeCloudResult({activities:[{title:'Sleep',minutes:240,startMinute:60,categoryId:'personal'},{title:'Exercise',minutes:60,startMinute:null,categoryId:'unknown'}]},date,DEFAULT_CATEGORIES,{});
 assert.deepEqual(x.map(a=>[a.startMinute,a.minutes,a.categoryId]),[[60,240,'personal'],[null,60,null]]);
 assert.throws(()=>decodeCloudResult({activities:[{title:'Sleep',minutes:90,startMinute:1430,categoryId:'personal'}]},date,DEFAULT_CATEGORIES,{}),/clarify/i);
 assert.throws(()=>decodeCloudResult({activities:[],question:'How long did you sleep?'},date,DEFAULT_CATEGORIES,{}),/How long/);
});
