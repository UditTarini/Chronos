import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { initializeCategories,deleteCategoryInTransaction } from '../src/core/categoryStorage.ts';
import { selectEnglishLocale,isLanguageError } from '../src/core/speech.ts';

type DB=Parameters<typeof initializeCategories>[0];
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec('PRAGMA foreign_keys=ON; CREATE TABLE categories(id TEXT PRIMARY KEY,name TEXT UNIQUE,color TEXT); CREATE TABLE activities(id TEXT PRIMARY KEY, categoryId TEXT REFERENCES categories(id), minutes INTEGER); CREATE TABLE preferences(phrase TEXT PRIMARY KEY,categoryId TEXT REFERENCES categories(id))');
 const adapter={
  getFirstAsync:async(sql:string,...args:string[])=>db.prepare(sql).get(...args)??null,
  getAllAsync:async(sql:string,...args:string[])=>db.prepare(sql).all(...args),
  runAsync:async(sql:string,...args:string[])=>db.prepare(sql).run(...args),
  execAsync:async(sql:string)=>db.exec(sql),
 } as unknown as DB;
 return {db,adapter};
}
test('deleting an assigned category preserves activity duration and removes old preferences; default stays deleted after reopen',async()=>{
 const {db,adapter}=fixture();
 try{
  await initializeCategories(adapter);
  db.exec("INSERT INTO activities VALUES ('a','productive',60); INSERT INTO preferences VALUES ('coding','productive')");
  await assert.rejects(deleteCategoryInTransaction(adapter,'productive',null),/preserve/);
  db.exec('BEGIN');
  await deleteCategoryInTransaction(adapter,'productive','personal');
  db.exec('COMMIT');
  await initializeCategories(adapter);
  assert.equal(db.prepare("SELECT categoryId FROM activities WHERE id='a'").get()?.categoryId,'personal');
  assert.equal(db.prepare("SELECT minutes FROM activities WHERE id='a'").get()?.minutes,60);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM preferences").get()?.n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM categories WHERE id='productive'").get()?.n,0);
 }finally{db.close();}
});
test('deletion cannot remove last category or choose invalid replacement',async()=>{
 const {db,adapter}=fixture();
 try{
  await initializeCategories(adapter);
  await assert.rejects(deleteCategoryInTransaction(adapter,'productive','made-up'),/another category/);
  await deleteCategoryInTransaction(adapter,'timepass',null);
  await deleteCategoryInTransaction(adapter,'personal',null);
  await assert.rejects(deleteCategoryInTransaction(adapter,'productive',null),/at least one/);
 }finally{db.close();}
});
test('initialization preserves renamed categories and existing activity records',async()=>{
 const {db,adapter}=fixture();
 try{
  db.exec("INSERT INTO categories VALUES ('productive','Work','#ff0000'); INSERT INTO activities VALUES ('a','productive',30)");
  await initializeCategories(adapter);
  assert.equal(db.prepare("SELECT name FROM categories WHERE id='productive'").get()?.name,'Work');
  assert.equal(db.prepare("SELECT minutes FROM activities WHERE id='a'").get()?.minutes,30);
 }finally{db.close();}
});
test('voice uses an installed regional English model instead of requesting a missing US model',()=>{
 assert.deepEqual(selectEnglishLocale(['en-IN','hi-IN'],['en-US']),{locale:'en-IN',needsDownload:false});
 assert.deepEqual(selectEnglishLocale(['en-GB'],['en-IN']),{locale:'en-GB',needsDownload:false});
 assert.deepEqual(selectEnglishLocale(['hi-IN'],['en-US','en-IN']),{locale:'en-IN',needsDownload:true});
 assert.deepEqual(selectEnglishLocale([],[]),{locale:'en-US',needsDownload:false});
 assert.equal(isLanguageError('language-not-supported','Requested language is supported, but not yet downloaded.'),true);
 assert.equal(isLanguageError('no-speech','No speech detected'),false);
});
