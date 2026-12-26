const fs=require('fs');
const path=require('path');
const {withAndroidManifest,withDangerousMod,AndroidConfig}=require('expo/config-plugins');
module.exports=function withChronosWidget(config){
 const pkg=config.android.package;
 config=withAndroidManifest(config, cfg=>{
  const app=AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
  app.$['android:allowBackup']='false';
  app.receiver=app.receiver||[];
  app.receiver=app.receiver.filter(r=>r.$['android:name']!=='.ChronosWidgetProvider');
  app.receiver.push({$: {'android:name':'.ChronosWidgetProvider','android:exported':'false','android:label':'Chronos Quick Log'},'intent-filter':[{'action':[{$:{'android:name':'android.appwidget.action.APPWIDGET_UPDATE'}}]}],'meta-data':[{$:{'android:name':'android.appwidget.provider','android:resource':'@xml/chronos_widget_info'}}]});
  return cfg;
 });
 return withDangerousMod(config,['android',async cfg=>{
   const main=path.join(cfg.modRequest.platformProjectRoot,'app','src','main');
   const dest=path.join(main,'java',...pkg.split('.'));
   fs.mkdirSync(dest,{recursive:true});
   const kotlin=fs.readFileSync(path.join(__dirname,'widget','ChronosWidgetProvider.kt'),'utf8').replace('__PACKAGE__',pkg);
   fs.writeFileSync(path.join(dest,'ChronosWidgetProvider.kt'),kotlin);
   fs.cpSync(path.join(__dirname,'widget','res'),path.join(main,'res'),{recursive:true});
   return cfg;
 }]);
};
