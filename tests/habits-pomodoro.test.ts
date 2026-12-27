import test from 'node:test';
import assert from 'node:assert/strict';
import { habitStatus,validateHabit,matchesHabit,type Habit } from '../src/core/habits.ts';
import { DEFAULT_POMODORO,startTimer,pauseTimer,resetTimer,changeDurations,remainingTime,timerRunning,timerText,decodeTimer } from '../src/core/pomodoro.ts';
import type { Activity } from '../src/core/domain.ts';
const today='2026-12-28',yesterday='2026-12-27';
const row=(title:string,minutes:number,startMinute:number|null,date=today,subcategory?:string):Activity=>({id:title+date+startMinute,title,minutes,startMinute,date,categoryId:'personal',createdAt:1,subcategory});
const habit=(activity:string,rule:Habit['rule']='duration',targetMinutes=60):Habit=>({id:'h',name:activity,activity,rule,targetMinutes,windowStart:1200,windowEnd:1380,createdDate:yesterday});
test('daily habit accumulates related activity minutes and ignores other days',()=>{
 const h=habit('Studying');const logs=[row('Studied maths',30,600),row('Homework',20,630),row('Cooked',25,650),row('Study',60,600,yesterday)];
 assert.equal(habitStatus(h,logs,today,today).done,false);assert.equal(habitStatus(h,logs,today,today).minutes,50);
 assert.equal(habitStatus(h,[...logs,row('Read revision notes',10,null,today,'Studying')],today,today).done,true);
});
test('bedtime window does not count morning sleep or unplaced sleep',()=>{
 const h=habit('Sleep','time');assert.equal(habitStatus(h,[row('Slept',480,0),row('Sleep',60,null)],today,today).done,false);
 assert.equal(habitStatus(h,[row('Sleep',45,1320)],today,today).done,true);
 assert.equal(habitStatus(h,[row('Sleep',30,1410)],today,today).done,false);
});
test('overnight sleep totals count on wake date',()=>{
 const h=habit('Sleep','duration',480);const logs=[row('Sleep',120,1320,yesterday),row('Slept',360,0)];
 assert.equal(habitStatus(h,logs,today,today).minutes,480);assert.equal(habitStatus(h,logs,today,today).done,true);
 assert.equal(habitStatus(h,logs,yesterday,today).done,false);
});
test('swimming habit recognizes past tense independently of broad exercise classification',()=>{
 assert.equal(matchesHabit(habit('Swimming'),row('Swam',20,500,today,'Exercise')),true);
 assert.equal(matchesHabit(habit('Swimming'),row('Gym',20,500,today,'Exercise')),false);
 assert.equal(matchesHabit(habit('Exercise'),row('Swam',20,500,today,'Swimming')),true);
 assert.equal(habitStatus(habit('Swimming','any'),[row('Swam',20,null)],today,today).done,true);
});
test('habit edits recalculate and retention and creation dates are respected',()=>{
 const h={...habit('Walking'),createdDate:today};assert.equal(habitStatus(h,[row('Walked',60,600,yesterday)],yesterday,today).active,false);
 assert.equal(habitStatus(h,[row('Walked',60,600)],today,today).done,true);
 assert.equal(habitStatus(h,[],today,today).done,false);
 assert.throws(()=>validateHabit({...h,targetMinutes:0}),/daily target/);
 assert.throws(()=>validateHabit({...h,rule:'time',windowStart:1300,windowEnd:1200}),/end of the time window/);
});
test('Pomodoro default focus and break, absolute deadline handles background and pause/resume',()=>{
 const s=startTimer(DEFAULT_POMODORO,1000);assert.equal(s.deadline,1201000);assert.equal(remainingTime(s,61000),1140000);
 const paused=pauseTimer(s,61000);assert.equal(remainingTime(paused,80000),1140000);assert.equal(timerRunning(paused,80000),false);
 const resumed=startTimer(paused,80000);assert.equal(remainingTime(resumed,1220000),0);
 const rest=resetTimer(resumed,'break');assert.equal(rest.remainingMs,300000);assert.equal(timerText(300000),'05:00');
 const edited=changeDurations(rest,45,10);assert.equal(edited.remainingMs,600000);assert.equal(decodeTimer(JSON.stringify(edited)).breakMinutes,10);
 assert.throws(()=>changeDurations(rest,0,5),/whole minutes/);
});

test('custom habit matches specific activity, not every broad category',()=>{
 const h=habit('Study Spanish','any');
 assert.equal(matchesHabit(h,row('Studied maths',30,600,today,'Studying')),false);
 assert.equal(matchesHabit(h,row('Studied Spanish',30,600,today,'Studying')),true);
 assert.equal(matchesHabit(habit('Guitar practice','any'),row('Practiced guitar',30,600,today,'Music')),true);
});

test('custom habit activities can be selected and reused without logging activity first',async()=>{
 const {habitActivityOptions}=await import('../src/core/habits.ts');
 const names=habitActivityOptions(['Guitar practice'],[],['guitar practice','Language practice']);
 assert.equal(names.filter(x=>x.toLowerCase()==='guitar practice').length,1);
 assert.ok(names.includes('Language practice'));
 const h=habit('Guitar practice','any');
 assert.equal(habitStatus(h,[],today,today).done,false);
 assert.equal(habitStatus(h,[row('Practiced guitar',25,700,today,'Guitar practice')],today,today).done,true);
});
