package ru.neopozdai.test;
import android.content.Context;
import java.io.*;
import java.util.concurrent.*;
import org.json.JSONObject;

final class LocalQwen {
 interface Reply { void done(String id, String answer, String error); }
 private final Context context;
 private final ExecutorService executor=Executors.newSingleThreadExecutor();
 private volatile Process process;
 private volatile String active;
 private volatile boolean cancelled;
 LocalQwen(Context context){this.context=context.getApplicationContext();}
 synchronized void cancel(String id){if(id.equals(active)){cancelled=true;Process p=process;if(p!=null)p.destroy();}}
 synchronized void generate(String id,String prompt,boolean json,Reply reply){
  if(active!=null){reply.done(id,null,"model_busy");return;}
  if(prompt==null||prompt.length()>16000){reply.done(id,null,"invalid_prompt");return;}
  active=id;cancelled=false;
  executor.execute(()->{
   File tmp=null;
   try{
    File model=new File(context.getFilesDir(),"qwen3-0.6b-q4km.gguf");
    if(!model.exists()||model.length()<300000000L){
     tmp=new File(context.getFilesDir(),"qwen3.partial");
     try(InputStream in=context.getAssets().open("qwen3.gguf");OutputStream out=new FileOutputStream(tmp)){
      byte[] buf=new byte[1048576];int n;while((n=in.read(buf))!=-1){if(cancelled)throw new IOException("cancelled");out.write(buf,0,n);}
     }
     if(tmp.length()<300000000L||!tmp.renameTo(model))throw new IOException("model_extract_failed");
    }
    if(cancelled)throw new IOException("cancelled");
    File binary=new File(context.getApplicationInfo().nativeLibraryDir,"libnpqwen.so");
    if(!binary.canExecute())throw new IOException("native_engine_missing");
    String system=json?"Return valid JSON only.":"Answer concisely in the requested language as a planning assistant.";
    String input="<|im_start|>system\n"+system+"<|im_end|>\n<|im_start|>user\n"+prompt.replace("<|","< |")+" /no_think<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n";
    ProcessBuilder pb=new ProcessBuilder(binary.getAbsolutePath(),"-m",model.getAbsolutePath(),"-p",input,"-n","384","-c","4096","-t",Integer.toString(Math.max(1,Math.min(4,Runtime.getRuntime().availableProcessors()))),"-ngl","0","--no-conversation","--no-display-prompt","--temp","0.2");
    pb.redirectError(new File(context.getCacheDir(),"qwen-engine.log"));process=pb.start();
    if(cancelled)process.destroy();
    ByteArrayOutputStream bytes=new ByteArrayOutputStream();
    try(InputStream in=process.getInputStream()){byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){if(cancelled)throw new IOException("cancelled");if(bytes.size()+n>100000)throw new IOException("output_limit");bytes.write(buf,0,n);}}
    int code=process.waitFor();
    if(cancelled)throw new IOException("cancelled");
    if(code!=0)throw new IOException("native_engine_exit_"+code);
    String answer=bytes.toString("UTF-8").replaceAll("(?s)<think>.*?</think>","").replace("<|im_end|>","").trim();
    if(answer.isEmpty())throw new IOException("empty_answer");
    reply.done(id,answer,null);
   }catch(Exception e){reply.done(id,null,e.getMessage()==null?"native_error":e.getMessage());}
   finally{Process p=process;if(p!=null)p.destroy();if(tmp!=null&&tmp.exists())tmp.delete();synchronized(this){process=null;active=null;}}
  });
 }
 synchronized void close(){if(active!=null)cancel(active);executor.shutdownNow();}
}
