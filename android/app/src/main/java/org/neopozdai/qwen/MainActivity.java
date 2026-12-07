package org.neopozdai.qwen;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.net.Uri;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

public class MainActivity extends Activity {
    private WebView web;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean running = new AtomicBoolean(false);
    private volatile boolean destroyed = false;
    private static final String PAGE = "file:///android_asset/neopozdai.html";
    private static final String MODEL = "qwen3-0.6b-q4.gguf";
    private static boolean nativeLoaded;
    static { try { System.loadLibrary("npqwen"); nativeLoaded=true; } catch(LinkageError e) { nativeLoaded=false; } }
    private static native byte[] infer(String path, byte[] prompt);
    private static native void resetCancel();
    private static native void cancelNative();

    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout layout=new LinearLayout(this);
        layout.setFitsSystemWindows(true);
        web=new WebView(this);
        layout.addView(web,new LinearLayout.LayoutParams(-1,-1));
        setContentView(layout);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setBlockNetworkLoads(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !PAGE.equals(r.getUrl().toString()); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u=r.getUrl().toString();
                if(u.equals(PAGE) || u.startsWith("file:///android_asset/css/") || u.startsWith("file:///android_asset/js/")) return null;
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
        });
        web.addJavascriptInterface(new Bridge(),"NPQwen");
        web.loadUrl(PAGE);
    }
    private File modelFile() throws IOException {
        File dst=new File(getFilesDir(),MODEL);
        // Validate length against APK asset. Write atomically on first use, never download.
        long len;
        try(android.content.res.AssetFileDescriptor afd=getAssets().openFd(MODEL)){len=afd.getLength();}
        if(dst.isFile() && dst.length()==len)return dst;
        File tmp=new File(getFilesDir(),MODEL+".tmp");
        if(tmp.exists())tmp.delete();
        try(InputStream in=getAssets().open(MODEL); FileOutputStream out=new FileOutputStream(tmp)){
            byte[] buf=new byte[1024*1024]; int n; while((n=in.read(buf))!=-1)out.write(buf,0,n);
            out.getFD().sync();
        } catch(IOException e){tmp.delete();throw e;}
        if(tmp.length()!=len || !tmp.renameTo(dst)){tmp.delete();throw new IOException("Model extraction failed");}
        return dst;
    }
    private void reply(String id,String value,String error) {
        runOnUiThread(()->{if(!destroyed && web!=null)web.evaluateJavascript("window.__npQwenResult("+JSONObject.quote(id)+","+JSONObject.quote(value)+","+JSONObject.quote(error)+")",null);});
    }
    public class Bridge {
        @JavascriptInterface public void generate(String id,String prompt){
            if(destroyed || id==null || !id.matches("[0-9]{1,12}") || prompt==null || prompt.length()>20000)return;
            if(!nativeLoaded){reply(id,"","Native engine unavailable");return;}
            if(!running.compareAndSet(false,true)){reply(id,"","Engine busy");return;}
            resetCancel();
            try { worker.execute(()->{
                try {
                    byte[] bytes=infer(modelFile().getAbsolutePath(),prompt.getBytes(StandardCharsets.UTF_8));
                    if(bytes==null || bytes.length==0)reply(id,"","Inference failed or cancelled");
                    else reply(id,new String(bytes,StandardCharsets.UTF_8),"");
                } catch(Exception | LinkageError e){reply(id,"","Local model unavailable");}
                finally{running.set(false);}
            }); } catch(RejectedExecutionException e){running.set(false);reply(id,"","Engine closed");}
        }
        @JavascriptInterface public void cancel(){if(nativeLoaded)cancelNative();}
    }
    @Override protected void onDestroy(){
        destroyed=true; if(nativeLoaded)cancelNative();worker.shutdownNow();
        if(web!=null){web.removeJavascriptInterface("NPQwen");web.destroy();web=null;}
        super.onDestroy();
    }
}
