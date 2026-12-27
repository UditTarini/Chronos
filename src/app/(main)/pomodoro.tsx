import { useEffect,useState,useRef } from 'react';
import { AppState,Alert,Pressable,ScrollView,TextInput,View,useWindowDimensions } from 'react-native';
import { readPomodoro,savePomodoro } from '../../core/db';
import { DEFAULT_POMODORO,remainingTime,timerRunning,timerDuration,timerText,startTimer,pauseTimer,resetTimer,changeDurations,type PomodoroState,type TimerMode } from '../../core/pomodoro';
import { ProgressRing } from '../../components/ProgressRing';
import { SlidingTabs } from '../../components/SlidingTabs';
import { Action,C,Icon,Panel,Txt,ErrorText,styles } from '../../components/ui';

const modes=['focus','break'] as const;
export default function Pomodoro(){
 const {width}=useWindowDimensions(),size=Math.min(300,Math.max(190,width-72));
 const [state,setState]=useState<PomodoroState>(DEFAULT_POMODORO),[now,setNow]=useState(Date.now),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [editing,setEditing]=useState(false),[focus,setFocus]=useState('20'),[rest,setRest]=useState('5');
 const saving=useRef(false);
 useEffect(()=>{let active=true;void readPomodoro().then(s=>{if(active){setState(s);setFocus(String(s.focusMinutes));setRest(String(s.breakMinutes));}}).catch(e=>{if(active)setError(String(e));}).finally(()=>{if(active)setReady(true);});return()=>{active=false;};},[]);
 const remaining=remainingTime(state,now),running=timerRunning(state,now),complete=remaining===0;
 useEffect(()=>{if(!running)return;const tick=()=>setNow(Date.now());const timer=setInterval(tick,200);const sub=AppState.addEventListener('change',s=>{if(s==='active')tick();});return()=>{clearInterval(timer);sub.remove();};},[running]);
 async function apply(next:PomodoroState){
  if(saving.current||!ready)return;saving.current=true;setBusy(true);setError('');
  try{await savePomodoro(next);setState(next);setNow(Date.now());}catch(e){setError(e instanceof Error?e.message:String(e));}finally{saving.current=false;setBusy(false);}
 }
 function modeChange(mode:TimerMode){
  if(mode===state.mode)return;
  const change=()=>void apply(resetTimer(state,mode));
  if(running)Alert.alert('Switch timer?','This will reset the current session.',[{text:'Cancel',style:'cancel'},{text:'Switch',onPress:change}]);else change();
 }
 function edit(){setFocus(String(state.focusMinutes));setRest(String(state.breakMinutes));setEditing(true);}
 async function saveSettings(){try{const next=changeDurations(state,Number(focus),Number(rest));await apply(next);setEditing(false);}catch(e){setError(String(e));}}
 const label=state.mode==='focus'?'Focus mode':'Break';
 return <ScrollView contentContainerStyle={[styles.page,{gap:20}]} keyboardShouldPersistTaps="handled">
  <View style={styles.row}><View style={{gap:4}}><Txt style={styles.title}>Pomodoro</Txt><Txt muted>Make time for focus.</Txt></View><Pressable accessibilityLabel="Timer settings" disabled={!ready||busy||running} onPress={edit} style={{padding:12,opacity:running?.4:1,backgroundColor:C.panel,borderRadius:12}}><Icon name="settings-outline" color={C.red}/></Pressable></View>
  <SlidingTabs values={modes} labels={{focus:'Focus',break:'Break'}} value={state.mode} onChange={modeChange} disabled={!ready||busy}/>
  <View style={{alignItems:'center',justifyContent:'center',paddingVertical:22,gap:18}}>
   <ProgressRing depleteClockwise size={size} stroke={12} fraction={remaining/timerDuration(state)}>
    <Txt muted style={{fontSize:13,fontWeight:'600'}}>{label}</Txt><Txt style={{fontSize:53,fontWeight:'700',fontVariant:['tabular-nums'],letterSpacing:-2}}>{timerText(remaining)}</Txt><Txt muted>{complete?'Session complete':running?'Running':remaining<timerDuration(state)?'Paused':'Ready to start'}</Txt>
   </ProgressRing>
   {complete&&<Txt style={{color:'#75c6a4',fontWeight:'600'}}>{state.mode==='focus'?'Focus complete. Take a break.':'Break complete. Ready to focus?'}</Txt>}
  </View>
  <View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Action label="Reset" secondary icon="refresh-outline" disabled={!ready||busy} onPress={()=>void apply(resetTimer(state))}/></View><View style={{flex:2}}><Action label={running?'Pause':complete?'Start again':remaining<timerDuration(state)?'Resume':'Start'} icon={running?'pause-outline':'play-outline'} disabled={!ready||busy} onPress={()=>void apply(running?pauseTimer(state):startTimer(state))}/></View></View>
  {complete&&<Action secondary label={state.mode==='focus'?'Go to break':'Go to focus'} onPress={()=>modeChange(state.mode==='focus'?'break':'focus')}/>}
  <Panel><View style={styles.row}><Txt style={styles.heading}>Timer durations</Txt><Pressable disabled={running||busy} onPress={edit}><Txt style={{color:running?C.muted:C.red}}>Edit</Txt></Pressable></View><View style={styles.row}><Txt muted>Focus</Txt><Txt>{state.focusMinutes} min</Txt></View><View style={styles.row}><Txt muted>Break</Txt><Txt>{state.breakMinutes} min</Txt></View>
  {editing&&<><Txt muted>Focus (minutes)</Txt><TextInput accessibilityLabel="Focus minutes" value={focus} onChangeText={setFocus} keyboardType="number-pad" style={styles.field}/><Txt muted>Break (minutes)</Txt><TextInput accessibilityLabel="Break minutes" value={rest} onChangeText={setRest} keyboardType="number-pad" style={styles.field}/><Action label="Save durations" disabled={busy||running} onPress={()=>void saveSettings()}/><Action secondary label="Cancel" onPress={()=>setEditing(false)}/></>}
  </Panel><ErrorText error={error}/>
 </ScrollView>;
}
