import { useState } from 'react';
import { ScrollView,View,TextInput,Pressable,Alert,Switch } from 'react-native';
import { router,useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../core/store';
import { updateActivity,removeActivity } from '../core/db';
import { storedSubcategory } from '../core/subcategories';
import { fmtDuration,fromKey,type Activity } from '../core/domain';
import { editedMinutes,latestPlacedEnd,minuteOf,wheelTime } from '../core/manual';
import { TimeWheel } from '../components/TimeWheel';
import { Action,C,ErrorText,Icon,Panel,Txt,styles } from '../components/ui';
export default function Edit(){
 const {id}=useLocalSearchParams<{id:string}>(),{activities,loading}=useStore(),a=activities.find(x=>x.id===id);
 return a?<EditForm key={a.id} activity={a}/>:<ScrollView contentContainerStyle={styles.page}><Action secondary label="Back" onPress={()=>router.back()}/><Txt muted>{loading?'Loading activity…':'Activity not found.'}</Txt></ScrollView>;
}
function EditForm({activity:a}:{activity:Activity}){
 const {activities,categories,refresh}=useStore(),insets=useSafeAreaInsets();
 const [title,setTitle]=useState(a.title),[subcategory,setSubcategory]=useState(storedSubcategory(a.title,a.subcategory)),[duration,setDuration]=useState(String(a.minutes)),[categoryId,setCategory]=useState(a.categoryId),[placed,setPlaced]=useState(a.startMinute!==null);
 const [defaultStart]=useState(()=>a.startMinute??Math.min(latestPlacedEnd(activities,a.date,a.id)??540,1440-a.minutes));
 const [start,setStart]=useState(()=>wheelTime(defaultStart)),[end,setEnd]=useState(()=>wheelTime((defaultStart+a.minutes)%1440));
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const startMinute=minuteOf(start),endMinute=minuteOf(end);
 let exactDuration=0,rangeError='';
 try{exactDuration=editedMinutes(startMinute,endMinute,a.minutes===1440);}catch(e){rangeError=e instanceof Error?e.message:'Invalid time range.';}
 const minutes=placed?exactDuration:Number(duration);
 function togglePlacement(value:boolean){
  if(!value&&exactDuration>0)setDuration(String(exactDuration));
  if(value&&!placed){
   const m=Number(duration);
   if(Number.isInteger(m)&&m>0&&m<=1440){
    const safeStart=Math.min(startMinute,1440-m);
    setStart(wheelTime(safeStart));setEnd(wheelTime((safeStart+m)%1440));
   }
  }
  setPlaced(value);setError('');
 }
 async function save(){
  setBusy(true);setError('');
  try{if(placed&&rangeError)throw new Error(rangeError);await updateActivity(a.id,{title,subcategory,minutes,categoryId,date:a.date,startMinute:placed?startMinute:null});await refresh();router.back();}
  catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 }
 function remove(){Alert.alert('Delete activity?','This will permanently remove the activity from Chronos.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{void removeActivity(a.id).then(refresh).then(()=>router.back()).catch(e=>setError(String(e)));}}]);}
 return <ScrollView contentContainerStyle={[styles.page,{paddingTop:Math.max(insets.top,16),paddingBottom:Math.max(insets.bottom,20)}]} nestedScrollEnabled keyboardShouldPersistTaps="handled">
  <View style={styles.row}><Txt style={{fontSize:25,fontWeight:'700'}}>Edit activity</Txt><Pressable accessibilityLabel="Close" onPress={()=>router.back()} style={{padding:10}}><Icon name="close"/></Pressable></View>
  <Txt muted>{fromKey(a.date).toLocaleDateString('en',{weekday:'long',day:'numeric',month:'short'})}</Txt>
  <Panel>
   <Txt muted>Activity</Txt><TextInput accessibilityLabel="Activity" value={title} onChangeText={setTitle} style={styles.field}/>
   <View style={styles.row}><View style={{flex:1,gap:4}}><Txt>Place on timeline</Txt><Txt muted style={{fontSize:12}}>{placed?'Select start and end times':'Duration only · no assigned time'}</Txt></View><Switch accessibilityLabel="Place on timeline" value={placed} onValueChange={togglePlacement} trackColor={{false:C.track,true:C.red}} thumbColor={C.ink}/></View>
   {placed?<><View style={{flexDirection:'row',gap:8}}><TimeWheel label="Start time" value={start} onChange={setStart}/><TimeWheel label="End time" value={end} onChange={setEnd}/></View>
    <View style={[styles.row,{backgroundColor:'#231d24',padding:12,borderRadius:12}]}><Txt muted>Duration</Txt><Txt style={{color:'#ff8290',fontWeight:'700'}}>{fmtDuration(exactDuration)}</Txt></View>
    <ErrorText error={rangeError}/>
   </>:<><Txt muted>Duration (minutes)</Txt><TextInput accessibilityLabel="Duration in minutes" value={duration} onChangeText={setDuration} keyboardType="number-pad" style={styles.field}/></>}
   <Txt muted>Subcategory</Txt><TextInput accessibilityLabel="Subcategory" value={subcategory} onChangeText={setSubcategory} style={styles.field} placeholder="Auto detect"/>
   <Txt muted>Category</Txt><View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{categories.map(c=><Pressable key={c.id} onPress={()=>setCategory(c.id)} style={{padding:10,borderRadius:10,borderWidth:1,borderColor:categoryId===c.id?c.color:C.line,backgroundColor:categoryId===c.id?c.color+'25':C.bg}}><Txt style={{color:c.color}}>{c.name}</Txt></Pressable>)}</View>
   <ErrorText error={error}/><Action label="Save changes" disabled={busy||!title.trim()||!Number.isInteger(minutes)||minutes<1||!!(placed&&rangeError)} onPress={()=>void save()}/>
   <Action label="Delete activity" secondary onPress={remove}/>
  </Panel>
 </ScrollView>;
}
