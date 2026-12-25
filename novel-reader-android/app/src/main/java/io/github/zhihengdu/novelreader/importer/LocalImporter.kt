package io.github.zhihengdu.novelreader.importer

import android.content.Context
import android.database.sqlite.SQLiteFullException
import android.net.Uri
import android.provider.OpenableColumns
import androidx.room.withTransaction
import io.github.zhihengdu.novelreader.data.db.*
import io.github.zhihengdu.novelreader.data.repository.*
import io.github.zhihengdu.novelreader.reader.*
import kotlinx.coroutines.*
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import java.io.*
import java.nio.file.Files
import java.nio.file.StandardCopyOption.ATOMIC_MOVE
import java.security.MessageDigest
import java.util.UUID

@Serializable data class ImportResult(val bookId:String,val title:String,val chapters:Int,val duplicate:Boolean=false)
const val MAX_BYTES=300L*1024*1024
fun importError(e:Exception):String=when {
    e is SQLiteFullException || e.message?.contains("ENOSPC")==true -> "存储空间不足，请释放空间后重试"
    e is IOException && e.message?.contains("编码")!=true -> "无法读取或保存文件，请检查文件和剩余空间"
    else -> e.message?.take(160) ?: "导入失败"
}
class LocalImporter(private val context:Context,private val lib:Library) {
    private val lock=Mutex()
    private val dao=lib.dao
    private val root=lib.books
    // 单进程共用一个导入器；所有创建临时文件的路径必须先经过此屏障。
    private val startup=Mutex()
    private var prepared=false
    suspend fun prepare()=withContext(Dispatchers.IO) {
        startup.withLock {
            if(!prepared) {
                val staging=Regex("""\.(import|index)-[0-9]+""")
                root.listFiles().orEmpty().filter { staging.matches(it.name) && it.isDirectory && !Files.isSymbolicLink(it.toPath()) }
                    .forEach { it.deleteRecursively() }
                val partial=Regex("""upload-[0-9]+\.part""")
                context.cacheDir.listFiles().orEmpty().filter { partial.matches(it.name) && it.isFile }.forEach { it.delete() }
                prepared=true
            }
        }
    }
    private fun stream(uri:Uri)=context.contentResolver.openInputStream(uri) ?: error("无法读取文件")
    fun name(uri:Uri)=context.contentResolver.query(uri,arrayOf(OpenableColumns.DISPLAY_NAME),null,null,null)
        ?.use { if(it.moveToFirst()) it.getString(0) else null } ?: uri.lastPathSegment.orEmpty()
    suspend fun preview(uri:Uri,encoding:String?)=withContext(Dispatchers.IO) {
        val bytes=stream(uri).use(TextIndex::sample)
        val cs=encoding?:TextIndex.detect(bytes)
        cs to String(bytes,charset(cs)).take(240)
    }
    suspend fun import(uri:Uri,encoding:String?)=withContext(Dispatchers.IO) {
        stream(uri).use { ingest(it,name(uri),encoding) }
    }
    suspend fun ingest(input:InputStream,name:String,encoding:String?=null)=withContext(Dispatchers.IO) {
        val ext=name.substringAfterLast('.').lowercase()
        require(ext in listOf("txt","epub")) { "仅支持 TXT 和 EPUB" }
        prepare()
        val tmp=Files.createTempDirectory(root.toPath(),".import-").toFile()
        try {
            val src=tmp.resolve("original.$ext")
            val digest=copyOriginal(input,src)
            val id=stableId("local:${digest.digest().hex()}")
            lock.withLock {
                dao.book(id)?.let { b ->
                    if(!b.inShelf) dao.shelve(id,true,System.currentTimeMillis())
                    return@withLock ImportResult(id,b.title,dao.chapters(b.activeSourceId).size,true)
                }
                val source=stableId("source:$id:local")
                val index=Index(id,source,tmp,coroutineContext.job)
                val title=name.substringBeforeLast('.').take(200).ifBlank { "本地书籍" }
                val dest=root.resolve(id)
                val book=if(ext=="txt") {
                    val cs=encoding?:src.inputStream().use { TextIndex.detect(TextIndex.sample(it)) }
                    tmp.resolve("charset").writeText(cs)
                    TextIndex.parse(src,cs,emit=index::append)
                    Book(id,title,null,Kind.TXT,inShelf=true,activeSourceId=source)
                } else {
                    val meta=Epub.read(src,tmp,index::append)
                    Book(id,meta.title.ifBlank { title },meta.author,Kind.EPUB,meta.cover?.let { dest.resolve(it).path },true,source)
                }
                require(index.chapters.isNotEmpty() && index.hasBody) { "没有可阅读的内容" }
                ensureActive()
                withContext(NonCancellable) {
                    if(dest.exists()) move(dest,root.resolve(".orphan-${UUID.randomUUID()}"))
                    move(tmp,dest)
                    // SQLITE_FULL 可令数据库自行回滚；Room 结束事务时的二次回滚不能盖掉原始原因。
                    var full:SQLiteFullException?=null
                    try {
                        lib.db.withTransaction {
                            try { index.insert(book) }
                            catch(e:SQLiteFullException) { full=e;throw e }
                        }
                    } catch(e:Throwable) {
                        dest.deleteRecursively()
                        throw full ?: e
                    }
                }
                ImportResult(id,book.title,index.chapters.size)
            }
        } catch(e:java.nio.charset.CharacterCodingException) { throw IOException("编码识别失败，请预览并手选编码",e) }
        finally { tmp.deleteRecursively() }
    }
    private suspend fun copyOriginal(input:InputStream,src:File):MessageDigest {
        val digest=MessageDigest.getInstance("SHA-256")
        src.outputStream().use { out ->
            val buf=ByteArray(65536);var total=0L
            while(true) {
                currentCoroutineContext().ensureActive();val n=input.read(buf);if(n<0) break
                total+=n;require(total<=MAX_BYTES) { "单本上限 300 MiB" }
                out.write(buf,0,n);digest.update(buf,0,n)
            }
            out.fd.sync()
        }
        return digest
    }
    private fun move(a:File,b:File) { Files.move(a.toPath(),b.toPath(),ATOMIC_MOVE) }
    private inner class Index(val bookId:String,val source:String,val dir:File,val task:Job) {
        val chapters=mutableListOf<Chapter>()
        private val contents=mutableListOf<ChapterContent>()
        var hasBody=false
        fun append(title:String,blocks:List<Block>) {
            task.ensureActive()
            val n=chapters.size
            require(n<100000) { "章节过多" }
            val id=stableId("chapter:$source:$n")
            val data=codec.encodeToString(blocks).toByteArray()
            require(data.size<=16*1024*1024) { "章节过大" }
            if(blocks.any { it.text.isNotBlank() || it.type=="image" }) hasBody=true
            dir.resolve("$id.json").writeBytes(data)
            chapters+=Chapter(id,source,n,title,localRef="local:$n",chars=blocks.sumOf { it.text.length })
            contents+=ChapterContent(id,"../books/$bookId/$id.json",data.digest(),data.size.toLong(),true,true)
        }
        suspend fun insert(b:Book) {
            dao.put(b);dao.put(BookSource(source,bookId,"本地"));dao.put(chapters);contents.forEach { dao.put(it) }
        }
    }
    private fun parseOriginal(b:Book,recognize:Boolean,emit:(String,List<Block>)->Unit) {
        val dir=root.resolve(b.id);val original=dir.resolve("original.txt")
        val cs=dir.resolve("charset").takeIf { it.exists() }?.readText() ?: original.inputStream().use { TextIndex.detect(TextIndex.sample(it)) }
        TextIndex.parse(original,cs,recognize,emit)
    }
    suspend fun outline(b:Book,recognize:Boolean)=withContext(Dispatchers.IO) {
        var count=0;val titles=mutableListOf<String>()
        parseOriginal(b,recognize) { name,_-> ensureActive();if(count++<8) titles+=name }
        "共 $count 章\n"+titles.joinToString("\n")
    }
    // 保留旧索引直到新章节、书签、位置全部匹配。撤销同样走映射事务。
    suspend fun reindex(b:Book,recognize:Boolean,undo:Boolean=false)=withContext(Dispatchers.IO) {
        prepare()
        lock.withLock {
            val source=if(undo) requireNotNull(b.previousSource) else stableId("${b.id}/reindex/$recognize")
            if(source==b.activeSourceId) return@withLock
            val next=b.copy(activeSourceId=source,contentVersion=b.contentVersion+1,previousSource=if(undo) null else b.activeSourceId)
            val tmp=Files.createTempDirectory(root.toPath(),".index-").toFile()
            val index=Index(b.id,source,tmp,coroutineContext.job)
            val moved=mutableListOf<File>()
            try {
                val fresh=dao.source(source)==null
                if(fresh) parseOriginal(b,recognize,index::append)
                ensureActive()
                lib.db.withTransaction {
                    check(dao.book(b.id)==b) { "阅读位置已变，请重试" }
                    if(fresh) {
                        tmp.listFiles().orEmpty().forEach { file ->
                            val dest=root.resolve(b.id).resolve(file.name);move(file,dest);moved+=dest
                        }
                        index.insert(next)
                    } else dao.put(next)
                    val old=lib.marks(b).toMutableList();val progress=dao.position(b.id)
                    if(progress!=null) old+=lib.position(b)
                    val wanted=old.associateWith { a ->
                        lib.blocks(lib.chapter(b,a.chapterId)).getOrNull(a.paragraphIndex) ?: error("原位置缺失，已取消重新分章")
                    }
                    val found=mutableMapOf<Anchor,Triple<Chapter,Int,Block>>()
                    val chapters=dao.chapters(source)
                    for(ch in chapters) {
                        if(found.size==old.size) break
                        val blocks=lib.blocks(ch)
                        for((a,block) in wanted) {
                            if(a in found) continue
                            val i=blocks.indexOfFirst { it.id==block.id || (a.blockId.isEmpty() && it.text==block.text && it.text.isNotBlank()) }
                            if(i>=0) found[a]=Triple(ch,i,blocks[i])
                        }
                    }
                    check(found.size==old.size) { "无法匹配原进度或书签，已保留原分章" }
                    val marks=dao.bookmarks(b.id).associateBy { it.id }
                    for((a,target) in found) {
                        val (ch,i,block)=target
                        if(a.id.isNotEmpty()) dao.put(marks.getValue(a.id).copy(chapterId=ch.id,paragraphIndex=i,blockId=block.id))
                        else if(progress!=null) {
                            val ratio=(i+a.charOffset.toFloat()/block.text.length.coerceAtLeast(1))/lib.blocks(ch).size
                            dao.put(progress.copy(chapterId=ch.id,paragraphIndex=i,blockId=block.id,revision=progress.revision+1,percent=(ch.ordinal+ratio)/chapters.size))
                        }
                    }
                }
            } catch(e:Throwable) { withContext(NonCancellable) { if(dao.source(source)==null) moved.forEach { it.delete() } };throw e }
            finally { tmp.deleteRecursively() }
        }
    }
}
