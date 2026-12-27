import test from 'node:test';
import assert from 'node:assert/strict';
import { appendTranscript,clarificationContext,latestFirst,swipeTarget,timelineSlot,resolveSmallOverlap } from '../src/core/entryUX.ts';
import { ClarificationRequiredError,decodeCloudResult } from '../src/core/extraction.ts';
import type { Activity,Draft } from '../src/core/domain.ts';
const date='2026-12-26';
const row=(startMinute:number|null,minutes:number,id='a',createdAt=1):Activity=>({id,title:'Existing',startMinute,minutes,date,categoryId:'personal',createdAt});
const draft=(startMinute:number|null,minutes:number):Draft=>({title:'New',startMinute,minutes,date,categoryId:'personal'});
test('newest logged activities first without mutation',()=>{
 const items=[row(720,20,'a',1),row(540,20,'b',3),row(null,30,'c',2)];
 assert.deepEqual(latestFirst(items).map(a=>a.id),['b','c','a']);assert.equal(items[0].id,'a');
});
test('continued recording preserves edited text and empty sessions do not erase it',()=>{
 const base='I slept from 4 to 3.';
 assert.equal(appendTranscript(base,''),base);
 assert.equal(appendTranscript(base,'4 PM to 3 AM'),base+'\n4 PM to 3 AM');
 assert.equal(appendTranscript('','A new log'),'A new log');
 assert.match(clarificationContext(appendTranscript(base,'4 PM'),['Was that AM or PM?']),/I slept from 4 to 3\.\n4 PM[\s\S]*Was that AM or PM\?/);
 assert.throws(()=>decodeCloudResult({activities:[],question:'Which time?'},date,[],{}),ClarificationRequiredError);
});
test('swipe next, previous, boundaries and ignore vertical scroll',()=>{
 assert.equal(swipeTarget(0,3,-55,8),1);assert.equal(swipeTarget(1,3,55,8),0);
 assert.equal(swipeTarget(0,3,55,8),0);assert.equal(swipeTarget(2,3,-55,8),2);
 assert.equal(swipeTarget(0,3,-55,90),0);assert.equal(swipeTarget(0,3,-10,0),0);
});
test('timeline selects half-hour slot, starts after prior event and handles midnight',()=>{
 assert.deepEqual(timelineSlot(616,[],date),{start:600,end:630});
 assert.deepEqual(timelineSlot(616,[row(590,22)],date),{start:612,end:642});
 assert.deepEqual(timelineSlot(1439,[],date),{start:1410,end:0});
});
test('small overlap shifts new interval preserving duration and never changes existing activity',()=>{
 const existing=[row(540,60)];
 assert.deepEqual(resolveSmallOverlap(draft(585,30),existing),draft(600,30));
 assert.deepEqual(resolveSmallOverlap(draft(525,30),existing),draft(510,30));
 assert.equal(existing[0].startMinute,540);assert.equal(existing[0].minutes,60);
 assert.throws(()=>resolveSmallOverlap(draft(584,30),existing),/15 minutes/);
});
test('small overlap with no shift available trims a conflicting edge, or moves to the nearest free slot for an interior conflict',()=>{
 assert.deepEqual(resolveSmallOverlap(draft(1410,30),[row(1395,30)]),draft(1425,15));
 assert.deepEqual(resolveSmallOverlap(draft(600,30),[row(590,15,'a'),row(625,15,'b')]),draft(605,20));
 assert.deepEqual(resolveSmallOverlap(draft(600,40),[row(615,5)]),draft(620,40));
 assert.deepEqual(resolveSmallOverlap(draft(605,5),[row(600,60)]),draft(595,5));
 assert.deepEqual(resolveSmallOverlap(draft(null,30),[row(540,60)]),draft(null,30));
});
