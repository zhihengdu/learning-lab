package io.github.zhihengdu.novelreader.tts

import android.app.*
import android.content.*
import android.media.*
import android.media.session.*
import android.os.*
import android.speech.tts.*
import androidx.core.content.ContextCompat
import io.github.zhihengdu.novelreader.MainActivity
import io.github.zhihengdu.novelreader.app.ReaderApplication
import io.github.zhihengdu.novelreader.reader.*
import kotlinx.coroutines.*
import java.util.UUID

/** 只传锚点。独立于 WebView 逐章读取，所有引擎回调在主线程按代次核对。 */
class TtsService:Service() {
    private val scope=CoroutineScope(SupervisorJob()+Dispatchers.Main.immediate)
    private val lib by lazy { (application as ReaderApplication).container.library }
    private val queue=TtsQueue()
    private val audio by lazy { getSystemService(AudioManager::class.java) }
    private val manager by lazy { getSystemService(NotificationManager::class.java) }
    private val attributes=AudioAttributes.Builder().setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).setUsage(AudioAttributes.USAGE_MEDIA).build()
    private val focus=AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(attributes).setOnAudioFocusChangeListener { if(it<0)pause() }.build()
    private val noisy=object:BroadcastReceiver(){override fun onReceive(context:Context,intent:Intent){if(intent.action==AudioManager.ACTION_AUDIO_BECOMING_NOISY)pause()}}
    private lateinit var media:MediaSession
    private lateinit var engine:TextToSpeech
    private var ready=false;private var playing=false;private var testing=false
    private var book="";private var title="拾阅";private var revision=0L
    private var options=SpeechOptions();private var saved:Anchor?=null
    private var loading:Job?=null;private var sleep:Job?=null;private var pending:Anchor?=null
    private var focusHeld=false
    private var pendingDelta=0;private var pendingLast=false
    override fun onBind(intent:Intent?):IBinder?=null
    override fun onCreate(){
        super.onCreate()
        manager.createNotificationChannel(NotificationChannel("tts_service",getString(io.github.zhihengdu.novelreader.R.string.channel_tts_name),NotificationManager.IMPORTANCE_LOW))
        ContextCompat.registerReceiver(this,noisy,IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY),ContextCompat.RECEIVER_NOT_EXPORTED)
        media=MediaSession(this,"拾阅").apply {
            setCallback(object:MediaSession.Callback(){
                override fun onPause()=pause()
                override fun onPlay()=resume()
                override fun onStop()=finish("已停止")
                override fun onSkipToPrevious()=step(-1)
                override fun onSkipToNext()=step(1)
            });isActive=true
        }
        engine=TextToSpeech(applicationContext){code->scope.launch(Dispatchers.Main){
            if(code!=TextToSpeech.SUCCESS){finish("未找到可用的系统语音引擎");return@launch}
            engine.setAudioAttributes(attributes)
            engine.setOnUtteranceProgressListener(object:UtteranceProgressListener(){
                override fun onStart(id:String){scope.launch { if(queue.accepts(id)&&playing&&!testing)record() }}
                override fun onDone(id:String){scope.launch { if(queue.accepts(id)&&playing){if(testing)finish("试听结束") else step(1,true)} }}
                @Deprecated("legacy") override fun onError(id:String){failed(id)}
                override fun onError(id:String,errorCode:Int){failed(id)}
                private fun failed(id:String){scope.launch { if(queue.accepts(id))finish("朗读失败，请检查离线中文语音包") }}
            })
            ready=true;if(playing)speak()
        }}
    }
    private fun action(label:String,command:String):Notification.Action {
        val p=PendingIntent.getService(this,0,Intent(this,TtsService::class.java).setAction(command),PendingIntent.FLAG_IMMUTABLE)
        val icon=when(command){"pause"->android.R.drawable.ic_media_pause;"prev"->android.R.drawable.ic_media_previous;"next"->android.R.drawable.ic_media_next;"stop"->android.R.drawable.ic_delete;else->android.R.drawable.ic_media_play}
        return Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this,icon),label,p).build()
    }
    private fun notification(message:String):Notification {
        val open=PendingIntent.getActivity(this,0,Intent(this,MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this,"tts_service").setSmallIcon(android.R.drawable.ic_media_play).setContentTitle(title).setContentText(message)
            .setContentIntent(open).setOnlyAlertOnce(true).setOngoing(playing)
            .addAction(action("上一句","prev")).addAction(if(playing)action("暂停","pause") else action("继续","resume"))
            .addAction(action("下一句","next")).addAction(action("停止","stop"))
            .setStyle(Notification.MediaStyle().setMediaSession(media.sessionToken).setShowActionsInCompactView(0,1,2)).build()
    }
    private fun publish(state:String,message:String){
        TtsController.state.value=SpeechState(book,state,message,saved,queue.current()?.text?.length?:0)
        media.setPlaybackState(PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_SKIP_TO_PREVIOUS or PlaybackState.ACTION_SKIP_TO_NEXT or PlaybackState.ACTION_STOP)
            .setState(if(playing)PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED,PlaybackState.PLAYBACK_POSITION_UNKNOWN,options.rate).build())
        manager.notify(1002,notification(message))
    }
    override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int {
        val cmd=intent?.action
        val args=intent?.getStringExtra("args")?:"{}"
        if(cmd=="play"||cmd=="test"){
            startForeground(1002,notification("准备离线语音"))
            interrupt();session++;book=intent.getStringExtra("book").orEmpty();saved=null;testing=cmd=="test";playing=true
            options=codec.decodeFromString(args);timer();publish(if(testing)"testing" else "loading","准备离线语音")
            if(testing)speak() else {val a=codec.decodeFromString<Anchor>(args);revision=a.baseRevision;load(a)}
        }else if(book.isEmpty())stopSelf()
        else if(intent?.getStringExtra("book")?.let { it!=book }!=true)when(cmd){
            "pause"->pause();"resume"->resume();"stop"->finish("已停止")
            "next"->step(1);"prev"->step(-1);"nextChapter"->step(1,chapter=true);"prevChapter"->step(-1,chapter=true)
            "settings"->{val before=options;options=codec.decodeFromString(args);if(before.timer!=options.timer)timer();if(playing&&(options.pitch!=before.pitch||options.rate!=before.rate||options.voice!=before.voice))speak()}
        }
        return START_NOT_STICKY
    }
    private fun timer(){
        sleep?.cancel()
        if(options.timer in listOf(15,30,60))sleep=scope.launch {delay(options.timer*60000L);finish("定时结束")}
    }
    private fun load(a:Anchor,delta:Int=0,last:Boolean=false){
        interrupt();pending=a;pendingDelta=delta;pendingLast=last
        loading=scope.launch {
            try{
                val b=lib.book(book);val toc=lib.toc(b);var i=toc.indexOfFirst { it.chapterId==a.chapterId }
                require(i>=0 && b.contentVersion==a.contentVersion);i+=delta
                while(i in toc.indices){
                    val item=toc[i];val body=lib.body(b,item.chapterId)
                    val sentences=withContext(Dispatchers.Default){SentenceSplitter.split(body)}
                    if(sentences.isNotEmpty()){
                        title=b.title+" · "+item.title
                        media.setMetadata(MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,title).build())
                        val pos=if(a.chapterId==body.chapterId)a else Anchor(book,b.contentVersion,item.chapterId)
                        queue.set(sentences,pos,last);pending=null;loading=null;speak();return@launch
                    }
                    if((!options.auto||options.timer==-1)&&delta==0)break
                    i+=if(delta<0)-1 else 1
                }
                finish(if(delta<0)"已是开篇" else "朗读结束")
            }catch(e:CancellationException){throw e}catch(e:Exception){finish("无法读取本章，请重新打开本书")}
        }
    }
    private fun speak(){
        if(!ready||!playing||(!testing&&pending!=null))return
        val text=if(testing)"拾阅，试一试现在的语速和声音。" else queue.current()?.text?:return
        val voices=TtsController.voices(engine)
        val voice=voices.find { it.name==options.voice }?:voices.firstOrNull()?:return finish("请在系统设置中安装离线中文语音包")
        if(!focusHeld)focusHeld=audio.requestAudioFocus(focus)==AudioManager.AUDIOFOCUS_REQUEST_GRANTED
        if(!focusHeld)return pause()
        if(engine.setVoice(voice)!=TextToSpeech.SUCCESS || engine.voice?.isNetworkConnectionRequired!=false)return finish("本地声音不可用")
        engine.setPitch(options.pitch.coerceIn(.5f,2f))
        engine.setSpeechRate(options.rate.coerceIn(.5f,2.5f))
        if(engine.speak(text,TextToSpeech.QUEUE_FLUSH,null,queue.token())!=TextToSpeech.SUCCESS)finish("无法朗读，请检查语音包")
    }
    private val saves=kotlinx.coroutines.sync.Mutex()
    private var session=0L
    private fun record(){
        val a=queue.current()?.anchor?:return;val current=session
        scope.launch {
            saves.lock()
            try{
                if(current!=session)return@launch
                val result=lib.save(a.copy(operationId=UUID.randomUUID().toString(),baseRevision=revision))
                if(current!=session)return@launch
                saved=result;revision=result.revision
                if(!playing && TtsController.state.value.state=="idle")return@launch
                if(playing)publish("playing","正在朗读 · 第 ${a.paragraphIndex+1} 段") else publish("paused","已暂停")
            }catch(e:Conflict){if(current==session)finish("另一设备已更新，请选择阅读位置")}
            catch(e:CancellationException){throw e}catch(e:Exception){if(current==session)finish("进度未保存，请检查书籍")}
            finally{saves.unlock()}
        }
    }
    private fun step(d:Int,automatic:Boolean=false,chapter:Boolean=false){
        if(testing||pending!=null)return
        val a=queue.current()?.anchor?:return
        playing=true
        if(!chapter&&queue.step(d))speak()
        else if(automatic&&(!options.auto||options.timer==-1))finish("本章结束")
        else load(a,d,!chapter&&d<0)
    }
    private fun interrupt(){queue.invalidate();loading?.cancel();loading=null;if(ready)engine.stop()}
    private fun release(){if(focusHeld)audio.abandonAudioFocusRequest(focus);focusHeld=false}
    private fun pause(){
        if(!playing)return
        if(testing)return finish("试听结束")
        playing=false;interrupt();release();publish("paused","已暂停")
    }
    private fun resume(){if(!playing){playing=true;pending?.let { load(it,pendingDelta,pendingLast) }?:speak()}}
    private fun finish(message:String){
        playing=false;interrupt();release();sleep?.cancel();TtsController.state.value=SpeechState(book,"idle",message,saved)
        stopForeground(STOP_FOREGROUND_REMOVE);stopSelf()
    }
    override fun onDestroy(){
        scope.cancel();release();unregisterReceiver(noisy);engine.stop();engine.shutdown();media.release();super.onDestroy()
    }
}
