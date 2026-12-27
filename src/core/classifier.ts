/** Deterministic offline category hints, not an AI model.
 * Explicit category selections take precedence. Ambiguous matches ask the user. */
const dictionary:Record<string,RegExp>={
 productive:/\b(?:work|office|meeting|email|coding|programming|debugging|software|development|studying|learning|lecture|homework|assignment|research|interview|leetcode|spreadsheet|documentation|report)\b/i,
 personal:/\b(?:cook|cooking|breakfast|lunch|dinner|meal|sleep|slept|sleeping|nap|rest|shower|hygiene|workout|gym|exercise|exercising|fitness|running|walking|yoga|cleaning|laundry|chores|groceries|errands|commute|meditation|journaling|doctor|eating|drinking)\b/i,
 timepass:/\b(?:scrolling|instagram|reels|tiktok|netflix|movies|gaming|memes|timepass|entertainment)\b|\b(?:social media|video games|tv series|random videos)\b/i,
};
const tokens=(text:string)=>text.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(x=>x.length>1&&!['the','for','and','with','was','did','my','some','on','of','to','in','an','spent','doing'].includes(x));
export const normalize=(text:string)=>tokens(text).join(' ');
export function classify(text:string,preferences:Record<string,string>={}):{categoryId:string|null;confidence:number}{
 const key=normalize(text);
 const known=Object.hasOwn(preferences,key)?preferences[key]:undefined;
 if(known)return {categoryId:known,confidence:1};
 const matches=Object.entries(dictionary).filter(([,pattern])=>pattern.test(key));
 return matches.length===1?{categoryId:matches[0][0],confidence:1}:{categoryId:null,confidence:0};
}
