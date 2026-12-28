import { Stack } from 'expo-router';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { StatusBar } from 'expo-status-bar';
import { StoreProvider } from '../core/store';
import { StartupSplash } from '../components/StartupSplash';
import { C } from '../components/ui';
export default function RootLayout(){return <KeyboardProvider><StoreProvider><StatusBar style="light"/><Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:C.bg}}}><Stack.Screen name="(main)"/><Stack.Screen name="log" options={{presentation:'modal'}}/><Stack.Screen name="edit" options={{presentation:'modal'}}/></Stack><StartupSplash/></StoreProvider></KeyboardProvider>;}
