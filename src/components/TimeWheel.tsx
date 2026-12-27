import { useRef, useState, type ComponentRef, type Dispatch, type SetStateAction } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { C, Txt } from './ui';
import { type WheelTime } from '../core/manual';
const ROW=42;
const hours=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'));
const minutes=Array.from({length:60},(_,i)=>String(i).padStart(2,'0'));
const periods=['AM','PM'];
function Wheel({values,index,onChange,label,small=false}:{values:string[];index:number;onChange:(n:number)=>void;label:string;small?:boolean}){
 const ref=useRef<ComponentRef<typeof ScrollView>>(null), [initial]=useState(index), didLayout=useRef(false);
 const move=(n:number)=>{n=Math.max(0,Math.min(values.length-1,n));ref.current?.scrollTo({y:n*ROW,animated:false});onChange(n);};
 return <View style={s.wheel}>
  <ScrollView ref={ref} nestedScrollEnabled showsVerticalScrollIndicator={false}
   contentOffset={{x:0,y:initial*ROW}} onLayout={()=>{if(!didLayout.current){didLayout.current=true;ref.current?.scrollTo({y:initial*ROW,animated:false});}}}
   style={{height:3*ROW}} contentContainerStyle={{paddingVertical:ROW}} snapToInterval={ROW}
   decelerationRate="fast" scrollEventThrottle={16} onScroll={e=>{
    const n=Math.max(0,Math.min(values.length-1,Math.round(e.nativeEvent.contentOffset.y/ROW)));
    if(n!==index)onChange(n);
   }}>
   {values.map((v,i)=><Pressable key={v} style={s.choice} accessibilityRole="button" accessibilityLabel={label+' '+v}
    accessibilityState={{selected:i===index}} onPress={()=>move(i)}>
    <Txt style={{fontSize:small?12:19,fontWeight:i===index?'700':'400',color:i===index?'#ff8795':'#85818c'}}>{v}</Txt>
   </Pressable>)}
  </ScrollView>
 </View>;
}
export function TimeWheel({label,value,onChange}:{label:string;value:WheelTime;onChange:Dispatch<SetStateAction<WheelTime>>}){
 const update=(patch:Partial<WheelTime>)=>onChange(v=>({...v,...patch}));
 return <View style={s.card}>
  <Txt muted style={{fontSize:12,marginLeft:4}}>{label}</Txt>
  <View style={s.group}>
   <View pointerEvents="none" style={s.selection}/>
   <Wheel values={hours} index={value.hour-1} label={label+' hour'} onChange={n=>update({hour:n+1})}/>
   <Txt style={{color:'#a86b78',fontSize:17}}>:</Txt>
   <Wheel values={minutes} index={value.minute} label={label+' minute'} onChange={n=>update({minute:n})}/>
   <Wheel values={periods} index={value.period==='AM'?0:1} label={label+' period'} onChange={n=>update({period:n?'PM':'AM'})} small/>
  </View>
 </View>;
}
const s=StyleSheet.create({
 card:{flex:1,minWidth:0,backgroundColor:C.panel,borderColor:C.line,borderWidth:1,borderRadius:14,padding:8,gap:4},
 group:{height:ROW*3,flexDirection:'row',alignItems:'center',position:'relative'},
 selection:{position:'absolute',left:0,right:0,top:ROW,height:ROW,borderRadius:8,backgroundColor:C.soft,borderTopWidth:1,borderBottomWidth:1,borderColor:'#63363e'},
 wheel:{flex:1,minWidth:0,height:ROW*3},choice:{height:ROW,alignItems:'center',justifyContent:'center'},
});
