import { useState } from 'react';
import { View, Pressable, StyleSheet, Image, Modal, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Slot,router,usePathname } from 'expo-router';
import { C,Icon,Txt,type IconName } from './ui';
import { useStore } from '../core/store';
import { dateKey } from '../core/domain';
type Route='/'|'/calendar'|'/habits'|'/pomodoro'|'/live-log'|'/log'|'/reports'|'/settings'|'/app-lock'|'/activity-mapper';
type Item={label:string;href:Route;icon:IconName};
const items:Item[]=[{label:'Today',href:'/',icon:'grid-outline'},{label:'Habits',href:'/habits',icon:'checkbox-outline'},{label:'Log time',href:'/log',icon:'mic-outline'},{label:'Reports',href:'/reports',icon:'bar-chart-outline'},{label:'Settings',href:'/settings',icon:'settings-outline'}];
const menu:Item[]=[items[0],{label:'Calendar',href:'/calendar',icon:'calendar-outline'},items[1],{label:'Pomodoro',href:'/pomodoro',icon:'timer-outline'},{label:'Live Log',href:'/live-log',icon:'stopwatch-outline'},{label:'App Lock',href:'/app-lock',icon:'lock-closed-outline'},{label:'Activity Mapper',href:'/activity-mapper',icon:'git-merge-outline'},items[2],items[3],items[4]];
function Wordmark(){return <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><Image source={require('../../assets/brand.png')} style={s.brandIcon}/><Txt style={{fontSize:23,letterSpacing:-.8,fontWeight:'700'}}>chronos<Txt style={{color:C.red,fontSize:23}}>.</Txt></Txt></View>;}
export default function Shell(){
 const insets=useSafeAreaInsets(),path=usePathname(),{setDate,liveSession}=useStore();
 const [open,setOpen]=useState(false);
 function navigate(href:Route){setOpen(false);if(href==='/')setDate(dateKey());router.navigate(href);}
 return <View style={{flex:1,backgroundColor:C.bg,paddingTop:insets.top}}>
  <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Open sidebar menu" onPress={()=>setOpen(true)} style={{padding:8,marginLeft:-8}}><Icon name="menu-outline" color={C.ink} size={26}/></Pressable><Wordmark/>{liveSession&&<Pressable accessibilityLabel="Open active Live Log" onPress={()=>navigate('/live-log')} style={{marginLeft:'auto',flexDirection:'row',alignItems:'center',gap:6,padding:8,backgroundColor:C.soft,borderRadius:10}}><Icon name="stopwatch-outline" color={C.red} size={17}/><Txt style={{color:C.red,fontSize:12}}>Live Log</Txt></Pressable>}</View>
  <View style={{flex:1}}><Slot/></View>
  <View style={[s.nav,{paddingBottom:Math.max(10,insets.bottom)}]}>{items.map(it=><Pressable key={it.href} accessibilityRole="button" accessibilityState={{selected:path===it.href}} onPress={()=>navigate(it.href)} style={s.navItem}><View style={it.href==='/log'?s.mic:undefined}><Icon name={it.icon} color={it.href==='/log'?'white':path===it.href?C.red:C.muted} size={it.href==='/log'?25:22}/></View><Txt style={{fontSize:10,color:path===it.href?C.red:C.muted}}>{it.label}</Txt></Pressable>)}</View>
  <Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)} statusBarTranslucent>
   <View style={{flex:1,flexDirection:'row',backgroundColor:'#00000088'}}>
    <View style={{width:'78%',maxWidth:320,backgroundColor:C.bg,paddingTop:Math.max(20,insets.top),paddingBottom:Math.max(16,insets.bottom),borderRightWidth:1,borderColor:C.line}}>
     <View style={[s.header,{justifyContent:'space-between'}]}><Wordmark/><Pressable accessibilityLabel="Close sidebar menu" onPress={()=>setOpen(false)} style={{padding:8}}><Icon name="close" color={C.ink}/></Pressable></View>
     <ScrollView contentContainerStyle={{padding:12,gap:5}}>{menu.map(it=><Pressable key={it.href} accessibilityRole="button" accessibilityState={{selected:path===it.href}} onPress={()=>navigate(it.href)} style={{flexDirection:'row',alignItems:'center',gap:14,padding:15,borderRadius:12,backgroundColor:path===it.href?C.soft:'transparent'}}><Icon name={it.icon} color={path===it.href?C.red:C.muted} size={22}/><Txt style={{fontSize:15,fontWeight:path===it.href?'700':'500',color:path===it.href?C.red:C.ink}}>{it.label}</Txt></Pressable>)}</ScrollView>
    </View><Pressable accessibilityLabel="Close menu" style={{flex:1}} onPress={()=>setOpen(false)}/>
   </View>
  </Modal>
 </View>;
}
const s=StyleSheet.create({header:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:18,paddingVertical:11},brandIcon:{width:30,height:30,backgroundColor:C.bg,borderRadius:7},nav:{flexDirection:'row',backgroundColor:'#19191d',borderTopWidth:1,borderTopColor:C.line,paddingTop:8,paddingHorizontal:4},navItem:{flex:1,minHeight:55,justifyContent:'center',alignItems:'center',gap:4},mic:{backgroundColor:C.red,width:53,height:46,borderRadius:16,justifyContent:'center',alignItems:'center'}});
