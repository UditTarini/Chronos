import type { Draft } from './domain.ts';
import { classify } from './classifier.ts';
const numbers: Record<string,string> = {one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10',eleven:'11',twelve:'12',fifteen:'15',twenty:'20',thirty:'30',forty:'40',fortyfive:'45',fortyFive:'45',sixty:'60'};
const unit = '(?:hours?|hrs?|h|minutes?|mins?|m)';
export function parseActivities(input:string,date:string,preferences:Record<string,string>={}): Draft[] {
 const normalized=input.replace(/\b(?:an|a)\s+hour\b/gi,'1 hour').replace(/\bhalf\s+(?:an\s+)?hour\b/gi,'30 minutes').replace(/\bforty[- ]five\b/gi,'45').replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|sixty)\b/gi,m=>numbers[m.toLowerCase()]||m).replace(/(\d+(?:\.\d+)?\s*(?:hours?|hrs?|h))\s+and\s+(\d+(?:\.\d+)?\s*(?:minutes?|mins?|m)\b)/gi,'$1 $2');
 const chunks=normalized.split(/(?:[,;\n]|\band\b|\bthen\b)(?=\s*(?:I\s+spent\s+)?\d+(?:\.\d+)?\s*(?:hours?|hrs?|h|minutes?|mins?|m)\b)/gi);
 const results:Draft[]=[];
 for(const raw of chunks){
  const text=raw.trim().replace(/^(?:I\s+)?(?:spent|did|logged)\s+/i,'');
  const d=new RegExp('^(\\d+(?:\\.\\d+)?)\\s*('+unit+')\\b(?:\\s+(\\d+(?:\\.\\d+)?)\\s*(minutes?|mins?|m)\\b)?\\s*(?:of |on |for )?(.+)$','i').exec(text);
  const reverse=new RegExp('^(.+?)\\s+(?:for\\s+)?(\\d+(?:\\.\\d+)?)\\s*('+unit+')\\b[.!]?$', 'i').exec(text);
  let name='',minutes=0;
  if(d){name=d[5];minutes=Math.round(+d[1]*(d[2].toLowerCase().startsWith('h')?60:1)+Number(d[3]||0));}
  else if(reverse){name=reverse[1];minutes=Math.round(+reverse[2]*(reverse[3].toLowerCase().startsWith('h')?60:1));}
  else throw new Error('Could not understand “'+raw.trim()+'”. Use e.g. 1 hour coding, 30 minutes cooking.');
  name=name.trim().replace(/[.!?,;]+$/,'');
  if(!name||minutes<1||minutes>1440)throw new Error('Each entry needs a name and a duration between 1 minute and 24 hours.');
  const title=name[0].toUpperCase()+name.slice(1);
  results.push({title,minutes,date,startMinute:null,categoryId:classify(title,preferences).categoryId});
 }
 if(!results.length)throw new Error('Enter at least one activity.');
 return results;
}
