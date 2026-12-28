import { appLockNative } from '../../modules/chronos-app-lock';
import { habitEvidence } from './appLock';
import type { Habit } from './habits';
import type { Activity } from './domain';
export async function syncLockEvidence(habits:readonly Habit[],activities:readonly Activity[]){
 if(!appLockNative)return;
 const {day,scheduled,missed}=habitEvidence(habits,activities);
 await appLockNative.syncEvidence(day,scheduled,missed);
}
