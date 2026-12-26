import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { cleanup } from './db';
const TASK='chronos-retention';
TaskManager.defineTask(TASK,async()=>{
 try{await cleanup();return BackgroundTask.BackgroundTaskResult.Success;}
 catch{return BackgroundTask.BackgroundTaskResult.Failed;}
});
export async function scheduleCleanup(){
 if(!await TaskManager.isTaskRegisteredAsync(TASK))await BackgroundTask.registerTaskAsync(TASK,{minimumInterval:12*60});
}
