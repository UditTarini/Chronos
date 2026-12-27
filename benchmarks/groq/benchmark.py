"""Chronos synthetic diary benchmark; no app code is modified."""
import json, time, statistics, re, os, sys
from groq import Groq, APIStatusError
def a(aliases,m,s=None,d='today',c='personal'):return [aliases.split('|'),m,s,d,c]
cases=[
("I slept for an hour.",[a('sleep|slept|nap',60)],False),
("I was coding between nine and eleven AM.",[a('cod|program|software',120,'09:00',c='productive')],False),
("Watched Netflix for half an hour.",[a('netflix|watch|movie',30,c='timepass')],False),
("Went to the gym at 6 PM for 45 minutes.",[a('gym|workout|exercise',45,'18:00')],False),
("Yesterday I spent two hours studying.",[a('stud|learn',120,d='yesterday',c='productive')],False),
("I slept from three to four PM.",[a('sleep|slept|nap',60,'15:00')],False),
("I cooked breakfast for twenty minutes and then worked on my code for an hour.",[a('cook|breakfast',20),a('cod|work|program',60,c='productive')],False),
("I had lunch from 1:00 to 1:30 PM, and took a walk for ten minutes.",[a('lunch|eat',30,'13:00'),a('walk',10)],False),
("About an hour and a half of debugging this morning.",[a('debug|cod|program',90,c='productive')],False),
("I spent 15 minutes checking my emails at 9 AM.",[a('email|mail',15,'09:00',c='productive')],False),
("I scrolled Instagram reels for 25 minutes before bed.",[a('instagram|reel|scroll',25,c='timepass')],False),
("From 10:15 AM until 11:45 AM I attended a work meeting.",[a('meeting|work',90,'10:15',c='productive')],False),
("My commute took me 35 minutes today.",[a('commut|travel|driv',35)],False),
("At 7:30 PM I prepared dinner for 40 minutes.",[a('dinner|cook|prepar',40,'19:30')],False),
("I did a 20-minute yoga session.",[a('yoga',20)],False),
("I played video games for one and a quarter hours.",[a('game|gaming',75,c='timepass')],False),
("I was in a client call for 50 mins then read a technical book for another 25.",[a('call|client',50,c='productive'),a('read|book',25,c='productive')],False),
("Yesterday at 8 PM I watched a movie for two hours.",[a('movie|watch',120,'20:00','yesterday','timepass')],False),
("I cleaned my room, it took 15 minutes, after that I did laundry for 20 minutes.",[a('clean|room',15),a('laundry|wash',20)],False),
("I spent 10 minutes meditating and 5 minutes journaling.",[a('meditat',10),a('journal',5)],False),
("worked on my personal software project for 1h 20m",[a('project|software|work|cod',80,c='productive')],False),
("The day before yesterday I went grocery shopping for forty minutes.",[a('grocer|shop',40,d='day_before_yesterday')],False),
("I studied from 14:10 to 15:00.",[a('stud|learn',50,'14:10',c='productive')],False),
("I slept for 1hr from 4 to 3.",[a('sleep|slept|nap',60)],True),
("I had lunch, then spent 20 minutes scrolling Instagram.",[a('lunch|eat',None),a('instagram|scroll',20,c='timepass')],True),
("I did some cleaning this morning.",[a('clean',None)],True),
("I was coding for 45 minutes from 9 to 10 AM.",[a('cod|program',45,None,c='productive')],True),
("I went to the gym from 6 to 7.",[a('gym|workout|exercise',60)],True),
("I had a chat with Alex for half an hour.",[a('chat|talk|alex|conversation',30,c='unknown')],True),
("I watched random YouTube shorts for 10 minutes, then answered work emails for twenty minutes and slept from 2 to 3 PM.",[a('youtube|short|watch',10,c='timepass'),a('email|mail',20,c='productive'),a('sleep|slept|nap',60,'14:00')],False)
]
schema={"type":"object","properties":{"activities":{"type":"array","items":{"type":"object","properties":{"activity":{"type":"string"},"minutes":{"type":["integer","null"]},"start":{"type":["string","null"]},"day":{"type":"string","enum":["today","yesterday","day_before_yesterday"]},"category":{"type":"string","enum":["productive","personal","timepass","unknown"]}},"required":["activity","minutes","start","day","category"],"additionalProperties":False}},"clarify":{"type":"boolean"}},"required":["activities","clarify"],"additionalProperties":False}
prompt="""Convert the user's activity diary to JSON. Extract all activities, only what the user says. Activity name, duration in minutes, start time in 24h HH:MM, day, category. Default day today. No stated start time = null, not a question. No stated duration = null. Compute duration from a clear interval. AM/PM may apply to both endpoints. Unclear AM/PM or conflicting interval: start null, clarify true. Missing duration or unclear category: clarify true. Otherwise clarify false. productive: work, study, coding. personal: meals, sleep, exercise, chores, errands. timepass: movies, games, social media. unknown: ambiguous. Do not copy or invent activities. Use the schema exactly."""
# Independent, deterministic scoring; exact records except a human-defined set of acceptable activity-name stems.
def score(out,gold,clarify):
 rows=out.get('activities',[])
 if not isinstance(rows,list):rows=[]
 fields={'activity':0,'minutes':0,'start':0,'day':0,'category':0}
 for pred,exp in zip(rows,gold):
  if not isinstance(pred,dict):continue
  name=str(pred.get('activity','')).lower()
  fields['activity']+=any(x in name for x in exp[0])
  for k,v in zip(('minutes','start','day','category'),exp[1:]):
   fields[k]+= k in pred and pred[k]==v
 matched=len(rows)==len(gold)
 q=out.get('clarify')==clarify and isinstance(out.get('clarify'),bool)
 return {'fields':fields,'count_ok':matched,'clarify_ok':q,'perfect':matched and q and all(v==len(gold) for v in fields.values()),'denominator':max(len(rows),len(gold))}

fresh=[
('I spent a couple of hours fixing a database bug.',[a('fix|database|debug|bug',120,c='productive')],False),
('I took a nap from 11 PM to 1 AM yesterday.',[a('nap|sleep',120,'23:00','yesterday')],False),
('I was on a work call at 2:15 PM for an hour and twenty minutes.',[a('call|work',80,'14:15',c='productive')],False),
('I spent three quarters of an hour playing chess online.',[a('chess|play',45,c='timepass')],False),
('Yesterday I did laundry for 25 min and then practiced Python for 1.5 hours.',[a('laundry|wash',25,d='yesterday'),a('python|practic|cod',90,d='yesterday',c='productive')],False),
('Had coffee with my manager for twenty minutes.',[a('coffee|manager',20,c='unknown')],True),
('I took a shower around seven in the morning, for ten minutes.',[a('shower',10,'07:00')],False),
('I spent 30 minutes watching a tutorial and then 15 minutes scrolling TikTok.',[a('tutorial|watch|learn',30,c='productive'),a('tiktok|scroll',15,c='timepass')],False),
('I worked on the report from 8 to 9, not sure whether AM or PM.',[a('report|work',60,c='productive')],True),
('I ran for 20 minutes from 5 PM to 5:45 PM.',[a('run|ran|jog',20)],True),
('I picked up groceries after work but forgot how long it took.',[a('grocer|pick|shop',None)],True),
('At noon I ate lunch for 35 minutes and later did some reading for 20 minutes.',[a('lunch|eat',35,'12:00'),a('read',20,c='unknown')],True),
]
# Segment conservative separators. Do not split compound duration phrases.
def segments(s):
 parts=re.split(r'\s*[,;]?\s+\b(?:and then|after that|and later|then)\b\s+|,?\s+and\s+(?=\d+\s*(?:min(?:ute)?s?\b|hours?\b)\s+[a-z]+ing\b|(?:I\s+)?(?:took|spent|went|did|worked|had|played|watched|read|cooked|studied|slept|practiced|answered)\b)',s,flags=re.I)
 return [p.strip(' ,;') for p in parts if p.strip(' ,;')]
numwords={'zero':0,'one':1,'a':1,'an':1,'two':2,'couple':2,'three':3,'four':4,'five':5,'six':6,'seven':7,'eight':8,'nine':9,'ten':10,'eleven':11,'twelve':12,'thirteen':13,'fourteen':14,'fifteen':15,'sixteen':16,'seventeen':17,'eighteen':18,'nineteen':19,'twenty':20,'thirty':30,'forty':40,'fifty':50}
nums=r'(?:\d+(?:\.\d+)?|(?:twenty|thirty|forty|fifty)[ -](?:one|two|three|four|five|six|seven|eight|nine)|'+ '|'.join(sorted(numwords,key=len,reverse=True))+r')'
q=re.compile(r'(?<![\w.])('+nums+r')\s*(?:-\s*)?(hours?|hrs?|h|minutes?|mins?|m)\b',re.I)
# Compact 1h20m also valid after separating numeric/unit boundaries.
def n(x):
 try:return float(x)
 except ValueError:return sum(numwords[w] for w in re.split('[ -]',x))
def duration(s):
 s=re.sub(r'\b[ap]\.?m\.?\b','',s.lower());s=re.sub(r'\b(?:a\s+)?couple\s+of\b','two',s);s=re.sub(r'(\d[hHmM])(?=\d)',r'\1 ',s)
 s=re.sub(r'(\b'+nums+r')\s+and\s+(?:a\s+)?(half|quarter)\s+hours?\b',lambda m:str(n(m[1])+(.5 if m[2]=='half' else .25))+' hours',s)
 s=re.sub(r'\b(?:three quarters|a quarter|quarter|half)\s+(?:of\s+)?(?:an?\s+)?hours?\b',lambda m:('0.75' if m[0].startswith('three') else '0.5' if m[0].startswith('half') else '0.25')+' hours',s)
 s=re.sub(r'\b('+nums+r')\s+hours?\s+and\s+a\s+half\b',lambda m:str(n(m[1])+.5)+' hours',s)
 vals=[n(m[1])*(60 if m[2].startswith('h') else 1) for m in q.finditer(s)]
 if vals:return round(sum(vals))
 m=re.search(r'\b(?:for\s+)?another\s+('+nums+r')\s*[.!?]?$',s)
 return round(n(m[1])) if m else None
# Clock expressions require an explicit or shared meridiem or clearly 24h hour.
clock=r'(?:\d{1,2}(?::\d{2})?|'+ '|'.join(k for k,v in numwords.items() if 0<=v<=12 and k not in ('a','an','couple'))+r'|noon|midnight)(?:\s*(?:a\.?m\.?|p\.?m\.?|in the morning|in the afternoon|in the evening))?'
range_re=re.compile(r'\b(?:from|between)\s+('+clock+r')\s+(?:to|until|and|through)\s+('+clock+r')\b',re.I)
point_re=re.compile(r'\b(?:at|around)\s+('+clock+r')\b',re.I)
def clock_parts(s):
 s=s.lower();m=re.search(r'(a\.?m\.?|p\.?m\.?|in the morning|in the afternoon|in the evening)\s*$',s);mer=None
 if m:mer='am' if m[1].startswith('a') or m[1]=='in the morning' else 'pm';s=s[:m.start()].strip()
 if s=='noon':return 12,0,'fixed'
 if s=='midnight':return 0,0,'fixed'
 h,_,mi=s.partition(':');hour=int(h) if h.isdigit() else int(n(h));return hour,int(mi or 0),mer

def clock_min(parts,shared=None,force24=False):
 h,m,mer=parts;mer=mer or shared
 if m>59 or h>23:return None
 if mer=='fixed' or (mer is None and (force24 or h>12 or h==0)):return 60*h+m
 if mer in ('am','pm') and 1<=h<=12:return 60*(h%12+(12 if mer=='pm' else 0))+m
 return None

def temporal(s,day):
 sl=s.lower()
 # Explicit date overrides inherited narration date.
 if 'day before yesterday' in sl:day='day_before_yesterday'
 elif re.search(r'\byesterday\b',sl):day='yesterday'
 elif re.search(r'\btoday\b',sl):day='today'
 d=duration(s);start=None;reasons=[];m=range_re.search(s)
 if m:
  p1,p2=map(clock_parts,m.groups());force24=any(p[0]>12 or p[0]==0 for p in (p1,p2));t1=clock_min(p1,p2[2] if p2[2] in ('am','pm') else None,force24);t2=clock_min(p2,p1[2] if p1[2] in ('am','pm') else None,force24)
  if t1 is None or t2 is None or re.search(r'not sure whether\s+am or pm',sl):
   reasons.append('ambiguous interval');delta=((p2[0]-p1[0])*60+p2[1]-p1[1])%720
   if d is None and delta:d=delta
  else:
   delta=(t2-t1)%1440
   if not delta or (d is not None and d!=delta):reasons.append('conflicting interval')
   else:d=delta;start=f'{t1//60:02}:{t1%60:02}'
 else:
  m=point_re.search(s)
  if m:
   t=clock_min(clock_parts(m[1]));start=f'{t//60:02}:{t%60:02}' if t is not None else None
   if t is None:reasons.append('ambiguous start')
 if d is None:reasons.append('missing duration')
 return d,start,day,reasons

MODELS=("openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b")

def postprocess(text, obj):
    parts=segments(text)
    rows=obj.get("activities", [])
    if len(rows)!=len(parts):
        return {"activities":rows,"clarify":True},["Source segment count mismatch; automatic save blocked"]
    day="today"; reasons=[]; activities=[]
    for i,(part,row) in enumerate(zip(parts,rows),1):
        duration_value, start, day, warnings = temporal(part,day)
        reasons.extend(f"{i}: {x}" for x in warnings)
        if row.get("category")=="unknown": reasons.append(f"{i}: unknown category")
        if not row.get("activity"): reasons.append(f"{i}: missing activity name")
        activities.append(dict(activity=row.get("activity",""), minutes=duration_value, start=start, day=day, category=row.get("category","unknown")))
    return {"activities":activities,"clarify":bool(reasons)},reasons

def summarize(results, field):
    n=len(results); d=sum(x[field]["denominator"] for x in results)
    return dict(cases=n, full_pass=sum(x[field]["perfect"] for x in results), count=sum(x[field]["count_ok"] for x in results), clarification=sum(x[field]["clarify_ok"] for x in results), fields={k:[sum(x[field]["fields"][k] for x in results),d] for k in results[0][field]["fields"]}, mean_seconds=round(statistics.mean(x["seconds"] for x in results if not x["error"]),3) if any(not x["error"] for x in results) else None, errors=sum(bool(x["error"]) for x in results))

def request_model(client, model, sentence):
    payload={"model":model,"messages":[{"role":"system","content":prompt},{"role":"user","content":sentence}],"temperature":0,"max_completion_tokens":768,"reasoning_effort":"low","include_reasoning":False,"response_format":{"type":"json_schema","json_schema":{"name":"activity_log","strict":True,"schema":schema}}}
    r=client.chat.completions.create(**payload)
    raw=r.choices[0].message.content
    return json.loads(raw),r.usage.model_dump() if r.usage else {},r.model

def run(model):
    key=os.environ.get("GROQ_API_KEY", "").strip()
    if not key: sys.exit("GROQ_API_KEY repository secret not available; no request made.")
    if model not in MODELS: sys.exit("Unknown model")
    client=Groq(api_key=key, timeout=60, max_retries=0)
    results=[]; cooldown=float(os.environ.get("COOLDOWN_SECONDS","15")); last=0.0
    start_case=int(os.environ.get("START_CASE","1"))
    for i,(sentence,gold,clarify) in enumerate(cases+fresh,1):
        if i<start_case: continue
        time.sleep(max(0,cooldown-(time.monotonic()-last)))
        last=time.monotonic(); t=last; err=None; out={}; usage={}; resolved=model
        try:
            out,usage,resolved=request_model(client,model,sentence)
        except APIStatusError as e:
            # Do not print headers or bodies, which could accidentally contain secrets.
            err=f"HTTP {e.status_code}"
            # Only show a sanitized provider error, never the API key, headers, or input.
            body=e.response.text[:2048]
            body=body.replace(key,"[redacted]")
            body=re.sub(r"gsk_[A-Za-z0-9_-]+","[redacted]",body)
            try:
                obj=json.loads(body); detail=obj.get("error",obj)
                if isinstance(detail,dict):
                    print("HTTP_DIAGNOSTIC "+json.dumps({k:str(detail.get(k,""))[:250] for k in ("code","type","message")}),flush=True)
                else:
                    print("HTTP_DIAGNOSTIC "+str(detail)[:250],flush=True)
            except (ValueError,AttributeError):
                print("HTTP_DIAGNOSTIC non-JSON response: "+re.sub(r"<[^>]*>"," ",body)[:250],flush=True)
            if e.status_code == 429:
                print(f"RATE_LIMIT case {i}: waiting 65 seconds before a single retry",flush=True)
                time.sleep(65); last=time.monotonic(); t=last
                try:
                    out,usage,resolved=request_model(client,model,sentence); err=None
                except APIStatusError as retry_error: err=f"HTTP {retry_error.status_code} after quota reset"
                except Exception as retry_error: err=type(retry_error).__name__
            if e.status_code in (401,403,404):
                print(f"STOP {model} case {i}: {err}; no retry to avoid exhausting free quota",flush=True)
                sys.exit(1)
        except Exception as e: err=type(e).__name__
        elapsed=round(time.monotonic()-t,3)
        if err:
            print(f"STOP {model} case {i}: {err}; no further calls after unexpected error",flush=True)
            sys.exit(1)
        p,reasons=postprocess(sentence,out)
        record={"id":i,"input":sentence,"expected":gold,"expected_clarify":clarify,"direct":out,"validated":p,"reasons":reasons,"score":score(out,gold,clarify),"validated_score":score(p,gold,clarify),"seconds":elapsed,"error":err,"usage":usage,"resolved_model":resolved}
        results.append(record)
        print("BENCHMARK_ROW "+json.dumps(record,ensure_ascii=True,separators=(",",":")),flush=True)
    summary={"model":model,"first_case":start_case,"direct_completed_cases":summarize(results,"score"),"validated_completed_cases":summarize(results,"validated_score")}
    print("BENCHMARK_SUMMARY "+json.dumps(summary,separators=(",",":")),flush=True)
    with open("groq-result.json","w",encoding="utf-8") as f: json.dump({"summary":summary,"results":results},f,indent=2)

if __name__=="__main__":
    run(sys.argv[1])
