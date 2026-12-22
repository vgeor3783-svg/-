package ru.neopozdai.test;
import android.app.Activity;
import android.webkit.JavascriptInterface;

/** Write-only local summary; no access to the planner database, credentials or other files. */
final class WidgetBridge {
 private final Activity activity;
 private volatile boolean trusted=false;
 WidgetBridge(Activity activity){this.activity=activity;}
 void setTrusted(boolean value){trusted=value;}
 @JavascriptInterface public void publish(String raw){
  if(!trusted||raw==null||raw.length()>100000)return;
  activity.runOnUiThread(()->{
   if(trusted&&!activity.isFinishing()&&!activity.isDestroyed())DayWidget.saveSnapshot(activity,raw);
  });
 }
}
