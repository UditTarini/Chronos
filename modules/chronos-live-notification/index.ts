import { requireOptionalNativeModule } from 'expo';
export const liveNotification=requireOptionalNativeModule<{show(id:string,title:string,startedAt:number):Promise<boolean>;hide():Promise<void>}>('ChronosLiveNotification');
