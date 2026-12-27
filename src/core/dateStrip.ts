import { fromKey,retentionCutoff,shiftDay,weekStart } from './domain.ts';

/** The visible date strip pages by calendar week, bounded by retained history. */
export function dateStripWeeks(today:string){
 const first=weekStart(retentionCutoff(today)),last=weekStart(today);
 const weeks:string[]=[];
 for(let week=first;week<=last;week=shiftDay(week,7))weeks.push(week);
 return weeks;
}

/** Preserve the selected weekday when swiping, clamped at history/today edges. */
export function dateOnWeek(selected:string,week:string,today:string){
 const weekday=(fromKey(selected).getDay()+6)%7;
 const candidate=shiftDay(week,weekday),earliest=retentionCutoff(today);
 return candidate<earliest?earliest:candidate>today?today:candidate;
}
