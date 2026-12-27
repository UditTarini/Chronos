import { useEffect,useState } from 'react';
import { Animated,Pressable,View } from 'react-native';
import { C,Icon,Txt,type IconName } from './ui';

export function SlidingTabs<T extends string>({values,value,onChange,labels,icons,disabled=false}:{values:readonly T[];value:T;onChange:(v:T)=>void;labels?:Partial<Record<T,string>>;icons?:Partial<Record<T,IconName>>;disabled?:boolean}){
 const [width,setWidth]=useState(0),[position]=useState(()=>new Animated.Value(values.indexOf(value)));
 const cell=Math.max(0,(width-10)/values.length);
 useEffect(()=>{Animated.spring(position,{toValue:values.indexOf(value),useNativeDriver:true,tension:170,friction:22}).start();},[value,values,position]);
 return <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{flexDirection:'row',backgroundColor:C.panel,borderWidth:1,borderColor:C.line,borderRadius:13,padding:4,position:'relative'}}>
  {cell>0&&<Animated.View pointerEvents="none" style={{position:'absolute',top:4,bottom:4,left:4,width:cell,borderRadius:9,backgroundColor:C.soft,borderWidth:1,borderColor:'#78414b',transform:[{translateX:Animated.multiply(position,cell)}]}}/>}
  {values.map(v=><Pressable key={v} accessibilityRole="tab" accessibilityState={{selected:v===value}} disabled={disabled} onPress={()=>onChange(v)} style={{flex:1,minHeight:42,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5}}>{icons?.[v]&&<Icon name={icons[v]!} size={16} color={v===value?'#ff8795':C.muted}/>}<Txt style={{fontSize:13,fontWeight:'600',color:v===value?'#ff8795':C.muted}}>{labels?.[v]??v}</Txt></Pressable>)}
 </View>;
}
