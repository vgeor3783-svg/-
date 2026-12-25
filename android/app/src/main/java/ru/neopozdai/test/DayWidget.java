package ru.neopozdai.test;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.Bundle;
import android.widget.RemoteViews;
import java.lang.ref.WeakReference;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public final class DayWidget extends AppWidgetProvider {
 private static final String STORE="np_day_widget_v1", KEY="snapshot", CAP="finish_cap";
 static void saveSnapshot(Context context,String raw){
  try{
   JSONObject src=new JSONObject(raw);
   String date=LocalDate.parse(src.getString("date")).toString();
   if(!date.equals(LocalDate.now().toString()))return;
   int total=src.getInt("total"),done=src.getInt("done"),hue=src.getInt("hue");
   if(total<0||total>100000||done<0||done>total||hue<0||hue>359)return;
   boolean hidden=src.getBoolean("hidden");
   JSONArray in=src.getJSONArray("tasks"),out=new JSONArray();
   if(in.length()>500||in.length()>total-done)return;
   for(int i=0;i<in.length();i++){
    JSONObject t=in.getJSONObject(i);
    int st=t.getInt("start"),en=t.getInt("end"),progress=t.getInt("progress");
    if(st<0||en>2880||en<=st||progress<0||progress>100)return;
    String title=hidden?"Задача":t.getString("title");
    if(title.length()>60)return;
    String ref=t.optString("ref","");
    if(ref.length()>40)return;
    out.put(new JSONObject().put("ref",ref).put("title",title).put("start",st).put("end",en).put("progress",progress)
      .put("started",t.getBoolean("started")).put("paused",t.getBoolean("paused")));
   }
   String clean=new JSONObject().put("date",date).put("total",total).put("done",done).put("hue",hue).put("hidden",hidden).put("tasks",out).toString();
   android.content.SharedPreferences prefs=context.getSharedPreferences(STORE,Context.MODE_PRIVATE);
   if(!clean.equals(prefs.getString(KEY,""))||!prefs.contains(CAP))prefs.edit().putString(KEY,clean).putString(CAP,java.util.UUID.randomUUID().toString()).apply();
   updateAll(context);
  }catch(Exception ignored){}
 }
 static JSONObject snapshot(Context context){
  try{return new JSONObject(context.getSharedPreferences(STORE,Context.MODE_PRIVATE).getString(KEY,"{}"));}catch(Exception e){return new JSONObject();}
 }
 static void updateAll(Context c){
  AppWidgetManager manager=AppWidgetManager.getInstance(c);
  int[] ids=manager.getAppWidgetIds(new ComponentName(c,DayWidget.class));
  if(ids.length>0)manager.updateAppWidget(ids,views(c));
  RingWidget.updateAll(c);
 }
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){if(ids.length>0)m.updateAppWidget(ids,views(c));}
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){m.updateAppWidget(id,views(c));}
 @Override public void onReceive(Context c,Intent i){
  super.onReceive(c,i);
  String action=i.getAction();
  if(Intent.ACTION_DATE_CHANGED.equals(action)||Intent.ACTION_TIME_CHANGED.equals(action)||Intent.ACTION_TIMEZONE_CHANGED.equals(action))updateAll(c);
 }
 private static String time(int min){return String.format(Locale.ROOT,"%02d:%02d%s",(min/60)%24,min%60,min>=1440?" +1д":"");}
 private static JSONObject choose(JSONArray tasks,int now){
  if(tasks==null)return null;
  JSONObject best=null;int rank=Integer.MAX_VALUE,start=Integer.MAX_VALUE;
  for(int i=0;i<tasks.length();i++){
   JSONObject t=tasks.optJSONObject(i);if(t==null)continue;
   int st=t.optInt("start"),en=t.optInt("end");
   int r=t.optBoolean("started")&&!t.optBoolean("paused")?0:st<=now&&now<en?1:st>now?2:t.optBoolean("paused")?3:4;
   if(r<rank||(r==rank&&st<start)){best=t;rank=r;start=st;}
  }return best;
 }
 // Single weak cache: both widget sizes use identical pixels; no extra strong bitmap lifetime.
 private static WeakReference<Bitmap> cachedRing = new WeakReference<>(null);
 private static int cachedDone,cachedTotal,cachedColor;
 private static boolean cachedValid;
 static synchronized Bitmap ring(int done,int total,int color,boolean valid){
  Bitmap previous=cachedRing.get();
  if(previous!=null&&!previous.isRecycled()&&cachedDone==done&&cachedTotal==total&&cachedColor==color&&cachedValid==valid)return previous;
  Bitmap b=Bitmap.createBitmap(240,240,Bitmap.Config.ARGB_8888);
  Canvas c=new Canvas(b);Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);RectF arc=new RectF(20,20,220,220);
  p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(15);p.setStrokeCap(Paint.Cap.ROUND);p.setColor(0xff3a4d6d);c.drawOval(arc,p);
  if(valid&&total>0&&done>0){p.setColor(color);c.drawArc(arc,-90,360f*done/total,false,p);}
  p.setStyle(Paint.Style.FILL);p.setTextAlign(Paint.Align.CENTER);p.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));p.setColor(Color.WHITE);
  String count=valid?done+"/"+total:"—";p.setTextSize(count.length()>6?37:count.length()>4?47:58);c.drawText(count,120,128,p);
  p.setColor(0xffc7d7f0);p.setTypeface(Typeface.create("sans-serif",Typeface.NORMAL));p.setTextSize(20);c.drawText("выполнено",120,158,p);
  cachedDone=done;cachedTotal=total;cachedColor=color;cachedValid=valid;cachedRing=new WeakReference<>(b);
  return b;
 }
 static boolean valid(JSONObject s){return LocalDate.now().toString().equals(s.optString("date"));}
 static int color(JSONObject s){return Color.HSVToColor(new float[]{s.optInt("hue",215),.52f,1f});}
 static PendingIntent open(Context c){return PendingIntent.getActivity(c,431,new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 static PendingIntent ask(Context c){return PendingIntent.getActivity(c,432,new Intent(c,MainActivity.class).setAction("ru.neopozdai.widget.ASK").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 static JSONObject current(JSONObject s){
  if(!valid(s))return null;
  LocalTime clock=LocalTime.now();int now=clock.getHour()*60+clock.getMinute();
  JSONObject chosen=choose(s.optJSONArray("tasks"),now);
  return chosen!=null&&chosen.optInt("start")<=now&&!chosen.optString("ref").isEmpty()?chosen:null;
 }
 static JSONObject ringTask(JSONObject s){
  JSONObject t=current(s);if(t==null)return null;
  LocalTime clock=LocalTime.now();int now=clock.getHour()*60+clock.getMinute();
  return (t.optBoolean("started")||(t.optInt("start")<=now&&now<t.optInt("end")))?t:null;
 }
 static PendingIntent finish(Context c,JSONObject task){
  String cap=c.getSharedPreferences(STORE,Context.MODE_PRIVATE).getString(CAP,"");
  if(cap.isEmpty()||task==null||task.optString("ref").isEmpty())return open(c);
  Intent i=new Intent(c,MainActivity.class).setAction("ru.neopozdai.widget.FINISH").setData(android.net.Uri.parse("np-widget://finish/"+cap)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  i.putExtra("capability",cap).putExtra("ref",task.optString("ref")).putExtra("start",task.optInt("start")).putExtra("end",task.optInt("end"));
  return PendingIntent.getActivity(c,433,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 static synchronized JSONObject consumeCompletion(Context c,String cap,String ref,int start,int end){
  android.content.SharedPreferences prefs=c.getSharedPreferences(STORE,Context.MODE_PRIVATE);
  if(cap==null||cap.length()!=36||!cap.equals(prefs.getString(CAP,""))||ref==null||ref.isEmpty())return null;
  JSONObject s=snapshot(c);JSONObject chosen=current(s);
  if(chosen==null||!ref.equals(chosen.optString("ref"))||start!=chosen.optInt("start")||end!=chosen.optInt("end"))return null;
  try{
   JSONObject result=new JSONObject().put("date",s.getString("date")).put("ref",ref).put("start",start).put("end",end);
   prefs.edit().putString(CAP,java.util.UUID.randomUUID().toString()).apply();return result;
  }catch(Exception e){return null;}
 }
 private static RemoteViews views(Context c){
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.widget_day);
  JSONObject s=snapshot(c);boolean valid=valid(s);
  int total=valid?s.optInt("total"):0,done=valid?s.optInt("done"):0;
  int color=color(s);
  v.setImageViewBitmap(R.id.widget_ring,ring(done,total,color,valid));
  v.setContentDescription(R.id.widget_ring,valid?"Выполнено "+done+" из "+total:"План не обновлён");
  v.setTextViewText(R.id.widget_brand,"НЕОПОЗДАЙ");
  LocalTime clock=LocalTime.now();int now=clock.getHour()*60+clock.getMinute();
  JSONObject task=valid?choose(s.optJSONArray("tasks"),now):null;
  String title,detail;int progress=0;
  if(!valid){title="Открой приложение";detail="Чтобы обновить план на сегодня";}
  else if(task==null){title=total==0?"Свободный день":"Все задачи выполнены";detail=total==0?"Добавь дело в план":"Отличная работа!";progress=total==0?0:100;}
  else{
   int st=task.optInt("start"),en=task.optInt("end");progress=task.optInt("progress");
   title=task.optString("title","Задача");
   String status=task.optBoolean("paused")?"Пауза":task.optBoolean("started")?"В работе":st<=now&&now<en?"Сейчас":st>now?"Далее":"Не завершено";
   detail=status+" · "+time(st)+"–"+time(en);
  }
  v.setTextViewText(R.id.widget_title,title);
  v.setTextViewText(R.id.widget_detail,detail);
  v.setTextViewText(R.id.widget_percent,valid&&task!=null?progress+"%":valid&&total>0&&done==total?"100%":"");
  v.setProgressBar(R.id.widget_progress,100,progress,false);
  v.setOnClickPendingIntent(R.id.widget_root,open(c));
  v.setOnClickPendingIntent(R.id.widget_ask,ask(c));
  boolean canFinish=valid&&task!=null&&task.optInt("start")<=now&&!task.optString("ref").isEmpty();
  v.setViewVisibility(R.id.widget_finish,canFinish?android.view.View.VISIBLE:android.view.View.GONE);
  if(canFinish)v.setOnClickPendingIntent(R.id.widget_finish,finish(c,task));
  JSONArray tasks=valid?s.optJSONArray("tasks"):null;
  StringBuilder upcoming=new StringBuilder();int shown=0;
  if(tasks!=null)for(int i=0;i<tasks.length()&&shown<3;i++){
   JSONObject other=tasks.optJSONObject(i);if(other==null||other==task||other.optInt("start")<now)continue;
   if(shown>0)upcoming.append("\n");upcoming.append(time(other.optInt("start"))).append("  ·  ").append(other.optString("title"));shown++;
  }
  v.setTextViewText(R.id.widget_upcoming,shown==0?(valid?"Других предстоящих задач нет":"Открой приложение для обновления"):upcoming.toString());
  return v;
 }
}
