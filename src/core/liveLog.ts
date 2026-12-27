import { dateKey,shiftDay,retentionCutoff,type Draft } from './domain.ts';
export type LiveSession={id:string;title:string;startedAt:number;stoppedAt:number|null;categoryId:string|null};
export function decodeLiveSession(value:string|null|undefined):LiveSession|null{
 try{const s=JSON.parse(value??'null') as LiveSession|null;
  if(!s||typeof s.id!=='string'||typeof s.title!=='string'||!s.title.trim()||!Number.isFinite(s.startedAt)||!(s.stoppedAt===null||(Number.isFinite(s.stoppedAt)&&s.stoppedAt>=s.startedAt))||!(s.categoryId===null||typeof s.categoryId==='string'))return null;
  return s;
 }catch{return null;}
}
export function makeLiveSession(id:string,title:string,categoryId:string|null,now=Date.now()):LiveSession{
 title=title.trim();if(!title||title.length>200)throw new Error('Enter an activity name (up to 200 characters).');
 return {id,title,startedAt:now,stoppedAt:null,categoryId};
}
export const stopLiveSession=(s:LiveSession,now=Date.now()):LiveSession=>s.stoppedAt===null?{...s,stoppedAt:Math.max(now,s.startedAt)}:s;
export const liveElapsed=(s:LiveSession,now=Date.now())=>Math.max(0,(s.stoppedAt??now)-s.startedAt);
export function liveClock(ms:number){const n=Math.floor(Math.max(0,ms)/1000);return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');}
/** The activity database stores whole minutes, so round once and split at midnight. */
export function liveDrafts(s:LiveSession,categoryId:string,subcategory:string,today=dateKey()):Draft[]{
 if(s.stoppedAt===null)throw new Error('Stop the timer before saving.');
 const begin=new Date(s.startedAt);let day=dateKey(begin),start=begin.getHours()*60+begin.getMinutes();
 if(day<retentionCutoff(today)||day>today)throw new Error('The session started outside the 90-day activity history. Discard it or correct your device clock.');
 let remaining=Math.max(1,Math.round(liveElapsed(s)/60000));
 const result:Draft[]=[];
 while(remaining>0){
  if(day>today){if(result.length)break;throw new Error('The device clock is ahead of today.');}
  const minutes=Math.min(1440-start,remaining);
  result.push({title:s.title,categoryId,subcategory,date:day,startMinute:start,minutes});
  remaining-=minutes;day=shiftDay(day,1);start=0;
 }
 return result;
}
