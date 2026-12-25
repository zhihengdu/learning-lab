package io.github.zhihengdu.novelreader

import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import io.github.zhihengdu.novelreader.data.db.*
import io.github.zhihengdu.novelreader.data.repository.*
import io.github.zhihengdu.novelreader.importer.*
import io.github.zhihengdu.novelreader.reader.*
import kotlinx.coroutines.*
import org.junit.*
import org.junit.Assert.*
import java.io.*
import java.util.UUID
import java.util.zip.*

class LocalTest {
    private val context=ApplicationProvider.getApplicationContext<Context>()
    private val work=context.cacheDir.resolve(UUID.randomUUID().toString()).apply { mkdirs() }
    private val db=Room.inMemoryDatabaseBuilder(context,ReaderDb::class.java).build()
    private val lib=Library(db,work.resolve("chapters"));private val loader=LocalImporter(context,lib)
    @After fun clean() { db.close();work.deleteRecursively() }
    @Test fun removedBooksStayInLocalHistoryOnly()=runBlocking {
        val data="第一章 起点\n花开。".toByteArray()
        val id=loader.ingest(data.inputStream(),"local.txt").bookId
        val api=io.github.zhihengdu.novelreader.lan.LocalApi(context,lib)
        val path="/api/v1/books/$id/chapters/${lib.toc(lib.book(id)).first().chapterId}"
        assertEquals(200,api.request(path,shared=true).status)
        lib.dao.shelve(id,false,System.currentTimeMillis())
        assertEquals(404,api.request(path,shared=true).status)
        assertEquals(200,api.request(path).status)
        assertTrue(loader.ingest(data.inputStream(),"copy.txt").duplicate)
        assertEquals(200,api.request(path,shared=true).status)
    }
    @Test fun originalAndUndo()=runBlocking {
        val data="引言\r\n第一章 开始\n秋风。\n第二章 结束\n回家。".toByteArray(charset("GBK"))
        val r=loader.ingest(data.inputStream(),"test.txt");assertEquals(3,r.chapters)
        val b=lib.book(r.bookId);val ch=lib.toc(b).last();val block=lib.body(b,ch.chapterId).blocks.last()
        assertEquals("回家。",block.text)
        val a=Anchor(b.id,1,ch.chapterId,block.id,1,operationId="one")
        val first=lib.save(a);lib.save(a,true)
        assertTrue(loader.ingest(data.inputStream(),"copy.txt").duplicate)
        assertEquals(1L,lib.save(a).revision)
        assertThrows(Conflict::class.java) { runBlocking { lib.save(a.copy(operationId="two")) } }
        assertEquals(2L,lib.save(first.copy(operationId="back",baseRevision=1,charOffset=0)).revision)
        loader.reindex(lib.book(b.id),false);val merged=lib.book(b.id)
        assertEquals(1,lib.toc(merged).size);assertEquals(block.id,lib.position(merged).blockId)
        assertEquals(1,lib.marks(merged).single().charOffset)
        loader.reindex(merged,false,true);val restored=lib.book(b.id)
        assertEquals(ch.chapterId,lib.marks(restored).single().chapterId);assertEquals(3,restored.contentVersion)
        assertArrayEquals(data,lib.books.resolve("${b.id}/original.txt").readBytes())
    }
    @Test fun epubSpineAndAnchors()=runBlocking {
        for(v in 2..3) {
            val bytes=ByteArrayOutputStream()
            ZipOutputStream(bytes).use { zip ->
                fun entry(name:String,text:String) { zip.putNextEntry(ZipEntry(name));zip.write(text.toByteArray());zip.closeEntry() }
                entry("META-INF/container.xml","<container><rootfile full-path='OPS/book.opf'/></container>")
                entry("OPS/book.opf","""<package version="$v.0"><metadata><dc:title>青山</dc:title><dc:creator>林</dc:creator><meta name="cover" content="i"/></metadata><manifest><item id="i" href="img.png"/><item id="n" href="nav" ${if(v==2) "media-type='application/x-dtbncx+xml'" else "properties='nav'"}/><item id="b" href="b"/><item id="a" href="a"/></manifest><spine><itemref idref="n"/><itemref idref="a"/><itemref idref="b"/></spine></package>""")
                entry("OPS/nav",if(v==3) "<nav><a href='a#x'>上</a><a href='a#y'>下</a></nav>" else "<ncx><navPoint><navLabel>上</navLabel><content src='a#x'/></navPoint><navPoint><navLabel>下</navLabel><content src='a#y'/></navPoint></ncx>")
                entry("OPS/a","<html><body><p id='x'>前</p><img src='img.png'/><p>后</p><p id='y'>末</p><script>evil</script><img src='https://example.org'/></body></html>")
                entry("OPS/b","<html><body><h1>第三节</h1><p>尾</p></body></html>")
                zip.putNextEntry(ZipEntry("OPS/img.png"));android.graphics.Bitmap.createBitmap(19,10,android.graphics.Bitmap.Config.ARGB_8888).compress(android.graphics.Bitmap.CompressFormat.PNG,100,zip);zip.closeEntry()
            }
            val b=lib.book(loader.ingest(bytes.toByteArray().inputStream(),"sample.epub").bookId)
            assertEquals("青山",b.title);assertEquals("林",b.author);assertTrue(lib.resource(b,"cover").isFile)
            val toc=lib.toc(b);assertEquals(listOf("上","下","第三节"),toc.map { it.title })
            val blocks=lib.body(b,toc[0].chapterId).blocks
            assertEquals(listOf("前","","后"),blocks.map { it.text });assertEquals(19,blocks[1].width)
            val tail=lib.body(b,toc[2].chapterId).blocks
            assertEquals(listOf("heading", "paragraph"),tail.map { it.type })
            assertEquals(listOf("第三节", "尾"),tail.map { it.text })
            assertEquals("末",lib.body(b,toc[1].chapterId).blocks.single().text)
        }
    }
    @Test fun interruptedAndBroken()=runBlocking {
        val bad=object:InputStream() { override fun read():Int=throw IOException("ENOSPC") }
        for(input in listOf(bad,"bad".byteInputStream())) {
            assertTrue(runCatching { loader.ingest(input,"bad.epub") }.isFailure)
        }
        val task=launch(Dispatchers.IO) { loader.ingest(object:InputStream() { override fun read()=65 },"big.txt") }
        delay(40);task.cancelAndJoin();assertTrue(lib.books.listFiles()!!.isEmpty())
    }
    @Test fun recoverInterruptedImport()=runBlocking {
        val data="第一章 岸边\n花开。".toByteArray()
        val b=lib.book(loader.ingest(data.inputStream(),"岸边.txt").bookId)
        val ch=lib.body(b,lib.toc(b).single().chapterId)
        val a=Anchor(b.id,1,ch.chapterId,ch.blocks.last().id,1,operationId="before")
        lib.save(a);val mark=lib.save(a,true)
        val cache=work.resolve("cache").apply { mkdirs() }
        val isolated=object:android.content.ContextWrapper(context) { override fun getCacheDir()=cache }
        val parts=listOf(".import-",".index-").map { java.nio.file.Files.createTempDirectory(lib.books.toPath(),it).toFile().apply { resolve("fragment").writeText("碎片") } }
        val upload=File.createTempFile("upload-",".part",cache)
        val other=lib.books.resolve(".orphan-keep").apply { mkdirs() }
        val restarted=LocalImporter(isolated,lib)
        restarted.prepare()
        assertTrue(parts.none { it.exists() });assertFalse(upload.exists());assertTrue(other.exists())
        val active=File.createTempFile("upload-",".part",cache)
        restarted.prepare();assertTrue(active.exists())
        assertArrayEquals(data,lib.books.resolve("${b.id}/original.txt").readBytes())
        assertEquals(mark.id,lib.marks(b).single().id);assertEquals(1,lib.position(b).charOffset)
    }
    @Test fun fullDatabaseRollsBackImport()=runBlocking {
        val original="第一章 旧书\n这段文字应保留。".toByteArray()
        val book=loader.ingest(original.inputStream(),"旧书.txt").bookId
        val sql=db.openHelper.writableDatabase
        // 限制独立测试库的可用页数，让 SQLite 在真实索引提交中触发 SQLITE_FULL。
        fun pragma(q:String)=sql.query("PRAGMA $q").use { it.moveToFirst();it.getLong(0) }
        val pages=pragma("page_count")
        assertEquals(pages,pragma("max_page_count=$pages"))
        val data=(1..120).joinToString("\n") { "第${it}章 旅途\n今天也在赶路。" }.toByteArray()
        val failed=runCatching { loader.ingest(data.inputStream(),"新书.txt") }.exceptionOrNull()
        assertTrue(failed.toString(),failed is android.database.sqlite.SQLiteFullException)
        assertTrue(importError(failed as android.database.sqlite.SQLiteFullException).contains("空间不足"))
        assertEquals(listOf(book),lib.books.list().orEmpty().toList())
        assertArrayEquals(original,lib.books.resolve("$book/original.txt").readBytes())
        assertEquals(1,lib.toc(lib.book(book)).size)
        pragma("max_page_count=${pages+1024}")
        assertEquals(120,loader.ingest(data.inputStream(),"新书.txt").chapters)
    }
    @Test fun large()=runBlocking {
        val file=work.resolve("big.txt")
        file.bufferedWriter().use { w -> repeat(10240) { w.write("山".repeat(1024));w.newLine() } }
        val start=System.currentTimeMillis();var peak=0L
        val sample=launch(Dispatchers.Default) { while(isActive) { val rt=Runtime.getRuntime();peak=maxOf(peak,rt.totalMemory()-rt.freeMemory());delay(20) } }
        val result=file.inputStream().use { loader.ingest(it,"大书.txt") };sample.cancelAndJoin()
        android.util.Log.i("LocalTest","bytes=${file.length()} ms=${System.currentTimeMillis()-start} peakHeap=$peak chapters=${result.chapters}")
        assertTrue(result.chapters>300);assertEquals(10240*1024,lib.toc(lib.book(result.bookId)).sumOf { it.chars })
    }
}
