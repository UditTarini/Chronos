import type { SQLiteDatabase } from 'expo-sqlite';
import { DEFAULT_CATEGORIES, type Category } from './domain.ts';

type CategoryDB = Pick<SQLiteDatabase,'getFirstAsync'|'getAllAsync'|'runAsync'|'execAsync'>;

// Called within the initialization transaction. Seed only once so deleted
// default categories do not come back on the next launch.
export async function initializeCategories(db:CategoryDB) {
  const version=await db.getFirstAsync<{user_version:number}>('PRAGMA user_version');
  if ((version?.user_version ?? 0)>=1) return;
  for (const c of DEFAULT_CATEGORIES) {
    await db.runAsync('INSERT OR IGNORE INTO categories(id,name,color) VALUES(?,?,?)',c.id,c.name,c.color);
  }
  await db.execAsync('PRAGMA user_version = 1');
}

// The caller owns an exclusive transaction. Preserve logged activities and
// discard learned classifications pointing at the removed category.
export async function deleteCategoryInTransaction(db:CategoryDB,id:string,replacementId:string|null) {
  const categories=await db.getAllAsync<Category>('SELECT * FROM categories');
  if (!categories.some(c=>c.id===id)) throw new Error('This category no longer exists.');
  if (categories.length<=1) throw new Error('Keep at least one category.');
  const count=await db.getFirstAsync<{count:number}>('SELECT COUNT(*) AS count FROM activities WHERE categoryId=?',id);
  if (replacementId!==null) {
    if (replacementId===id || !categories.some(c=>c.id===replacementId)) throw new Error('Select another category.');
    await db.runAsync('UPDATE activities SET categoryId=? WHERE categoryId=?',replacementId,id);
  } else if ((count?.count??0)>0) {
    throw new Error('Choose another category to preserve your logged activities.');
  }
  await db.runAsync('DELETE FROM preferences WHERE categoryId=?',id);
  await db.runAsync('DELETE FROM categories WHERE id=?',id);
}
