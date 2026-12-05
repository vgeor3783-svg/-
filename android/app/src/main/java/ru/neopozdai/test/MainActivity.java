package ru.neopozdai.test;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.webkit.*;
public class MainActivity extends Activity {
 private String permission(){return ((android.app.NotificationManager)getSystemService(NOTIFICATION_SERVICE)).areNotificationsEnabled()?"granted":(android.os.Build.VERSION.SDK_INT>=33&&!getPreferences(0).getBoolean("asked",false)?"default":"denied");}
 private void reportPermission(){web.evaluateJavascript("window.NPAndroidPermission&&window.NPAndroidPermission("+org.json.JSONObject.quote(permission())+")",null);}
 @Override public void onRequestPermissionsResult(int req,String[] p,int[] g){super.onRequestPermissionsResult(req,p,g);if(req==124)reportPermission();}
 @Override protected void onResume(){super.onResume();if(web!=null)reportPermission();}
 private void reportGemmaStatus(String phase,String message){runOnUiThread(()->{if(web!=null&&"file:///android_asset/neopozdai.html".equals(web.getUrl()))web.evaluateJavascript("window.NPGemmaStatus&&window.NPGemmaStatus("+org.json.JSONObject.quote(phase)+","+org.json.JSONObject.quote(message)+")",null);});}
 private LocalGemma qwen;
 private WebView web; private ValueCallback<Uri[]> pending;
 @Override public void onCreate(Bundle state) {
  super.onCreate(state);
  qwen=new LocalGemma(this);
  web=new WebView(this); setContentView(web);
  WebSettings s=web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false); s.setAllowContentAccess(true);
  s.setMediaPlaybackRequiresUserGesture(true);
  web.setWebViewClient(new WebViewClient(){
   @Override public void onPageFinished(WebView v,String url){super.onPageFinished(v,url);if("file:///android_asset/neopozdai.html".equals(url)){v.evaluateJavascript("window.NPAndroidNative=true;window.NPAndroidQwenReady&&window.NPAndroidQwenReady("+qwen.installed()+");window.NPAndroidPermission&&window.NPAndroidPermission("+org.json.JSONObject.quote(permission())+");window.NP&&NP.reminders&&NP.reminders.tick()",null);}}
   @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r){
    Uri u=r.getUrl();
    if("np-qwen".equals(u.getScheme())){
     if(!r.isForMainFrame()||!"file:///android_asset/neopozdai.html".equals(v.getUrl()))return true;
     if("download".equals(u.getHost())&&r.hasGesture()){qwen.downloadModel((phase,message)->reportGemmaStatus(phase,message));return true;}
     if("import".equals(u.getHost())&&r.hasGesture()){Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT);pick.addCategory(Intent.CATEGORY_OPENABLE);pick.setType("*/*");startActivityForResult(pick,125);return true;}
     String id=u.getQueryParameter("id");if(id==null||!id.matches("[a-zA-Z0-9_-]{1,64}"))return true;
     if("cancel".equals(u.getHost()))qwen.cancel(id);
     else if("generate".equals(u.getHost()))qwen.generate(id,u.getQueryParameter("prompt"),"json".equals(u.getQueryParameter("format")),(key,answer,error)->runOnUiThread(()->{
      if(web!=null&&"file:///android_asset/neopozdai.html".equals(web.getUrl()))web.evaluateJavascript("window.NPGemmaChunk&&window.NPGemmaChunk("+org.json.JSONObject.quote(key)+","+org.json.JSONObject.quote(answer==null?"":answer)+")",null);
     }),(key,answer,error)->runOnUiThread(()->{
      if(web!=null&&"file:///android_asset/neopozdai.html".equals(web.getUrl()))web.evaluateJavascript("window.NPAndroidQwenReply&&window.NPAndroidQwenReply("+org.json.JSONObject.quote(key)+","+org.json.JSONObject.quote(answer==null?"":answer)+","+org.json.JSONObject.quote(error==null?"":error)+")",null);
     }));
     return true;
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
    } if ("file".equals(u.getScheme()) && u.toString().startsWith("file:///android_asset/")) return false;
    if ("https".equals(u.getScheme())) {try {startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}}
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
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request==125&&result==RESULT_OK&&data!=null&&data.getData()!=null){qwen.importModel(data.getData(),(phase,message)->runOnUiThread(()->{if(web!=null&&"file:///android_asset/neopozdai.html".equals(web.getUrl()))web.evaluateJavascript("window.NPGemmaStatus&&window.NPGemmaStatus("+org.json.JSONObject.quote(phase)+","+org.json.JSONObject.quote(message)+")",null);}));}
  if(request==123&&pending!=null){pending.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));pending=null;}
 }
 @Override protected void onDestroy(){if(qwen!=null)qwen.close();super.onDestroy();}
 @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
}
