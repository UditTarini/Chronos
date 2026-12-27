import { useEffect,useState } from 'react';
import { Alert,TextInput,View } from 'react-native';
import { getGroqKey,saveGroqKey,removeGroqKey } from '../core/groqKey';
import { extractActivities } from '../core/extraction';
import { dateKey,DEFAULT_CATEGORIES } from '../core/domain';
import { Action,C,ErrorText,Panel,Txt,styles } from './ui';
export function GroqSettings(){
 const [configured,setConfigured]=useState(false),[key,setKey]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 useEffect(()=>{let active=true;void getGroqKey().then(k=>{if(active)setConfigured(Boolean(k));}).catch(()=>{if(active)setError('Could not access secure key storage.');});return()=>{active=false;};},[]);
 async function save(){
  setBusy(true);setError('');setMessage('');
  try{await saveGroqKey(key);setConfigured(true);setKey('');setMessage('API key saved securely on this phone.');}
  catch(e){setError(e instanceof Error?e.message:'Could not save the API key.');}finally{setBusy(false);}
 }
 async function testConnection(){
  setBusy(true);setError('');setMessage('');
  try{
   const candidate=key.trim()||await getGroqKey();
   if(!candidate)throw new Error('Enter your Groq API key first.');
   const entries=await extractActivities('1 hour coding',dateKey(),DEFAULT_CATEGORIES,{},candidate);
   if(entries.length!==1||entries[0].minutes!==60)throw new Error('Groq connected, but the sample extraction was unexpected. Try again.');
   setMessage('Connection successful. Groq extracted the sample activity.');
  }catch(e){setError(e instanceof Error?e.message:'Could not connect to Groq.');}finally{setBusy(false);}
 }
 function confirmRemove(){Alert.alert('Remove Groq API key?','Cloud extraction will stop until you add a new key. Your activities will stay on the phone.',[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>{setBusy(true);setError('');setMessage('');void removeGroqKey().then(()=>{setConfigured(false);setKey('');setMessage('API key removed.');}).catch(()=>setError('Could not remove the key.')).finally(()=>setBusy(false));}}]);}
 return <Panel>
  <View style={styles.row}><Txt style={styles.heading}>Groq AI</Txt><Txt style={{color:configured?'#83d6aa':C.muted,fontSize:12}}>{configured?'Key saved':'Not configured'}</Txt></View>
  <Txt muted style={{fontSize:13}}>Qwen3.8 27B · GPT-OSS 20B fallback</Txt>
  <Txt muted style={{fontSize:12}}>Voice and text descriptions are sent directly to Groq. Audio and saved activity records stay on your phone.</Txt>
  <Txt style={styles.label}>Groq API key</Txt>
  <TextInput accessibilityLabel="Groq API key" secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="off" importantForAutofill="no" maxLength={512} value={key} onChangeText={setKey} editable={!busy} placeholder={configured?'Enter new API key':'gsk_…'} placeholderTextColor={C.muted} style={styles.field}/>
  <Action label="Save API key" icon="lock-closed-outline" disabled={busy||!key.trim()} onPress={()=>void save()}/>
  <Action label={busy?'Please wait…':'Test connection'} secondary disabled={busy||(!configured&&!key.trim())} onPress={()=>void testConnection()}/>
  {configured&&<Action label="Remove API key" secondary disabled={busy} onPress={confirmRemove}/>}
  {message&&<Txt style={{color:'#83d6aa',fontSize:13}}>{message}</Txt>}
  <ErrorText error={error}/>
 </Panel>;
}
