import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useStore } from '../core/store';

void SplashScreen.preventAutoHideAsync().catch(()=>{});
SplashScreen.setOptions({duration:0,fade:false});

export function StartupSplash(){
 const {loading}=useStore();
 const [imageReady,setImageReady]=useState(false);
 const [minimumDone,setMinimumDone]=useState(false);
 const [finished,setFinished]=useState(false);
 const [opacity]=useState(()=>new Animated.Value(1));
 useEffect(()=>{
  if(!imageReady)return;
  void SplashScreen.hideAsync().catch(()=>{});
  const timer=setTimeout(()=>setMinimumDone(true),650);
  return ()=>clearTimeout(timer);
 },[imageReady]);
 useEffect(()=>{
  if(!minimumDone||loading||finished)return;
  const fade=Animated.timing(opacity,{toValue:0,duration:420,easing:Easing.out(Easing.cubic),useNativeDriver:true});
  fade.start(({finished:done})=>{if(done)setFinished(true);});
  return ()=>fade.stop();
 },[minimumDone,loading,finished,opacity]);
 if(finished)return null;
 return <Animated.View style={[s.overlay,{opacity}]} accessibilityLabel="Chronos starting">
  <View style={s.content}>
   <Image source={require('../../assets/icon.png')} resizeMode="contain" style={s.logo} onLoadEnd={()=>setImageReady(true)}/>
   <Text style={s.name}>chronos<Text style={{color:'#e14b5b'}}>.</Text></Text>
  </View>
 </Animated.View>;
}
const s=StyleSheet.create({
 overlay:{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0c0c0f',zIndex:100,alignItems:'center',justifyContent:'center'},
 content:{width:206,height:206,alignItems:'center',justifyContent:'center'},
 logo:{width:206,height:206},
 name:{position:'absolute',top:226,color:'#F4F3F5',fontSize:38,fontWeight:'700',letterSpacing:-1.4},
});
