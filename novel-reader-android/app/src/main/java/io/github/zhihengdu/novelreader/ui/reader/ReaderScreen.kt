package io.github.zhihengdu.novelreader.ui.reader

import android.annotation.SuppressLint
import android.view.WindowManager
import android.webkit.*
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import io.github.zhihengdu.novelreader.MainActivity
import io.github.zhihengdu.novelreader.app.AppContainer
import io.github.zhihengdu.novelreader.data.preferences.PreferencesState
import kotlinx.coroutines.*
import org.json.JSONObject
import io.github.zhihengdu.novelreader.tts.TtsController
import io.github.zhihengdu.novelreader.reader.codec
import kotlinx.serialization.encodeToString
import android.speech.tts.TextToSpeech
import android.content.Intent

private const val ORIGIN="https://appassets.androidplatform.net"
@SuppressLint("SetJavaScriptEnabled")
@Composable fun ReaderScreen(c:AppContainer,book:String,prefs:PreferencesState,panel:String,open:(String)->Unit,close:()->Unit) {
    val activity=androidx.activity.compose.LocalActivity.current as MainActivity
    val currentOpen by rememberUpdatedState(open)
    var probe by remember { mutableStateOf<TextToSpeech?>(null) }
    LaunchedEffect(book) {
        val other=TtsController.state.value.book
        if(other.isNotEmpty() && other!=book && TtsController.state.value.state!="idle")TtsController.send(activity,other,"stop")
        withContext(Dispatchers.IO) { c.library.dao.put(io.github.zhihengdu.novelreader.data.db.History(book,System.currentTimeMillis())) }
    }
    var fontCallback by remember { mutableStateOf<ValueCallback<Array<android.net.Uri>>?>(null) }
    val picker=androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.OpenDocument()) { uri ->
        fontCallback?.onReceiveValue(uri?.let { arrayOf(it) });fontCallback=null
    }
    val web=remember(book) {
        WebView(activity).apply {
            settings.apply {
                javaScriptEnabled=true;domStorageEnabled=true;allowFileAccess=false;allowContentAccess=false
                blockNetworkLoads=true;setSupportZoom(true);builtInZoomControls=true;displayZoomControls=false
                textZoom=(100*resources.configuration.fontScale).toInt()
            }
            webChromeClient=object:WebChromeClient() {
                override fun onShowFileChooser(webView:WebView,callback:ValueCallback<Array<android.net.Uri>>,params:FileChooserParams):Boolean {
                    fontCallback?.onReceiveValue(null);fontCallback=callback
                    picker.launch(arrayOf("font/*","application/octet-stream","application/x-font-ttf","application/x-font-opentype"));return true
                }
            }
            webViewClient=object:WebViewClient() {
                override fun shouldOverrideUrlLoading(view:WebView,request:WebResourceRequest)=
                    request.isForMainFrame || !request.url.toString().startsWith("blob:$ORIGIN/")
                override fun shouldInterceptRequest(view:WebView,request:WebResourceRequest):WebResourceResponse {
                    val url=request.url
                    if(url.scheme!="https" || url.authority!="appassets.androidplatform.net" || request.method!="GET") return WebResourceResponse("text/plain","utf-8",null)
                    val r=runBlocking { c.api.request(url.path.orEmpty()) }
                    return WebResourceResponse(r.mime,"UTF-8",r.status,if(r.status==200) "OK" else "Error",mapOf("Cache-Control" to "no-store"),r.stream?.inputStream()?:r.bytes.inputStream())
                }
            }
            val view=this
            addJavascriptInterface(object {
                @JavascriptInterface fun preferences()=codec.encodeToString(prefs)
                @JavascriptInterface fun playback()=codec.encodeToString(TtsController.state.value)
                @JavascriptInterface fun speech(action:String,json:String){
                    if(json.length>16384)return
                    view.post {
                        when(action){
                            "install"->runCatching { activity.startActivity(Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA)) }
                                .onFailure { activity.startActivity(Intent(android.provider.Settings.ACTION_SETTINGS)) }
                            "voices"->if(probe==null)probe=TextToSpeech(activity.applicationContext){ code->view.post {
                                val list=if(code==TextToSpeech.SUCCESS)probe?.let { TtsController.voices(it).map { v->v.name } }.orEmpty() else emptyList()
                                view.evaluateJavascript("window.localVoices(${codec.encodeToString(list)})",null)
                                probe?.shutdown();probe=null
                            } }
                            else->TtsController.send(activity,book,action,json)
                        }
                    }
                }
                @JavascriptInterface fun openBook(id:String) { view.post { currentOpen(id) } }
                @JavascriptInterface fun exit() { view.post { close() } }
                @JavascriptInterface fun write(seq:Int,path:String,method:String,json:String) {
                    if(!path.startsWith("/api/v1/books/$book/") || json.length>16384) return
                    c.appScope.launch {
                        val r=c.api.request(path,method,json)
                        view.post { view.evaluateJavascript("window.reply($seq,${r.status},${JSONObject.quote(r.bytes.decodeToString())})",null) }
                    }
                }
            },"Shiyue")
            loadUrl("$ORIGIN/?book=$book&resume=1&panel=$panel")
        }
    }
    DisposableEffect(web,prefs.volumeKeys,prefs.brightness,prefs.keepAwake) {
        val win=activity.window;val old=win.attributes.screenBrightness
        if(prefs.keepAwake) win.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        win.attributes=win.attributes.apply { screenBrightness=prefs.brightness }
        if(prefs.volumeKeys) activity.onVolumeKey={ prev->web.evaluateJavascript("window.turn(${if(prev) -1 else 1})",null);true }
        onDispose { activity.onVolumeKey=null;win.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);win.attributes=win.attributes.apply { screenBrightness=old } }
    }
    DisposableEffect(web) { onDispose { fontCallback?.onReceiveValue(null);fontCallback=null;probe?.shutdown();probe=null;web.removeJavascriptInterface("Shiyue");web.destroy() } }
    AndroidView({ web },Modifier.safeDrawingPadding().fillMaxSize())
}
