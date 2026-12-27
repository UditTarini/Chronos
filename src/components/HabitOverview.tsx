import { Pressable,View } from 'react-native';
import { router } from 'expo-router';
import { useStore } from '../core/store';
import { habitStatus } from '../core/habits';
import { C,Icon,Panel,Txt,styles } from './ui';

export function HabitOverview(){
 const {habits,activities,date}=useStore();
 const active=habits.map(h=>({habit:h,status:habitStatus(h,activities,date)})).filter(x=>x.status.active);
 const done=active.filter(x=>x.status.done).length;
 return <Panel><Pressable accessibilityRole="button" accessibilityLabel="Open habits" style={styles.row} onPress={()=>router.navigate('/habits')}>
  <View style={{gap:4,flex:1}}><Txt style={styles.heading}>Daily habits</Txt><Txt muted>{active.length?done+' of '+active.length+' completed':'Create a habit to track automatically'}</Txt></View><Icon name="chevron-forward" color={C.red}/>
 </Pressable>
 {!!active.length&&<><View style={{height:6,borderRadius:4,backgroundColor:C.track,overflow:'hidden'}}><View style={{height:6,width:done/active.length*100+'%',backgroundColor:C.red,borderRadius:4}}/></View>
 {active.slice(0,3).map(({habit,status})=><View key={habit.id} style={styles.row}><Txt style={{flex:1}}>{habit.name}</Txt><Icon name={status.done?'checkmark-circle':'ellipse-outline'} color={status.done?'#75c6a4':C.muted}/></View>)}</>}
 </Panel>;
}
