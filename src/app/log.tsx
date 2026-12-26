import { useEffect,useRef,useState } from 'react';
import { View,TextInput,ScrollView,Pressable,Platform } from 'react-native';
import { router,useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExpoSpeechRecognitionModule,useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useStore } from '../core/store';
import { parseActivities } from '../core/parser';
import { saveDrafts } from '../core/db';
import { selectEnglishLocale,isLanguageError } from '../core/speech';
import { fmtDuration,dateKey,type Draft } from '../core/domain';
import { Action,C,ErrorText,Icon,Panel,Txt,styles } from '../components/ui';
type Mode='choose'|'voice'|'text';
export default function Log(){const params=useLocalSearchParams<{mode?:string;widget?:string}>();const {date,setDate,categories,preferences,refresh,loading}=useStore();const day=params.widget==='1'?dateKey():date;const insets=useSafeAreaInsets();const [mode,setMode]=useState<Mode>(params.mode==='voice'?'voice':params.mode==='text'?'text':'choose'),[text,setText]=useState(''),[error,setError]=useState(''),[recording,setRecording]=useState(false),[pending,setPending]=useState<Draft[]>([]),[learnedIds,setLearnedIds]=useState<number[]>([]),[busy,setBusy]=useState(false),[starting,setStarting]=useState(false),[downloading,setDownloading]=useState(false),[missingLocale,setMissingLocale]=useState<string|null>(null),[downloadStatus,setDownloadStatus]=useState('');
 const submitting=useRef(false),autoStarted=useRef(false),voiceActive=useRef(false),voiceLocale=useRef('en-US'),requestId=useRef(0);
 const close=()=>{requestId.current++;voiceActive.current=false;try{ExpoSpeechRecognitionModule.abort();}catch{}if(router.canGoBack())router.back();else router.replace('/');};
 async function commit(items:Draft[],learned:Draft[]=[]){if(submitting.current)return;submitting.current=true;setBusy(true);try{await saveDrafts(items,learned);await refresh();setDate(day);router.dismissTo('/');}catch(e){setError(e instanceof Error?e.message:String(e));}finally{submitting.current=false;setBusy(false);}}
 async function submit(value:string){try{const items=parseActivities(value,day,preferences);const missing=items.map((x,i)=>x.categoryId&&categories.some(c=>c.id===x.categoryId)?-1:i).filter(i=>i>=0);for(const i of missing)items[i].categoryId=null;if(missing.length){setPending(items);setLearnedIds(missing);}else await commit(items);}catch(e){setError(e instanceof Error?e.message:String(e));}}
 const canDownload=Platform.OS==='android'&&Number(Platform.Version)>=33;
 async function start(){
  if(starting||downloading||voiceActive.current)return;
  const request=++requestId.current;
  setError('');setDownloadStatus('');setMissingLocale(null);setMode('voice');setStarting(true);
  try{
   if(!ExpoSpeechRecognitionModule.isRecognitionAvailable()||!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()){
    setError('Offline speech recognition is unavailable. Enable or update your Android speech recognition service, or enter text manually.');return;
   }
   if(canDownload){
    try{
     const {installedLocales,locales}=await Promise.race([ExpoSpeechRecognitionModule.getSupportedLocales({}),new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('Locale check timed out')),5000))]);
     if(request!==requestId.current)return;
     const choice=selectEnglishLocale(installedLocales,locales);
     voiceLocale.current=choice.locale;
     if(choice.needsDownload){setMissingLocale(choice.locale);setError('Download the English speech model before recording. The recording will stay on your device.');return;}
    }catch{/* Some Android providers cannot report installed models. Try recognition and handle its error. */}
   }
   if(request!==requestId.current)return;
   const p=await ExpoSpeechRecognitionModule.requestPermissionsAsync();
   if(request!==requestId.current)return;
   if(!p.granted){setError('Microphone permission was denied. You can still enter text.');return;}
   voiceActive.current=true;
   ExpoSpeechRecognitionModule.start({lang:voiceLocale.current,interimResults:true,continuous:false,requiresOnDeviceRecognition:true});
  }catch(e){voiceActive.current=false;setError('Could not start offline speech recognition. '+String(e));}
  finally{if(request===requestId.current)setStarting(false);}
 }
 async function downloadModel(){
  if(!missingLocale||downloading||!canDownload)return;
  const request=++requestId.current;
  setDownloading(true);setError('');setDownloadStatus('');
  try{
   const result=await ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({locale:missingLocale});
   if(request!==requestId.current)return;
   setDownloadStatus(result.status==='download_success'?'English model downloaded. Tap Start recording.':result.status==='opened_dialog'?'Complete the Android language download, then tap Start recording.':'Download scheduled. Connect to Wi-Fi if needed, then try recording again.');
   if(result.status==='download_success')setMissingLocale(null);
  }catch(e){if(request===requestId.current)setError('English model could not be downloaded. Update your Android speech service or use manual entry. '+String(e));}
  finally{if(request===requestId.current)setDownloading(false);}
 }
 useSpeechRecognitionEvent('start',()=>setRecording(true));
 useSpeechRecognitionEvent('end',()=>{voiceActive.current=false;setRecording(false);});
 useSpeechRecognitionEvent('error',e=>{
  if(voiceActive.current){
   if(isLanguageError(e.error,e.message)){if(canDownload)setMissingLocale(voiceLocale.current);setError(canDownload?'The English offline speech model is missing or unavailable. Download it and try again.':'Install an English offline speech model in Android settings, or enter text manually.');}
   else setError(e.message||'Speech recognition failed. Try manual entry.');
   voiceActive.current=false;
  }
  setRecording(false);
 });
 useSpeechRecognitionEvent('result',e=>{if(!voiceActive.current)return;const transcript=e.results[0]?.transcript;if(!transcript)return;setText(transcript);if(e.isFinal&&voiceActive.current){voiceActive.current=false;void submit(transcript);}});
 useEffect(()=>{if(!loading&&params.mode==='voice'&&!autoStarted.current){autoStarted.current=true;void start();}},[loading,params.mode]);
 useEffect(()=>()=>{requestId.current++;voiceActive.current=false;try{ExpoSpeechRecognitionModule.abort();}catch{}},[]);
 return <ScrollView contentContainerStyle={[styles.page,{paddingTop:Math.max(insets.top,16),paddingBottom:Math.max(insets.bottom,20)}]} keyboardShouldPersistTaps="handled"><View style={styles.row}><Txt style={{fontSize:25,fontWeight:'700'}}>Log time</Txt><Pressable accessibilityLabel="Close" onPress={close} style={{padding:11}}><Icon name="close" color={C.ink}/></Pressable></View><Txt muted>{day}</Txt><ErrorText error={error}/>{pending.length>0?<Panel><Txt style={styles.heading}>Choose categories</Txt><Txt muted>Chronos will remember your selections for matching activities.</Txt>{pending.map((a,i)=><View key={i} style={{gap:8}}><Txt style={{fontWeight:'600'}}>{a.title} · {fmtDuration(a.minutes)}</Txt>{learnedIds.includes(i)?<View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{categories.map(c=><Pressable key={c.id} onPress={()=>setPending(p=>p.map((x,j)=>j===i?{...x,categoryId:c.id}:x))} style={{padding:10,borderRadius:10,backgroundColor:a.categoryId===c.id?c.color+'40':C.bg,borderWidth:1,borderColor:a.categoryId===c.id?c.color:C.line}}><Txt style={{color:c.color,fontSize:13}}>{c.name}</Txt></Pressable>)}</View>:<Txt muted>{categories.find(c=>c.id===a.categoryId)?.name}</Txt>}</View>)}<Action label="Save activities" disabled={busy||pending.some(x=>!x.categoryId)} onPress={()=>void commit(pending,pending.filter((_,i)=>learnedIds.includes(i)))}/><Action secondary label="Back to entry" onPress={()=>setPending([])}/></Panel>:mode==='choose'?<View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Action icon="mic-outline" label="Record voice" disabled={loading} onPress={()=>void start()}/></View><View style={{flex:1}}><Action secondary icon="keypad-outline" label="Enter manually" onPress={()=>setMode('text')}/></View></View>:<Panel>{mode==='voice'&&<><Txt style={styles.heading}>{recording?'Listening…':'Record voice'}</Txt><Txt muted style={{fontSize:12}}>English, on-device recognition. Final transcripts are logged automatically when understood.</Txt><Action icon={recording?'stop-circle-outline':'mic-outline'} label={recording?'Stop recording':starting?'Checking English model…':'Start recording'} disabled={busy||loading||starting||downloading} onPress={()=>recording?ExpoSpeechRecognitionModule.stop():void start()}/>{missingLocale&&canDownload&&<Action secondary icon="download-outline" label={downloading?'Downloading English…':'Download English model'} disabled={downloading||starting||recording} onPress={()=>void downloadModel()}/>}{downloadStatus&&<Txt muted>{downloadStatus}</Txt>}</>}<Txt muted>{mode==='voice'?'Activity transcript':'Describe your activities'}</Txt><TextInput value={text} onChangeText={setText} placeholder="1 hour coding and 30 minutes cooking" placeholderTextColor={C.muted} multiline style={[styles.field,{minHeight:110,textAlignVertical:'top'}]}/><Action label="Add activities" disabled={busy||loading||starting||downloading||!text.trim()||recording} onPress={()=>void submit(text)}/><Action secondary icon={mode==='voice'?'keypad-outline':'mic-outline'} label={mode==='voice'?'Enter manually':'Record voice instead'} onPress={()=>{if(mode==='voice'){requestId.current++;voiceActive.current=false;ExpoSpeechRecognitionModule.abort();setRecording(false);setStarting(false);setDownloading(false);setMode('text');setError('');setDownloadStatus('');}else void start();}}/></Panel>}</ScrollView>;
}
