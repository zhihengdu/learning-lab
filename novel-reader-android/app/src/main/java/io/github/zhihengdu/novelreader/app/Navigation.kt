package io.github.zhihengdu.novelreader.app

import android.net.Uri
import androidx.compose.ui.Alignment
import androidx.compose.ui.res.painterResource
import io.github.zhihengdu.novelreader.R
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
    var panel by rememberSaveable { mutableStateOf("") }
    val settings by c.settings.state.collectAsState(PreferencesState())
    val books by c.library.shelf.collectAsState(emptyList())
    val history by c.library.history.collectAsState(emptyList())
    var batch by remember { mutableStateOf<List<Uri>>(emptyList()) }
    var notice by remember { mutableStateOf("") }
    val picker=rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { batch=it }
    val scope=rememberCoroutineScope()
    fun act(block:suspend ()->Unit) { scope.launch { try { block() } catch(e:Exception) { notice=e.message.orEmpty() } } }
    var grid by rememberSaveable { mutableStateOf(true) }
    val dark=isSystemInDarkTheme()
    MaterialTheme(colorScheme=if(dark) darkColorScheme(primary=Color(0xff9ed7c1)) else lightColorScheme(primary=Color(0xff226553),background=Color(0xfff3f3ed),surface=Color(0xfff3f3ed),surfaceContainerLowest=Color(0xfffffef9),onSurfaceVariant=Color(0xff626960),secondaryContainer=Color(0xffe0ede6))) {
        Surface(Modifier.fillMaxSize()) {
            BackHandler(id!=null || page!="书架") { if(id!=null) id=null else page="书架" }
            val reading=id
            if(reading!=null) key(reading) {
                ReaderScreen(c,reading,settings,panel,{ next ->
                    if(books.any { it.id==next }) { panel="";id=next }
                }) { id=null }
            }
            else Column(Modifier.safeDrawingPadding().padding(horizontal=16.dp)) {
                Row(Modifier.fillMaxWidth().padding(vertical=8.dp),verticalAlignment=Alignment.CenterVertically) {
                    val color = MaterialTheme.colorScheme.primary
                    if (page=="书架") {
                        Icon(painterResource(R.drawable.ic_logo),null,Modifier.size(28.dp),tint=color)
                        Spacer(Modifier.width(6.dp))
                    } else IconButton({page="书架"}) { Icon(painterResource(R.drawable.ic_back),"返回书架") }
                    Text(if(page=="书架") "拾阅" else page,Modifier.weight(1f),style=MaterialTheme.typography.headlineSmall,
                        color=color,fontWeight=androidx.compose.ui.text.font.FontWeight.Bold)
                    if (page=="书架" || page=="历史") {
                        IconButton({grid=!grid}) {
                            Icon(painterResource(if(grid) R.drawable.ic_list else R.drawable.ic_grid),if(grid) "列表" else "网格")
                        }
                        if (page=="书架") IconButton({page="历史"}) { Icon(painterResource(R.drawable.ic_history),"历史") }
                        IconButton({page="设置"}) { Icon(painterResource(R.drawable.ic_settings),"设置") }
                    }
                }
                if(page=="共享") Sharing(c,history.firstOrNull { it.inShelf }?.id?:books.firstOrNull()?.id)
                else if(page=="设置") PreferencesScreen(c,settings)
                else {
                    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(10.dp)) {
                        Button({ picker.launch(arrayOf("*/*")) }) {
                            Icon(painterResource(R.drawable.ic_add),null,Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("导入书籍")
                        }
                        OutlinedButton({ page="共享" }) { Text("局域网传书") }
                    }
                    if(notice.isNotEmpty()) Text(notice,Modifier.clickable { notice="" }.padding(8.dp))
                    Shelf(c.library,if(page=="历史") history else books,history,page=="历史",grid,{book,target->panel=target;id=book},::act)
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
