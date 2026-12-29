import { useMemo,useRef,useState,type ComponentRef } from 'react';
import { Alert,Pressable,TextInput,View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useStore } from '../../core/store';
import { deleteActivityMapping,saveActivityMapping } from '../../core/db';
import { mappingSuggestions,type ActivityMapping,type MappingDraft } from '../../core/activityMapper';
import { Action,C,ErrorText,Icon,Panel,Txt,styles } from '../../components/ui';

const blank:MappingDraft={activity:'',categoryId:'',subcategory:''};
export default function ActivityMapper(){
 const {activities,categories,preferences,mappings,refresh,loading}=useStore();
 const scroll=useRef<ComponentRef<typeof KeyboardAwareScrollView>>(null);
 const [search,setSearch]=useState(''),[draft,setDraft]=useState<MappingDraft|null>(null),[editing,setEditing]=useState<string|undefined>(undefined);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[limit,setLimit]=useState(30);
 const suggestions=useMemo(()=>mappingSuggestions(activities,preferences,mappings,categories),[activities,preferences,mappings,categories]);
 const find=(m:MappingDraft)=>[m.activity,m.subcategory,categories.find(c=>c.id===m.categoryId)?.name].some(s=>s?.toLowerCase().includes(search.trim().toLowerCase()));
 const filtered=mappings.filter(find),unmapped=suggestions.filter(find);
 const start=(d:MappingDraft=blank,key?:string)=>{setEditing(key);setDraft({...d});setError('');scroll.current?.scrollTo({y:0,animated:true});};
 const stop=()=>{setDraft(null);setEditing(undefined);setError('');};
 const patch=(p:Partial<MappingDraft>)=>setDraft(d=>d?{...d,...p}:null);
 async function save(){
  if(!draft||busy)return;
  setBusy(true);setError('');
  try{await saveActivityMapping(draft,editing);await refresh();stop();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 }
 function remove(m:ActivityMapping){
  Alert.alert('Delete mapping?',m.activity+' will use automatic categorization again. Existing logs will not change.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:async()=>{
   setBusy(true);setError('');try{await deleteActivityMapping(m.key);await refresh();if(editing===m.key)stop();}catch(e){setError(String(e));}finally{setBusy(false);}
  }}]);
 }
 const currentSubcategories=Array.from(new Set([...mappings.filter(m=>m.categoryId===draft?.categoryId).map(m=>m.subcategory),...suggestions.filter(m=>m.categoryId===draft?.categoryId).map(m=>m.subcategory)])).slice(0,12);
 return <KeyboardAwareScrollView ref={scroll} keyboardShouldPersistTaps="handled" bottomOffset={24} contentContainerStyle={styles.page}>
  <View style={styles.row}><View style={{flex:1,gap:4}}><Txt style={styles.title}>Activity Mapper</Txt><Txt muted>Choose how your activities are categorized.</Txt></View><Pressable accessibilityRole="button" accessibilityLabel="Add mapping" disabled={busy} onPress={()=>start()} style={{backgroundColor:C.red,borderRadius:14,padding:12}}><Icon name="add" size={24} color="white"/></Pressable></View>
  <Panel style={{padding:13}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:10}}><Icon name="git-merge-outline" color={C.red} size={24}/><View style={{flex:1}}><Txt style={{fontWeight:'700'}}>Your mappings come first</Txt><Txt muted style={{fontSize:12,marginTop:3}}>Saved locally. Groq is used only when categorization or complex time extraction needs AI.</Txt></View></View>
  </Panel>
  {draft&&<Panel>
   <View style={styles.row}><Txt style={styles.heading}>{editing?'Edit mapping':'New mapping'}</Txt><Pressable accessibilityLabel="Cancel mapping" onPress={stop} disabled={busy}><Icon name="close" size={23}/></Pressable></View>
   <Txt muted style={styles.label}>Activity</Txt><TextInput accessibilityLabel="Mapping activity" placeholder="e.g. Coding, Walk, YouTube" placeholderTextColor={C.muted} value={draft.activity} onChangeText={activity=>patch({activity})} maxLength={200} style={styles.field}/>
   <Txt muted style={styles.label}>Category</Txt><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{categories.map(c=><Pressable key={c.id} accessibilityRole="button" accessibilityLabel={'Category '+c.name} accessibilityState={{selected:c.id===draft.categoryId}} onPress={()=>patch({categoryId:c.id})} style={{padding:10,borderRadius:10,borderWidth:1,borderColor:c.id===draft.categoryId?c.color:C.line,backgroundColor:c.id===draft.categoryId?c.color+'30':C.bg}}><Txt style={{color:c.color}}>{c.name}</Txt></Pressable>)}</View>
   <Txt muted style={styles.label}>Subcategory</Txt><TextInput accessibilityLabel="Mapping subcategory" placeholder="e.g. Software development" placeholderTextColor={C.muted} value={draft.subcategory} onChangeText={subcategory=>patch({subcategory})} maxLength={60} style={styles.field}/>
   {!!currentSubcategories.length&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{currentSubcategories.map(s=><Pressable accessibilityRole="button" key={s} onPress={()=>patch({subcategory:s})} style={{padding:8,borderRadius:9,backgroundColor:draft.subcategory===s?C.soft:C.bg,borderColor:draft.subcategory===s?C.red:C.line,borderWidth:1}}><Txt muted={draft.subcategory!==s} style={{fontSize:12}}>{s}</Txt></Pressable>)}</View>}
   <ErrorText error={error}/><Action label={busy?'Saving…':'Save mapping'} icon="checkmark-outline" disabled={busy||!draft.activity.trim()||!draft.categoryId||!draft.subcategory.trim()} onPress={()=>void save()}/>
  </Panel>}
  {!draft&&<ErrorText error={error}/>}
  <TextInput accessibilityLabel="Search activity mappings" placeholder="Search activities or categories" placeholderTextColor={C.muted} value={search} onChangeText={s=>{setSearch(s);setLimit(30);}} style={styles.field}/>
  <View style={styles.row}><Txt style={styles.heading}>Saved mappings</Txt><Txt muted>{filtered.length} of {mappings.length}</Txt></View>
  {!filtered.length&&<Panel><Txt muted>{loading?'Loading…':mappings.length?'No matching mappings.':'No mappings yet. Add one or select a previous activity below.'}</Txt></Panel>}
  {filtered.map(m=>{const c=categories.find(c=>c.id===m.categoryId);return <Panel key={m.key} style={{padding:13}}>
   <View style={styles.row}><Pressable accessibilityRole="button" accessibilityLabel={'Edit mapping '+m.activity} onPress={()=>start(m,m.key)} disabled={busy} style={{flex:1,gap:6}}><Txt style={{fontSize:15,fontWeight:'700'}}>{m.activity}</Txt><View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:6}}><View style={{height:8,width:8,borderRadius:4,backgroundColor:c?.color??C.muted}}/><Txt style={{color:c?.color??C.muted,fontSize:12}}>{c?.name??'Removed category'}</Txt><Txt muted style={{fontSize:12}}>· {m.subcategory}</Txt></View></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={'Edit '+m.activity} onPress={()=>start(m,m.key)} disabled={busy} style={{padding:8}}><Icon name="pencil-outline" size={20}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Delete mapping '+m.activity} onPress={()=>remove(m)} disabled={busy} style={{padding:8}}><Icon name="trash-outline" color={C.red} size={20}/></Pressable></View>
   </Panel>;})}
  <View style={styles.row}><Txt style={styles.heading}>Suggested activities</Txt><Txt muted>{unmapped.length}</Txt></View>
  <Txt muted style={{fontSize:12}}>From your recent logs and remembered categories. Select an activity to make its classification permanent.</Txt>
  {!unmapped.length&&<Txt muted>No unmapped activities match.</Txt>}
  {unmapped.slice(0,limit).map((m,i)=>{const c=categories.find(c=>c.id===m.categoryId);return <Pressable accessibilityRole="button" accessibilityLabel={'Map '+m.activity} key={m.activity+i} onPress={()=>start(m)} disabled={busy} style={{flexDirection:'row',alignItems:'center',gap:12,padding:14,backgroundColor:C.panel,borderWidth:1,borderColor:C.line,borderRadius:13}}><View style={{flex:1,gap:5}}><Txt style={{fontWeight:'600'}}>{m.activity}</Txt><Txt muted style={{fontSize:12}}>{c?.name} · {m.subcategory}</Txt></View><Icon name="add-circle-outline" color={C.red} size={25}/></Pressable>;})}
  {unmapped.length>limit&&<Action secondary label="Show more activities" onPress={()=>setLimit(n=>n+30)}/>}
 </KeyboardAwareScrollView>;
}
