import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg,{ Circle } from 'react-native-svg';
import { C } from './ui';
import { ringDashOffset } from '../core/ring';
export function ProgressRing({fraction,size,stroke,children,depleteClockwise=false}:{fraction:number;size:number;stroke:number;children:ReactNode;depleteClockwise?:boolean}){
 const safe=Math.max(0,Math.min(1,fraction)),center=size/2,radius=center-stroke/2-2,length=2*Math.PI*radius;
 return <View style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}>
  <Svg width={size} height={size} viewBox={'0 0 '+size+' '+size} style={{position:'absolute',top:0,left:0}}>
   <Circle cx={center} cy={center} r={radius} fill="none" stroke={C.track} strokeWidth={stroke}/>
   {safe>0&&<Circle cx={center} cy={center} r={radius} fill="none" stroke={C.red} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={[length,length]} strokeDashoffset={ringDashOffset(length,safe,depleteClockwise)} transform={'rotate(-90 '+center+' '+center+')'}/>}
  </Svg>
  {children}
 </View>;
}
