import * as SQLite from 'expo-sqlite';
import { retentionCutoff, dateKey, validateDraft, type Activity, type Category, type Draft } from './domain';
import { validateHabit,type Habit,type HabitDraft } from './habits';
import { decodeTimer,type PomodoroState } from './pomodoro';
import { subcategoryFor } from './subcategories';
import { resolveSmallOverlap } from './entryUX';
import { normalize } from './classifier';
import { initializeCategories, deleteCategoryInTransaction } from './categoryStorage';
let connection: Promise<SQLite.SQLiteDatabase> | undefined;
async function initialize() {
  const db=await SQLite.openDatabaseAsync('chronos.db');
  await db.execAsync(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;
  CREATE TABLE IF NOT EXISTS categories(id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE COLLATE NOCASE,color TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS activities(id TEXT PRIMARY KEY,title TEXT NOT NULL,minutes INTEGER NOT NULL CHECK(minutes BETWEEN 1 AND 1440),categoryId TEXT NOT NULL REFERENCES categories(id),date TEXT NOT NULL,startMinute INTEGER CHECK(startMinute IS NULL OR (startMinute >= 0 AND startMinute+minutes <= 1440)),createdAt INTEGER NOT NULL,subcategory TEXT);
  CREATE INDEX IF NOT EXISTS activity_day ON activities(date,createdAt);
  CREATE TABLE IF NOT EXISTS preferences(phrase TEXT PRIMARY KEY,categoryId TEXT NOT NULL REFERENCES categories(id),updatedAt TEXT NOT NULL);`);
  await db.withTransactionAsync(async()=>{
   const columns=await db.getAllAsync<{name:string}>('PRAGMA table_info(activities)');
   if(!columns.some(c=>c.name==='subcategory'))await db.execAsync('ALTER TABLE activities ADD COLUMN subcategory TEXT');
   const old=await db.getAllAsync<{id:string;title:string}>('SELECT id,title FROM activities WHERE subcategory IS NULL');
   for(const a of old)await db.runAsync('UPDATE activities SET subcategory=? WHERE id=?',subcategoryFor(a.title),a.id);
   await db.execAsync('CREATE TABLE IF NOT EXISTS app_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)');
   await db.execAsync("CREATE TABLE IF NOT EXISTS habits(id TEXT PRIMARY KEY,name TEXT NOT NULL,activity TEXT NOT NULL,rule TEXT NOT NULL,targetMinutes INTEGER NOT NULL,windowStart INTEGER NOT NULL,windowEnd INTEGER NOT NULL,createdDate TEXT NOT NULL)");
   await initializeCategories(db);
  });
  return db;
}
export const database=()=>connection??=(initialize().catch(e=>{connection=undefined;throw e;}));
export const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
export async function cleanup() {
 const db=await database(),cutoff=retentionCutoff();
 await db.runAsync('DELETE FROM activities WHERE date < ?',cutoff);
 await db.runAsync('DELETE FROM preferences WHERE updatedAt < ?',cutoff);
 await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE);');
}
export async function readAll() {
 const db=await database();
 const activities=await db.getAllAsync<Activity>('SELECT * FROM activities WHERE date >= ? ORDER BY date, createdAt, id',retentionCutoff());
 const categories=await db.getAllAsync<Category>('SELECT * FROM categories ORDER BY rowid');
 const prefs=await db.getAllAsync<{phrase:string;categoryId:string}>('SELECT phrase,categoryId FROM preferences WHERE updatedAt >= ?',retentionCutoff());
 const home=await db.getFirstAsync<{value:string}>("SELECT value FROM app_settings WHERE key='home_subcategories'");
 const habits=await db.getAllAsync<Habit>('SELECT * FROM habits ORDER BY createdDate,rowid');
 return {activities,categories,habits,showHomeSubcategories:home?.value==='1',preferences:Object.fromEntries(prefs.map(p=>[p.phrase,p.categoryId])) as Record<string,string>};
}
export async function saveDrafts(drafts: Draft[], learned: Draft[]=[]){
 const db=await database();
 const adjusted:Activity[]=[];
 await db.withExclusiveTransactionAsync(async txn=>{
  const existing=await txn.getAllAsync<Activity>('SELECT * FROM activities');
  const cats=await txn.getAllAsync<Category>('SELECT * FROM categories');
  const records:Activity[]=[];
  for(const d of drafts){if(!d.categoryId||!cats.some(c=>c.id===d.categoryId))throw new Error('Select a valid category.');const resolved=resolveSmallOverlap(d,[...existing,...records]);validateDraft(resolved,[...existing,...records]);const record={...resolved,categoryId:d.categoryId,id:uid(),createdAt:Date.now()+records.length};records.push(record);if(resolved!==d)adjusted.push(record);}
  for(const a of records)await txn.runAsync('INSERT INTO activities(id,title,minutes,categoryId,date,startMinute,createdAt,subcategory) VALUES(?,?,?,?,?,?,?,?)',a.id,a.title.trim(),a.minutes,a.categoryId,a.date,a.startMinute,a.createdAt,subcategoryFor(a.title,a.subcategory));
  for(const d of learned)if(d.categoryId)await txn.runAsync('INSERT OR REPLACE INTO preferences VALUES(?,?,?)',normalize(d.title),d.categoryId,dateKey());
 });
 return adjusted;
}
export async function updateActivity(id:string,d:Draft){
 const db=await database();
 await db.withExclusiveTransactionAsync(async txn=>{
  const existing=await txn.getAllAsync<Activity>('SELECT * FROM activities');
  const current=existing.find(a=>a.id===id);
  if(!current)throw new Error('This activity no longer exists.');
  if(!d.categoryId||!await txn.getFirstAsync('SELECT id FROM categories WHERE id=?',d.categoryId))throw new Error('Select a category.');
  validateDraft(d,existing,id);
  await txn.runAsync('UPDATE activities SET title=?,minutes=?,categoryId=?,date=?,startMinute=?,subcategory=? WHERE id=?',d.title.trim(),d.minutes,d.categoryId,d.date,d.startMinute,subcategoryFor(d.title,d.subcategory),id);
  if(current.categoryId!==d.categoryId)await txn.runAsync('INSERT OR REPLACE INTO preferences VALUES(?,?,?)',normalize(d.title),d.categoryId,dateKey());
 });
}
export async function removeActivity(id:string){const db=await database();await db.runAsync('DELETE FROM activities WHERE id=?',id);}
export async function addCategory(name:string,color:string){const db=await database();if(!name.trim())throw new Error('Enter a category name.');await db.runAsync('INSERT INTO categories VALUES(?,?,?)',uid(),name.trim(),color);}
export async function renameCategory(id:string,name:string){const db=await database();if(!name.trim())throw new Error('Enter a category name.');await db.runAsync('UPDATE categories SET name=? WHERE id=?',name.trim(),id);}

export async function removeCategory(id:string,replacementId:string|null){
 const db=await database();
 await db.withExclusiveTransactionAsync(async txn=>{await deleteCategoryInTransaction(txn,id,replacementId);});
}

export async function setHomeSubcategories(value:boolean){const db=await database();await db.runAsync("INSERT OR REPLACE INTO app_settings(key,value) VALUES('home_subcategories',?)",value?'1':'0');}

export async function saveHabit(draft:HabitDraft,id?:string){
 const h=validateHabit(draft),db=await database();
 if(id)await db.runAsync('UPDATE habits SET name=?,activity=?,rule=?,targetMinutes=?,windowStart=?,windowEnd=? WHERE id=?',h.name,h.activity,h.rule,h.targetMinutes,h.windowStart,h.windowEnd,id);
 else await db.runAsync('INSERT INTO habits(id,name,activity,rule,targetMinutes,windowStart,windowEnd,createdDate) VALUES(?,?,?,?,?,?,?,?)',uid(),h.name,h.activity,h.rule,h.targetMinutes,h.windowStart,h.windowEnd,dateKey());
}
export async function deleteHabit(id:string){const db=await database();await db.runAsync('DELETE FROM habits WHERE id=?',id);}
export async function readPomodoro(){const db=await database();const row=await db.getFirstAsync<{value:string}>("SELECT value FROM app_settings WHERE key='pomodoro'");return decodeTimer(row?.value);}
export async function savePomodoro(s:PomodoroState){const db=await database();await db.runAsync("INSERT OR REPLACE INTO app_settings(key,value) VALUES('pomodoro',?)",JSON.stringify(s));}
