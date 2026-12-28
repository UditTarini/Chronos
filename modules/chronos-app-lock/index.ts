import { requireOptionalNativeModule } from 'expo';
export const appLockNative=requireOptionalNativeModule<{
 state():Promise<string>; apps():Promise<{packageName:string;label:string}[]>;
 saveRule(mode:string,json:string):Promise<void>; syncEvidence(date:string,scheduled:number,missed:number):Promise<void>;
 openSettings():Promise<void>;
}>('ChronosAppLock');
