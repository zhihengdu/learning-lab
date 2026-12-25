package io.github.zhihengdu.novelreader.app

import android.app.Application
import androidx.room.Room
import androidx.datastore.preferences.preferencesDataStoreFile
import io.github.zhihengdu.novelreader.data.db.ReaderDb
import io.github.zhihengdu.novelreader.data.preferences.ReaderSettings
import io.github.zhihengdu.novelreader.data.repository.Library
import io.github.zhihengdu.novelreader.importer.LocalImporter
import io.github.zhihengdu.novelreader.lan.*
import kotlinx.coroutines.*

class ReaderApplication : Application() { val container by lazy { AppContainer(this) } }
class AppContainer(val app:Application) {
    private val database=Room.databaseBuilder(app,ReaderDb::class.java,"reader.db").addMigrations(ReaderDb.upgrade).build()
    val library=Library(database,app.filesDir.resolve("chapters"))
    val settings=ReaderSettings(app.preferencesDataStoreFile("reader"))
    val appScope=CoroutineScope(SupervisorJob()+Dispatchers.IO)
    val importer=LocalImporter(app,library)
    init { appScope.launch { importer.prepare() } }
    val api=LocalApi(app,library)
    val lanManager=LanManager(this)
}
