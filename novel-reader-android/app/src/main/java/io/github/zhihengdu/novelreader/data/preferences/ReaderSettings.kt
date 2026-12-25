package io.github.zhihengdu.novelreader.data.preferences

import androidx.datastore.preferences.core.*
import java.io.File
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.map
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

@Serializable data class PreferencesState(
    val theme:Int=0, val font:Int=20, val lineHeight:Float=1.7f, val spacing:Int=12, val margin:Int=20,
    val paged:Boolean=false, val volumeKeys:Boolean=false, val keepAwake:Boolean=false,
    val brightness:Float=-1f,val ttsRate:Float=1f,val pitch:Float=1f,val voice:String="",
    val autoSeconds:Int=12,val ttsAutoNext:Boolean=false,val ttsStopAtChapterEnd:Boolean=false,
    val imported:Boolean=false

)

class ReaderSettings(file:File, scope:CoroutineScope=CoroutineScope(SupervisorJob()+Dispatchers.IO)) {
    private val store = PreferenceDataStoreFactory.create(scope=scope) { file }
    private val key = stringPreferencesKey("reader")
    private val json=Json { ignoreUnknownKeys=true; encodeDefaults=true }
    private fun decode(p:Preferences):PreferencesState {
        val raw=p[key] ?: return PreferencesState()
        val state=json.decodeFromString<PreferencesState>(raw)
        return if("\"imported\"" in raw) state else state.copy(imported=true)
    }
    val state = store.data.map(::decode)
    suspend fun update(change:(PreferencesState)->PreferencesState) {
        store.edit { it[key] = json.encodeToString(change(decode(it))) }
    }
}
