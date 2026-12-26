// Prefer installed English packs, including Indian English. An empty/failed
// support query is not definitive; allow the recognizer to report its error.
const english=(locales:string[])=>locales.filter(x=>/^en(?:[-_]|$)/i.test(x));
const preferred=(locales:string[])=>locales.find(x=>/^en[-_]IN$/i.test(x))??locales.find(x=>/^en[-_]US$/i.test(x))??locales[0];
export function selectEnglishLocale(installedLocales:string[],locales:string[]){
 const installed=preferred(english(installedLocales));
 if(installed)return{locale:installed,needsDownload:false};
 const available=preferred(english(locales));
 return {locale:available??'en-US',needsDownload:locales.length>0};
}
export function isLanguageError(code:string,message:string){
 return code==='language-not-supported'||/language.*(?:not.*download|unavailable)/i.test(message);
}
