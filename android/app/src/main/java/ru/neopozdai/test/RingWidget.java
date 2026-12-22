package ru.neopozdai.test;
import android.appwidget.*;
import android.content.*;
import android.os.Bundle;
import android.widget.RemoteViews;
import org.json.JSONObject;
public final class RingWidget extends AppWidgetProvider{
 static void updateAll(Context c){AppWidgetManager m=AppWidgetManager.getInstance(c);int[] ids=m.getAppWidgetIds(new ComponentName(c,RingWidget.class));if(ids.length>0)m.updateAppWidget(ids,views(c));}
 private static RemoteViews views(Context c){
  JSONObject s=DayWidget.snapshot(c);boolean ok=DayWidget.valid(s);int total=ok?s.optInt("total"):0,done=ok?s.optInt("done"):0;
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.widget_ring);
  v.setImageViewBitmap(R.id.widget_ring,DayWidget.ring(done,total,DayWidget.color(s),ok));
  JSONObject task=DayWidget.ringTask(s);
  v.setContentDescription(R.id.widget_ring,(ok?"Выполнено "+done+" из "+total:"План не обновлён")+(task!=null?". Нажми, чтобы завершить текущую задачу":". Нажми, чтобы открыть план"));
  v.setOnClickPendingIntent(R.id.widget_ring,task==null?DayWidget.open(c):DayWidget.finish(c,task));return v;
 }
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){if(ids.length>0)m.updateAppWidget(ids,views(c));}
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){m.updateAppWidget(id,views(c));}
 @Override public void onReceive(Context c,Intent i){super.onReceive(c,i);String action=i.getAction();if(Intent.ACTION_DATE_CHANGED.equals(action)||Intent.ACTION_TIME_CHANGED.equals(action)||Intent.ACTION_TIMEZONE_CHANGED.equals(action))updateAll(c);}
}