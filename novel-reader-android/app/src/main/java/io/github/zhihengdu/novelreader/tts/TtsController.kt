package io.github.zhihengdu.novelreader.tts

import android.content.*
import android.speech.tts.*
import io.github.zhihengdu.novelreader.reader.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.serialization.Serializable

@Serializable data class SpeechOptions(val voice:String="",val rate:Float=1f,val pitch:Float=1f,val timer:Int=0,val auto:Boolean=true)
@Serializable data class SpeechState(val book:String="",val state:String="idle",val message:String="",val at:Anchor?=null,val length:Int=0)
object TtsController {
    val state=MutableStateFlow(SpeechState())
    fun voices(tts:TextToSpeech)=tts.voices.orEmpty().filter {
        it.locale.language in setOf("zh","cmn","yue") && !it.isNetworkConnectionRequired && TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty()
    }.sortedByDescending { it.locale.country=="CN" }
    fun send(context:Context,book:String,action:String,json:String="{}") {
        val intent=Intent(context,TtsService::class.java).setAction(action).putExtra("book",book).putExtra("args",json)
        if(action=="play" || action=="test")context.startForegroundService(intent)
        else if(action in listOf("pause","stop") || state.value.book==book && state.value.state in listOf("playing","paused","loading","testing"))context.startService(intent)
    }
}
