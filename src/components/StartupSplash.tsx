import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useStore } from '../core/store';

// Keep the Android launch screen visible until the branded React view is painted.
void SplashScreen.preventAutoHideAsync().catch(()=>{});

export function StartupSplash(){
 const {loading}=useStore();
 const [imageReady,setImageReady]=useState(false);
 const [minimumDone,setMinimumDone]=useState(false);
 useEffect(()=>{
  if(!imageReady)return;
  void SplashScreen.hideAsync().catch(()=>{});
  const timer=setTimeout(()=>setMinimumDone(true),900);
  return ()=>clearTimeout(timer);
 },[imageReady]);
 if(minimumDone&&!loading)return null;
 return <View style={s.overlay} accessibilityLabel="Chronos starting">
  <View style={s.content}>
   <Image source={require('../../assets/icon.png')} resizeMode="contain" style={s.logo} onLoadEnd={()=>setImageReady(true)}/>
   <Text style={s.name}>chronos<Text style={{color:'#e14b5b'}}>.</Text></Text>
  </View>
 </View>;
}
const s=StyleSheet.create({
 overlay:{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0c0c0f',zIndex:100,alignItems:'center',justifyContent:'center'},
 content:{alignItems:'center',gap:20},
 logo:{width:206,height:206,borderRadius:28},
 name:{color:'#F4F3F5',fontSize:38,fontWeight:'700',letterSpacing:-1.4},
});
