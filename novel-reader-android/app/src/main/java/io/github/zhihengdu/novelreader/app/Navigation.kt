package io.github.zhihengdu.novelreader.app

import android.net.Uri
import androidx.activity.compose.*
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import io.github.zhihengdu.novelreader.data.preferences.PreferencesState
import io.github.zhihengdu.novelreader.importer.TextIndex
import io.github.zhihengdu.novelreader.importer.importError
import io.github.zhihengdu.novelreader.ui.bookshelf.Shelf
import io.github.zhihengdu.novelreader.ui.reader.ReaderScreen
import io.github.zhihengdu.novelreader.ui.settings.*
import kotlinx.coroutines.*

@Composable fun ReaderNavigation() {
    val c=(LocalContext.current.applicationContext as ReaderApplication).container
    var page by rememberSaveable { mutableStateOf("书架") }
    var id by rememberSaveable { mutableStateOf<String?>(null) }
    val settings by c.settings.state.collectAsState(PreferencesState())
    val books by c.library.shelf.collectAsState(emptyList())
    val history by c.library.history.collectAsState(emptyList())
    var batch by remember { mutableStateOf<List<Uri>>(emptyList()) }
    var notice by remember { mutableStateOf("") }
    val picker=rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { batch=it }
    val scope=rememberCoroutineScope()
    fun act(block:suspend ()->Unit) { scope.launch { try { block() } catch(e:Exception) { notice=e.message.orEmpty() } } }
    val dark=isSystemInDarkTheme()
    MaterialTheme(colorScheme=if(dark) darkColorScheme(primary=Color(0xff9ed7c1)) else lightColorScheme(primary=Color(0xff226553),background=Color(0xfffaf8f2),surface=Color(0xfffaf8f2))) {
        Surface(Modifier.fillMaxSize()) {
            BackHandler(id!=null || page!="书架") { if(id!=null) id=null else page="书架" }
            val reading=id
            if(reading!=null) ReaderScreen(c,reading,settings) { id=null }
            else Column(Modifier.safeDrawingPadding().padding(horizontal=16.dp)) {
                Row(Modifier.fillMaxWidth().padding(vertical=12.dp),horizontalArrangement=Arrangement.SpaceBetween) {
                    Text("拾阅",style=MaterialTheme.typography.headlineMedium)
                    listOf("书架","历史","设置").forEach { name -> TextButton({page=name}) { Text(if(page==name) "· $name" else name) } }
                }
                if(page=="共享") { TextButton({page="书架"}) { Text("‹ 返回书架") };Sharing(c,history.firstOrNull { it.inShelf }?.id?:books.firstOrNull()?.id) }
                else if(page=="设置") PreferencesScreen(c,settings)
                else {
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                        Button({ picker.launch(arrayOf("*/*")) }) { Text("导入书籍") }
                        OutlinedButton({ page="共享" }) { Text("局域网传书") }
                    }
                    if(notice.isNotEmpty()) Text(notice,Modifier.clickable { notice="" }.padding(8.dp))
                    Shelf(c.library,if(page=="历史") history else books,history,page=="历史",{id=it},::act)
                }
            }
            if(batch.isNotEmpty()) ImportDialog(c,batch,{notice=it},{batch=emptyList()})
        }
    }
}

@Composable private fun ImportDialog(c:AppContainer,files:List<Uri>,message:(String)->Unit,close:()->Unit) {
    var cs by remember { mutableStateOf<String?>(null) };var preview by remember { mutableStateOf("") }
    var at by remember { mutableIntStateOf(0) };var job by remember { mutableStateOf<Job?>(null) }
    var error by remember { mutableStateOf("") };val scope=rememberCoroutineScope()
    val uri=files[at];val name=remember(uri) { runCatching { c.importer.name(uri) }.getOrDefault("未知文件") }
    LaunchedEffect(uri,cs) {
        preview=if(name.endsWith(".txt",true)) runCatching { val (enc,s)=c.importer.preview(uri,cs);"$enc · $s" }.getOrDefault("无法预览") else ""
    }
    fun cancel() { job?.cancel();close() }
    fun run(skip:Boolean) {
        job=scope.launch {
            error=""
            try {
                for(n in at+(if(skip) 1 else 0) until files.size) {
                    at=n;val result=c.importer.import(files[n],cs);cs=null
                    message("${result.title} · ${if(result.duplicate) "已在书架" else "已导入 ${result.chapters} 章"}")
                };close()
            } catch(e:CancellationException) { throw e } catch(e:Exception) { error=importError(e) } finally { job=null }
        }
    }
    AlertDialog(onDismissRequest=::cancel,title={Text("导入 ${at+1} / ${files.size}")},text={Column(Modifier.verticalScroll(rememberScrollState())) {
        Text(name);if(preview.isNotEmpty()) {
            Row(Modifier.horizontalScroll(rememberScrollState())) { (listOf(null)+TextIndex.encodings).forEach { v -> TextButton({cs=v},enabled=job==null) { Text((if(cs==v) "✓ " else "")+(v?:"自动")) } } }
            Text(preview,maxLines=6)
        }
        if(job!=null) LinearProgressIndicator()
        if(error.isNotEmpty()) { Text(error);TextButton({cs=null;run(true)}) { Text("跳过此文件") } }
    }},confirmButton={ TextButton({run(false)},enabled=job==null) { Text(if(error.isBlank()) "开始导入" else "重试") } },dismissButton={TextButton(::cancel) { Text("取消") }})
}
