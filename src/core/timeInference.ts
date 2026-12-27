import { dateKey, type Activity,type Draft } from './domain.ts';
export type TimeContext={lastEnd:number|null;nowMinute:number;isToday:boolean};
export function buildTimeContext(items:readonly Activity[],date:string,now=new Date()):TimeContext{
 const latest=items.filter(a=>a.date===date&&a.startMinute!==null).sort((a,b)=>b.createdAt-a.createdAt)[0];
 return {lastEnd:latest?latest.startMinute!+latest.minutes:null,nowMinute:now.getHours()*60+now.getMinutes(),isToday:date===dateKey(now)};
}
const words:Record<string,number>={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
const clockToken='(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?::(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?';
const clockRange=new RegExp('\\b'+clockToken+'\\s*(?:to|until|till|[-–])\\s*'+clockToken+'(?=\\s|[.,;!?]|$)','gi');
const fmt=(m:number)=>`${Math.floor(m/60)%12||12}:${String(m%60).padStart(2,'0')}${m>=720?' PM':' AM'}`;
function possibilities(hour:string,minute:string|undefined,period:string|undefined){
 const h=words[hour.toLowerCase()]??Number(hour),m=Number(minute||0);
 if(h>23||m>59||h<0)return [];
 if(period&&h>=1&&h<=12)return [((h%12)+(period.toLowerCase()[0]==='p'?12:0))*60+m];
 if(h===0||h>12)return [h*60+m];
 return [h%12*60+m,(h%12+12)*60+m];
}
export function inferClockRanges(text:string,context:TimeContext):string{
 let anchor=context.lastEnd;
 return text.replace(clockRange,(original,h1,m1,p1,h2,m2,p2,offset,whole)=>{
  // Do not reinterpret ranges of durations (e.g. 10 to 15 minutes).
  if(/^\s*(?:hours?|hrs?|minutes?|mins?|seconds?)\b/i.test(whole.slice(offset+original.length)))return original;
  if(p1&&p2){const ends=possibilities(h2,m2,p2);if(ends.length)anchor=ends[0];return original;}
  const candidates=possibilities(h1,m1,p1).flatMap(start=>possibilities(h2,m2,p2).map(end=>({start,end}))).filter(x=>x.end>x.start);
  if(!candidates.length)return original;
  const score=(x:{start:number;end:number})=>{
   const future=context.isToday&&x.end>context.nowMinute?2000+x.end-context.nowMinute:0;
   const distance=anchor===null?Math.abs(context.nowMinute-x.end):Math.abs(anchor-x.start)+(x.start<anchor?240:0);
   return future+distance+(x.end-x.start)*.04;
  };
  candidates.sort((a,b)=>score(a)-score(b));const best=candidates[0];anchor=best.end;
  return fmt(best.start)+' to '+fmt(best.end);
 });
}
export function inferMissingStarts(drafts:Draft[],context:TimeContext):Draft[]{
 let end=context.lastEnd;
 if(end===null&&context.isToday&&drafts.length&&drafts[0].startMinute===null){
  const firstTimed=drafts.findIndex(d=>d.startMinute!==null);
  const initial=drafts.slice(0,firstTimed<0?drafts.length:firstTimed);
  const duration=initial.reduce((sum,d)=>sum+d.minutes,0);
  const finish=firstTimed<0?context.nowMinute:drafts[firstTimed].startMinute!;
  end=Math.max(0,finish-duration);
 }
 return drafts.map(d=>{
  if(d.startMinute!==null){end=d.startMinute+d.minutes;return d;}
  const guess=end??(context.isToday?Math.max(0,context.nowMinute-d.minutes):null);
  if(guess===null||guess+d.minutes>1440)return d;
  end=guess+d.minutes;return {...d,startMinute:guess};
 });
}
