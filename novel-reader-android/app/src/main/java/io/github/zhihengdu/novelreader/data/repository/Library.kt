package io.github.zhihengdu.novelreader.data.repository

import androidx.room.withTransaction
import io.github.zhihengdu.novelreader.data.db.*
import io.github.zhihengdu.novelreader.reader.*
import java.io.File
import java.security.MessageDigest
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.first
import java.util.UUID

fun ByteArray.hex()=joinToString("") { "%02x".format(it) }
fun ByteArray.digest() = MessageDigest.getInstance("SHA-256").digest(this).hex()
fun stableId(value:String) = value.toByteArray().digest()
class Library(val db:ReaderDb, val root:File) {
    val dao=db.dao()
    val shelf=dao.shelf()
    val history=dao.history()
    val books=root.apply { mkdirs() }.resolveSibling("books").apply { mkdirs() }
    suspend fun book(id:String)=dao.book(id)?.takeIf { it.kind!=Kind.ONLINE } ?: throw Missing("书籍不存在")
    suspend fun summary(b:Book):Summary {
        val p=dao.position(b.id)
        return Summary(b.id,b.title,b.author,b.coverPath!=null,b.contentVersion,b.createdAt,p?.updatedAt?:0,p?.percent?:0f,b.kind.name,p?.let { dao.chapter(it.chapterId)?.title }.orEmpty())
    }
    suspend fun toc(b:Book)=(if(b.kind==Kind.CACHE) dao.cached(b.activeSourceId) else dao.chapters(b.activeSourceId)).mapIndexed { index,c -> Entry(c.id,c.title,index,c.chars) }
    suspend fun chapter(b:Book,id:String):Chapter = dao.chapter(id)?.takeIf { it.sourceId==b.activeSourceId } ?: throw Missing("章节不存在")
    suspend fun blocks(c:Chapter):List<Block> = withContext(Dispatchers.IO) {
        val row=dao.content(c.id) ?: throw Missing("旧版未缓存本章，请从目录选择其他章节")
        val file=root.resolve(row.filePath)
        if(!file.isFile) throw Missing("章节文件缺失")
        val data=file.readBytes()
        check(data.digest()==row.contentHash) { "本地章节损坏" }
        if(row.filePath.endsWith(".json")) codec.decodeFromString<List<Block>>(data.decodeToString())
        else data.decodeToString().lines().mapIndexed { i,s ->
            val key="${c.id}-$i"
            val image=s.removePrefix("[图片:").removeSuffix("]")
            if(s=="[图片:$image]" && validImage.matches(image)) {
                val id=dao.source(c.sourceId)?.bookId
                val file=books.resolve("$id/resources/$image")
                val options=android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds=true }
                android.graphics.BitmapFactory.decodeFile(file.path,options)
                if(options.outWidth>0) return@mapIndexed Block(key,"image",resourceId=image,width=options.outWidth,height=options.outHeight)
            }
            Block(key,text=s)
        }
    }
    suspend fun body(b:Book,id:String):Body {
        val c=chapter(b,id)
        val ordinal=if(b.kind==Kind.CACHE) dao.cached(b.activeSourceId).indexOf(c) else c.ordinal
        return Body(b.id,b.contentVersion,id,ordinal,c.title,blocks(c))
    }
    private val validImage=Regex("""[a-f0-9]{64}\.(png|jpe?g|webp|gif)""")
    suspend fun resource(b:Book,id:String):File {
        val dir=books.resolve(b.id)
        val f=if(id=="cover") b.coverPath?.let(::File) else if(validImage.matches(id))
            dir.resolve(id).takeIf { it.isFile } ?: dir.resolve("resources/$id") else null
        return f?.takeIf { it.isFile && it.canonicalFile.startsWith(books.resolve(b.id).canonicalFile) } ?: throw Missing("插图不存在")
    }
    suspend fun position(b:Book):Anchor {
        val p=dao.position(b.id)
        val cached=if(b.kind==Kind.CACHE) dao.cached(b.activeSourceId) else null
        val c=cached?.find { it.id==p?.chapterId } ?: cached?.firstOrNull() ?: p?.let { dao.chapter(it.chapterId) }?.takeIf { it.sourceId==b.activeSourceId } ?: dao.firstChapter(b.activeSourceId) ?: throw Missing("无章节")
        if(p==null || p.chapterId!=c.id) return Anchor(b.id,b.contentVersion,c.id,revision=p?.revision?:0L)
        return Anchor(b.id,b.contentVersion,c.id,p.blockId.orEmpty(),p.charOffset,p.anchorText,
            (p.percent.toDouble()*(cached?.size ?: dao.count(b.activeSourceId))-(cached?.indexOf(c) ?: c.ordinal)).coerceIn(0.0,1.0),p.mode,p.revision,paragraphIndex=p.paragraphIndex)
    }
    suspend fun marks(b:Book)=dao.bookmarks(b.id).map { m -> Anchor(b.id,b.contentVersion,m.chapterId,m.blockId.orEmpty(),m.charOffset,
        paragraphIndex=m.paragraphIndex,name=m.name,id=m.id) }
    suspend fun save(a:Anchor,bookmark:Boolean=false):Anchor = db.withTransaction {
        val b=book(a.bookId)
        val current=dao.position(b.id)?.revision?:0L
        if(!bookmark) {
            require(a.operationId.length in 1..100) { "缺少操作 ID" }
            val done=dao.operation(b.id,a.operationId)
            if(done!=null) return@withTransaction a.copy(revision=done.revision)
            if(a.baseRevision!=current) throw Conflict(position(b))
        }
        if(a.contentVersion!=b.contentVersion) throw Conflict(position(b))
        val c=chapter(b,a.chapterId)
        val list=blocks(c)
        val i=list.indexOfFirst { it.id==a.blockId }
        require(i>=0 && a.mode in listOf("read","listen")) { "无效锚点" }
        val text=list[i].text
        val offset=boundary(text,a.charOffset)
        val context=text.substring(offset,boundary(text,offset+40))
        val ratio=(i+offset.toDouble()/text.length.coerceAtLeast(1))/list.size
        val next=a.copy(paragraphIndex=i,charOffset=offset,anchorText=context,chapterRatio=ratio)
        if(bookmark) {
            val m=Bookmark(UUID.randomUUID().toString(),b.id,c.id,a.name.ifBlank { context.ifBlank { c.title } }.take(100),i,offset,a.blockId)
            dao.put(m); return@withTransaction next.copy(id=m.id,name=m.name)
        }
        val now=System.currentTimeMillis()
        val percent=if(b.kind==Kind.CACHE) dao.cached(c.sourceId).let { ((it.indexOf(c)+ratio)/it.size).toFloat() }
            else ((c.ordinal+ratio)/dao.count(c.sourceId)).toFloat()
        dao.put(ReadingProgress(b.id,c.id,i,offset,context,percent,current+1,a.blockId,a.mode,now))
        dao.put(History(b.id,now)); dao.put(b.copy(updatedAt=now))
        dao.record(Operation(b.id,a.operationId,current+1))
        next.copy(revision=current+1,baseRevision=current+1)
    }
}
