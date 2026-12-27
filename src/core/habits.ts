import { dateKey,retentionCutoff,shiftDay,clock,fmtDuration,type Activity } from './domain.ts';
import { subcategoryFor } from './subcategories.ts';
export type HabitRule='any'|'duration'|'time';
export type HabitDraft={name:string;activity:string;rule:HabitRule;targetMinutes:number;windowStart:number;windowEnd:number};
export type Habit=HabitDraft & {id:string;createdDate:string};
const aliases:[string,RegExp][]=[
 ['swimming',/\b(swim\w*|swam|swum)\b/i],
 ['meditation',/\b(meditat\w*|mindfulness)\b/i],
 ['reading',/\b(read\w*|book\w*)\b/i],
 ['sleep',/\b(sleep\w*|slept|nap\w*|bedtime)\b/i],
 ['exercise',/\b(exercis\w*|excercis\w*|gym|workout\w*|running|jogging|cycling|yoga|fitness)\b/i],
 ['studying',/\b(stud\w*|learn\w*|homework|revision|revising)\b/i],
 ['walking',/\b(walk\w*|stroll\w*)\b/i],
 ['cooking',/\b(cook\w*|meal prep)\b/i],
];
const key=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const DEFAULT_HABIT_ACTIVITIES=['Sleep','Studying','Exercise','Swimming','Walking','Reading','Cooking','Meditation','Coding'] as const;
/** Saved custom activities are reusable even if the activity has never been logged. */
export function habitActivityOptions(saved:readonly string[],logged:readonly string[],added:readonly string[]=[]){
 const names=new Map<string,string>();
 for(const raw of [...DEFAULT_HABIT_ACTIVITIES,...saved,...added,...logged.slice(0,24)]){
  const name=raw.trim();
  if(name&&!names.has(name.toLowerCase()))names.set(name.toLowerCase(),name);
 }
 return [...names.values()];
}

export function habitActivityKey(value:string){
 const s=key(value);
 return aliases.find(([,pattern])=>pattern.test(s))?.[0]??key(subcategoryFor(value));
}
export function matchesHabit(h:HabitDraft,a:Activity){
 const raw=key(h.activity);
 const target=habitActivityKey(h.activity);
 const title=habitActivityKey(a.title),category=habitActivityKey(a.subcategory??a.title);
 // Exact/phrase matching for specific custom activities, even if the AI
 // grouped them under a broad subcategory. Do not treat 'study Spanish'
 // as every Studying activity.
 const tokens=(s:string)=>key(s).split(' ').filter(Boolean).map(w=>w.replace(/(?:ied|ies)$/,'y').replace(/(?:ing|ed|es|s)$/,'').replace(/e$/,''));
 const wanted=tokens(raw);const phraseMatches=(s:string)=>{const words=tokens(s);return wanted.length>0&&wanted.every(w=>words.includes(w));};
 if(phraseMatches(a.title)||phraseMatches(a.subcategory??''))return true;
 if(raw.includes(' ')&&raw!==target)return false;
 // A broad exercise goal includes swimming; a swimming goal does not count
 // unrelated workouts just because the AI assigned the Exercise category.
 return !!target&&(target===title||target===category||(target==='exercise'&&(title==='swimming'||category==='swimming')));
}
export function validateHabit(h:HabitDraft){
 if(!h.name.trim()||h.name.trim().length>80)throw new Error('Enter a habit name (up to 80 characters).');
 if(!h.activity.trim()||h.activity.trim().length>60)throw new Error('Choose or enter an activity.');
 if(!['any','duration','time'].includes(h.rule))throw new Error('Choose a completion rule.');
 if(h.rule==='duration'&&(!Number.isInteger(h.targetMinutes)||h.targetMinutes<1||h.targetMinutes>1440))throw new Error('Choose a daily target of 1–1,440 minutes.');
 if(h.rule==='time'&&(![h.windowStart,h.windowEnd].every(x=>Number.isInteger(x)&&x>=0&&x<1440)||h.windowStart>=h.windowEnd))throw new Error('The end of the time window must be after its start.');
 return {...h,name:h.name.trim(),activity:h.activity.trim()};
}
export function habitRuleLabel(h:HabitDraft){
 return h.rule==='duration'?'At least '+fmtDuration(h.targetMinutes)+' daily':h.rule==='time'?clock(h.windowStart)+' – '+clock(h.windowEnd)+' start':'Log '+h.activity.toLowerCase()+' daily';
}
export function habitStatus(h:Habit,items:readonly Activity[],day:string,today=dateKey()){
 const active=day>=h.createdDate&&day>=retentionCutoff(today)&&day<=today;
 const matching=items.filter(a=>matchesHabit(h,a));
 const rows=matching.filter(a=>a.date===day);
 let minutes=rows.reduce((sum,a)=>sum+a.minutes,0);
 // A single overnight sleep split at midnight is counted on its wake date.
 // The bedtime habit still uses the original evening start.
 if(h.rule==='duration'&&habitActivityKey(h.activity)==='sleep'){
  const before=matching.filter(a=>a.date===shiftDay(day,-1)&&a.startMinute!==null&&a.startMinute+a.minutes===1440);
  const after=matching.some(a=>a.date===shiftDay(day,1)&&a.startMinute===0);
  if(rows.some(a=>a.startMinute===0))minutes+=before.reduce((sum,a)=>sum+a.minutes,0);
  if(after)minutes-=rows.filter(a=>a.startMinute!==null&&a.startMinute+a.minutes===1440).reduce((sum,a)=>sum+a.minutes,0);
 }
 const timed=rows.find(a=>a.startMinute!==null&&a.startMinute>=h.windowStart&&a.startMinute<=h.windowEnd);
 const done=active&&(h.rule==='duration'?minutes>=h.targetMinutes:h.rule==='time'?!!timed:rows.length>0);
 const fraction=!active?0:h.rule==='duration'?Math.min(1,minutes/h.targetMinutes):done?1:0;
 const label=h.rule==='duration'?fmtDuration(minutes)+' / '+fmtDuration(h.targetMinutes):h.rule==='time'?(timed?'Started at '+clock(timed.startMinute!):'No matching start yet'):(rows.length?'Activity logged':'Not logged yet');
 return {active,done,fraction,minutes,label};
}
