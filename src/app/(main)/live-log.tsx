import { useEffect,useRef,useState } from 'react';
import { AppState,Alert,Pressable,ScrollView,TextInput,View,useWindowDimensions } from 'react-native';
import { router,useLocalSearchParams } from 'expo-router';
import { useStore } from '../../core/store';
import { beginLiveLog,freezeLiveLog,finishLiveLog,discardLiveLog } from '../../core/db';
import { liveClock,liveElapsed,type LiveSession } from '../../core/liveLog';
import { showLiveNotification,hideLiveNotification } from '../../core/liveNotification';
import { classify } from '../../core/classifier';
import { subcategoryFor } from '../../core/subcategories';
import { extractActivities } from '../../core/extraction';
import { getGroqKey } from '../../core/groqKey';
import { dateKey,fmtDuration } from '../../core/domain';
import { ProgressRing } from '../../components/ProgressRing';
import { Action,C,Icon,Panel,Txt,ErrorText,styles } from '../../components/ui';

export default function LiveLog(){
 const {liveSession:session,categories,preferences,refresh,loading,setDate}=useStore();
 const {stop:stopId}=useLocalSearchParams<{stop?:string}>();
 const {width}=useWindowDimensions(),size=Math.min(300,Math.max(190,width-72));
 const [title,setTitle]=useState(''),[categoryId,setCategoryId]=useState<string|null>(null),[now,setNow]=useState(Date.now),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [result,setResult]=useState<{title:string;minutes:number;date:string;adjusted:boolean}|null>(null);
 const lock=useRef(false),handled=useRef('');
 const running=!!session&&session.stoppedAt===null,elapsed=session?liveElapsed(session,now):0;
 useEffect(()=>{
  if(!running)return;
  const tick=()=>setNow(Date.now());tick();
  const timer=setInterval(tick,250),sub=AppState.addEventListener('change',s=>{if(s==='active')tick();});
  return()=>{clearInterval(timer);sub.remove();};
 },[running]);
 async function start(){
  if(lock.current||session||loading)return;
  lock.current=true;setBusy(true);setError('');setResult(null);
  try{const s=await beginLiveLog(title,categoryId);setNow(Date.now());await refresh();void showLiveNotification(s,true);}
  catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{lock.current=false;setBusy(false);}
 }
 async function save(s:LiveSession,chosen:string|null){
  let id=chosen,sub=subcategoryFor(s.title);
  if(!id){
   id=classify(s.title,preferences).categoryId;
   try{
    const key=await getGroqKey();
    if(key){const drafts=await extractActivities(s.title+' for '+Math.max(1,Math.round(liveElapsed(s)/60000))+' minutes',dateKey(new Date(s.startedAt)),categories,preferences,key);if(drafts.length===1){id=drafts[0].categoryId??id;sub=subcategoryFor(s.title,drafts[0].subcategory);}}
   }catch{/* Offline classification remains available. */}
  }
  if(!id||!categories.some(c=>c.id===id)){setCategoryId(null);setError('Choose a category to save this activity. Your recorded time is preserved.');return;}
  setCategoryId(id);
  const {saved,adjusted}=await finishLiveLog(s.id,id,sub);
  setResult({title:s.title,minutes:saved.reduce((n,a)=>n+a.minutes,0),date:saved[0].date,adjusted:adjusted.length>0});
  setTitle('');setCategoryId(null);await refresh();
 }
 async function stop(s:LiveSession){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  try{const frozen=await freezeLiveLog(s.id);await hideLiveNotification();await refresh();await save(frozen,categoryId??s.categoryId);}
  catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{lock.current=false;setBusy(false);}
 }
 useEffect(()=>{
  if(!stopId||!session||session.id!==stopId||!running||busy||handled.current===session.id)return;
  handled.current=session.id;void stop(session);
  // The session identity and busy guard ensure a notification tap is handled only once.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[stopId,session,running,busy]);
 function discard(){
  if(!session)return;
  Alert.alert('Discard session?','This recorded time will not be added to your activity log.',[{text:'Keep',style:'cancel'},{text:'Discard',style:'destructive',onPress:async()=>{
   if(lock.current)return;lock.current=true;setBusy(true);setError('');
   try{await discardLiveLog(session.id);await hideLiveNotification();setTitle('');setCategoryId(null);await refresh();}catch(e){setError(String(e));}finally{lock.current=false;setBusy(false);}
  }}]);
 }
 const selected=categoryId??session?.categoryId;
 return <ScrollView contentContainerStyle={[styles.page,{gap:18}]} keyboardShouldPersistTaps="handled">
  <View style={{gap:4}}><Txt style={styles.title}>Live Log</Txt><Txt muted>Track an activity as it happens.</Txt></View>
  {result&&!session&&<Panel><View style={{flexDirection:'row',gap:8,alignItems:'center'}}><Icon name="checkmark-circle" color="#75c6a4" size={24}/><Txt style={styles.heading}>Activity logged</Txt></View><Txt>{result.title} · {fmtDuration(result.minutes)}</Txt>{result.adjusted&&<Txt muted>Timing adjusted to avoid a small overlap.</Txt>}<Action secondary label="View timeline" onPress={()=>{setDate(result.date);router.navigate('/');}}/></Panel>}
  <Panel>
   <Txt muted style={styles.label}>Activity name</Txt>
   <TextInput accessibilityLabel="Activity name" placeholder="What are you doing?" placeholderTextColor={C.muted} value={session?.title??title} onChangeText={setTitle} editable={!session&&!busy} maxLength={200} style={styles.field}/>
   {!running&&<><Txt muted style={styles.label}>Category</Txt><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    {!session&&<Pressable onPress={()=>setCategoryId(null)} style={{padding:10,borderRadius:10,borderWidth:1,borderColor:!selected?C.red:C.line}}><Txt style={{color:!selected?C.red:C.muted}}>Auto detect</Txt></Pressable>}
    {categories.map(c=><Pressable key={c.id} accessibilityRole="button" accessibilityState={{selected:selected===c.id}} disabled={busy} onPress={()=>setCategoryId(c.id)} style={{padding:10,borderRadius:10,borderWidth:1,borderColor:selected===c.id?c.color:C.line,backgroundColor:selected===c.id?c.color+'30':C.bg}}><Txt style={{color:c.color}}>{c.name}</Txt></Pressable>)}
   </View></>}
  </Panel>
  <View style={{alignItems:'center',paddingVertical:12,gap:12}}>
   <ProgressRing size={size} stroke={10} fraction={session?(elapsed%60000)/60000:0}>
    <Txt muted>{running?'Recording activity':session?'Session stopped':'Ready to start'}</Txt>
    <Txt style={{fontSize:43,fontWeight:'700',fontVariant:['tabular-nums'],letterSpacing:-1.8}}>{liveClock(elapsed)}</Txt>
    {session&&<Txt muted>Started {new Date(session.startedAt).toLocaleTimeString('en',{hour:'numeric',minute:'2-digit'})}</Txt>}
   </ProgressRing>
   {running&&<Txt muted style={{textAlign:'center'}}>Tracking continues when you leave the app.</Txt>}
  </View>
  <Action label={busy?'Please wait…':running?'Stop & Log':session?'Save activity':'Start tracking'} icon={running?'stop-circle-outline':session?'checkmark-outline':'play-outline'} disabled={loading||busy||(!session&&!title.trim())} onPress={()=>session?void stop(session):void start()}/>
  {session&&<Action secondary label="Discard session" disabled={busy} onPress={discard}/>}
  <ErrorText error={error}/>
 </ScrollView>;
}
