import { useEffect,useMemo,useRef,useState,type ComponentRef,type SetStateAction } from 'react';
import { View,TextInput,ScrollView,Pressable,Platform,StyleSheet,Image,Alert,Keyboard,KeyboardAvoidingView } from 'react-native';
import { router,useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExpoSpeechRecognitionModule,useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useStore } from '../core/store';
import { saveDrafts } from '../core/db';
import { selectEnglishLocale,isLanguageError } from '../core/speech';
import { fmtDuration,dateKey,fromKey,clock,type Draft } from '../core/domain';
import { classify,normalize } from '../core/classifier';
import { appendTranscript,clarificationContext } from '../core/entryUX';
import { SlidingTabs } from '../components/SlidingTabs';
import { buildTimeContext } from '../core/timeInference';
import { subcategoryFor } from '../core/subcategories';
import { SwipePanel } from '../components/SwipePanel';
import { ClarificationRequiredError,extractActivities } from '../core/extraction';
import { getGroqKey } from '../core/groqKey';
import { elapsedMinutes,manualDrafts,manualTimeDefaults,minuteOf,wheelTime,type WheelTime } from '../core/manual';
import { TimeWheel } from '../components/TimeWheel';
import { VoiceRecorder } from '../components/VoiceRecorder';
import { Action,C,ErrorText,Icon,Panel,Txt,styles,type IconName } from '../components/ui';

type Mode='voice'|'text'|'manual';
const modeValues=['voice','text','manual'] as const;
const modeLabels={voice:'Voice',text:'Text',manual:'Manual'};
const modeIcons:Record<Mode,IconName>={voice:'mic-outline',text:'chatbox-outline',manual:'time-outline'};
export default function Log(){
 const params=useLocalSearchParams<{mode?:string;widget?:string;start?:string;end?:string}>();
 const {date,setDate,categories,activities,preferences,refresh,loading}=useStore();
 const day=params.widget==='1'?dateKey():date;
 const insets=useSafeAreaInsets();
 const scrollRef=useRef<ComponentRef<typeof ScrollView>>(null);
 const focusTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 function revealInput(){if(focusTimer.current)clearTimeout(focusTimer.current);focusTimer.current=setTimeout(()=>{const input=TextInput.State.currentlyFocusedInput();if(input)scrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(input,24,true);},120);}
 useEffect(()=>{const listener=Keyboard.addListener('keyboardDidShow',revealInput);return()=>{listener.remove();if(focusTimer.current)clearTimeout(focusTimer.current);};},[]);
 const [mode,setMode]=useState<Mode>(params.mode==='text'?'text':params.mode==='manual'?'manual':'voice');
 const [cloudEnabled,setCloudEnabled]=useState(false);
 useEffect(()=>{let active=true;void getGroqKey().then(k=>{if(active)setCloudEnabled(Boolean(k));}).catch(()=>{});return()=>{active=false;};},[]);
 const [text,setText]=useState(''),[error,setError]=useState(''),[recording,setRecording]=useState(false),[stopping,setStopping]=useState(false);
 const [questions,setQuestions]=useState<string[]>([]);
 const question=questions[questions.length-1];
 const [pending,setPending]=useState<Draft[]>([]),[learnedIds,setLearnedIds]=useState<number[]>([]),[busy,setBusy]=useState(false);
 const [starting,setStarting]=useState(false),[downloading,setDownloading]=useState(false),[missingLocale,setMissingLocale]=useState<string|null>(null),[downloadStatus,setDownloadStatus]=useState('');
 const [seconds,setSeconds]=useState(0),[volume,setVolume]=useState(0);
 const [manualTimes,setManualTimes]=useState<{start:WheelTime;end:WheelTime}|null>(()=>{const start=Number(params.start),end=Number(params.end);return params.start!==undefined&&params.end!==undefined&&[start,end].every(m=>Number.isInteger(m)&&m>=0&&m<1440)?{start:wheelTime(start),end:wheelTime(end)}:null;});
 const preset=useMemo(()=>mode==='manual'?manualTimeDefaults(activities,day):{start:0,end:0,dayComplete:false},[activities,day,mode]); // Recalculate on opening Manual.
 const initialTimes=useMemo(()=>({start:wheelTime(preset.start),end:wheelTime(preset.end)}),[preset]);
 const {start:startTime,end:endTime}=manualTimes??initialTimes;
 const setStartTime=(action:SetStateAction<WheelTime>)=>setManualTimes(prev=>{const times=prev??initialTimes;return {...times,start:typeof action==='function'?action(times.start):action};});
 const setEndTime=(action:SetStateAction<WheelTime>)=>setManualTimes(prev=>{const times=prev??initialTimes;return {...times,end:typeof action==='function'?action(times.end):action};});
 const [activity,setActivity]=useState(''),[subcategory,setSubcategory]=useState(''),[categoryId,setCategoryId]=useState<string|null>(null),[categoryOpen,setCategoryOpen]=useState(false);
 const submitting=useRef(false),voiceActive=useRef(false),voiceLocale=useRef('en-US'),requestId=useRef(0);
 const stopRequested=useRef(false),baseText=useRef(''),finalText=useRef(''),interimText=useRef(''),transcript=useRef(''),startedAt=useRef(0),stopTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const canDownload=Platform.OS==='android'&&Number(Platform.Version)>=33;
 const minutes=elapsedMinutes(minuteOf(startTime),minuteOf(endTime));
 const selectedCategory=categories.find(c=>c.id===categoryId);
 const clearStopTimer=()=>{if(stopTimer.current)clearTimeout(stopTimer.current);stopTimer.current=null;};
 const cancelVoice=()=>{
  requestId.current++;voiceActive.current=false;stopRequested.current=false;clearStopTimer();
  try{ExpoSpeechRecognitionModule.abort();}catch{}
  setRecording(false);setStarting(false);setStopping(false);setDownloading(false);setVolume(0);
 };
 const close=()=>{cancelVoice();if(router.canGoBack())router.back();else router.replace('/');};
 async function commit(items:Draft[],learned:Draft[]=[]){
  if(submitting.current)return;submitting.current=true;setBusy(true);setError('');
  try{const adjusted=await saveDrafts(items,learned);await refresh();setDate(day);router.dismissTo('/');if(adjusted.length)Alert.alert('Time adjusted',adjusted.map(a=>a.title+': '+clock(a.startMinute!)+' – '+clock(a.startMinute!+a.minutes)).join('\n'));}
  catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{submitting.current=false;setBusy(false);}
 }
 async function accept(items:Draft[],learned:Draft[]=[]){
  const missing=items.map((x,i)=>x.categoryId&&categories.some(c=>c.id===x.categoryId)?-1:i).filter(i=>i>=0);
  for(const i of missing)items[i].categoryId=null;
  if(missing.length){setPending(items);setLearnedIds(missing);}
  else await commit(items,learned);
 }
 async function submit(value:string){
  if(!value.trim()||submitting.current||busy)return;
  setError('');setBusy(true);submitting.current=true;
  const request=requestId.current;
  try{
   const items=await extractActivities(clarificationContext(value,questions),day,categories,preferences,await getGroqKey(),fetch,buildTimeContext(activities,day));
   if(request!==requestId.current)return;
   submitting.current=false;setQuestions([]);await accept(items);
  }catch(e){if(request===requestId.current){if(e instanceof ClarificationRequiredError)setQuestions(prev=>prev[prev.length-1]===e.message?prev:[...prev,e.message]);else setError(e instanceof Error?e.message:String(e));}}
  finally{submitting.current=false;if(request===requestId.current)setBusy(false);}
 }
 async function submitManual(){
  if(busy||submitting.current)return;
  const request=requestId.current;
  submitting.current=true;setBusy(true);setError('');
  try{
   let inferredSubcategory=subcategoryFor(activity,subcategory);
   let chosen=selectedCategory?.id??categories.find(c=>c.id===preferences[normalize(activity)])?.id??null;
   const items=manualDrafts(activity,day,minuteOf(startTime),minuteOf(endTime),chosen);
   if(!chosen){
    const apiKey=await getGroqKey();
    if(apiKey){
     try{const result=await extractActivities(activity+' for '+minutes+' minutes',day,categories,preferences,apiKey);if(result.length===1){chosen=result[0].categoryId;if(!subcategory.trim())inferredSubcategory=subcategoryFor(activity,result[0].subcategory);}}
     catch{/* Exact times are already known; ask for the category instead. */}
    }else chosen=classify(activity,preferences).categoryId;
   }
   if(request!==requestId.current)return;
   for(const item of items){item.categoryId=chosen;item.subcategory=inferredSubcategory;}
   submitting.current=false;
   await accept(items,selectedCategory?items:[]);
  }catch(e){if(request===requestId.current)setError(e instanceof Error?e.message:String(e));}
  finally{submitting.current=false;if(request===requestId.current)setBusy(false);}
 }
 async function start(){
  if(starting||downloading||voiceActive.current||busy)return;
  const request=++requestId.current;
  setError('');setDownloadStatus('');setMissingLocale(null);setStarting(true);
  try{
   if(!ExpoSpeechRecognitionModule.isRecognitionAvailable()||!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()){
    setError('Offline speech recognition is unavailable. Enable or update your Android speech recognition service, or enter text manually.');return;
   }
   if(canDownload){
    try{
     const {installedLocales,locales}=await Promise.race([ExpoSpeechRecognitionModule.getSupportedLocales({}),new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('Locale check timed out')),5000))]);
     if(request!==requestId.current)return;
     const choice=selectEnglishLocale(installedLocales,locales);voiceLocale.current=choice.locale;
     if(choice.needsDownload){setMissingLocale(choice.locale);setError('Download the English speech model before recording. Audio stays on your device.');return;}
    }catch{/* Some providers cannot report installed models. Recognition reports its own error. */}
   }
   if(request!==requestId.current)return;
   const permission=await ExpoSpeechRecognitionModule.requestPermissionsAsync();
   if(request!==requestId.current)return;
   if(!permission.granted){setError('Microphone permission was denied. You can still enter text.');return;}
   baseText.current=text;finalText.current='';interimText.current='';transcript.current=text;setSeconds(0);
   stopRequested.current=false;voiceActive.current=true;startedAt.current=Date.now();
   ExpoSpeechRecognitionModule.start({lang:voiceLocale.current,interimResults:true,continuous:Platform.OS!=='android'||Number(Platform.Version)>=33,requiresOnDeviceRecognition:true,volumeChangeEventOptions:{enabled:true,intervalMillis:120}});
  }catch(e){voiceActive.current=false;setError('Could not start offline speech recognition. '+String(e));}
  finally{if(request===requestId.current)setStarting(false);}
 }
 async function downloadModel(){
  if(!missingLocale||downloading||!canDownload)return;
  const request=++requestId.current;setDownloading(true);setError('');setDownloadStatus('');
  try{
   const result=await ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({locale:missingLocale});
   if(request!==requestId.current)return;
   setDownloadStatus(result.status==='download_success'?'English model downloaded. Tap Start recording.':result.status==='opened_dialog'?'Complete the Android language download, then tap Start recording.':'Download scheduled. Connect to Wi-Fi if needed, then try recording again.');
   if(result.status==='download_success')setMissingLocale(null);
  }catch(e){if(request===requestId.current)setError('English model could not be downloaded. Update your Android speech service or use manual entry. '+String(e));}
  finally{if(request===requestId.current)setDownloading(false);}
 }
 function finishVoice(){
  if(!voiceActive.current)return;
  clearStopTimer();voiceActive.current=false;setRecording(false);setStopping(false);setVolume(0);
  const shouldSubmit=stopRequested.current;stopRequested.current=false;
  if(shouldSubmit){if((interimText.current||finalText.current).trim())void submit(transcript.current);else setError('No new speech detected. Your existing text is unchanged.');}
 }
 function stop(){
  if(!voiceActive.current||stopRequested.current)return;
  stopRequested.current=true;setStopping(true);
  try{ExpoSpeechRecognitionModule.stop();stopTimer.current=setTimeout(()=>{try{ExpoSpeechRecognitionModule.abort();}catch{}finishVoice();},2500);}
  catch{finishVoice();}
 }
 useSpeechRecognitionEvent('start',()=>{if(voiceActive.current){setRecording(true);startedAt.current=Date.now();}});
 useSpeechRecognitionEvent('volumechange',e=>{if(voiceActive.current)setVolume(Math.max(0,Math.min(1,e.value/10)));});
 useSpeechRecognitionEvent('end',finishVoice);
 useSpeechRecognitionEvent('error',e=>{
  if(!voiceActive.current)return;
  if(stopRequested.current&&(interimText.current||finalText.current).trim()){finishVoice();return;}
  clearStopTimer();voiceActive.current=false;stopRequested.current=false;setRecording(false);setStopping(false);setVolume(0);
  if(isLanguageError(e.error,e.message)){if(canDownload)setMissingLocale(voiceLocale.current);setError(canDownload?'The English offline speech model is missing or unavailable. Download it and try again.':'Install an English offline speech model in Android settings, or enter text manually.');}
  else setError(e.message||'Speech recognition ended. Try again or enter text.');
 });
 useSpeechRecognitionEvent('result',e=>{
  if(!voiceActive.current)return;const piece=e.results[0]?.transcript?.trim();if(!piece)return;
  // Segmented recognizers emit successive final chunks. Keep interim text
  // separately so successive partial hypotheses do not duplicate words.
  const prefix=finalText.current;
  const combined=!prefix||piece.toLowerCase().startsWith(prefix.toLowerCase())?piece:prefix+' '+piece;
  if(e.isFinal){finalText.current=combined;interimText.current='';}
  else interimText.current=combined;
  transcript.current=appendTranscript(baseText.current,interimText.current||finalText.current);setText(transcript.current);
 });
 useEffect(()=>{if(!recording)return;const timer=setInterval(()=>setSeconds(Math.floor((Date.now()-startedAt.current)/1000)),250);return()=>clearInterval(timer);},[recording]);
 useEffect(()=>()=>{requestId.current++;voiceActive.current=false;clearStopTimer();try{ExpoSpeechRecognitionModule.abort();}catch{}},[]);
 function changeMode(next:Mode){
  if(next===mode||busy)return;
  cancelVoice();setPending([]);setError('');setDownloadStatus('');setMode(next);
 }
 return <KeyboardAvoidingView style={{flex:1,backgroundColor:C.bg}} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView ref={scrollRef} style={{flex:1,backgroundColor:C.bg}} contentContainerStyle={[styles.page,{paddingTop:Math.max(insets.top,16),paddingBottom:Math.max(insets.bottom,20)}]} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
  <View style={styles.row}><View style={{flexDirection:'row',alignItems:'center',gap:7}}><Image source={require('../../assets/brand.png')} style={{width:30,height:30,borderRadius:7}}/><Txt style={{fontSize:20,fontWeight:'700',letterSpacing:-.7}}>chronos</Txt></View>
   <Pressable accessibilityLabel="Close" onPress={close} disabled={busy} style={{padding:11}}><Icon name="close" color={C.ink}/></Pressable></View>
  <View style={styles.row}><Txt style={styles.title}>Log time</Txt><Txt muted style={{fontSize:12}}>{day===dateKey()?'Today, ':''}{fromKey(day).toLocaleDateString('en',{day:'numeric',month:'short'})}</Txt></View>
  <SlidingTabs values={modeValues} value={mode} onChange={changeMode} labels={modeLabels} icons={modeIcons} disabled={busy}/>
  <Action secondary icon="stopwatch-outline" label="Live Log" disabled={busy||recording||starting||stopping||pending.length>0} onPress={()=>{cancelVoice();router.dismissTo('/live-log');}}/>
  <SwipePanel values={modeValues} value={mode} onChange={changeMode} disabled={busy||recording||starting||stopping||pending.length>0}>
  <ErrorText error={error}/>
  {!!question&&mode!=='manual'&&!pending.length&&<Panel><Txt style={styles.heading}>AI needs clarification</Txt><Txt>{question}</Txt><Txt muted>Record your answer or edit the existing text. Your previous input stays here.</Txt></Panel>}
  {pending.length>0?<Panel><Txt style={styles.heading}>Choose categories</Txt><Txt muted>Chronos will remember your selection for matching activities.</Txt>
   {pending.map((a,i)=><View key={i} style={{gap:8}}><Txt style={{fontWeight:'600'}}>{a.title} · {fmtDuration(a.minutes)}</Txt>{learnedIds.includes(i)?<View style={s.chips}>{categories.map(c=><Pressable key={c.id} onPress={()=>setPending(p=>p.map((x,j)=>j===i?{...x,categoryId:c.id}:x))} style={[s.chip,{backgroundColor:a.categoryId===c.id?c.color+'40':C.bg,borderColor:a.categoryId===c.id?c.color:C.line}]}><Txt style={{color:c.color,fontSize:13}}>{c.name}</Txt></Pressable>)}</View>:<Txt muted>{categories.find(c=>c.id===a.categoryId)?.name}</Txt>}</View>)}
   <Action label="Save activities" disabled={busy||pending.some(x=>!x.categoryId)} onPress={()=>void commit(pending,pending.filter((_,i)=>learnedIds.includes(i)))}/><Action secondary label="Back to entry" onPress={()=>setPending([])}/>
  </Panel>:mode==='voice'?<>
   <VoiceRecorder recording={recording} starting={starting} stopping={stopping} seconds={seconds} volume={volume} disabled={busy||loading||starting||downloading||stopping} onPress={()=>recording?stop():void start()}/>
   <Txt muted style={{fontSize:12,textAlign:'center'}}>{cloudEnabled?'Audio stays on device. Transcripts are processed by Groq.':'Add your Groq API key in Settings for AI extraction.'}</Txt>
   {(recording||stopping)&&<Action icon="stop-circle-outline" label={stopping?'Finishing…':'Stop recording'} disabled={stopping||busy} onPress={stop}/>}
   {missingLocale&&canDownload&&<Action secondary icon="download-outline" label={downloading?'Downloading English…':'Download English model'} disabled={downloading||starting||recording} onPress={()=>void downloadModel()}/>}
   {downloadStatus&&<Txt muted>{downloadStatus}</Txt>}
   {!!text&&<><Txt muted style={styles.label}>Activity transcript</Txt><TextInput accessibilityLabel="Activity transcript" onFocus={revealInput} value={text} editable={!recording&&!starting&&!stopping&&!busy} onChangeText={setText} multiline style={[s.field,{minHeight:100,maxHeight:220,textAlignVertical:'top'}]}/>{!recording&&!stopping&&<Action secondary label={busy?'Processing…':'Add activities'} disabled={busy||!text.trim()} onPress={()=>void submit(text)}/>}</>}
   <Pressable style={s.link} disabled={busy} onPress={()=>changeMode('text')}><Txt muted>Enter manually instead</Txt><Icon name="arrow-forward" size={15}/></Pressable>
  </>:mode==='text'?<>
   <Txt style={styles.label}>Describe your activities</Txt>
   <TextInput accessibilityLabel="Describe your activities" onFocus={revealInput} value={text} onChangeText={setText} placeholder="E.g. I slept from 1 am to 5 am, then exercised for an hour." placeholderTextColor={C.muted} multiline style={[s.field,{minHeight:170,textAlignVertical:'top'}]}/>
   <View style={{flexDirection:'row',gap:8,alignItems:'flex-start'}}><Icon name="sparkles-outline" color={C.red} size={18}/><Txt muted style={{flex:1,fontSize:13}}>{cloudEnabled?'AI extracts activities, times and categories from your description.':'Add your Groq API key in Settings for natural-language AI. Basic offline entries still work.'}</Txt></View>
   <Action label={busy?'Processing…':'Add activities'} icon="arrow-forward" disabled={busy||loading||!text.trim()} onPress={()=>void submit(text)}/>
   <Pressable style={s.link} disabled={busy} onPress={()=>changeMode('manual')}><Txt muted>Choose exact times instead</Txt><Icon name="arrow-forward" size={15}/></Pressable>
  </>:<>
   {loading?<Txt muted>Loading activities…</Txt>:<View style={{flexDirection:'row',gap:8}}><TimeWheel label="Start time" value={startTime} onChange={setStartTime}/><TimeWheel label="End time" value={endTime} onChange={setEndTime}/></View>}
   {preset.dayComplete&&!manualTimes&&<Txt muted>The latest activity ends at midnight. Choose an earlier available time or another date.</Txt>}
   <View style={s.duration}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><Icon name="timer-outline" color="#ff8290"/><Txt muted>Duration</Txt></View><Txt style={{fontWeight:'700',fontSize:16,color:'#ff8290'}}>{fmtDuration(minutes)}{minuteOf(endTime)<minuteOf(startTime)?' · next day':''}</Txt></View>
   <Txt style={styles.label}>Activity</Txt><TextInput accessibilityLabel="Activity" onFocus={revealInput} value={activity} onChangeText={setActivity} placeholder="What did you do?" placeholderTextColor={C.muted} style={s.field}/>
   <Txt style={styles.label}>Subcategory (optional)</Txt><TextInput accessibilityLabel="Subcategory" onFocus={revealInput} value={subcategory} onChangeText={setSubcategory} placeholder="Auto detect" placeholderTextColor={C.muted} style={s.field}/>
   <Txt style={styles.label}>Category</Txt><Pressable accessibilityRole="button" accessibilityLabel="Select category" accessibilityState={{expanded:categoryOpen}} onPress={()=>setCategoryOpen(v=>!v)} style={[s.field,{flexDirection:'row',alignItems:'center',gap:9}]}><View style={{width:9,height:9,borderRadius:5,backgroundColor:selectedCategory?.color??C.muted}}/><Txt style={{flex:1}}>{selectedCategory?.name??'Auto categorize'}</Txt><Icon name={categoryOpen?'chevron-up':'chevron-down'} size={16}/></Pressable>
   {categoryOpen&&<Panel>{[{id:null,name:'Auto categorize',color:C.muted},...categories].map(c=><Pressable key={c.id??'auto'} style={s.categoryOption} onPress={()=>{setCategoryId(c.id);setCategoryOpen(false);}}><View style={{width:9,height:9,borderRadius:5,backgroundColor:c.color}}/><Txt style={{flex:1}}>{c.name}</Txt>{categoryId===c.id&&<Icon name="checkmark" color={C.red}/>}</Pressable>)}</Panel>}
   <Action icon="checkmark" label={busy?'Saving…':'Save activity'} disabled={busy||loading||!activity.trim()||minutes===0} onPress={()=>void submitManual()}/>
  </>}
 </SwipePanel>
 </ScrollView></KeyboardAvoidingView>;
}
const s=StyleSheet.create({
 tabs:{flexDirection:'row',backgroundColor:C.panel,padding:4,gap:4,borderRadius:13,borderWidth:1,borderColor:C.line},
 tab:{flex:1,minHeight:42,borderRadius:9,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5},
 tabActive:{backgroundColor:C.soft,borderColor:'#78414b',borderWidth:1},
 field:{...styles.field,backgroundColor:C.panel,minHeight:52},duration:{backgroundColor:'#231d24',borderRadius:12,padding:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:6},
 link:{minHeight:44,flexDirection:'row',justifyContent:'center',alignItems:'center',gap:6},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:7},chip:{padding:10,borderRadius:10,borderWidth:1},categoryOption:{minHeight:40,flexDirection:'row',alignItems:'center',gap:8},
});
