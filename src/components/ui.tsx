import { Pressable, StyleSheet, Text, View, type ViewStyle, type TextStyle } from 'react-native';
import type { ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
export const C={bg:'#111113',panel:'#1b1b20',ink:'#f7f4f5',muted:'#a5a3ab',line:'#2c2c32',red:'#e14b5b',soft:'#3a2026',track:'#303037'};
export type IconName=React.ComponentProps<typeof Ionicons>['name'];
export function Icon({name,size=20,color=C.muted}:{name:IconName;size?:number;color?:string}){return <Ionicons name={name} size={size} color={color}/>;}
export function Txt({children,style,muted=false}:{children:ReactNode;style?:TextStyle|TextStyle[];muted?:boolean}){return <Text style={[styles.txt,muted&&styles.muted,style]}>{children}</Text>;}
export function Panel({children,style}:{children:ReactNode;style?:ViewStyle}){return <View style={[styles.panel,style]}>{children}</View>;}
export function Action({label,onPress,icon,secondary=false,disabled=false}:{label:string;onPress:()=>void;icon?:IconName;secondary?:boolean;disabled?:boolean}){return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action,secondary&&styles.secondary,disabled&&{opacity:.45}]}>{icon&&<Icon name={icon} color={C.ink}/>}<Txt style={{fontWeight:'700',fontSize:14}}>{label}</Txt></Pressable>;}
export function Segments<T extends string>({values,value,onChange}:{values:readonly T[];value:T;onChange:(v:T)=>void}){return <View style={styles.segments}>{values.map(v=><Pressable accessibilityRole="tab" accessibilityState={{selected:v===value}} key={v} onPress={()=>onChange(v)} style={[styles.segment,v===value&&styles.selected]}><Txt style={{fontSize:13,fontWeight:'600',color:v===value?'#ff8b96':C.muted}}>{v}</Txt></Pressable>)}</View>;}
export function ErrorText({error}:{error:string}){return error?<Txt style={{color:'#ff9b94',fontSize:13,marginVertical:6}}>{error}</Txt>:null;}
export const styles=StyleSheet.create({
 txt:{color:C.ink,fontSize:14},muted:{color:C.muted},panel:{backgroundColor:C.panel,borderColor:C.line,borderWidth:1,borderRadius:16,padding:15,gap:12},
 page:{padding:16,gap:15,paddingBottom:22},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
 title:{fontSize:29,fontWeight:'700',letterSpacing:-.7},heading:{fontSize:16,fontWeight:'600'},action:{minHeight:48,borderRadius:13,backgroundColor:C.red,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,padding:12},
 secondary:{backgroundColor:C.panel,borderColor:C.line,borderWidth:1},segments:{flexDirection:'row',borderRadius:13,padding:4,gap:4,borderColor:C.line,borderWidth:1},segment:{flex:1,minHeight:41,borderRadius:10,alignItems:'center',justifyContent:'center'},selected:{backgroundColor:C.soft},
 field:{backgroundColor:C.bg,color:C.ink,borderColor:C.line,borderWidth:1,borderRadius:12,padding:12,minHeight:48,fontSize:16},label:{fontSize:12,color:C.muted}
});
