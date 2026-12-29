import { useCallback,useEffect,useState } from 'react';
import { Alert,AppState,Pressable,View,TextInput,ScrollView } from 'react-native';
import { appLockNative } from '../../../modules/chronos-app-lock';
import { C,Action,Panel,Txt,Icon,ErrorText,styles } from '../../components/ui';
import { TimeWheel } from '../../components/TimeWheel';
import { minuteOf,wheelTime } from '../../core/manual';
import { clock,fmtDuration } from '../../core/domain';
import type { LockState } from '../../core/appLock';
import { useStore } from '../../core/store';
import { syncLockEvidence } from '../../core/appLockBridge';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

const weekdays=['M','T','W','T','F','S','S'];
type Mode='habit'|'schedule';
export default function AppLock(){
 const {habits,activities}=useStore();
 const [mode,setMode]=useState<Mode>('habit'),[state,setState]=useState<LockState|null>(null);
 const [apps,setApps]=useState<{packageName:string;label:string}[]>([]),[search,setSearch]=useState('');
 const [habitApps,setHabitApps]=useState<string[]>([]),[scheduleApps,setScheduleApps]=useState<string[]>([]);
 const [habitStart,setHabitStart]=useState(wheelTime(540)),[duration,setDuration]=useState(240);
 const [scheduleStart,setScheduleStart]=useState(wheelTime(540)),[scheduleEnd,setScheduleEnd]=useState(wheelTime(1020));
 const [days,setDays]=useState([0,1,2,3,4,5,6]),[ready,setReady]=useState(false),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[message,setMessage]=useState('');
 const [wheelKey,setWheelKey]=useState(0);
 const load=useCallback(async(initial=false)=>{
  if(!appLockNative)return;
  try{
   const next=JSON.parse(await appLockNative.state()) as LockState;
   setState(next);
   if(initial){
    if(next.config.habit){const h=next.config.habit;setHabitApps(h.apps);setHabitStart(wheelTime(h.startMinute));setDuration(h.durationMinutes);}
    if(next.config.schedule){const s=next.config.schedule;setScheduleApps(s.apps);setScheduleStart(wheelTime(s.startMinute));setScheduleEnd(wheelTime(s.endMinute));setDays(s.days);}
    setWheelKey(k=>k+1);setReady(true);
   }
   setApps(await appLockNative.apps());
  }catch(e){setError(String(e));}
 },[]);
 useEffect(()=>{void load(true);const sub=AppState.addEventListener('change',s=>{if(s==='active')void load();});
  const timer=setInterval(()=>void load(),15000);return()=>{sub.remove();clearInterval(timer);};},[load]);
 const selected=mode==='habit'?habitApps:scheduleApps;
 const active=mode==='habit'?state?.habitActive:state?.scheduleActive;
 const start=minuteOf(habitStart),maxDuration=1440-start,actualDuration=Math.min(duration,maxDuration);
 const toggle=(pkg:string)=>{
  const setter=mode==='habit'?setHabitApps:setScheduleApps;
  setter(old=>old.includes(pkg)?old.filter(p=>p!==pkg):[...old,pkg]);
 };
 async function save(){
  if(!appLockNative||active)return;
  setError('');setMessage('');setBusy(true);
  try{
   if(!selected.length)throw new Error('Select at least one app.');
   if(mode==='schedule'&&(!days.length||minuteOf(scheduleStart)===minuteOf(scheduleEnd)))throw new Error('Choose days and different start and end times.');
   await syncLockEvidence(habits,activities);
   await appLockNative.saveRule(mode,JSON.stringify(mode==='habit'?{apps:selected,startMinute:start,durationMinutes:actualDuration}:{apps:selected,startMinute:minuteOf(scheduleStart),endMinute:minuteOf(scheduleEnd),days}));
   await load();setMessage(state?.permissionEnabled?'Rule saved.':'Rule saved. Enable Android access to enforce it.');
  }catch(e){setError(String(e));}finally{setBusy(false);}
 }
 function requestAndroidAccess(){
  if(!appLockNative)return;
  Alert.alert('Allow App Lock accessibility access?',
   'Chronos uses Android Accessibility to identify the app currently in the foreground, even when Chronos is not open. It compares the app package name with your locally saved lock rules and returns you to Home when a selected app is restricted. Chronos does not read screen content or send these app identifiers to a server. You can decline or revoke access in Android Settings.',
   [{text:'Not now',style:'cancel'},{text:'I agree, continue',onPress:()=>void appLockNative?.openSettings().catch(e=>setError(String(e)))}],
   {cancelable:true});
 }
 const visible=apps.filter(a=>selected.includes(a.packageName)||a.label.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>Number(selected.includes(b.packageName))-Number(selected.includes(a.packageName))||a.label.localeCompare(b.label));
 return <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
  <Txt style={styles.title}>App Lock</Txt>
  <Txt muted>Keep distractions out of the way.</Txt>
  {!appLockNative?<Panel><Txt>App Lock requires the standalone Android build.</Txt></Panel>:<>
   <View style={{flexDirection:'row',gap:10}}>
    {(['habit','schedule'] as const).map(m=><Pressable key={m} accessibilityRole="tab" accessibilityState={{selected:mode===m}} onPress={()=>{setMode(m);setError('');setMessage('');setSearch('');}} style={{flex:1,padding:14,gap:8,borderRadius:16,backgroundColor:mode===m?C.soft:C.panel,borderWidth:1,borderColor:mode===m?C.red:C.line}}>
     <Icon name={m==='habit'?'checkbox-outline':'time-outline'} color={mode===m?C.red:C.muted} size={25}/>
     <Txt style={{fontWeight:'700',fontSize:15}}>{m==='habit'?'Habit Lock':'Focus Schedule'}</Txt>
     <Txt muted style={{fontSize:12}}>{m==='habit'?'Miss a habit, lock apps tomorrow':'Block apps at chosen times'}</Txt>
     {state?.config[m]&&<Txt style={{fontSize:11,color:'#ff8b96'}}>{(m==='habit'?state.habitActive:state.scheduleActive)?'Active window':'Configured'}</Txt>}
    </Pressable>)}
   </View>
   <Panel>
    <View style={styles.row}><Txt style={styles.heading}>Android access</Txt><Txt style={{color:state?.permissionEnabled?'#83d6ab':C.red,fontSize:12,fontWeight:'700'}}>{state?.permissionEnabled?'Enabled':'Not enabled'}</Txt></View>
    <Txt muted style={{fontSize:12}}>Chronos checks only the foreground app package against your saved rules. It does not read screen content or send app usage data. You can revoke this access in Android Settings.</Txt>
    {!state?.permissionEnabled&&<Action label="Enable Android access" icon="settings-outline" secondary onPress={requestAndroidAccess}/>}
   </Panel>
   {active&&<Panel style={{borderColor:C.red}}><Txt style={{color:C.red,fontWeight:'700'}}>Lock window active</Txt><Txt muted>{state?.permissionEnabled?'The configured apps are restricted. You can edit this rule after its window ends.':'Enable Android access to enforce this active window.'}</Txt></Panel>}
   {ready&&<View key={mode+wheelKey} style={{gap:15,opacity:active ? 0.6 : 1}} pointerEvents={active?'none':'auto'}>
    <Panel>
     <Txt style={styles.heading}>{mode==='habit'?'Next-day restriction':'Restriction schedule'}</Txt>
     <Txt muted style={{fontSize:13}}>{mode==='habit'?'Missing even one daily habit will restrict these apps on the following day.':'Choose the days and time window. Overnight schedules continue into the next day.'}</Txt>
     {mode==='habit'?<>
      <TimeWheel label="Start time" value={habitStart} onChange={setHabitStart}/>
      <View style={styles.row}><Txt style={styles.heading}>Duration</Txt><Txt style={{color:C.red,fontWeight:'700'}}>{fmtDuration(actualDuration)}</Txt></View>
      <View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>{[60,120,240,480,720,1440].filter(n=>n<=maxDuration).map(n=><Pressable key={n} onPress={()=>setDuration(n)} style={{padding:10,borderRadius:10,backgroundColor:actualDuration===n?C.soft:C.bg,borderWidth:1,borderColor:actualDuration===n?C.red:C.line}}><Txt>{fmtDuration(n)}</Txt></Pressable>)}</View>
      <View style={styles.row}><Pressable accessibilityLabel="Decrease duration" onPress={()=>setDuration(Math.max(1,actualDuration-30))} style={{padding:10}}><Icon name="remove-circle-outline" color={C.red} size={28}/></Pressable>
       <View style={{flex:1,alignItems:'center'}}><Txt>{clock(start)} – {clock(start+actualDuration)}</Txt><Txt muted style={{fontSize:11}}>Ends by midnight · adjust in 30 min steps</Txt></View>
       <Pressable accessibilityLabel="Increase duration" onPress={()=>setDuration(Math.min(maxDuration,actualDuration+30))} style={{padding:10}}><Icon name="add-circle-outline" color={C.red} size={28}/></Pressable>
      </View>
      <Txt muted style={{fontSize:12}}>{habits.length} daily {habits.length===1?'habit':'habits'} tracked. {habits.length===0?'Create a habit first to trigger this rule.':'All must be completed to avoid the lock.'}</Txt>
     </>:<>
      <TimeWheel label="From" value={scheduleStart} onChange={setScheduleStart}/>
      <TimeWheel label="Until" value={scheduleEnd} onChange={setScheduleEnd}/>
      <Txt style={styles.heading}>Repeat on</Txt>
      <View style={{flexDirection:'row',gap:5}}>{weekdays.map((d,i)=><Pressable accessibilityLabel={['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'][i]} accessibilityRole="checkbox" accessibilityState={{checked:days.includes(i)}} key={i} onPress={()=>setDays(old=>old.includes(i)?old.filter(n=>n!==i):[...old,i])} style={{flex:1,alignItems:'center',paddingVertical:12,borderRadius:10,backgroundColor:days.includes(i)?C.soft:C.bg,borderWidth:1,borderColor:days.includes(i)?C.red:C.line}}><Txt style={{color:days.includes(i)?C.red:C.muted,fontWeight:'700'}}>{d}</Txt></Pressable>)}</View>
      {minuteOf(scheduleEnd)<minuteOf(scheduleStart)&&<Txt muted style={{fontSize:12}}>Ends the following day.</Txt>}
     </>}
    </Panel>
    <Panel>
     <View style={styles.row}><Txt style={styles.heading}>Apps to restrict</Txt><Txt style={{color:C.red,fontWeight:'700'}}>{selected.length} selected</Txt></View>
     <TextInput accessibilityLabel="Search installed apps" placeholder="Search apps" placeholderTextColor={C.muted} value={search} onChangeText={setSearch} style={styles.field}/>
     <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:300}}>
      {visible.map(a=><Pressable accessibilityRole="checkbox" accessibilityState={{checked:selected.includes(a.packageName)}} key={a.packageName} onPress={()=>toggle(a.packageName)} style={{flexDirection:'row',alignItems:'center',paddingVertical:13,gap:10,borderBottomWidth:1,borderColor:C.line}}>
       <View style={{width:36,height:36,borderRadius:10,backgroundColor:C.bg,alignItems:'center',justifyContent:'center'}}><Txt style={{fontWeight:'700'}}>{a.label.slice(0,1).toUpperCase()}</Txt></View>
       <Txt style={{flex:1,fontSize:14}}>{a.label}</Txt><Icon name={selected.includes(a.packageName)?'checkbox':'square-outline'} color={selected.includes(a.packageName)?C.red:C.muted} size={22}/>
      </Pressable>)}
      {!visible.length&&<Txt muted>No matching eligible apps.</Txt>}
     </ScrollView>
     <Txt muted style={{fontSize:12}}>Essential phone functions, system settings and Chronos remain available.</Txt>
    </Panel>
    <Action label={busy?'Saving…':state?.config[mode]?'Save changes':'Save lock rule'} icon="lock-closed-outline" onPress={()=>void save()} disabled={busy||!!active}/>
   </View>}
   <ErrorText error={error}/>
   {!!message&&<Txt style={{color:'#83d6ab'}}>{message}</Txt>}
   <Txt muted style={{fontSize:12,lineHeight:18}}>No pause or early unlock inside Chronos. Both rules can run together. Basic Android restrictions depend on the device clock and enabled accessibility access; they are not tamper-proof.</Txt>
  </>}
 </KeyboardAwareScrollView>;
}
