package ru.neopozdai.test;
import android.app.*;
import android.content.*;
import android.os.Build;
import android.Manifest;
import android.content.pm.PackageManager;
import org.json.*;

public class ReminderReceiver extends BroadcastReceiver {
 static final String PREF="np_native_reminders", CHANNEL="study_reminders";
 static PendingIntent alarm(Context c,int id){
  return PendingIntent.getBroadcast(c,id,new Intent(c,ReminderReceiver.class).putExtra("id",id),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 static synchronized void replace(Context c,String json) {
  try {
   JSONArray next=new JSONArray(json); if(next.length()>300)return;
   SharedPreferences p=c.getSharedPreferences(PREF,0);
   JSONArray prev=new JSONArray(p.getString("schedule","[]"));
   AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
   for(int i=0;i<prev.length();i++)a.cancel(alarm(c,prev.getJSONObject(i).getInt("id")));
   JSONArray clean=new JSONArray();
   long now=System.currentTimeMillis();
   for(int i=0;i<next.length();i++){
    JSONObject x=next.getJSONObject(i);long at=x.getLong("at");
    if(at<=now||at>now+8L*86400000)continue;
    int id=x.getInt("id");if(id<=0)continue;
    JSONObject y=new JSONObject();y.put("id",id);y.put("at",at);
    String title=x.optString("title","НеОпоздай"),body=x.optString("body","");
    y.put("title",title.substring(0,Math.min(title.length(),120)));y.put("body",body.substring(0,Math.min(body.length(),250)));
    clean.put(y);
   }
   p.edit().putString("schedule",clean.toString()).apply();
   for(int i=0;i<clean.length();i++){JSONObject x=clean.getJSONObject(i);a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,x.getLong("at"),alarm(c,x.getInt("id")));}
  }catch(Exception ignored){}
 }
 static void show(Context c,int id,String title,String body){
  NotificationManager n=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
  if(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
  if(!n.areNotificationsEnabled())return;
  if(Build.VERSION.SDK_INT>=26){NotificationChannel channel=new NotificationChannel(CHANNEL,"Учебные напоминания",NotificationManager.IMPORTANCE_DEFAULT);channel.enableVibration(true);n.createNotificationChannel(channel);}
  PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CHANNEL):new Notification.Builder(c).setDefaults(Notification.DEFAULT_ALL);
  n.notify(id,b.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(body).setStyle(new Notification.BigTextStyle().bigText(body)).setContentIntent(open).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).build());
 }
 @Override public void onReceive(Context c,Intent intent){
  SharedPreferences p=c.getSharedPreferences(PREF,0);
  if(Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())||Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction())){replace(c,p.getString("schedule","[]"));return;}
  int id=intent.getIntExtra("id",-1);
  try{JSONArray a=new JSONArray(p.getString("schedule","[]"));JSONArray rest=new JSONArray();
   for(int i=0;i<a.length();i++){JSONObject x=a.getJSONObject(i);if(x.getInt("id")==id){long delta=System.currentTimeMillis()-x.getLong("at");if(delta>=-1000&&delta<3600000)show(c,id,x.getString("title"),x.getString("body"));else if(delta< -1000)rest.put(x);}else rest.put(x);}
   p.edit().putString("schedule",rest.toString()).apply();
  }catch(Exception ignored){}
 }
}