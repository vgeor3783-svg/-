package ru.neopozdai.test

import android.content.Context
import android.net.Uri
import com.google.ai.edge.litertlm.*
import java.io.File
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class LocalGemma(context: Context) {
    private val app = context.applicationContext
    private val worker = Executors.newSingleThreadExecutor()
    private val busy = AtomicBoolean(false)
    private val model = File(app.filesDir, "gemma-4-E2B-it.litertlm")
    private var engine: Engine? = null
    @Volatile private var active: String? = null
    @Volatile private var cancelled = false
    @Volatile private var closed = false
    fun interface Reply { fun done(id: String, answer: String?, error: String?) }
    fun interface Status { fun update(phase: String, message: String) }
    fun installed(): Boolean = model.isFile && model.length() > 2_000_000_000L
    fun cancel(id: String) { if (active == id) cancelled = true }
    fun importModel(uri: Uri, status: Status) {
        if (closed || !busy.compareAndSet(false,true)) { status.update("error","model_busy"); return }
        worker.execute {
            val partial = File(app.filesDir,"gemma-import.partial")
            try {
                status.update("loading","0")
                val expected = app.contentResolver.openAssetFileDescriptor(uri,"r")?.use { it.length } ?: -1
                require(expected < 0 || expected > 2_000_000_000L) { "Select the full Gemma 4 E2B .litertlm model" }
                val input = app.contentResolver.openInputStream(uri) ?: error("Cannot open model file")
                var bytes = 0L
                input.use { source -> partial.outputStream().use { out ->
                    val buffer = ByteArray(1024*1024)
                    var last = 0L
                    while (true) {
                        if (closed) error("cancelled")
                        val n = source.read(buffer)
                        if (n < 0) break
                        out.write(buffer,0,n); bytes += n
                        if (bytes-last > 32*1024*1024) { last=bytes; status.update("loading",if(expected>0) (bytes*100/expected).toString() else (bytes/1048576).toString()+" MB") }
                    }
                } }
                require(bytes > 2_000_000_000L && (expected<0 || bytes==expected)) { "Incomplete model file" }
                engine?.close(); engine=null
                check(partial.renameTo(model)) { "Cannot save model" }
                status.update("installed","")
            } catch (e: Throwable) { status.update("error",e.message ?: e.javaClass.simpleName) }
            finally { partial.delete();busy.set(false) }
        }
    }
    private fun getEngine(): Engine {
        engine?.let { return it }
        check(installed()) { "model_not_installed" }
        var first: Engine? = null
        try {
            first = Engine(EngineConfig(modelPath=model.absolutePath,backend=Backend.GPU(),cacheDir=app.cacheDir.path))
            first.initialize()
            engine=first; return first
        } catch (e: Throwable) {
            try { first?.close() } catch (_: Throwable) {}
        }
        val cpu=Engine(EngineConfig(modelPath=model.absolutePath,backend=Backend.CPU(),cacheDir=app.cacheDir.path))
        try { cpu.initialize();engine=cpu;return cpu } catch(e:Throwable){try{cpu.close()}catch(_:Throwable){};throw e}
    }
    fun generate(id:String,prompt:String?,json:Boolean,reply:Reply) {
        if (closed || !busy.compareAndSet(false,true)) { reply.done(id,null,"model_busy");return }
        if (prompt==null || prompt.length>24000) {busy.set(false);reply.done(id,null,"invalid_prompt");return}
        active=id;cancelled=false
        worker.execute {
            try {
                val system=if(json) "Return only a JSON object matching the requested schema." else "You are a helpful time management assistant. Answer clearly in the requested language."
                val e=getEngine()
                check(!cancelled && !closed) {"cancelled"}
                val answer=e.createConversation(ConversationConfig(systemInstruction=Contents.of(system))).use { c ->
                    c.sendMessage(prompt).toString()
                }
                check(!cancelled && !closed) {"cancelled"}
                check(answer.isNotBlank()) {"empty_answer"}
                reply.done(id,answer,null)
            } catch(e:Throwable){reply.done(id,null,e.message ?: e.javaClass.simpleName)}
            finally {active=null;busy.set(false)}
        }
    }
    fun close(){closed=true;cancelled=true;worker.execute{try{engine?.close()}catch(_:Throwable){};engine=null};worker.shutdown()}
}
