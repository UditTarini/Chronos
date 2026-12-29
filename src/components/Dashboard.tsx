import { useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useStore } from '../core/store';
import { dateKey, fromKey, shiftDay, weekStart, periodDates, retentionCutoff, totals, fmtDuration, clock, type Activity, type Category, type Period } from '../core/domain';
import { latestFirst,timelineSlot } from '../core/entryUX';
import { dateStripWeeks,dateOnWeek } from '../core/dateStrip';
import { HabitOverview } from './HabitOverview';
import { SlidingTabs } from './SlidingTabs';
import { subcategoryTotals,storedSubcategory } from '../core/subcategories';
import { SwipePanel } from './SwipePanel';
import { C, ErrorText, Icon, Panel, Txt, styles } from './ui';
const categoryFor=(id:string,categories:Category[])=>categories.find(c=>c.id===id)||{name:'Uncategorized',color:C.muted,id};
export function DayHeader({title,subtitle,calendar=false}:{title:string;subtitle?:string;calendar?:boolean}){return <View style={styles.row}><View style={{flex:1,gap:5}}><Txt style={styles.title}>{title}</Txt>{subtitle&&<Txt muted style={{fontSize:13}}>{subtitle}</Txt>}</View>{calendar&&<Pressable accessibilityLabel="Open calendar" style={s.dateBtn} onPress={()=>router.navigate('/calendar')}><Icon name="calendar-outline" color={C.ink}/></Pressable>}</View>;}
export function ActivityList({items,categories}:{items:Activity[];categories:Category[]}){return <View style={{gap:8}}><View style={styles.row}><Txt style={styles.heading}>Activities · {items.length}</Txt><Pressable accessibilityRole="button" onPress={()=>router.push('/log')} style={{padding:8}}><Txt style={{color:C.red,fontWeight:'700'}}>+ Add</Txt></Pressable></View>{items.length===0?<Panel><Txt muted>No activities logged. Tap Log time to start.</Txt></Panel>:latestFirst(items).map(a=>{const cat=categoryFor(a.categoryId,categories);return <Pressable key={a.id} onPress={()=>router.push({pathname:'/edit',params:{id:a.id}})} style={[s.activity,{borderLeftColor:cat.color}]}><View style={[s.actIcon,{backgroundColor:cat.color+'24'}]}><Icon name={a.categoryId==='productive'?'briefcase-outline':a.categoryId==='personal'?'person-outline':'time-outline'} color={cat.color}/></View><View style={{flex:1,gap:4}}><Txt style={{fontWeight:'600'}}>{a.title}</Txt><Txt muted style={{fontSize:12}}>{cat.name} · {storedSubcategory(a.title,a.subcategory)}</Txt></View><Txt style={{fontWeight:'700'}}>{fmtDuration(a.minutes)}</Txt></Pressable>;})}</View>;}
function Summary({items,categories,days}:{items:Activity[];categories:Category[];days:number}){const t=totals(items,categories);return <Panel><View style={styles.row}><View><Txt muted style={{fontSize:12}}>Total time logged</Txt><Txt style={{fontSize:36,fontWeight:'700',letterSpacing:-1.3}}>{fmtDuration(t.total)}</Txt></View><Txt muted style={{fontSize:12}}>{days===1?'of 24h available':days+' days'}</Txt></View><View style={s.distribution}>{t.categories.filter(c=>c.minutes>0).map(c=><View key={c.id} style={[s.segmentBar,{flex:c.minutes,backgroundColor:c.color}]}>{c.percentage>=9&&<Txt style={{color:'#161319',fontSize:11,fontWeight:'700'}}>{c.percentage}%</Txt>}</View>)}</View><View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>{t.categories.map(c=><View key={c.id} style={{minWidth:'29%',flexGrow:1,borderLeftColor:c.color,borderLeftWidth:2,paddingLeft:8,gap:4}}><Txt style={{fontSize:16,fontWeight:'700'}}>{fmtDuration(c.minutes)}</Txt><Txt muted style={{fontSize:11}}>{c.name}</Txt><Txt style={{color:c.color,fontSize:11,fontWeight:'600'}}>{c.percentage}%</Txt></View>)}</View><View style={[styles.row,{borderTopColor:C.line,borderTopWidth:1,paddingTop:12}]}><Txt muted>Unlogged time</Txt><Txt style={{fontWeight:'600'}}>{fmtDuration(Math.max(0,days*1440-t.total))}</Txt></View></Panel>;}
function SubcategorySummary({items,categories}:{items:Activity[];categories:Category[]}){
 const groups=subcategoryTotals(items,categories);
 return <Panel><Txt style={styles.heading}>Activity breakdown</Txt><Txt muted style={{fontSize:12}}>Share of total logged time</Txt>
 {groups.length===0?<Txt muted>No activities logged for this period.</Txt>:<><View style={s.distribution}>{groups.map(g=><View key={g.categoryId+g.name} style={{flex:g.minutes,backgroundColor:g.color,borderRadius:3}}/>)}</View>
 {groups.map(g=><View key={g.categoryId+g.name} style={{gap:5}}><View style={styles.row}><View style={{flex:1,flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:8,height:8,borderRadius:4,backgroundColor:g.color}}/><Txt style={{flex:1}}>{g.name}</Txt></View><Txt muted>{fmtDuration(g.minutes)}</Txt><Txt style={{fontWeight:'700',color:g.color,minWidth:44,textAlign:'right'}}>{Math.round(g.percentage*10)/10}%</Txt></View><View style={{height:5,borderRadius:3,backgroundColor:C.track,overflow:'hidden'}}><View style={{height:5,width:g.percentage+'%',backgroundColor:g.color}}/></View></View>)}</>}
 </Panel>;
}
function Timeline({items,categories,date}:{items:Activity[];categories:Category[];date:string}){
 const unplaced=items.filter(a=>a.startMinute===null),placed=items.filter(a=>a.startMinute!==null);
 const hourHeight=62;
 return <View style={{gap:12}}>
 {unplaced.length>0&&<Panel><Txt style={styles.heading}>Without start time · {unplaced.length}</Txt><Txt muted>Tap an activity to place it on the timeline.</Txt>{latestFirst(unplaced).map(a=><Pressable key={a.id} onPress={()=>router.push({pathname:'/edit',params:{id:a.id}})} style={styles.row}><Txt style={{flex:1}}>{a.title}</Txt><Txt muted>{fmtDuration(a.minutes)} · Set time</Txt></Pressable>)}</Panel>}
 <Panel><View style={styles.row}><Txt style={styles.heading}>24-hour timeline</Txt><Txt muted style={{fontSize:12}}>12 AM – 12 AM</Txt></View>
 <Txt muted style={{fontSize:12}}>Tap an empty time slot to add an activity.</Txt>
 <View style={{height:hourHeight*24+20,position:'relative'}}>
 {Array.from({length:25},(_,hour)=><View key={hour} style={{position:'absolute',left:0,right:0,top:hour*hourHeight,flexDirection:'row',alignItems:'center',gap:8,height:18}}><Txt muted style={{fontSize:11,width:46}}>{hour===24?'12 AM':clock(hour*60).replace(':00','')}</Txt><View style={{height:1,backgroundColor:C.line,flex:1}}/></View>)}
 <View pointerEvents="box-none" style={{position:'absolute',left:54,right:0,top:9,height:hourHeight*24,borderLeftWidth:1,borderColor:C.line}}>
 {Array.from({length:48},(_,slot)=><Pressable key={'slot'+slot} accessibilityRole="button" accessibilityLabel={'Add activity around '+clock(slot*30)} onPress={e=>{const minute=slot*30+Math.floor(e.nativeEvent.locationY/(hourHeight/2)*30);const time=timelineSlot(minute,items,date);router.push({pathname:'/log',params:{mode:'manual',start:String(time.start),end:String(time.end)}});}} style={{position:'absolute',left:0,right:0,top:slot*hourHeight/2,height:hourHeight/2}}/>)} 
 {placed.map(a=>{const cat=categoryFor(a.categoryId,categories);const height=a.minutes/60*hourHeight;return <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={a.title+', '+clock(a.startMinute!)+' to '+clock(a.startMinute!+a.minutes)} onPress={()=>router.push({pathname:'/edit',params:{id:a.id}})} style={{position:'absolute',left:3,right:0,top:a.startMinute!/60*hourHeight,height,backgroundColor:cat.color+'30',borderLeftWidth:3,borderLeftColor:cat.color,borderRadius:5,paddingHorizontal:7,justifyContent:'center',overflow:'hidden'}}>
 {height>=19&&<Txt style={{fontSize:12,fontWeight:'700',color:cat.color}}>{a.title}</Txt>}
 {height>=43&&<Txt muted style={{fontSize:11}}>{clock(a.startMinute!)} – {clock(a.startMinute!+a.minutes)}</Txt>}
 </Pressable>})}
 </View></View><Txt muted style={{fontSize:11}}>12 AM · Next day</Txt></Panel></View>;
}
function ReportChart({dates,items,categories,period}:{dates:string[];items:Activity[];categories:Category[];period:Period}){const groups=period==='Week'?dates.map(d=>({label:fromKey(d).toLocaleDateString('en',{weekday:'short'}),dates:[d]})):Array.from({length:Math.ceil(dates.length/7)},(_,i)=>({label:'W'+(i+1),dates:dates.slice(i*7,i*7+7)}));const values=groups.map(g=>({...g,...totals(items.filter(a=>g.dates.includes(a.date)),categories)}));const peak=Math.max(60,...values.map(v=>v.total));return <Panel><View style={styles.row}><Txt style={styles.heading}>{period==='Week'?'Daily activity':'Weekly activity'}</Txt><Txt muted>Peak {fmtDuration(peak)}</Txt></View><View style={s.bars}>{values.map(g=><View key={g.label} style={{flex:1,alignItems:'center',gap:6}}><View style={{backgroundColor:C.track,height:114,width:'75%',borderRadius:6,overflow:'hidden',flexDirection:'column-reverse'}}>{g.categories.map(c=><View key={c.id} style={{height:(c.minutes/peak*100)+'%',backgroundColor:c.color}}/>)}</View><Txt muted style={{fontSize:10}}>{g.label}</Txt></View>)}</View></Panel>;}
const periods=['Day','Week','Month'] as const;
const dayTabs=['Activities','Timeline'] as const;
const summaryTabs=['Categories','Subcategories'] as const;
export default function Dashboard({report=false}:{report?:boolean}){
 const {activities,categories,date,setDate,loading,error,showHomeSubcategories}=useStore();
 const [reportPeriod,setReportPeriod]=useState<Period>('Week'),[dayTab,setDayTab]=useState<'Activities'|'Timeline'>('Activities'),[summaryTab,setSummaryTab]=useState<'Categories'|'Subcategories'>('Categories');
 const period:Period=report?reportPeriod:'Day';
 const today=dateKey(),day=fromKey(date),dates=periodDates(date,period,today),items=activities.filter(a=>dates.includes(a.date));
 const weekKey=weekStart(date),weeks=dateStripWeeks(today);
 const week=Array.from({length:7},(_,i)=>shiftDay(weekKey,i));
 const summary=<Summary items={items} categories={categories} days={Math.max(1,dates.length)}/>;
 return <ScrollView contentContainerStyle={styles.page}>
 <DayHeader title={report?'Time reports':date===today?'Today':day.toLocaleDateString('en',{day:'numeric',month:'short'})} subtitle={day.toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long',year:'numeric'})} calendar/><ErrorText error={error}/>
 {!report&&<SwipePanel values={weeks} value={weekKey} onChange={w=>setDate(dateOnWeek(date,w,today))}><View style={s.weekstrip}>{week.map(d=>{const x=fromKey(d),selected=d===date,disabled=d>today||d<retentionCutoff(today);return <Pressable key={d} disabled={disabled} onPress={()=>setDate(d)} style={[s.weekItem,selected&&{backgroundColor:C.red,borderColor:C.red},disabled&&{opacity:.3}]} accessibilityLabel={x.toDateString()} accessibilityState={{selected}}><Txt muted={!selected} style={{fontSize:11}}>{x.toLocaleDateString('en',{weekday:'short'})}</Txt><Txt style={{fontSize:16,fontWeight:'600'}}>{x.getDate()}</Txt><View style={{width:4,height:4,borderRadius:3,backgroundColor:activities.some(a=>a.date===d)?selected?'white':C.red:'transparent'}}/></Pressable>;})}</View></SwipePanel>}
 {report&&<SlidingTabs values={periods} value={period} onChange={setReportPeriod}/>}
 {loading?<Txt muted>Loading activities…</Txt>:<>
 {!report&&showHomeSubcategories?<><SlidingTabs values={summaryTabs} value={summaryTab} onChange={setSummaryTab}/><SwipePanel values={summaryTabs} value={summaryTab} onChange={setSummaryTab}>{summaryTab==='Categories'?summary:<SubcategorySummary items={items} categories={categories}/>}</SwipePanel></>:report?<SwipePanel values={periods} value={period} onChange={setReportPeriod}>{summary}</SwipePanel>:summary}
 {period!=='Day'&&<SwipePanel values={periods} value={period} onChange={setReportPeriod}><ReportChart dates={dates} items={items} categories={categories} period={period}/></SwipePanel>}
 {report&&<SubcategorySummary items={items} categories={categories}/>}
 {!report&&<HabitOverview/>}
 {period==='Day'&&<><SlidingTabs values={dayTabs} value={dayTab} onChange={setDayTab}/><SwipePanel values={dayTabs} value={dayTab} onChange={setDayTab}>{dayTab==='Activities'?<ActivityList items={items} categories={categories}/>:<Timeline items={items} categories={categories} date={date}/>}</SwipePanel></>}
 </>}
 </ScrollView>;
}
const s=StyleSheet.create({dateBtn:{width:45,height:45,backgroundColor:C.panel,borderColor:C.line,borderWidth:1,borderRadius:13,alignItems:'center',justifyContent:'center'},weekstrip:{flexDirection:'row',gap:5},weekItem:{flex:1,minHeight:66,borderRadius:11,borderColor:C.line,borderWidth:1,backgroundColor:C.panel,alignItems:'center',justifyContent:'center',gap:5},distribution:{height:27,borderRadius:6,flexDirection:'row',gap:2,backgroundColor:C.track,overflow:'hidden'},segmentBar:{alignItems:'center',justifyContent:'center',borderRadius:4},activity:{borderColor:C.line,borderWidth:1,borderLeftWidth:3,borderRadius:13,backgroundColor:C.panel,padding:11,flexDirection:'row',alignItems:'center',gap:11},actIcon:{width:38,height:38,borderRadius:10,alignItems:'center',justifyContent:'center'},hourRow:{flexDirection:'row',gap:9,minHeight:45,paddingVertical:9,borderBottomWidth:1,borderBottomColor:C.line},minuteTrack:{height:8,backgroundColor:C.track,borderRadius:4,overflow:'hidden'},bars:{flexDirection:'row',gap:7,alignItems:'flex-end'}});
