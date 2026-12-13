package ru.neopozdai.test;
import android.app.Activity;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

public final class CloudBridge {
 private final Activity host;
 private final WebView web;
 private final ExecutorService worker=Executors.newSingleThreadExecutor();
 private final AtomicBoolean running=new AtomicBoolean(false);
 private volatile boolean closed=false,cancelled=false;
 private volatile HttpURLConnection connection;
 CloudBridge(Activity host,WebView web){this.host=host;this.web=web;}
 @JavascriptInterface public boolean ready(){return !closed&&!BuildConfig.CLOUD_URL.isEmpty();}
 private void reply(String id,String data,String error){host.runOnUiThread(()->{
  if(!closed&&"file:///android_asset/neopozdai.html".equals(web.getUrl()))web.evaluateJavascript("window.__npCloudResult("+JSONObject.quote(id)+","+JSONObject.quote(data)+","+JSONObject.quote(error)+")",null);
 });}
 @JavascriptInterface public void generate(String id,String prompt){
  if(closed||id==null||!id.matches("[0-9]{1,12}")||prompt==null||prompt.length()>8000)return;
  if(!ready()){reply(id,"","Шлюз не настроен");return;}
  if(!running.compareAndSet(false,true)){reply(id,"","Шлюз занят");return;}
  cancelled=false;
  try{worker.execute(()->{
   String data="",err="";HttpURLConnection c=null;
   try{
    if(cancelled)return;
    c=(HttpURLConnection)new URL(BuildConfig.CLOUD_URL).openConnection();connection=c;
    c.setInstanceFollowRedirects(false);c.setConnectTimeout(12000);c.setReadTimeout(35000);
    c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
    byte[] body=new JSONObject().put("prompt",prompt).toString().getBytes(StandardCharsets.UTF_8);
    c.setFixedLengthStreamingMode(body.length);if(cancelled)return;
    try(OutputStream out=c.getOutputStream()){out.write(body);}
    int status=c.getResponseCode();
    if(status==429)err="Бесплатный лимит исчерпан. Попробуйте позже.";
    else if(status==400)err="Запрос отклонён. Уберите личные данные и попробуйте ещё раз.";
    else if(status==413)err="Запрос слишком большой. Сократите сообщение.";
    else if(status==502)err="Модель вернула некорректный ответ. Попробуйте ещё раз.";
    else if(status==503)err="Облачный ИИ временно недоступен или исчерпан лимит сервиса.";
    else if(status!=200)err="Облачный сервис недоступен ("+status+")";
    else{
     try(InputStream in=c.getInputStream();ByteArrayOutputStream buf=new ByteArrayOutputStream()){
      byte[] chunk=new byte[4096];int n;while((n=in.read(chunk))!=-1){if(buf.size()+n>32000)throw new IOException("Response too large");buf.write(chunk,0,n);}
      JSONObject result=new JSONObject(new String(buf.toByteArray(),StandardCharsets.UTF_8));data=result.getString("response");
     }
    }
   }catch(Exception e){err="Нет соединения с облачным ИИ";}
   finally{if(c!=null)c.disconnect();connection=null;running.set(false);}
   if(!cancelled)reply(id,data,err);
  });}catch(RejectedExecutionException e){running.set(false);reply(id,"","Шлюз закрыт");}
 }
 @JavascriptInterface public void cancel(){cancelled=true;HttpURLConnection c=connection;if(c!=null)workerCancel(c);}
 private void workerCancel(HttpURLConnection c){new Thread(()->c.disconnect()).start();}
 void close(){closed=true;cancel();worker.shutdownNow();}
}
