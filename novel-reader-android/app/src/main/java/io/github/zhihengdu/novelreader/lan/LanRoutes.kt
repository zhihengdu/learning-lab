package io.github.zhihengdu.novelreader.lan

import android.content.Context
import io.github.zhihengdu.novelreader.data.repository.Library
import io.github.zhihengdu.novelreader.reader.*
import io.ktor.http.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import kotlinx.coroutines.flow.first
import kotlinx.serialization.encodeToString
import java.io.File

const val JSON="application/json"
data class Reply(val bytes:ByteArray,val mime:String=JSON,val status:Int=200,val stream:File?=null,val tag:String?=null)
inline fun <reified T> reply(value:T,status:Int=200)=Reply(codec.encodeToString(value).toByteArray(),status=status)
fun failure(message:String,status:Int)=reply(mapOf("error" to message),status)
class LocalApi(private val context:Context,private val lib:Library) {
    suspend fun request(path:String,method:String="GET",data:String="",shared:Boolean=false):Reply=try {
        route(path.substringBefore('?'),method,data,shared)
    } catch(e:Conflict) { reply(e.latest,409) }
      catch(e:Missing) { failure(e.message.orEmpty(),404) }
      catch(e:IllegalArgumentException) { failure("请求参数或正文位置无效",400) }
      catch(e:java.io.FileNotFoundException) { failure("资源不存在",404) }
      catch(e:IllegalStateException) { failure("章节读取失败",422) }
    private suspend fun route(path:String,method:String,data:String,shared:Boolean):Reply {
        if(!path.startsWith("/api/v1/")) {
            val name=path.removePrefix("/").ifEmpty { "index.html" }
            if(method!="GET" || name!="book.svg" && !name.matches(Regex("(?:[a-z]+/|vendor/foliate-js/)?[a-zA-Z-]+\\.(html|js|css)"))) throw Missing("页面不存在")
            val mime=when(name.substringAfterLast('.')) { "js"->"text/javascript"; "css"->"text/css";"svg"->"image/svg+xml";else->"text/html" }
            return Reply(context.assets.open("web/$name").use { it.readBytes() },mime)
        }
        val p=path.removePrefix("/api/v1/").split('/')
        if(p==listOf("health") && method=="GET") return reply(mapOf("status" to "ok"))
        if(p.first()!="books") throw Missing("接口不存在")
        if(p.size==1 && method=="GET") return reply(lib.shelf.first().map { lib.summary(it) })
        val b=lib.book(p.getOrNull(1).orEmpty())
        if(shared && !b.inShelf) throw Missing("书籍已移出书架")
        val part=p.getOrNull(2);val id=p.getOrNull(3).orEmpty()
        if(method=="GET") when {
            p.size==2 -> return reply(lib.summary(b))
            p.size==3 && part=="toc" -> return reply(lib.toc(b))
            p.size==3 && part=="progress" -> return reply(lib.position(b))
            p.size==3 && part=="bookmarks" -> return reply(lib.marks(b))
            p.size==4 && part=="chapters" -> return reply(lib.body(b,id)).copy(tag="\"${b.contentVersion}-$id\"")
            p.size==4 && part=="resources" -> {
                val file=lib.resource(b,id)
                return Reply(byteArrayOf(),"image/"+if(file.extension=="jpg") "jpeg" else file.extension,stream=file)
            }
        }
        if(method=="DELETE" && part=="bookmarks" && p.size==4) {
            lib.dao.unmark(b.id,id);return reply(true)
        }
        if(p.size==3 && (method=="PUT" && part=="progress" || method=="POST" && part=="bookmarks")) {
            val a=codec.decodeFromString<Anchor>(data);require(a.bookId==b.id)
            return reply(lib.save(a,part=="bookmarks"))
        }
        throw Missing("接口不存在")
    }
}

fun Route.pages(api:LocalApi,uploads:Uploads) {
    route("/{path...}") {
        handle {
            val method=call.request.httpMethod.value
            val origin=call.request.headers[HttpHeaders.Origin]
            if(origin!=null && origin!="http://${call.request.headers[HttpHeaders.Host]}") {
                call.respondText("禁止跨域访问",status=HttpStatusCode.Forbidden);return@handle
            }
            val path=call.request.path()
            val r=if(path=="/api/v1/imports" || path.matches(Regex("/api/v1/imports/[a-f0-9-]+"))) uploads.handle(call) else {
                val data=if(method=="POST" || method=="PUT") {
                    if((call.request.contentLength() ?: 0L) !in 1L..16384L) { call.respondText("请求体过大或为空",status=HttpStatusCode.BadRequest);return@handle }
                    call.receiveText()
                } else ""
                api.request(path,method,data,shared=true)
            }
            call.response.header("X-Content-Type-Options","nosniff")
            call.response.header(HttpHeaders.CacheControl,if(r.tag!=null) "private,no-cache" else "no-store")
            r.tag?.let {
                call.response.header(HttpHeaders.ETag,it)
                if(call.request.headers[HttpHeaders.IfNoneMatch]==it) { call.respond(HttpStatusCode.NotModified);return@handle }
            }
            if(r.stream!=null) call.respondFile(r.stream)
            else {
                val gzip=r.bytes.size>2048 && call.request.headers[HttpHeaders.AcceptEncoding]?.contains("gzip")==true
                val bytes=if(gzip) {
                    call.response.header(HttpHeaders.ContentEncoding,"gzip");call.response.header(HttpHeaders.Vary,"Accept-Encoding")
                    val out=java.io.ByteArrayOutputStream();java.util.zip.GZIPOutputStream(out).use { it.write(r.bytes) };out.toByteArray()
                } else r.bytes
                call.respondBytes(bytes,ContentType.parse(r.mime).withCharset(Charsets.UTF_8),HttpStatusCode.fromValue(r.status))
            }
        }
    }
}
