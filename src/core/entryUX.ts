import type { Activity, Draft } from './domain.ts';

export const latestFirst=(items:readonly Activity[])=>[...items].sort((a,b)=>b.createdAt-a.createdAt||b.id.localeCompare(a.id));
export const appendTranscript=(base:string,spoken:string)=>spoken.trim()?[base.trim(),spoken.trim()].filter(Boolean).join('\n'):base;
export function clarificationContext(text:string,questions:readonly string[]){
 return questions.length?text+'\n\nPreviously asked clarification questions (the updated transcript above contains the user’s response):\n'+questions.join('\n'):text;
}
export function swipeTarget(index:number,count:number,dx:number,dy:number,vx=0):number{
 if(Math.abs(dx)<=Math.abs(dy)*1.5||Math.abs(dx)<(Math.abs(vx)>.5?24:48))return index;
 return Math.max(0,Math.min(count-1,index+(dx<0?1:-1)));
}
export function timelineSlot(minute:number,items:readonly Activity[],date:string){
 const tapped=Math.max(0,Math.min(1439,Math.floor(minute)));
 const previousEnd=Math.max(0,...items.filter(a=>a.date===date&&a.startMinute!==null&&a.startMinute+a.minutes<=tapped).map(a=>a.startMinute!+a.minutes));
 const start=Math.max(Math.floor(tapped/30)*30,previousEnd);
 return {start,end:Math.min(1440,start+30)%1440};
}
/** Resolve only small overlaps; preserve duration by shifting at most 15 minutes
 * where possible, otherwise trim a conflicting edge or move to the nearest free slot (never change existing rows). */
export function resolveSmallOverlap(d:Draft,existing:readonly Activity[]):Draft{
 if(d.startMinute===null||!Number.isInteger(d.startMinute)||!Number.isInteger(d.minutes)||d.minutes<1||d.startMinute<0||d.startMinute+d.minutes>1440)return d;
 const start=d.startMinute,end=start+d.minutes;
 const occupied=existing.filter(a=>a.date===d.date&&a.startMinute!==null).map(a=>({start:a.startMinute!,end:a.startMinute!+a.minutes})).sort((a,b)=>a.start-b.start);
 const overlap=occupied.reduce((sum,a)=>sum+Math.max(0,Math.min(end,a.end)-Math.max(start,a.start)),0);
 if(!overlap)return d;
 if(overlap>15)throw new Error('This activity overlaps existing activities by more than 15 minutes. Choose different times.');
 const free=(s:number,e:number)=>s>=0&&e<=1440&&e>s&&!occupied.some(a=>a.start<e&&a.end>s);
 for(let n=1;n<=15;n++)for(const shift of [n,-n])if(free(start+shift,end+shift))return {...d,startMinute:start+shift};
 let s=start,e=end;
 for(const a of occupied){if(a.start<=s&&a.end>s)s=a.end;if(a.end>=e&&a.start<e)e=a.start;}
 if(free(s,e)&&d.minutes-(e-s)<=15)return {...d,startMinute:s,minutes:e-s};
 // A short interruption inside the requested interval cannot be fixed by trimming
 // either edge alone. Use the closest free interval of the same duration.
 const candidates=[0,1440-d.minutes,...occupied.flatMap(a=>[a.end,a.start-d.minutes])].filter(x=>free(x,x+d.minutes)).sort((a,b)=>Math.abs(a-start)-Math.abs(b-start)||b-a);
 if(candidates.length)return {...d,startMinute:candidates[0]};
 throw new Error('There is not enough uninterrupted free time to adjust this activity. Choose different times.');
}
