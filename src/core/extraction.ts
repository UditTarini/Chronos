import type { Category, Draft } from './domain.ts';
import { parseActivities } from './parser.ts';
import { normalize } from './classifier.ts';
export const cloudEnabled=Boolean(process.env.EXPO_PUBLIC_CHRONOS_API_URL);
export function decodeCloudResult(raw:unknown,date:string,categories:Category[],preferences:Record<string,string>):Draft[]{
 if(!raw||typeof raw!=='object')throw new Error('The extraction service returned an invalid response.');
 const value=raw as {activities?:unknown;question?:unknown};
 if(typeof value.question==='string'&&value.question.trim())throw new Error(value.question);
 if(!Array.isArray(value.activities)||!value.activities.length||value.activities.length>40)throw new Error('No complete activities were found. Add a duration or time range.');
 return value.activities.map((item:unknown)=>{
  if(!item||typeof item!=='object')throw new Error('An activity could not be understood.');
  const a=item as Record<string,unknown>;
  if(typeof a.title!=='string'||!a.title.trim()||typeof a.minutes!=='number'||!Number.isInteger(a.minutes)||a.minutes<1||a.minutes>1440||
    !(a.startMinute===null||(typeof a.startMinute==='number'&&Number.isInteger(a.startMinute)&&a.startMinute>=0&&a.startMinute+a.minutes<=1440)))throw new Error('An activity needs a valid duration and time range. Please clarify.');
  const learned=preferences[normalize(a.title)];
  const categoryId=categories.find(c=>c.id===learned)?.id??categories.find(c=>c.id===a.categoryId)?.id??null;
  return {title:a.title.trim(),minutes:a.minutes,startMinute:a.startMinute as number|null,date,categoryId};
 });
}
export async function extractActivities(text:string,date:string,categories:Category[],preferences:Record<string,string>):Promise<Draft[]>{
 const url=process.env.EXPO_PUBLIC_CHRONOS_API_URL;
 if(!url)return parseActivities(text,date,preferences);
 if(!url.startsWith('https://'))throw new Error('The extraction service must use HTTPS.');
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),25000);
 try{
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,date,categories:categories.map(({id,name})=>({id,name}))}),signal:controller.signal});
  if(!response.ok)throw new Error('The online extraction service is unavailable. Please retry or use Manual entry.');
  return decodeCloudResult(await response.json(),date,categories,preferences);
 }finally{clearTimeout(timeout);}
}
