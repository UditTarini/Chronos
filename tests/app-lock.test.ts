import test from 'node:test';
import assert from 'node:assert/strict';
import { habitEvidence,habitLockActive,scheduleActive } from '../src/core/appLock.ts';
import type { Habit } from '../src/core/habits.ts';
import type { Activity } from '../src/core/domain.ts';
const day='2026-12-28';
const habit=(name:string):Habit=>({id:name,name,activity:name,rule:'any',targetMinutes:1,windowStart:0,windowEnd:1439,createdDate:day});
const row:Activity={id:'a',title:'Read a book',date:day,startMinute:540,minutes:30,categoryId:'personal',createdAt:1,subcategory:'Reading'};
test('one missed daily habit triggers next day; zero scheduled is not a miss',()=>{
 assert.deepEqual(habitEvidence([habit('Reading'),habit('Walking')],[row],day),{day,scheduled:2,missed:1});
 assert.equal(habitEvidence([habit('Reading')],[row],day).missed,0);
 assert.equal(habitEvidence([],[],day).missed,0);
 assert.equal(habitEvidence([{...habit('Walking'),createdDate:'2026-12-29'}],[],day).scheduled,0);
});
test('habit lock uses the next day only and exact half-open window',()=>{
 const rule={apps:['example.app'],startMinute:540,durationMinutes:240,enabledFrom:day};
 assert.equal(habitLockActive(rule,day,540,1),false);
 assert.equal(habitLockActive(rule,'2026-12-29',539,1),false);
 assert.equal(habitLockActive(rule,'2026-12-29',540,1),true);
 assert.equal(habitLockActive(rule,'2026-12-29',779,1),true);
 assert.equal(habitLockActive(rule,'2026-12-29',780,1),false);
 assert.equal(habitLockActive(rule,'2026-12-29',540,0),false);
});
test('focus schedule handles weekday and overnight boundaries',()=>{
 const rule={apps:['example.app'],startMinute:1320,endMinute:360,days:[0]};
 assert.equal(scheduleActive(rule,day,1319),false);
 assert.equal(scheduleActive(rule,day,1320),true);
 assert.equal(scheduleActive(rule,'2026-12-29',359),true);
 assert.equal(scheduleActive(rule,'2026-12-29',360),false);
 assert.equal(scheduleActive(rule,'2026-12-30',0),false);
 assert.equal(scheduleActive({...rule,startMinute:540,endMinute:600},day,540),true);
 assert.equal(scheduleActive({...rule,startMinute:540,endMinute:600},'2026-12-29',540),false);
});
