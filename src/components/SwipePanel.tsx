import { useMemo, useState, type ReactNode } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import { swipeTarget } from '../core/entryUX';

export function SwipePanel<T extends string>({values,value,onChange,disabled=false,children}:{values:readonly T[];value:T;onChange:(value:T)=>void;disabled?:boolean;children:ReactNode}){
 const [offset]=useState(()=>new Animated.Value(0));
 const index=values.indexOf(value);
 const responder=useMemo(()=>{
  const move=(dx:number,dy:number)=>!disabled&&Math.abs(dx)>24&&Math.abs(dx)>Math.abs(dy)*1.5&&((dx<0&&index<values.length-1)||(dx>0&&index>0));
  const reset=()=>Animated.spring(offset,{toValue:0,useNativeDriver:true}).start();
  return PanResponder.create({
   onMoveShouldSetPanResponderCapture:(_,g)=>move(g.dx,g.dy),
   onMoveShouldSetPanResponder:(_,g)=>move(g.dx,g.dy),
   onPanResponderMove:(_,g)=>offset.setValue(Math.max(-90,Math.min(90,g.dx*.5))),
   onPanResponderRelease:(_,g)=>{
    const target=swipeTarget(index,values.length,g.dx,g.dy,g.vx);
    if(target===index){reset();return;}
    onChange(values[target]);offset.setValue(target>index?65:-65);reset();
   },
   onPanResponderTerminate:reset,
   onPanResponderTerminationRequest:()=>true,
  });
 },[disabled,index,values,onChange,offset]);
 return <View style={{overflow:'hidden'}} {...responder.panHandlers}><Animated.View style={{gap:15,transform:[{translateX:offset}]}}>{children}</Animated.View></View>;
}
