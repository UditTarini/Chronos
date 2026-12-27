"""One synthetic Chronos natural-language regression test."""
import json, os, re, sys, time
import benchmark as b
from groq import Groq
model=sys.argv[1]
key=os.environ.get("GROQ_API_KEY","").strip()
if not key: sys.exit("Missing GROQ_API_KEY")
sentence="1am to 5am i slept then excercise for 1hr"
gold=[b.a('sleep|slept|nap',240,'01:00'),b.a('exercise|excercise|workout|exercis',60)]
client=Groq(api_key=key,timeout=60,max_retries=0)
t=time.monotonic()
try:
    direct, usage, model_id=b.request_model(client,model,sentence)
except Exception as e:
    sys.exit("API request failed: "+type(e).__name__+" status "+str(getattr(e,"status_code","unknown")))
elapsed=round(time.monotonic()-t,3)
old,old_reasons=b.postprocess(sentence,direct)
# Generic regression fix: recognize explicit AM/PM or colon-form clock intervals without "from."
bare_range=re.compile(r'(?<![\w:])('+b.clock+r')\s+(?:to|until|through)\s+('+b.clock+r')\b',re.I)
def normalize_range(part):
    if not b.range_re.search(part):
        m=bare_range.search(part)
        if m and any(re.search(r'[ap]\.?m\.?|:',g,re.I) for g in m.groups()):
            part=part[:m.start()]+'from '+part[m.start():]
    return part
patched_input=' then '.join(normalize_range(p) for p in b.segments(sentence))
patched,reasons=b.postprocess(patched_input,direct)
print("QUICK_RESULT "+json.dumps({"input":sentence,"model":model_id,"seconds":elapsed,"expected":gold,"direct":direct,"direct_score":b.score(direct,gold,False),"original_hybrid":old,"original_score":b.score(old,gold,False),"original_reasons":old_reasons,"patched_hybrid":patched,"patched_score":b.score(patched,gold,False),"patched_reasons":reasons},separators=(",",":")),flush=True)
