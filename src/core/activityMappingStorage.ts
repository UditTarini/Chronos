import type { SQLiteDatabase } from 'expo-sqlite';
import type { Category } from './domain.ts';
import { validateMapping,type MappingDraft } from './activityMapper.ts';
type MappingDB=Pick<SQLiteDatabase,'getFirstAsync'|'getAllAsync'|'runAsync'|'execAsync'>;
export async function initializeActivityMappings(db:MappingDB){
 await db.execAsync('CREATE TABLE IF NOT EXISTS activity_mappings(key TEXT PRIMARY KEY,activity TEXT NOT NULL,categoryId TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,subcategory TEXT NOT NULL)');
}
/** Caller owns exclusive transaction, including duplicate and category checks. */
export async function writeActivityMapping(db:MappingDB,draft:MappingDraft,oldKey?:string){
 const categories=await db.getAllAsync<Category>('SELECT * FROM categories');
 const row=validateMapping(draft,categories);
 if(oldKey&&!await db.getFirstAsync('SELECT key FROM activity_mappings WHERE key=?',oldKey))throw new Error('This mapping no longer exists.');
 if(row.key!==oldKey&&await db.getFirstAsync('SELECT key FROM activity_mappings WHERE key=?',row.key))throw new Error('This activity already has a mapping. Edit that mapping instead.');
 if(oldKey)await db.runAsync('UPDATE activity_mappings SET key=?,activity=?,categoryId=?,subcategory=? WHERE key=?',row.key,row.activity,row.categoryId,row.subcategory,oldKey);
 else await db.runAsync('INSERT INTO activity_mappings(key,activity,categoryId,subcategory) VALUES(?,?,?,?)',row.key,row.activity,row.categoryId,row.subcategory);
}
export async function removeActivityMapping(db:MappingDB,key:string){await db.runAsync('DELETE FROM activity_mappings WHERE key=?',key);}
