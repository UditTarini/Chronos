export type Category = { id: string; name: string; color: string };
export type Activity = { id: string; title: string; minutes: number; categoryId: string; date: string; startMinute: number | null; createdAt: number; subcategory?: string | null };
export type Draft = Omit<Activity, 'id' | 'createdAt' | 'categoryId'> & { categoryId: string | null };
export type Period = 'Day' | 'Week' | 'Month';
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'productive', name: 'Productive', color: '#F16A70' },
  { id: 'personal', name: 'Personal', color: '#90A5DC' },
  { id: 'timepass', name: 'Timepass', color: '#F0C66C' },
];
export const PALETTE = ['#C4A5EC', '#71C6B5', '#FC9F80', '#9DD981', '#E6A7CF', '#74B5F2'];
export const dateKey = (d = new Date()) => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
export const fromKey = (key: string) => new Date(key + 'T12:00:00');
export const shiftDay = (key: string, n: number) => { const d = fromKey(key); d.setDate(d.getDate()+n); return dateKey(d); };
export const retentionCutoff = (today = dateKey()) => shiftDay(today, -89);
export const weekStart = (key: string) => shiftDay(key, -((fromKey(key).getDay()+6)%7));
export function periodDates(key: string, period: Period, today = dateKey()): string[] {
  const d = fromKey(key);
  const start = period === 'Week' ? weekStart(key) : period === 'Month' ? dateKey(new Date(d.getFullYear(),d.getMonth(),1)) : key;
  const count = period === 'Week' ? 7 : period === 'Month' ? new Date(d.getFullYear(),d.getMonth()+1,0).getDate() : 1;
  return Array.from({length:count},(_,i)=>shiftDay(start,i)).filter(x=>x<=today && x>=retentionCutoff(today));
}
export const fmtDuration = (m: number) => m < 60 ? m+'m' : Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':'');
export const clock = (m: number) => { const h = Math.floor(m/60)%24; return (h%12||12)+':'+String(m%60).padStart(2,'0')+' '+(h<12?'AM':'PM'); };
export const timeInput = (m: number|null) => m===null?'':String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
export function parseClock(value: string): number|null {
  if (!value.trim()) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m || +m[1]>23 || +m[2]>59) throw new Error('Enter a time in HH:MM format (00:00–23:59).');
  return +m[1]*60 + +m[2];
}
export function validateDraft(d: Draft, existing: Activity[], ignoreId?: string, today = dateKey()) {
  if (!d.title.trim()) throw new Error('Enter an activity name.');
  if (!Number.isInteger(d.minutes)||d.minutes<1||d.minutes>1440) throw new Error('Duration must be 1–1440 minutes.');
  if (d.date<retentionCutoff(today)||d.date>today) throw new Error('Select a date within the last 90 days.');
  if (d.startMinute!==null) {
    if (!Number.isInteger(d.startMinute)||d.startMinute<0||d.startMinute+d.minutes>1440) throw new Error('The activity must fit within the selected day.');
    if (existing.some(a=>a.id!==ignoreId && a.date===d.date && a.startMinute!==null && a.startMinute<d.startMinute!+d.minutes && a.startMinute+a.minutes>d.startMinute!)) throw new Error('This activity overlaps another placed activity.');
  }
  const logged=existing.filter(a=>a.id!==ignoreId && a.date===d.date).reduce((sum,a)=>sum+a.minutes,0);
  if (logged+d.minutes>1440) throw new Error('Total logged time cannot exceed 24 hours for one day.');
}
export function totals(items: Activity[], categories: Category[]) {
  const total = items.reduce((sum,a)=>sum+a.minutes,0);
  return { total, categories: categories.map(c=>{ const minutes=items.filter(a=>a.categoryId===c.id).reduce((sum,a)=>sum+a.minutes,0); return {...c,minutes,percentage:total?Math.round(minutes/total*100):0}; }) };
}
export function hourlyTimeline(items: Activity[]) {
  return Array.from({length:24},(_,hour)=>{
    const start=hour*60,end=start+60;
    const segments=items.filter(a=>a.startMinute!==null&&a.startMinute<end&&a.startMinute+a.minutes>start).map(a=>({activity:a,start:Math.max(start,a.startMinute!),end:Math.min(end,a.startMinute!+a.minutes)})).sort((a,b)=>a.start-b.start);
    return {hour,segments,unassigned:60-segments.reduce((sum,a)=>sum+a.end-a.start,0)};
  });
}
