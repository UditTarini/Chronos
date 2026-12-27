import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { C, Icon, Txt } from './ui';
const bars=[8,15,23,13,30,18,35,24,14,32,38,23,16,30,20,10,27,16,8];
export function VoiceRecorder({recording,starting,stopping,seconds,volume,onPress,disabled}:{recording:boolean;starting:boolean;stopping:boolean;seconds:number;volume:number;onPress:()=>void;disabled:boolean}){
 const [pulse]=useState(()=>new Animated.Value(0));
 useEffect(()=>{
  if(!recording){pulse.stopAnimation();pulse.setValue(0);return;}
  const animation=Animated.loop(Animated.sequence([Animated.timing(pulse,{toValue:1,duration:1100,useNativeDriver:true}),Animated.timing(pulse,{toValue:0,duration:1100,useNativeDriver:true})]));
  animation.start();return()=>animation.stop();
 },[recording,pulse]);
 const scale=pulse.interpolate({inputRange:[0,1],outputRange:[.93,1.05]});
 return <View style={s.container}>
  <View style={s.status}><View style={[s.dot,!recording&&{backgroundColor:C.muted}]}/><Txt style={{color:recording?'#ff8290':C.muted,fontSize:13}}>{recording?'Listening…':stopping?'Finishing recording…':starting?'Preparing microphone…':seconds>0?'Recording stopped':'Ready to record'}</Txt></View>
  <View style={s.circleArea}>
   <Animated.View style={[s.ring,{width:190,height:190,backgroundColor:'#261a20',borderColor:'#542934',transform:[{scale}]}]}/>
   <Animated.View style={[s.ring,{width:158,height:158,backgroundColor:'#352029',borderColor:'#70333f',transform:[{scale}]}]}/>
   <View style={[s.ring,{width:126,height:126,backgroundColor:'#4d2630',borderColor:'#984253'}]}/>
   <Pressable accessibilityRole="button" accessibilityLabel={recording?'Stop recording':'Start recording'} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[s.mic,disabled&&{opacity:.65}]}><Icon name={recording?'stop':'mic-outline'} size={37} color="white"/></Pressable>
  </View>
  <Txt style={{fontSize:34,fontWeight:'600',fontVariant:['tabular-nums']}}>{String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')}</Txt>
  <View style={s.wave}>{bars.map((h,i)=><View key={i} style={{height:recording?Math.max(5,h*(.3+.7*volume)):5,width:3,borderRadius:3,backgroundColor:recording?'#e75b70':C.track}}/>)}</View>
  <Txt muted style={{fontSize:13,textAlign:'center'}}>{recording?'Speak naturally about your day. Tap the mic to stop.':'Tap the microphone to record.'}</Txt>
 </View>;
}
const s=StyleSheet.create({
 container:{alignItems:'center',gap:10,paddingVertical:6},status:{flexDirection:'row',alignItems:'center',gap:8},dot:{width:7,height:7,borderRadius:4,backgroundColor:C.red},
 circleArea:{height:213,width:213,alignItems:'center',justifyContent:'center'},ring:{position:'absolute',borderRadius:110,borderWidth:1},
 mic:{height:91,width:91,borderRadius:48,backgroundColor:C.red,alignItems:'center',justifyContent:'center'},
 wave:{height:38,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4}
});
