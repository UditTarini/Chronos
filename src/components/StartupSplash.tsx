import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useStore } from '../core/store';

// Keep the native splash on screen until the matching artwork has been painted.
void SplashScreen.preventAutoHideAsync().catch(()=>{});
SplashScreen.setOptions({duration:0,fade:false});

export function StartupSplash(){
 const {loading}=useStore();
 const [imageReady,setImageReady]=useState(false);
 const [minimumDone,setMinimumDone]=useState(false);
 const [finished,setFinished]=useState(false);
 const [brandOpacity]=useState(()=>new Animated.Value(1));
 const [backdropOpacity]=useState(()=>new Animated.Value(1));
 useEffect(()=>{
  if(!imageReady)return;
  let secondFrame=0,timer:ReturnType<typeof setTimeout>|undefined;
  const firstFrame=requestAnimationFrame(()=>{
   secondFrame=requestAnimationFrame(()=>{
    void SplashScreen.hideAsync().catch(()=>{});
    timer=setTimeout(()=>setMinimumDone(true),450);
   });
  });
  return ()=>{cancelAnimationFrame(firstFrame);if(secondFrame)cancelAnimationFrame(secondFrame);if(timer!==undefined)clearTimeout(timer);};
 },[imageReady]);
 useEffect(()=>{
  if(!minimumDone||loading||finished)return;
  // Fade the branding on a solid dark canvas, then reveal the loaded app.
  // No scaling, motion or overlapping text from the dashboard.
  const fade=Animated.sequence([
   Animated.timing(brandOpacity,{toValue:0,duration:1000,easing:Easing.inOut(Easing.cubic),useNativeDriver:true}),
   Animated.timing(backdropOpacity,{toValue:0,duration:350,easing:Easing.inOut(Easing.quad),useNativeDriver:true}),
  ]);
  fade.start(({finished:done})=>{if(done)setFinished(true);});
  return ()=>fade.stop();
 },[minimumDone,loading,finished,brandOpacity,backdropOpacity]);
 if(finished)return null;
 return <Animated.View style={[s.overlay,{opacity:backdropOpacity}]} accessibilityLabel="Chronos starting">
  <Animated.View style={[s.content,{opacity:brandOpacity}]}>
   <Image source={require('../../assets/icon.png')} resizeMode="contain" style={s.logo} onLoadEnd={()=>setImageReady(true)}/>
   <Text style={s.name}>chronos<Text style={{color:'#e14b5b'}}>.</Text></Text>
  </Animated.View>
 </Animated.View>;
}
const s=StyleSheet.create({
 overlay:{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0c0c0f',zIndex:100,alignItems:'center',justifyContent:'center'},
 content:{width:206,height:206,alignItems:'center',justifyContent:'center'},
 logo:{width:206,height:206},
 name:{position:'absolute',top:226,color:'#F4F3F5',fontSize:38,fontWeight:'700',letterSpacing:-1.4},
});
