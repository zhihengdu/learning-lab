package io.github.zhihengdu.novelreader.data.db

import androidx.room.*
import kotlinx.coroutines.flow.Flow

enum class Kind { ONLINE, TXT, EPUB, CACHE }

@Entity(indices=[Index("inShelf", "updatedAt")])
data class Book(@PrimaryKey val id:String, val title:String, val author:String?, val kind:Kind,
                val coverPath:String?=null, val inShelf:Boolean=false, val activeSourceId:String,
                val createdAt:Long=System.currentTimeMillis(), val updatedAt:Long=createdAt, @ColumnInfo(defaultValue="1") val contentVersion:Int=1, val previousSource:String?=null)

@Entity(foreignKeys=[ForeignKey(Book::class,["id"],["bookId"],onDelete=ForeignKey.CASCADE)],
    indices=[Index("bookId"), Index("bookId","detailUrl",unique=true)])
data class BookSource(@PrimaryKey val id:String,val bookId:String,val host:String,
                      val detailUrl:String?=null,val catalogUrl:String?=null,val ruleId:String?=null,
                      val lastSuccessAt:Long?=null)

@Entity(foreignKeys=[ForeignKey(BookSource::class,["id"],["sourceId"],onDelete=ForeignKey.CASCADE)],
    indices=[Index("sourceId","ordinal"), Index("sourceId","url",unique=true), Index("sourceId","localRef",unique=true)])
data class Chapter(@PrimaryKey val id:String,val sourceId:String,val ordinal:Int,val title:String,
                   val normalizedTitle:String=title,val url:String?=null,val localRef:String?=null, @ColumnInfo(defaultValue="0") val chars:Int=0)

@Entity(foreignKeys=[ForeignKey(Chapter::class,["id"],["chapterId"],onDelete=ForeignKey.CASCADE)],
    indices=[Index("pinned","lastAccess")])
data class ChapterContent(@PrimaryKey val chapterId:String,val filePath:String,val contentHash:String,
                          val byteSize:Long,val complete:Boolean,val pinned:Boolean,val lastAccess:Long=System.currentTimeMillis())

@Entity(foreignKeys=[ForeignKey(Book::class,["id"],["bookId"],onDelete=ForeignKey.CASCADE),
    ForeignKey(Chapter::class,["id"],["chapterId"],onDelete=ForeignKey.CASCADE)],indices=[Index("chapterId")])
data class ReadingProgress(@PrimaryKey val bookId:String,val chapterId:String,val paragraphIndex:Int,
                           val charOffset:Int,val anchorText:String,val percent:Float,val revision:Long,
                           val blockId:String?=null, @ColumnInfo(defaultValue="'read'") val mode:String="read",
                           val updatedAt:Long=System.currentTimeMillis())

@Entity(foreignKeys=[ForeignKey(Book::class,["id"],["bookId"],onDelete=ForeignKey.CASCADE),
    ForeignKey(Chapter::class,["id"],["chapterId"],onDelete=ForeignKey.CASCADE)],indices=[Index("bookId"),Index("chapterId")])
data class Bookmark(@PrimaryKey val id:String,val bookId:String,val chapterId:String,val name:String,
                    val paragraphIndex:Int,val charOffset:Int,val blockId:String?=null,val createdAt:Long=System.currentTimeMillis())

@Entity(foreignKeys=[ForeignKey(Book::class,["id"],["bookId"],onDelete=ForeignKey.CASCADE)],indices=[Index("updatedAt")])
data class History(@PrimaryKey val bookId:String,val updatedAt:Long)

@Dao
interface ReaderDao {
    @Upsert suspend fun put(book:Book)
    @Upsert suspend fun put(source:BookSource)
    @Upsert suspend fun put(chapter:Chapter)
    @Upsert suspend fun put(chapters:List<Chapter>)
    @Upsert suspend fun put(content:ChapterContent)
    @Upsert suspend fun put(progress:ReadingProgress)
    @Upsert suspend fun put(history:History)
    @Upsert suspend fun put(bookmark:Bookmark)
    @Query("SELECT * FROM Book WHERE inShelf=1 AND kind!='ONLINE' ORDER BY updatedAt DESC") fun shelf():Flow<List<Book>>
    @Query("SELECT b.* FROM Book b JOIN History h ON b.id=h.bookId WHERE b.kind!='ONLINE' ORDER BY h.updatedAt DESC") fun history():Flow<List<Book>>
    @Query("DELETE FROM History WHERE :id IS NULL OR bookId=:id") suspend fun forget(id:String?)
    @Query("SELECT * FROM Book WHERE id=:id") suspend fun book(id:String):Book?
    @Query("UPDATE Book SET inShelf=:added, updatedAt=:now WHERE id=:id") suspend fun shelve(id:String,added:Boolean,now:Long):Int
    @Query("SELECT * FROM BookSource WHERE id=:id") suspend fun source(id:String):BookSource?
    @Query("SELECT * FROM Chapter WHERE sourceId=:id ORDER BY ordinal") suspend fun chapters(id:String):List<Chapter>
    @Query("SELECT COUNT(*) FROM Chapter WHERE sourceId=:id") suspend fun count(id:String):Int
    @Query("SELECT * FROM Chapter WHERE sourceId=:id ORDER BY ordinal LIMIT 1") suspend fun firstChapter(id:String):Chapter?
    @Query("SELECT c.* FROM Chapter c JOIN ChapterContent t ON t.chapterId=c.id WHERE c.sourceId=:id ORDER BY c.ordinal") suspend fun cached(id:String):List<Chapter>
    @Query("SELECT * FROM Chapter WHERE id=:id") suspend fun chapter(id:String):Chapter?
    @Query("SELECT * FROM ChapterContent WHERE chapterId=:id") suspend fun content(id:String):ChapterContent?
    @Query("SELECT * FROM ReadingProgress WHERE bookId=:id") suspend fun position(id:String):ReadingProgress?
    @Query("SELECT * FROM ReadingProgress WHERE bookId=:id") fun observePosition(id:String):Flow<ReadingProgress?>
    @Query("SELECT * FROM Bookmark WHERE bookId=:id ORDER BY createdAt DESC") fun marks(id:String):Flow<List<Bookmark>>
    @Query("DELETE FROM Bookmark WHERE id=:id AND bookId=:bookId") suspend fun unmark(bookId:String,id:String)
    @Query("SELECT * FROM ReadingProgress") fun positions():Flow<List<ReadingProgress>>
    @Query("SELECT * FROM Bookmark WHERE bookId=:id") suspend fun bookmarks(id:String):List<Bookmark>
    @Query("SELECT * FROM Operation WHERE bookId=:book AND op=:op") suspend fun operation(book:String,op:String):Operation?
    @Insert suspend fun record(op:Operation)
}

@Entity(primaryKeys=["bookId","op"])
data class Operation(val bookId:String,val op:String,val revision:Long)

@Database(entities=[Book::class,BookSource::class,Chapter::class,ChapterContent::class,ReadingProgress::class,
    Bookmark::class,History::class,Operation::class],version=2,exportSchema=true)
abstract class ReaderDb : RoomDatabase() {
    abstract fun dao():ReaderDao
    companion object {
        // 不改动旧版离线文件、书目 ID 和关联表，废弃的表留在原库。
        val upgrade = object:androidx.room.migration.Migration(1,2) {
            override fun migrate(db:androidx.sqlite.db.SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE Book ADD contentVersion INTEGER NOT NULL DEFAULT 1")
                db.execSQL("ALTER TABLE Book ADD previousSource TEXT")
                db.execSQL("ALTER TABLE Chapter ADD chars INTEGER NOT NULL DEFAULT 0")
                db.execSQL("ALTER TABLE ReadingProgress ADD blockId TEXT")
                db.execSQL("ALTER TABLE ReadingProgress ADD mode TEXT NOT NULL DEFAULT 'read'")
                db.execSQL("ALTER TABLE Bookmark ADD blockId TEXT")
                db.execSQL("CREATE TABLE Operation (bookId TEXT NOT NULL, op TEXT NOT NULL, revision INTEGER NOT NULL, PRIMARY KEY(bookId,op))")
                db.execSQL("UPDATE ChapterContent SET pinned=1")
                db.execSQL("""UPDATE Book SET activeSourceId=COALESCE((
                    SELECT s.id FROM BookSource s JOIN Chapter c ON c.sourceId=s.id
                    JOIN ChapterContent t ON t.chapterId=c.id JOIN Book b ON b.id=s.bookId
                    LEFT JOIN ReadingProgress p ON p.bookId=b.id WHERE b.id=Book.id
                    ORDER BY (c.id=p.chapterId) DESC, (s.id=b.activeSourceId) DESC, c.ordinal LIMIT 1
                    ),activeSourceId) WHERE kind='ONLINE'""")
                db.execSQL("""UPDATE Book SET kind='CACHE',inShelf=1 WHERE kind='ONLINE' AND EXISTS
                    (SELECT 1 FROM Chapter c JOIN ChapterContent t ON t.chapterId=c.id WHERE c.sourceId=Book.activeSourceId)""")
            }
        }
    }
}
