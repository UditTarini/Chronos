import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateStripWeeks,dateOnWeek } from '../src/core/dateStrip.ts';
import { ringDashOffset } from '../src/core/ring.ts';
import { retentionCutoff,weekStart,shiftDay } from '../src/core/domain.ts';
import { swipeTarget } from '../src/core/entryUX.ts';

test('date strip pages through the retained calendar weeks in chronological order',()=>{
 const today='2026-12-28',weeks=dateStripWeeks(today);
 assert.equal(weeks[0],weekStart(retentionCutoff(today)));
 assert.equal(weeks.at(-1),weekStart(today));
 weeks.slice(1).forEach((week,i)=>assert.equal(week,shiftDay(weeks[i],7)));
 assert.equal(swipeTarget(weeks.length-1,weeks.length,100,0),weeks.length-2);
 assert.equal(swipeTarget(0,weeks.length,100,0),0);
});
test('date strip preserves the selected weekday and clamps history and future boundaries',()=>{
 const today='2026-12-30',weeks=dateStripWeeks(today);
 assert.equal(dateOnWeek('2026-12-23','2026-12-14',today),'2026-12-16');
 assert.equal(dateOnWeek('2026-12-27',weeks.at(-1)!,today),today);
 assert.equal(dateOnWeek('2026-12-21',weeks[0],today),retentionCutoff(today));
});
test('Pomodoro consumes the ring clockwise while Live Log retains its existing direction',()=>{
 assert.equal(ringDashOffset(100,.75,true),-25);
 assert.equal(ringDashOffset(100,.25,true),-75);
 assert.equal(ringDashOffset(100,.75),25);
 assert.equal(Math.abs(ringDashOffset(100,1,true)),0);
 assert.equal(ringDashOffset(100,0,true),-100);
});
