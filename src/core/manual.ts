import { dateKey, shiftDay, type Activity, type Draft } from './domain.ts';
export type WheelTime = { hour: number; minute: number; period: 'AM' | 'PM' };
export function wheelTime(minutes: number): WheelTime {
 const h=Math.floor(minutes/60)%24;
 return {hour:h%12||12,minute:minutes%60,period:h<12?'AM':'PM'};
}
export function minuteOf(t:WheelTime) { return (t.hour%12+(t.period==='PM'?12:0))*60+t.minute; }
export function elapsedMinutes(start:number,end:number) { return (end-start+1440)%1440; }
/** Preserve exact minute placement; split midnight-spanning activities across days. */
export function manualDrafts(title:string,date:string,start:number,end:number,categoryId:string|null,today=dateKey()):Draft[] {
 if(!title.trim())throw new Error('Enter an activity name.');
 if(![start,end].every(n=>Number.isInteger(n)&&n>=0&&n<1440))throw new Error('Choose a valid time.');
 const minutes=elapsedMinutes(start,end);
 if(!minutes)throw new Error('Start and end time cannot be the same.');
 const first={title:title.trim(),date,startMinute:start,minutes:Math.min(minutes,1440-start),categoryId};
 if(minutes===first.minutes)return [first];
 const next=shiftDay(date,1);
 if(next>today)throw new Error('The end time is tomorrow. Choose a time within today, or log the remaining time tomorrow.');
 return [first,{...first,date:next,startMinute:0,minutes:minutes-first.minutes}];
}

/** Most recent positioned end on the selected date; duration-only entries have no clock time. */
export function latestPlacedEnd(items:readonly Activity[],date:string,ignoreId?:string):number|null {
 const ends=items.filter(a=>a.date===date&&a.id!==ignoreId&&a.startMinute!==null).map(a=>a.startMinute!+a.minutes);
 return ends.length?Math.max(...ends):null;
}
export function manualTimeDefaults(items:readonly Activity[],date:string,now=new Date()) {
 const latest=latestPlacedEnd(items,date),today=date===dateKey(now),current=now.getHours()*60+now.getMinutes();
 if(latest===1440)return {start:0,end:0,dayComplete:true};
 const start=latest??(today?Math.max(0,current-60):540);
 const end=today&&current>start?current:Math.min(1440,start+60);
 return {start,end:end%1440,dayComplete:false};
}
/** Editing preserves one activity on its original date. 12 AM may be the end of that day. */
export function editedMinutes(start:number,end:number,allowFullDay=false) {
 if(start===end)return allowFullDay&&start===0?1440:0;
 if(end===0)return 1440-start;
 if(end<start)throw new Error('End time must be after start time on the selected day.');
 return end-start;
}
