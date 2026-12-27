import type { Draft } from './domain.ts';
import { classify } from './classifier.ts';
import { manualDrafts } from './manual.ts';
const numbers:Record<string,string>={one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10',eleven:'11',twelve:'12',fifteen:'15',twenty:'20',thirty:'30',forty:'40',sixty:'60'};
const unit='(?:hours?|hrs?|h|minutes?|mins?|m)';
const time='(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)?';
const range=new RegExp('(?:\\bfrom\\s+)?'+time+'\\s*(?:to|until|till|[-–])\\s*'+time+'\\b','i');
const duration=new RegExp('(\\d+(?:\\.\\d+)?)\\s*('+unit+')\\b(?:\\s+(\\d+)\\s*(?:minutes?|mins?|m)\\b)?','i');
function normalizeInput(input:string){
 return input.replace(/\bhalf\s+(?:an\s+)?hour\b/gi,'30 minutes').replace(/\b(?:an|a)\s+hour\b/gi,'1 hour').replace(/\bforty[- ]five\b/gi,'45')
 .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|sixty)\b/gi,m=>numbers[m.toLowerCase()]||m)
 .replace(/\b([ap])\.\s*m\.?/gi,'$1m').replace(/(\d+(?:\.\d+)?\s*(?:hours?|hrs?|h))\s+and\s+(\d+\s*(?:minutes?|mins?|m)\b)/gi,'$1 $2');
}
function readClock(h:string,m:string|undefined,period:string|undefined){
 const hour=Number(h),min=Number(m||0);
 if(min>59||hour>23||(period&&(hour<1||hour>12)))throw new Error('Please clarify the time range.');
 return ((period?hour%12+(period.toLowerCase()==='pm'?12:0):hour)*60)+min;
}
function cleanTitle(value:string){
 return value.replace(/\b(?:i|for|from|spent|did|logged|on|of)\s*$/gi,'').trim()
 .replace(/^(?:I\s+)?(?:(?:spent|did|logged|was|have been)\s+)?/i,'')
 .replace(/^(?:for|on|of)\s+/i,'').replace(/^[\s,.;:-]+|[\s,.;:!?-]+$/g,'')
 .replace(/\bslept\b/gi,'sleep').replace(/\bexcercise\b/gi,'exercise');
}
/** Limited offline parser for basic durations and explicit clock ranges.
 * The optional cloud service handles more complex natural language. */
export function parseActivities(input:string,date:string,preferences:Record<string,string>={}):Draft[]{
 const normalized=normalizeInput(input.trim());
 if(!normalized)throw new Error('Enter at least one activity.');
 const chunks=normalized.split(/[,;\n]+|\b(?:and\s+then|then|after that)\b|\band\b(?=\s*(?:I\s+)?(?:spent\s+)?\d)|\band\b(?=[^,;\n]*?\bfor\s+\d+\s*(?:hours?|hrs?|h|minutes?|mins?|m)\b)/gi).map(x=>x.trim()).filter(Boolean);
 const results:Draft[]=[];
 for(const raw of chunks){
  const r=range.exec(raw);
  let name=raw,minutes=0,start:number|null=null,end:number|null=null;
  if(r){
   const [,h1,m1,p1,h2,m2,p2]=r;
   if(!p1&&!p2&&Number(h1)<13&&Number(h2)<13)throw new Error('Please clarify AM or PM for “'+r[0].trim()+'”.');
   start=readClock(h1,m1,p1||p2);end=readClock(h2,m2,p2||p1);
   minutes=(end-start+1440)%1440;
   name=(raw.slice(0,r.index)+' '+raw.slice(r.index+r[0].length)).trim();
  }
  const d=duration.exec(name);
  if(d){
   const declared=Math.round(+d[1]*(d[2].toLowerCase().startsWith('h')?60:1)+Number(d[3]||0));
   if(r&&minutes!==declared)throw new Error('The stated duration and time range disagree. Please clarify the activity.');
   minutes=declared;
   name=(name.slice(0,d.index)+' '+name.slice(d.index+d[0].length)).trim();
  }
  name=cleanTitle(name);
  if(!name||minutes<1||minutes>1440)throw new Error('Could not determine the activity and duration in “'+raw+'”. Please clarify.');
  const title=name[0].toUpperCase()+name.slice(1),categoryId=classify(title,preferences).categoryId;
  if(start!==null&&end!==null)results.push(...manualDrafts(title,date,start,end,categoryId));
  else results.push({title,minutes,date,startMinute:null,categoryId});
 }
 if(!results.length)throw new Error('Enter at least one activity.');
 return results;
}
