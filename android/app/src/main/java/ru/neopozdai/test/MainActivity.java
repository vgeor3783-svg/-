package ru.neopozdai.test;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.webkit.*;
public class MainActivity extends Activity {
 private String permission(){return ((android.app.NotificationManager)getSystemService(NOTIFICATION_SERVICE)).areNotificationsEnabled()?"granted":(android.os.Build.VERSION.SDK_INT>=33&&!getPreferences(0).getBoolean("asked",false)?"default":"denied");}
 private void reportGraphicsHint(){android.app.ActivityManager am=(android.app.ActivityManager)getSystemService(ACTIVITY_SERVICE);if(am==null||web==null)return;android.app.ActivityManager.MemoryInfo info=new android.app.ActivityManager.MemoryInfo();am.getMemoryInfo(info);double gib=info.totalMem/1073741824.0;web.evaluateJavascript("window.NP&&NP.quality&&NP.quality.setDeviceHint("+gib+","+am.isLowRamDevice()+")",null);}
 private void reportPermission(){web.evaluateJavascript("window.NPAndroidPermission&&window.NPAndroidPermission("+org.json.JSONObject.quote(permission())+")",null);}
 @Override public void onRequestPermissionsResult(int req,String[] p,int[] g){super.onRequestPermissionsResult(req,p,g);if(req==124)reportPermission();}
 @Override protected void onResume(){super.onResume();if(web!=null){reportPermission();if("file:///android_asset/neopozdai.html".equals(web.getUrl()))web.evaluateJavascript("if(window.NP&&NP.widget){var previous=NP.state.date;NP.rollover();if(previous!==NP.state.date&&NP.hooks.render)NP.hooks.render();NP.widget.publish(true)}",null);}}
 private WebView web; private ValueCallback<Uri[]> pending; private CloudBridge cloud; private WidgetBridge widget; private boolean pageReady; private String widgetAction; private org.json.JSONObject widgetData;
 @Override public void onCreate(Bundle state) {
  super.onCreate(state);
  receiveWidgetIntent(getIntent());
  WebView.setWebContentsDebuggingEnabled(false);
  web=new WebView(this); setContentView(web);
  WebSettings s=web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false); s.setAllowContentAccess(true);
  s.setMediaPlaybackRequiresUserGesture(true); s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);s.setBlockNetworkLoads(true);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  cloud=new CloudBridge(this,web);web.addJavascriptInterface(cloud,"NPCloud");
  widget=new WidgetBridge(this);web.addJavascriptInterface(widget,"NPWidget");
  web.setWebViewClient(new WebViewClient(){
   @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){pageReady=false;cloud.setTrustedPage(false);widget.setTrusted(false);super.onPageStarted(v,url,icon);}
   @Override public void onPageFinished(WebView v,String url){super.onPageFinished(v,url);cloud.setTrustedPage("file:///android_asset/neopozdai.html".equals(url));widget.setTrusted("file:///android_asset/neopozdai.html".equals(url));if("file:///android_asset/neopozdai.html".equals(url)){v.evaluateJavascript("window.NPAndroidNative=true;window.NPAndroidPermission&&window.NPAndroidPermission("+org.json.JSONObject.quote(permission())+");window.NP&&NP.reminders&&NP.reminders.tick();window.NP&&NP.widget&&NP.widget.publish(true)",null);reportGraphicsHint();pageReady=true;dispatchWidgetAction();}}
   @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r){
    Uri u=r.getUrl();
    if("np-clean-models".equals(u.getScheme())){
     if(r.isForMainFrame()&&"file:///android_asset/neopozdai.html".equals(v.getUrl())&&r.hasGesture()){
      new android.app.AlertDialog.Builder(MainActivity.this).setTitle("Удалить старые модели?").setMessage("Удаляются только файлы Qwen и Gemma из памяти НеОпоздай. Задачи и профиль сохраняются.").setNegativeButton("Отмена",null).setPositiveButton("Удалить",(dialog,which)->{
       boolean ok=true;for(String name:new String[]{"gemma-4-E2B-it.litertlm","gemma-import.partial","gemma-download.partial","qwen3-0.6b-q4km.gguf","qwen3.partial"}){java.io.File f=new java.io.File(getFilesDir(),name);if(f.exists()&&!f.delete())ok=false;}
       android.widget.Toast.makeText(MainActivity.this,ok?"Старые модели удалены":"Не все файлы удалось удалить",android.widget.Toast.LENGTH_LONG).show();
      }).show();
     }return true;
    }
    if("np-reminder".equals(u.getScheme())){
     if(!r.isForMainFrame()||!"file:///android_asset/neopozdai.html".equals(v.getUrl()))return true;
     String action=u.getHost();
     if("permission".equals(action)){reportPermission();}
     else if("request".equals(action)){if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED){getPreferences(0).edit().putBoolean("asked",true).apply();requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},124);}else reportPermission();}
     else if("schedule".equals(action)){String data=u.getQueryParameter("data");if(data!=null&&data.length()<150000)ReminderReceiver.replace(MainActivity.this,data);}
     else if("alarm".equals(action)&&r.hasGesture()){
      try{
       int hour=Integer.parseInt(u.getQueryParameter("hour")),minute=Integer.parseInt(u.getQueryParameter("minute"));
       if(hour<0||hour>23||minute<0||minute>59)return true;
       java.util.ArrayList<Integer> days=new java.util.ArrayList<>();
       String raw=u.getQueryParameter("days");
       if(raw!=null&&!raw.isEmpty())for(String d:raw.split(",")){int day=Integer.parseInt(d);if(day<1||day>7)return true;if(!days.contains(day))days.add(day);}
       Intent alarm=new Intent(android.provider.AlarmClock.ACTION_SET_ALARM);
       alarm.putExtra(android.provider.AlarmClock.EXTRA_HOUR,hour).putExtra(android.provider.AlarmClock.EXTRA_MINUTES,minute).putExtra(android.provider.AlarmClock.EXTRA_MESSAGE,"НеОпоздай").putExtra(android.provider.AlarmClock.EXTRA_SKIP_UI,false);
       if(!days.isEmpty())alarm.putIntegerArrayListExtra(android.provider.AlarmClock.EXTRA_DAYS,days);
       startActivity(alarm);
      }catch(Exception e){android.widget.Toast.makeText(MainActivity.this,"Не удалось открыть системный будильник",android.widget.Toast.LENGTH_LONG).show();}
     }
     else if("test".equals(action)){ReminderReceiver.show(MainActivity.this,999999,"НеОпоздай","Уведомления работают");}
     return true;
    } if ("file:///android_asset/neopozdai.html".equals(u.toString())) return false;
    // No external browsing or cloud endpoints in the offline build.
    return true;
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p){
    if(pending!=null)pending.onReceiveValue(null); pending=cb;
    try{startActivityForResult(p.createIntent(),123);return true;}catch(Exception e){pending.onReceiveValue(null);pending=null;return true;}
   }
  });
  web.loadUrl("file:///android_asset/neopozdai.html");
 }
 private void receiveWidgetIntent(Intent intent){
  if(intent==null)return;
  String action=intent.getAction();
  if("ru.neopozdai.widget.ASK".equals(action)){widgetAction="ai";widgetData=null;}
  else if("ru.neopozdai.widget.FINISH".equals(action)){
   org.json.JSONObject data=DayWidget.consumeCompletion(this,intent.getStringExtra("capability"),intent.getStringExtra("ref"),intent.getIntExtra("start",-1),intent.getIntExtra("end",-1));
   if(data!=null){widgetAction="finish";widgetData=data;}
  }
  if("ru.neopozdai.widget.ASK".equals(action)||"ru.neopozdai.widget.FINISH".equals(action)){setIntent(new Intent(this,MainActivity.class));}
 }
 private void dispatchWidgetAction(){
  if(!pageReady||web==null||widgetAction==null||!"file:///android_asset/neopozdai.html".equals(web.getUrl()))return;
  String action=widgetAction;org.json.JSONObject data=widgetData;widgetAction=null;widgetData=null;
  web.evaluateJavascript("window.NP&&NP.hooks&&NP.hooks.widgetOpen&&NP.hooks.widgetOpen("+org.json.JSONObject.quote(action)+","+(data==null?"null":"JSON.parse("+org.json.JSONObject.quote(data.toString())+")")+")",null);
 }
 @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);receiveWidgetIntent(intent);dispatchWidgetAction();}
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request==123&&pending!=null){pending.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));pending=null;}
 }
 @Override protected void onDestroy(){if(cloud!=null)cloud.close();if(widget!=null)widget.setTrusted(false);if(web!=null){web.removeJavascriptInterface("NPWidget");web.removeJavascriptInterface("NPCloud");web.destroy();web=null;}super.onDestroy();}
 @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
}
