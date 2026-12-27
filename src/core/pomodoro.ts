export type TimerMode='focus'|'break';
export type PomodoroState={mode:TimerMode;focusMinutes:number;breakMinutes:number;remainingMs:number;deadline:number|null};
export const DEFAULT_POMODORO:PomodoroState={mode:'focus',focusMinutes:20,breakMinutes:5,remainingMs:20*60000,deadline:null};
export const timerDuration=(s:PomodoroState,mode=s.mode)=>(mode==='focus'?s.focusMinutes:s.breakMinutes)*60000;
export const remainingTime=(s:PomodoroState,now=Date.now())=>Math.max(0,Math.min(timerDuration(s),s.deadline===null?s.remainingMs:s.deadline-now));
export const timerRunning=(s:PomodoroState,now=Date.now())=>s.deadline!==null&&remainingTime(s,now)>0;
export function startTimer(s:PomodoroState,now=Date.now()):PomodoroState{
 if(timerRunning(s,now))return s;
 const remain=remainingTime(s,now)||timerDuration(s);
 return {...s,remainingMs:remain,deadline:now+remain};
}
export const pauseTimer=(s:PomodoroState,now=Date.now()):PomodoroState=>({...s,remainingMs:remainingTime(s,now),deadline:null});
export const resetTimer=(s:PomodoroState,mode=s.mode):PomodoroState=>({...s,mode,remainingMs:timerDuration(s,mode),deadline:null});
export function changeDurations(s:PomodoroState,focusMinutes:number,breakMinutes:number):PomodoroState{
 if(![focusMinutes,breakMinutes].every(x=>Number.isInteger(x)&&x>=1&&x<=180))throw new Error('Enter whole minutes between 1 and 180.');
 return resetTimer({...s,focusMinutes,breakMinutes});
}
export function decodeTimer(value:string|null|undefined):PomodoroState{
 try{const s=JSON.parse(value??'null') as PomodoroState;if(!s||!['focus','break'].includes(s.mode)||![s.focusMinutes,s.breakMinutes].every(x=>Number.isInteger(x)&&x>=1&&x<=180)||!Number.isFinite(s.remainingMs)||s.remainingMs<0||!(s.deadline===null||Number.isFinite(s.deadline)))return DEFAULT_POMODORO;return s;}catch{return DEFAULT_POMODORO;}
}
export function timerText(ms:number){const seconds=Math.ceil(Math.max(0,ms)/1000);return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
