import { habitStatus,type Habit } from './habits.ts';
import { dateKey,shiftDay,fromKey,type Activity } from './domain.ts';
export type HabitLockRule={apps:string[];startMinute:number;durationMinutes:number;enabledFrom?:string};
export type FocusScheduleRule={apps:string[];startMinute:number;endMinute:number;days:number[]};
export type LockConfig={habit?:HabitLockRule;schedule?:FocusScheduleRule};
export type LockState={config:LockConfig;habitActive:boolean;scheduleActive:boolean;permissionEnabled:boolean};
export function habitEvidence(habits:readonly Habit[],activities:readonly Activity[],day=dateKey()){
 const statuses=habits.map(h=>habitStatus(h,activities,day,day)).filter(h=>h.active);
 return {day,scheduled:statuses.length,missed:statuses.filter(h=>!h.done).length};
}
export function habitLockActive(rule:HabitLockRule,day:string,minute:number,missedYesterday:number){
 return !!rule.enabledFrom&&shiftDay(day,-1)>=rule.enabledFrom&&missedYesterday>0&&minute>=rule.startMinute&&minute<rule.startMinute+rule.durationMinutes;
}
export function scheduleActive(rule:FocusScheduleRule,day:string,minute:number){
 const weekday=(fromKey(day).getDay()+6)%7;
 const {startMinute:start,endMinute:end,days}=rule;
 return start<end?days.includes(weekday)&&minute>=start&&minute<end:start>end&&((days.includes(weekday)&&minute>=start)||(days.includes((weekday+6)%7)&&minute<end));
}
