import { useState } from 'react';
import { Alert,KeyboardAvoidingView,Platform,Pressable,ScrollView,TextInput,View } from 'react-native';
import { useStore } from '../../core/store';
import { saveHabit,deleteHabit } from '../../core/db';
import { dateKey,fromKey,shiftDay,retentionCutoff } from '../../core/domain';
import { habitStatus,habitRuleLabel,habitActivityKey,habitActivityOptions,validateHabit,type Habit,type HabitDraft,type HabitRule } from '../../core/habits';
import { storedSubcategory } from '../../core/subcategories';
import { wheelTime,minuteOf,type WheelTime } from '../../core/manual';
import { TimeWheel } from '../../components/TimeWheel';
import { Action,C,Icon,Panel,Txt,ErrorText,styles,type IconName } from '../../components/ui';
import { DayHeader } from '../../components/Dashboard';
import { ProgressRing } from '../../components/ProgressRing';

const iconFor=(activity:string):IconName=>({sleep:'moon-outline',studying:'book-outline',exercise:'barbell-outline',swimming:'water-outline',walking:'walk-outline',reading:'book-outline',cooking:'restaurant-outline',meditation:'leaf-outline',coding:'code-slash-outline'} as Record<string,IconName>)[habitActivityKey(activity)]??'checkbox-outline';
const rules:{value:HabitRule;label:string}[]=[{value:'any',label:'Complete the activity'},{value:'duration',label:'Minimum duration'},{value:'time',label:'Start within a time window'}];
function HabitForm({habit,onClose}:{habit:Habit|null;onClose:()=>void}){
 const {activities,habits,refresh}=useStore();
 const [name,setName]=useState(habit?.name??''),[activity,setActivity]=useState(habit?.activity??'Studying'),[rule,setRule]=useState<HabitRule>(habit?.rule??'duration'),[duration,setDuration]=useState(String(habit?.targetMinutes??60));
 const [start,setStart]=useState<WheelTime>(()=>wheelTime(habit?.windowStart??1200)),[end,setEnd]=useState<WheelTime>(()=>wheelTime(habit?.windowEnd??1380));
 const [adding,setAdding]=useState(false),[newActivity,setNewActivity]=useState(''),[added,setAdded]=useState<string[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const known=habitActivityOptions(habits.map(h=>h.activity),activities.map(a=>storedSubcategory(a.title,a.subcategory)),[...(habit?[habit.activity]:[]),...added]);
 function choose(value:string){setActivity(value);setAdding(false);setNewActivity('');if(value==='Sleep'&&!habit){setDuration('480');setStart(wheelTime(1200));setEnd(wheelTime(1380));}}
 function addActivity(){
  const value=newActivity.trim();if(!value)return;
  const existing=known.find(v=>v.toLowerCase()===value.toLowerCase());
  if(!existing)setAdded(old=>[...old,value]);
  choose(existing??value);
 }
 async function save(){
  if(busy)return;setBusy(true);setError('');
  try{const draft:HabitDraft={name,activity,rule,targetMinutes:rule==='duration'?Number(duration):60,windowStart:minuteOf(start),windowEnd:minuteOf(end)};await saveHabit(validateHabit(draft),habit?.id);await refresh();onClose();}
  catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 }
 return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
  <View style={styles.row}><Txt style={styles.title}>{habit?'Edit habit':'Create habit'}</Txt><Pressable accessibilityLabel="Close habit editor" onPress={onClose} style={{padding:10}}><Icon name="close"/></Pressable></View>
  <Panel><Txt muted>Habit name</Txt><TextInput value={name} onChangeText={setName} accessibilityLabel="Habit name" placeholder="e.g. Study every day" placeholderTextColor={C.muted} maxLength={80} style={styles.field}/>
  <View style={styles.row}><Txt muted>Activity to track</Txt><Pressable accessibilityRole="button" accessibilityLabel="Add new activity" accessibilityState={{expanded:adding}} onPress={()=>{setAdding(v=>!v);setNewActivity('');}} style={{width:40,height:40,borderRadius:11,backgroundColor:C.soft,borderColor:C.red,borderWidth:1,alignItems:'center',justifyContent:'center'}}><Icon name={adding?'close':'add'} size={24} color={C.red}/></Pressable></View>
  {adding&&<View style={{gap:8}}><TextInput accessibilityLabel="New activity name" value={newActivity} onChangeText={setNewActivity} placeholder="e.g. Guitar practice" placeholderTextColor={C.muted} style={styles.field} maxLength={60} autoFocus returnKeyType="done" onSubmitEditing={addActivity}/><Action secondary icon="add" label="Add activity" disabled={!newActivity.trim()} onPress={addActivity}/></View>}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{known.map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:v.toLowerCase()===activity.toLowerCase()}} onPress={()=>choose(v)} style={{padding:10,borderWidth:1,borderRadius:10,borderColor:v.toLowerCase()===activity.toLowerCase()?C.red:C.line,backgroundColor:v.toLowerCase()===activity.toLowerCase()?C.soft:C.bg}}><Txt>{v}</Txt></Pressable>)}</View>
  <Txt muted>Completion rule</Txt>{rules.map(r=><Pressable key={r.value} accessibilityRole="radio" accessibilityState={{checked:r.value===rule}} onPress={()=>setRule(r.value)} style={[styles.row,{padding:10,borderWidth:1,borderColor:r.value===rule?C.red:C.line,borderRadius:10}]}><Txt style={{flex:1}}>{r.label}</Txt><Icon name={r.value===rule?'radio-button-on':'radio-button-off'} color={r.value===rule?C.red:C.muted}/></Pressable>)}
  {rule==='duration'&&<><Txt muted>Daily target (minutes)</Txt><TextInput accessibilityLabel="Daily target minutes" value={duration} onChangeText={setDuration} keyboardType="number-pad" style={styles.field}/><View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{[30,60,120,480].map(m=><Pressable key={m} onPress={()=>setDuration(String(m))} style={{padding:10,borderRadius:9,backgroundColor:duration===String(m)?C.soft:C.bg,borderWidth:1,borderColor:duration===String(m)?C.red:C.line}}><Txt>{m<60?m+'m':m/60+'h'}</Txt></Pressable>)}</View></>}
  {rule==='time'&&<><Txt muted>Count only an activity that begins within this window.</Txt><View style={{flexDirection:'row',gap:8}}><TimeWheel key="start" label="From" value={start} onChange={setStart}/><TimeWheel key="end" label="Until" value={end} onChange={setEnd}/></View></>}
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Icon name="calendar-outline" color={C.red}/><Txt>Repeats every day</Txt></View>
  <View style={{backgroundColor:'#253b32',borderRadius:12,padding:12,flexDirection:'row',gap:8}}><Icon name="sparkles-outline" color="#75c6a4"/><View style={{flex:1,gap:4}}><Txt style={{fontWeight:'700'}}>Automatic tracking</Txt><Txt muted>Chronos checks logged activities and ticks off your habit when its rule is met.</Txt></View></View><ErrorText error={error}/><Action label={busy?'Saving…':habit?'Save habit':'Create habit'} disabled={busy||adding||!name.trim()||!activity.trim()} onPress={()=>void save()}/>
  </Panel></ScrollView></KeyboardAvoidingView>;
}
export default function Habits(){
 const {habits,activities,date,setDate,refresh,loading}=useStore();
 const [weekEnd,setWeekEnd]=useState(date);
 const [editor,setEditor]=useState<{habit:Habit|null}|null>(null),[error,setError]=useState('');
 const today=dateKey(),cutoff=retentionCutoff(today);
 const days=Array.from({length:7},(_,i)=>shiftDay(weekEnd,i-6));
 const rows=habits.map(h=>({h,status:habitStatus(h,activities,date,today)})).filter(x=>x.status.active);
 const done=rows.filter(r=>r.status.done).length;
 const remove=(h:Habit)=>Alert.alert('Delete habit?',h.name+' will be removed. Your activities will not be deleted.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void deleteHabit(h.id).then(refresh).catch(e=>setError(String(e)))}]);
 if(editor)return <HabitForm key={editor.habit?.id??'new'} habit={editor.habit} onClose={()=>setEditor(null)}/>;
 return <ScrollView contentContainerStyle={styles.page}>
  <DayHeader title="Habits" subtitle={fromKey(date).toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long'})}/>
  <Action icon="add" label="New habit" onPress={()=>setEditor({habit:null})}/>
  <Panel><View style={styles.row}><View style={{gap:5,flex:1}}><Txt muted>Daily completion</Txt><Txt style={{fontSize:36,fontWeight:'700',color:C.red}}>{done} / {rows.length}</Txt><Txt muted>Habits completed</Txt></View><ProgressRing fraction={rows.length?done/rows.length:0} size={88} stroke={8}><Txt style={{fontSize:18,fontWeight:'700'}}>{rows.length?Math.round(done/rows.length*100):0}%</Txt></ProgressRing></View></Panel>
  <View style={styles.row}><Pressable accessibilityLabel="Previous week" disabled={days[0]<=cutoff} onPress={()=>{const d=shiftDay(weekEnd,-7)<cutoff?cutoff:shiftDay(weekEnd,-7);setWeekEnd(d);setDate(d);}} style={{padding:8}}><Icon name="chevron-back"/></Pressable><Txt muted>{fromKey(days[0]).toLocaleDateString('en',{day:'numeric',month:'short'})} – {fromKey(weekEnd).toLocaleDateString('en',{day:'numeric',month:'short'})}</Txt><Pressable accessibilityLabel="Next week" disabled={weekEnd>=today} onPress={()=>{const d=shiftDay(weekEnd,7)>today?today:shiftDay(weekEnd,7);setWeekEnd(d);setDate(d);}} style={{padding:8}}><Icon name="chevron-forward"/></Pressable></View>
  <View style={{flexDirection:'row',gap:5}}>{days.map(d=><Pressable key={d} disabled={d<cutoff} onPress={()=>setDate(d)} style={{flex:1,minHeight:55,backgroundColor:d===date?C.red:C.panel,borderRadius:10,alignItems:'center',justifyContent:'center',opacity:d<cutoff?.3:1}}><Txt muted={d!==date} style={{fontSize:11}}>{fromKey(d).toLocaleDateString('en',{weekday:'short'})}</Txt><Txt style={{fontWeight:'700'}}>{fromKey(d).getDate()}</Txt></Pressable>)}</View>
  {loading?<Txt muted>Loading habits…</Txt>:!habits.length?<Panel><Txt style={styles.heading}>Build your first habit</Txt><Txt muted>Choose an activity and a daily goal. Your timeline will do the tracking.</Txt></Panel>:habits.map(h=>{
   const status=habitStatus(h,activities,date,today);
   return <Panel key={h.id}>
    <View style={styles.row}><View style={{width:42,height:42,borderRadius:12,backgroundColor:C.soft,alignItems:'center',justifyContent:'center'}}><Icon name={iconFor(h.activity)} color={C.red} size={23}/></View><View style={{flex:1,gap:3}}><Txt style={{fontSize:15,fontWeight:'700'}}>{h.name}</Txt><Txt muted style={{fontSize:12}}>{habitRuleLabel(h)}</Txt><Txt muted style={{fontSize:12}}>{status.active?status.label:'Not active on this date'}</Txt></View><Icon name={status.done?'checkmark-circle':'ellipse-outline'} size={26} color={status.done?'#75c6a4':C.muted}/></View>
    <View style={{height:5,borderRadius:4,backgroundColor:C.track,overflow:'hidden'}}><View style={{height:5,width:status.fraction*100+'%',borderRadius:4,backgroundColor:status.done?'#75c6a4':C.red}}/></View>
    <View style={{flexDirection:'row',gap:7}}>{days.map(d=>{const x=habitStatus(h,activities,d,today);return <View key={d} style={{flex:1,alignItems:'center',gap:4}}><Txt muted style={{fontSize:10}}>{fromKey(d).getDate()}</Txt><View style={{width:27,height:27,borderRadius:7,backgroundColor:x.done?'#253b32':C.track,alignItems:'center',justifyContent:'center',opacity:x.active?1:.35}}><Icon name={x.done?'checkmark':'remove'} size={15} color={x.done?'#75c6a4':C.muted}/></View></View>})}</View>
    <View style={styles.row}><Pressable accessibilityLabel={'Edit '+h.name} onPress={()=>setEditor({habit:h})} style={{padding:6}}><Txt muted>Edit</Txt></Pressable><Pressable accessibilityLabel={'Delete '+h.name} onPress={()=>remove(h)} style={{padding:6}}><Icon name="trash-outline" color={C.red} size={18}/></Pressable></View>
   </Panel>;
  })}
  <ErrorText error={error}/>
 </ScrollView>;
}
