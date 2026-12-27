import * as SecureStore from 'expo-secure-store';
const KEY='chronos.groq.apiKey';
export async function getGroqKey():Promise<string|null>{
 if(!await SecureStore.isAvailableAsync())return null;
 return SecureStore.getItemAsync(KEY);
}
export async function saveGroqKey(value:string){
 const key=value.trim();
 if(!key||key.length>512||/\s/.test(key))throw new Error('Enter a valid Groq API key.');
 if(!await SecureStore.isAvailableAsync())throw new Error('Secure storage is unavailable on this device.');
 await SecureStore.setItemAsync(KEY,key);
}
export async function removeGroqKey(){await SecureStore.deleteItemAsync(KEY);}
