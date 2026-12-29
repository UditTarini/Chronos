import type { Activity, Category } from './domain.ts';
const rules:[string,RegExp][]=[
 ['Swimming',/\b(swim\w*|swam|swum)\b/i],['Meditation',/\b(meditat\w*|mindfulness)\b/i],
 ['Sleep',/\b(sleep|slept|nap|napping|bedtime)\b/i],['Cooking',/\b(cook\w*|meal prep|prepar\w* (?:food|dinner|lunch|breakfast))\b/i],
 ['Walking',/\b(walk\w*|stroll\w*)\b/i],['Studying',/\b(stud\w*|learn\w*|revision|revising|homework)\b/i],
 ['Coding',/\b(cod\w*|programming|software development|debug\w*)\b/i],['Exercise',/\b(exercis\w*|excercis\w*|gym|workout|running|jogging|cycling|yoga)\b/i],
 ['Eating',/\b(eat\w*|ate|breakfast|lunch|dinner|snack\w*)\b/i],['Work',/\b(work\w*|office|meeting\w*)\b/i],
 ['Travel',/\b(travel\w*|commut\w*|driving|bus|train)\b/i],['Entertainment',/\b(movie\w*|tv|netflix|gaming|video games|watch\w*|youtube)\b/i],
 ['Reading',/\b(read\w*|book\w*)\b/i],['Cleaning',/\b(clean\w*|laundry|dishes|wash\w*)\b/i],
];
export function subcategoryFor(title:string,proposed?:string|null){
 const clean=(s:string)=>s.trim().replace(/\s+/g,' ').slice(0,60);
 const value=clean(proposed||'');
 for(const [name,pattern] of rules)if(pattern.test(value||title))return name;
 const other=value||clean(title)||'Other';
 return other.charAt(0).toUpperCase()+other.slice(1).toLowerCase();
}
/** Explicit user/previously stored label is authoritative; only infer missing labels. */
export function storedSubcategory(title:string,value?:string|null){return value?.trim().replace(/\s+/g,' ').slice(0,60)||subcategoryFor(title);}
export function subcategoryTotals(items:readonly Activity[],categories:readonly Category[]){
 const groups=new Map<string,{name:string;categoryId:string;minutes:number;color:string}>();
 const total=items.reduce((sum,a)=>sum+a.minutes,0);
 for(const a of items){const name=storedSubcategory(a.title,a.subcategory),key=a.categoryId+'\0'+name.toLowerCase();const group=groups.get(key);if(group)group.minutes+=a.minutes;else groups.set(key,{name,categoryId:a.categoryId,minutes:a.minutes,color:categories.find(c=>c.id===a.categoryId)?.color??'#a5a3ab'});}
 return [...groups.values()].sort((a,b)=>b.minutes-a.minutes||a.name.localeCompare(b.name)).map(g=>({...g,percentage:total?g.minutes/total*100:0}));
}
