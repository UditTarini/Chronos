import { createContext,useContext,useEffect,useState,useCallback,type ReactNode } from 'react';
import { AppState } from 'react-native';
import { dateKey, type Activity, type Category } from './domain';
import { showLiveNotification,hideLiveNotification } from './liveNotification';
import type { LiveSession } from './liveLog';
import type { ActivityMapping } from './activityMapper';
import type { Habit } from './habits';
import { cleanup,readAll } from './db';
import { scheduleCleanup } from './background';
import { syncLockEvidence } from './appLockBridge';
type State={activities:Activity[];categories:Category[];habits:Habit[];mappings:ActivityMapping[];liveSession:LiveSession|null;preferences:Record<string,string>;showHomeSubcategories:boolean;date:string;setDate:(v:string)=>void;refresh:()=>Promise<void>;loading:boolean;error:string;cleanupWarning:string};
const Context=createContext<State|null>(null);
export function StoreProvider({children}:{children:ReactNode}){
 const [data,setData]=useState<{activities:Activity[];categories:Category[];habits:Habit[];mappings:ActivityMapping[];liveSession:LiveSession|null;preferences:Record<string,string>;showHomeSubcategories:boolean}>({activities:[],categories:[],habits:[],mappings:[],liveSession:null,preferences:{},showHomeSubcategories:false});
 const [date,setDate]=useState(dateKey()),[loading,setLoading]=useState(true),[error,setError]=useState(''),[cleanupWarning,setCleanupWarning]=useState('');
 const refresh=useCallback(async()=>{const next=await readAll();await syncLockEvidence(next.habits,next.activities).catch(()=>{});setData(next);setError('');},[]);
 useEffect(()=>{
  let active=true;
  const boot=async()=>{try{await cleanup();await refresh();}catch(e){if(active)setError(String(e));}finally{if(active)setLoading(false);}
  try{await scheduleCleanup();}catch{if(active)setCleanupWarning('Background cleanup is unavailable; older data is removed when the app opens.');}};
  void boot();
  const sub=AppState.addEventListener('change',s=>{if(s==='active')void cleanup().then(refresh).catch(e=>setError(String(e)));});
  return()=>{active=false;sub.remove();};
 },[refresh]);
 useEffect(()=>{if(loading)return;if(data.liveSession?.stoppedAt===null)void showLiveNotification(data.liveSession);else void hideLiveNotification();},[loading,data.liveSession]);
 useEffect(()=>{if(loading)return;const timer=setInterval(()=>{void syncLockEvidence(data.habits,data.activities).catch(()=>{});},30000);return()=>clearInterval(timer);},[loading,data.habits,data.activities]);
 return <Context.Provider value={{...data,date,setDate,refresh,loading,error,cleanupWarning}}>{children}</Context.Provider>;
}
export function useStore(){const value=useContext(Context);if(!value)throw new Error('Missing store');return value;}
