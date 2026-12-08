package ru.neopozdai.test;
import android.app.Activity;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

public final class LocalQwen {
 private final Activity host;
 private final WebView web;
 private final ExecutorService worker=Executors.newSingleThreadExecutor();
 private final AtomicBoolean running=new AtomicBoolean(false);
 private volatile boolean closed=false;
 private static final String MODEL="qwen3-0.6b-q4.gguf";
 private static boolean loaded;
 static {try{System.loadLibrary("npqwen");loaded=true;}catch(LinkageError e){loaded=false;}}
 private native byte[] infer(String path,byte[] prompt);
 private volatile String activeId="";
 private void progressNative(String stage,int done,int total){
  String id=activeId;
  host.runOnUiThread(()->{if(!closed&&"file:///android_asset/neopozdai.html".equals(web.getUrl()))web.evaluateJavascript("window.__npQwenProgress&&window.__npQwenProgress("+JSONObject.quote(id)+","+JSONObject.quote(stage)+","+done+","+total+")",null);});
 }
 private static native void resetCancel();
 private static native void cancelNative();
 LocalQwen(Activity host,WebView web){this.host=host;this.web=web;}
 private File model()throws IOException{
  File f=new File(host.getFilesDir(),MODEL),tmp=new File(host.getFilesDir(),MODEL+".tmp");
  long len;try(android.content.res.AssetFileDescriptor afd=host.getAssets().openFd(MODEL)){len=afd.getLength();}
  if(f.isFile()&&f.length()==len)return f;
  if(tmp.exists())tmp.delete();
  try(InputStream in=host.getAssets().open(MODEL);FileOutputStream out=new FileOutputStream(tmp)){
   byte[] buf=new byte[1048576];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);out.getFD().sync();
  }catch(IOException e){tmp.delete();throw e;}
  if(tmp.length()!=len||!tmp.renameTo(f)){tmp.delete();throw new IOException("Model extraction failed");}
  return f;
 }
 private void reply(String id,String data,String error){host.runOnUiThread(()->{
  if(!closed&&"file:///android_asset/neopozdai.html".equals(web.getUrl()))web.evaluateJavascript("window.__npQwenResult("+JSONObject.quote(id)+","+JSONObject.quote(data)+","+JSONObject.quote(error)+")",null);
 });}
 @JavascriptInterface public boolean ready(){return loaded&&!closed;}
 @JavascriptInterface public void generate(String id,String prompt){
  if(closed||id==null||!id.matches("[0-9]{1,12}")||prompt==null||prompt.length()>20000)return;
  if(!loaded){reply(id,"","Native engine unavailable");return;}
  if(!running.compareAndSet(false,true)){reply(id,"","Engine busy");return;}
  resetCancel();
  try{worker.execute(()->{
   String data="",err="";activeId=id;progressNative("prepare",0,0);
   try{byte[] bytes=infer(model().getAbsolutePath(),prompt.getBytes(StandardCharsets.UTF_8));if(bytes==null||bytes.length==0)err="Inference failed or cancelled";else data=new String(bytes,StandardCharsets.UTF_8);}
   catch(Exception|LinkageError e){err="Local model unavailable";}
   finally{activeId="";running.set(false);}
   reply(id,data,err);
  });}catch(RejectedExecutionException e){running.set(false);reply(id,"","Engine closed");}
 }
 @JavascriptInterface public void cancel(){if(loaded)cancelNative();}
 void close(){closed=true;cancel();worker.shutdownNow();}
}
