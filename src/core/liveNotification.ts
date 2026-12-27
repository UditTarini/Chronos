import { Platform,PermissionsAndroid } from 'react-native';
import { liveNotification } from '../../modules/chronos-live-notification';
import type { LiveSession } from './liveLog';
export async function showLiveNotification(s:LiveSession,requestPermission=false){
 if(Platform.OS!=='android'||!liveNotification||s.stoppedAt!==null)return false;
 try{
  if(requestPermission&&Number(Platform.Version)>=33){
   const result=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
   if(result!==PermissionsAndroid.RESULTS.GRANTED)return false;
  }
  return await liveNotification.show(s.id,s.title,s.startedAt);
 }catch{return false;}
}
export async function hideLiveNotification(){try{await liveNotification?.hide();}catch{/* Notification is optional; session remains durable. */}}
