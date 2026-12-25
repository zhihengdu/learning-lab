package io.github.zhihengdu.novelreader

import androidx.room.Room
import androidx.test.platform.app.InstrumentationRegistry
import io.github.zhihengdu.novelreader.data.db.*
import io.github.zhihengdu.novelreader.data.repository.*
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.flow.first
import org.json.JSONObject
import org.junit.Test
import org.junit.Assert.*
import java.util.UUID

class MigrationTest {
    @Test fun preserveCacheAndReadingState() = runBlocking {
        val test = InstrumentationRegistry.getInstrumentation()
        val app = test.targetContext
        val name = "migration-${UUID.randomUUID()}"
        val dir = app.cacheDir.resolve(name).apply { mkdirs() }
        val chapters = dir.resolve("chapters").apply { mkdirs() }
        val data = "小舟\n山色远。".toByteArray()
        chapters.resolve("legacy").writeBytes(data)
        try {
            val schema = test.context.assets.open("${ReaderDb::class.java.name}/1.json").bufferedReader().use { it.readText() }
            val entities = JSONObject(schema).getJSONObject("database").getJSONArray("entities")
            app.openOrCreateDatabase(name,0,null).use { old ->
                for (i in 0 until entities.length()) {
                    val table = entities.getJSONObject(i)
                    fun applySql(item:JSONObject) = old.execSQL(item.getString("createSql").replace("\${TABLE_NAME}",table.getString("tableName")))
                    applySql(table)
                    val indices = table.optJSONArray("indices") ?: continue
                    for (j in 0 until indices.length()) applySql(indices.getJSONObject(j))
                }
                old.execSQL("INSERT INTO Book VALUES('b','旧藏',NULL,'ONLINE',NULL,0,'other',1,2)")
                old.execSQL("INSERT INTO BookSource(id,bookId,host) VALUES('local','b','')")
                old.execSQL("INSERT INTO Chapter(id,sourceId,ordinal,title,normalizedTitle) VALUES('c','local',6,'山','山')")
                old.execSQL("INSERT INTO ChapterContent VALUES('c','legacy','${data.digest()}',${data.size},1,0,3)")
                old.execSQL("INSERT INTO ReadingProgress VALUES('b','c',1,1,'色远。',0.8,15,4)")
                old.execSQL("INSERT INTO Bookmark VALUES('m','b','c','山',1,1,4)")
                old.execSQL("INSERT INTO History VALUES('b',4)")
                old.version = 1
            }
            repeat(2) {
                val db = Room.databaseBuilder(app,ReaderDb::class.java,name).addMigrations(ReaderDb.upgrade).build()
                try {
                    val lib = Library(db,chapters); val b = lib.shelf.first().single()
                    assertEquals(Kind.CACHE,b.kind); assertEquals(b,lib.history.first().single())
                    val ch = lib.body(b,lib.toc(b).single().chapterId)
                    assertEquals(0,ch.ordinal); assertEquals("山色远。",ch.blocks.last().text)
                    assertEquals(15L,lib.position(b).revision); assertEquals(1,lib.position(b).charOffset)
                    assertEquals("m",lib.marks(b).single().id); assertTrue(lib.dao.content("c")!!.pinned)
                } finally { db.close() }
            }
        } finally { app.deleteDatabase(name); dir.deleteRecursively() }
    }
}
