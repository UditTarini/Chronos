import { dateKey, shiftDay, type Draft } from './domain.ts';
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
