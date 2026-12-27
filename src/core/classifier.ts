/** Small multinomial Naive Bayes text classifier. No network, credentials, or LLM. */
const corpus: Record<string,string[]> = {
 productive: ['office work meeting email report documentation','coding software development programming debugging testing','learning AI machine learning studying tutorials reading technical book','working on personal project design development','client call planning spreadsheet analysis research','school assignment homework studying lecture practice','interview preparation leetcode education training','coding programming coding feature fixing bugs','coding software coding apps','office work coding tasks'],
 personal: ['cooking breakfast lunch dinner meal dishes','sleep sleeping nap rest shower hygiene getting ready','workout gym exercise running walking fitness yoga','cleaning laundry chores groceries errands shopping','commute travel bus train driving family doctor appointment','meditation journaling personal care eating drinking','cooking dinner cooking lunch','cooking meals kitchen cooking','workout fitness workout gym exercise exercising','sleep sleep sleeping rest','exercise exercise exercising physical activity'],
 timepass: ['scrolling Instagram reels social media TikTok','watching entertainment Netflix movies TV series','playing video games gaming casual games','browsing memes random videos youtube entertainment','idle scrolling phone timepass wasting time'],
};
const tokens=(text:string)=>text.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(x=>x.length>1&&!['the','for','and','with','was','did','my','some','on','of','to','in','an','spent','doing'].includes(x));
export const normalize=(text:string)=>tokens(text).join(' ');
const models=Object.entries(corpus).map(([category,docs])=>{const counts=new Map<string,number>();let total=0;for(const doc of docs)for(const word of tokens(doc)){counts.set(word,(counts.get(word)||0)+1);total++;}return{category,counts,total,prior:docs.length};});
const vocabulary=new Set(models.flatMap(m=>[...m.counts.keys()]));
const documentCount=models.reduce((n,m)=>n+m.prior,0);
export function classify(text:string, preferences:Record<string,string>={}): {categoryId:string|null; confidence:number} {
 const key=normalize(text);const known=Object.hasOwn(preferences,key)?preferences[key]:undefined; if(known)return{categoryId:known,confidence:1};
 const words=tokens(text).filter(w=>vocabulary.has(w)); if(!words.length)return{categoryId:null,confidence:0};
 const scores=models.map(m=>({id:m.category,score:Math.log(m.prior/documentCount)+words.reduce((sum,w)=>sum+Math.log(((m.counts.get(w)||0)+1)/(m.total+vocabulary.size)),0)})).sort((a,b)=>b.score-a.score);
 const peak=scores[0].score,confidence=1/scores.reduce((sum,x)=>sum+Math.exp(x.score-peak),0);
 return {categoryId: confidence>=0.62 ? scores[0].id:null, confidence};
}
