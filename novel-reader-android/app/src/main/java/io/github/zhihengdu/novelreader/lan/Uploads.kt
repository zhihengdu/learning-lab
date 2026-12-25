package io.github.zhihengdu.novelreader.lan

import io.github.zhihengdu.novelreader.app.AppContainer
import io.github.zhihengdu.novelreader.importer.*
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.utils.io.*
import kotlinx.coroutines.*
import kotlinx.serialization.Serializable
import java.io.File
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Semaphore

@Serializable data class Upload(val jobId:String,val state:String,val result:ImportResult?=null,val error:String?=null)
class Uploads(private val c:AppContainer) {
    private val jobs=ConcurrentHashMap<String,Job>()
    private val slots=Semaphore(3)
    private val history=java.util.Collections.synchronizedMap(object:LinkedHashMap<String,Upload>() {
        override fun removeEldestEntry(eldest:MutableMap.MutableEntry<String,Upload>)=size>128
    })
    fun stop()=jobs.values.forEach { it.cancel() }
    suspend fun handle(call:ApplicationCall):Reply {
        val method=call.request.httpMethod.value
        val params=call.request.queryParameters
        if(method=="GET")return history[call.request.path().substringAfterLast('/')]?.let { reply(it) } ?: failure("导入任务不存在",404)
        if(method!="POST" || call.request.path()!="/api/v1/imports")return failure("接口不存在",404)
        params["cancel"]?.let { id -> jobs[id]?.cancel();return reply(true) }
        val name=params["name"].orEmpty().substringAfterLast('/').take(255)
        if(name.substringAfterLast('.').lowercase() !in setOf("txt","epub"))return failure("仅支持 TXT 和 EPUB",400)
        val length=call.request.contentLength()?:return failure("请提供文件大小",411)
        if(length !in 1..MAX_BYTES)return failure("空文件或超过 300 MiB",413)
        if(!slots.tryAcquire())return failure("正在处理其他书籍，请稍后重试",429)
        var tmp:File?=null;var queued=false
        try {
            c.importer.prepare()
            val file=File.createTempFile("upload-",".part",c.app.cacheDir);tmp=file
            val channel=call.receiveChannel()
            withContext(Dispatchers.IO) {
                file.outputStream().use { out ->
                    var left=length;val buf=ByteArray(65536)
                    while(left>0) {
                        val n=withTimeout(30000) { channel.readAvailable(buf,0,minOf(buf.size.toLong(),left).toInt()) }
                        if(n<0)throw java.io.EOFException();out.write(buf,0,n);left-=n
                    }
                }
            }
            val id=UUID.randomUUID().toString();val state=Upload(id,"parsing");history[id]=state
            val task=c.appScope.launch(start=CoroutineStart.LAZY) {
                try {
                    val result=file.inputStream().use { c.importer.ingest(it,name,params["encoding"]) }
                    history[id]=Upload(id,if(result.duplicate) "duplicate" else "success",result)
                } catch(e:kotlinx.coroutines.CancellationException) { history[id]=Upload(id,"cancelled") }
                catch(e:Exception) { history[id]=Upload(id,"failed",error=importError(e)) }
            }
            jobs[id]=task
            task.invokeOnCompletion { file.delete();slots.release();jobs.remove(id);if(it!=null)history[id]=Upload(id,"cancelled") }
            queued=true;task.start();return reply(state,202)
        } catch(e:Exception) { return failure("上传中断或存储空间不足",400) }
        finally { if(!queued){tmp?.delete();slots.release()} }
    }
}
