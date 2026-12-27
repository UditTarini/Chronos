import { useState } from 'react';
import { Alert, ScrollView, View, TextInput, Pressable, Switch } from 'react-native';
import { useStore } from '../../core/store';
import { PALETTE, type Category } from '../../core/domain';
import { addCategory, renameCategory, removeCategory, setHomeSubcategories } from '../../core/db';
import { GroqSettings } from '../../components/GroqSettings';
import { DayHeader } from '../../components/Dashboard';
import { Action, C, ErrorText, Icon, Panel, Txt, styles } from '../../components/ui';

export default function Settings(){
 const {categories,activities,refresh,cleanupWarning,showHomeSubcategories}=useStore();
 const [name,setName]=useState(''),[editing,setEditing]=useState<string|null>(null),[error,setError]=useState(''),[color,setColor]=useState(PALETTE[0]);
 const [deleting,setDeleting]=useState<Category|null>(null),[replacement,setReplacement]=useState<string|null>(null),[busy,setBusy]=useState(false);
 const affected=deleting?activities.filter(a=>a.categoryId===deleting.id).length:0;
 function clear(){setDeleting(null);setReplacement(null);setEditing(null);setName('');setError('');}
 async function save(){setBusy(true);try{if(editing)await renameCategory(editing,name);else await addCategory(name,color);await refresh();clear();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 function chooseDelete(c:Category){
  if(categories.length<=1){setError('Keep at least one category.');return;}
  setDeleting(c);setEditing(null);setName('');setReplacement(null);setError('');
 }
 async function remove(){
  if(!deleting)return;
  setBusy(true);
  try{await removeCategory(deleting.id,replacement);await refresh();clear();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 }
 function confirmDelete(){
  if(!deleting)return;
  const target=categories.find(c=>c.id===replacement);
  Alert.alert('Delete '+deleting.name+'?',affected?('Move its logged activities to '+(target?.name??'another category')+'. No activity records will be deleted.'):'This removes the category and its learned classifications.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void remove()}]);
 }
 return <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
  <DayHeader title="Settings" subtitle="Preferences"/>
  <Panel>
   <Txt style={styles.heading}>Categories</Txt>
   {categories.map(c=><View key={c.id} style={styles.row}>
    <View style={{width:10,height:10,borderRadius:5,backgroundColor:c.color}}/>
    <Pressable accessibilityRole="button" accessibilityLabel={'Edit '+c.name} disabled={busy} onPress={()=>{clear();setEditing(c.id);setName(c.name);}} style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,minHeight:44}}><Txt style={{flex:1}}>{c.name}</Txt><Txt muted>Edit</Txt></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={'Delete '+c.name} disabled={busy||categories.length<=1} onPress={()=>chooseDelete(c)} style={{padding:10,opacity:categories.length<=1?.35:1}}><Icon name="trash-outline" color={C.red}/></Pressable>
   </View>)}
   {deleting?<View style={{gap:10}}>
    <Txt style={styles.heading}>Delete {deleting.name}</Txt>
    {affected>0?<><Txt muted>{affected} logged {affected===1?'activity uses':'activities use'} this category. Move them to:</Txt>
    {categories.filter(c=>c.id!==deleting.id).map(c=><Pressable key={c.id} accessibilityRole="radio" accessibilityLabel={'Move activities to '+c.name} accessibilityState={{checked:replacement===c.id}} onPress={()=>setReplacement(c.id)} style={[styles.row,{padding:12,borderWidth:1,borderColor:replacement===c.id?c.color:C.line,borderRadius:10}]}><Txt>{c.name}</Txt><Icon name={replacement===c.id?'radio-button-on':'radio-button-off'} color={c.color}/></Pressable>)}</>:<Txt muted>No logged activities use this category.</Txt>}
    <Action label="Delete category" icon="trash-outline" disabled={busy||(affected>0&&!replacement)} onPress={confirmDelete}/>
    <Action label="Cancel" secondary disabled={busy} onPress={clear}/>
   </View>:<>
    <Txt muted>{editing?'Rename category':'Create category'}</Txt>
    <TextInput value={name} onChangeText={setName} placeholder="Category name" placeholderTextColor={C.muted} style={styles.field} maxLength={25}/>
    {!editing&&<View style={{flexDirection:'row',gap:9,flexWrap:'wrap'}}>{PALETTE.map(p=><Pressable accessibilityLabel={'Color '+p} key={p} onPress={()=>setColor(p)} style={{width:33,height:33,borderRadius:16,backgroundColor:p,borderColor:'white',borderWidth:color===p?2:0}}/>)}</View>}
    <Action label={editing?'Save category':'Add category'} disabled={busy||!name.trim()} onPress={()=>void save()}/>
    {editing&&<Action label="Cancel" secondary disabled={busy} onPress={clear}/>}
   </>}
   <ErrorText error={error}/>
  </Panel>
  <Panel><Txt style={styles.heading}>Home screen</Txt><View style={styles.row}><View style={{flex:1,gap:4}}><Txt>Show subcategories</Txt><Txt muted>Swipe the time summary to see activity breakdowns.</Txt></View><Switch accessibilityLabel="Show subcategories on home" value={showHomeSubcategories} onValueChange={v=>void setHomeSubcategories(v).then(refresh).catch(e=>setError(String(e)))} trackColor={{true:C.red,false:C.track}}/></View></Panel>
  <GroqSettings/>
  <Panel><Txt style={styles.heading}>Data storage</Txt><View style={styles.row}><Txt muted>Storage</Txt><Txt>On device</Txt></View><View style={styles.row}><Txt muted>Retention</Txt><Txt>90 days</Txt></View><Txt muted style={{fontSize:12}}>Activity records expire after 90 days. Android schedules background cleanup on a best-effort basis; opening Chronos also cleans old activity records.</Txt><ErrorText error={cleanupWarning}/></Panel>
 </ScrollView>;
}
