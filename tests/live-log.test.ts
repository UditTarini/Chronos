import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeLiveSession,makeLiveSession,stopLiveSession,liveClock,liveDrafts,liveElapsed } from '../src/core/liveLog.ts';
const start=new Date(2026,11,27,10,15).getTime(),today='2026-12-28';
test('Live Log uses durable timestamps after background or process restart',()=>{
 const session=makeLiveSession('id',' Coding ',null,start);
 const restored=decodeLiveSession(JSON.stringify(session))!;
 assert.equal(restored.title,'Coding');
 assert.equal(liveElapsed(restored,start+3723000),3723000);
 assert.equal(liveClock(liveElapsed(restored,start+3723000)),'01:02:03');
});
test('stopping freezes duration and retries preserve stop time',()=>{
 const session=stopLiveSession(makeLiveSession('id','Coding',null,start),start+3600000);
 assert.equal(stopLiveSession(session,start+7200000),session);
 assert.equal(liveElapsed(session,start+7200000),3600000);
 assert.deepEqual(liveDrafts(session,'productive','Coding',today),[{title:'Coding',date:'2026-12-27',startMinute:615,minutes:60,categoryId:'productive',subcategory:'Coding'}]);
});
test('sessions crossing midnight split into chronological dated activities',()=>{
 const time=new Date(2026,11,27,23,30).getTime();
 const session=stopLiveSession(makeLiveSession('id','Reading',null,time),time+75*60000);
 assert.deepEqual(liveDrafts(session,'personal','Reading',today).map(d=>[d.date,d.startMinute,d.minutes]),[['2026-12-27',1410,30],['2026-12-28',0,45]]);
});
test('short sessions round to at least one minute',()=>{
 const session=stopLiveSession(makeLiveSession('id','Walk',null,start),start+1500);
 assert.equal(liveDrafts(session,'personal','Walking',today)[0].minutes,1);
 assert.equal(liveClock(1500),'00:00:01');
});
test('rejects corrupt session, empty activity and saving while active',()=>{
 assert.equal(decodeLiveSession('invalid'),null);
 assert.equal(decodeLiveSession(JSON.stringify({id:'id',title:'Coding',startedAt:start,stoppedAt:start-1,categoryId:null})),null);
 assert.throws(()=>makeLiveSession('id',' ',null,start),/activity name/);
 assert.throws(()=>liveDrafts(makeLiveSession('id','Coding',null,start),'productive','Coding',today),/Stop the timer/);
});
test('expired sessions cannot silently restore deleted history',()=>{
 const t=new Date(2026,0,1).getTime();
 assert.throws(()=>liveDrafts(stopLiveSession(makeLiveSession('id','Coding',null,t),t+60000),'productive','Coding',today),/90-day/);
});
