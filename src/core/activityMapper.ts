import type { Activity,Category,Draft } from './domain.ts';
import { normalize } from './classifier.ts';
import { subcategoryFor,storedSubcategory } from './subcategories.ts';
export type ActivityMapping={key:string;activity:string;categoryId:string;subcategory:string};
export type MappingDraft=Omit<ActivityMapping,'key'>;
// Only explicit common inflections are normalized. No broad substring matches:
// "study Spanish" must not silently match "study English" or "study".
const forms:Record<string,string>={slept:'sleep',sleeping:'sleep',sleeps:'sleep',studied:'study',studying:'study',studies:'study',cooked:'cook',cooking:'cook',cooks:'cook',walked:'walk',walking:'walk',walks:'walk',coded:'code',coding:'code',codes:'code',exercised:'exercise',exercising:'exercise',excercise:'exercise',ran:'run',running:'run',swam:'swim',swimming:'swim',watched:'watch',watching:'watch',read:'read',reading:'read',played:'play',playing:'play',worked:'work',working:'work',cleaned:'clean',cleaning:'clean',ate:'eat',eating:'eat',driving:'drive',drove:'drive',meditated:'meditate',meditating:'meditate',listened:'listen',listening:'listen',scrolled:'scroll',scrolling:'scroll'};
export function mappingKey(title:string){
 return title.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(w=>w&&!['i','was','am','have','been','did','the','a','an','my','some','for','spent','doing','logged'].includes(w)).map(w=>Object.hasOwn(forms,w)?forms[w]:w).join(' ');
}
export function validateMapping(draft:MappingDraft,categories:readonly Category[]):ActivityMapping{
 const activity=draft.activity.trim().replace(/\s+/g,' '),subcategory=draft.subcategory.trim().replace(/\s+/g,' '),key=mappingKey(activity);
 if(!key||activity.length>200)throw new Error('Enter an activity name (up to 200 characters).');
 if(!categories.some(c=>c.id===draft.categoryId))throw new Error('Choose an existing category.');
 if(!subcategory||subcategory.length>60)throw new Error('Enter a subcategory (up to 60 characters).');
 return {key,activity,categoryId:draft.categoryId,subcategory};
}
export function findMapping(title:string,mappings:readonly ActivityMapping[],categories:readonly Category[]){
 const key=mappingKey(title);
 return mappings.find(m=>m.key===key&&categories.some(c=>c.id===m.categoryId));
}
export function applyMappings(drafts:readonly Draft[],mappings:readonly ActivityMapping[],categories:readonly Category[]):Draft[]{
 return drafts.map(d=>{const m=findMapping(d.title,mappings,categories);return m?{...d,categoryId:m.categoryId,subcategory:m.subcategory}:d;});
}
export function mappingSuggestions(activities:readonly Activity[],preferences:Record<string,string>,mappings:readonly ActivityMapping[],categories:readonly Category[]):MappingDraft[]{
 const seen=new Set(mappings.map(m=>m.key)),out:MappingDraft[]=[];
 const add=(activity:string,categoryId:string,subcategory:string)=>{
  const key=mappingKey(activity);
  if(!key||seen.has(key)||!categories.some(c=>c.id===categoryId))return;
  seen.add(key);out.push({activity,categoryId,subcategory});
 };
 for(const a of [...activities].sort((a,b)=>b.createdAt-a.createdAt))add(a.title,preferences[normalize(a.title)]??a.categoryId,storedSubcategory(a.title,a.subcategory));
 for(const [activity,categoryId] of Object.entries(preferences))add(activity,categoryId,subcategoryFor(activity));
 return out;
}
