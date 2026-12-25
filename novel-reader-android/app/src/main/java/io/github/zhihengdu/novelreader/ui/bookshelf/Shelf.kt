package io.github.zhihengdu.novelreader.ui.bookshelf

import android.graphics.BitmapFactory
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.zhihengdu.novelreader.app.ReaderApplication
import io.github.zhihengdu.novelreader.data.db.*
import io.github.zhihengdu.novelreader.data.repository.Library
import java.text.DateFormat
import java.util.Date
import kotlinx.coroutines.*

@Composable private fun Cover(b:Book) {
    var bitmap by remember(b.coverPath) { mutableStateOf<android.graphics.Bitmap?>(null) }
    LaunchedEffect(b.coverPath) {
        bitmap=withContext(Dispatchers.IO) { b.coverPath?.let { path ->
            val o=BitmapFactory.Options().apply { inJustDecodeBounds=true;inSampleSize=1 };BitmapFactory.decodeFile(path,o)
            o.inJustDecodeBounds=false;while(o.outWidth/o.inSampleSize>400) o.inSampleSize*=2
            BitmapFactory.decodeFile(path,o)
        } }
    }
    Box(Modifier.size(64.dp,88.dp).background(MaterialTheme.colorScheme.primary),contentAlignment=Alignment.Center) {
        bitmap?.let { Image(it.asImageBitmap(),b.title,Modifier.fillMaxSize(),contentScale=ContentScale.Crop) } ?: Text(b.title.take(6),Modifier.padding(6.dp),color=MaterialTheme.colorScheme.onPrimary,maxLines=3)
    }
}
@OptIn(ExperimentalFoundationApi::class)
@Composable fun Shelf(lib:Library,books:List<Book>,recent:List<Book>,history:Boolean,open:(String)->Unit,act:(suspend ()->Unit)->Unit) {
    val importer=(LocalContext.current.applicationContext as ReaderApplication).container.importer
    val positions by remember { lib.dao.positions() }.collectAsState(emptyList())
    val pos=remember(positions) { positions.associateBy { it.bookId } }
    var menu by remember { mutableStateOf<Book?>(null) };var preview by remember { mutableStateOf<Book?>(null) }
    var grid by rememberSaveable { mutableStateOf(false) };var sort by rememberSaveable { mutableIntStateOf(0) }
    val sorted=when { history->books;sort==1->books.sortedByDescending { it.createdAt };sort==2->books.sortedBy { it.title };else->books.sortedByDescending { pos[it.id]?.updatedAt?:0 } }
    LazyVerticalGrid(if(grid) GridCells.Adaptive(140.dp) else GridCells.Fixed(1),Modifier.fillMaxSize(),verticalArrangement=Arrangement.spacedBy(10.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)) {
        if(!history) recent.firstOrNull { it.inShelf }?.let { b -> item(span={GridItemSpan(maxLineSpan)}) {
            FilledTonalButton({open(b.id)},Modifier.padding(top=12.dp).fillMaxWidth()) { Text("继续阅读 · ${b.title}",maxLines=1) }
        } }
        if(books.isEmpty()) item(span={GridItemSpan(maxLineSpan)}) { Text(if(history) "暂无阅读历史" else "书架还是空的，可导入 TXT 或 EPUB。",Modifier.padding(vertical=24.dp)) }
        else item(span={GridItemSpan(maxLineSpan)}) { Row {
            TextButton({grid=!grid}) { Text(if(grid) "列表" else "网格") }
            if(!history) TextButton({sort=(sort+1)%3}) { Text(listOf("最近阅读","导入时间","书名")[sort]+" ⇅") }
            else TextButton({act { lib.dao.forget(null) }}) { Text("清空历史") }
        } }
        items(sorted,key={it.id}) { b ->
            Card(Modifier.fillMaxWidth().combinedClickable(onClick={open(b.id)},onLongClick={menu=b})) {
                Row(Modifier.padding(10.dp),verticalAlignment=Alignment.CenterVertically) {
                    if(!grid) Cover(b)
                    Column(Modifier.weight(1f).padding(start=8.dp)) {
                        if(grid) Cover(b)
                        Text(b.title,style=MaterialTheme.typography.titleMedium,maxLines=2,overflow=TextOverflow.Ellipsis)
                        Text(b.author?:if(b.kind==Kind.CACHE) "旧版缓存" else b.kind.name,style=MaterialTheme.typography.bodySmall)
                        pos[b.id]?.let { Text("${(it.percent*100).toInt()}% · ${DateFormat.getDateTimeInstance(DateFormat.SHORT,DateFormat.SHORT).format(Date(it.updatedAt))}",style=MaterialTheme.typography.bodySmall) }
                    };TextButton({menu=b},Modifier.width(48.dp)) { Text("⋮") }
                }
            }
        }
    }
    menu?.let { b -> AlertDialog(onDismissRequest={menu=null},title={Text(b.title)},text={Column {
        if(b.kind==Kind.TXT) {
            TextButton({menu=null;preview=b}) { Text("重新分章 · 预览") }
            if(b.previousSource!=null) TextButton({menu=null;act { importer.reindex(b,true,true) }}) { Text("撤销重新分章") }
        }
        Text("移除会保留原件、书签和阅读进度。")
    }},confirmButton={TextButton({menu=null;act { if(history) lib.dao.forget(b.id) else lib.dao.shelve(b.id,false,System.currentTimeMillis()) }}) { Text(if(history) "删除历史" else "确认移出书架") }},dismissButton={TextButton({menu=null}){Text("取消")}}) }
    preview?.let { b ->
        var auto by remember { mutableStateOf(true) };var outline by remember { mutableStateOf("") };var ready by remember { mutableStateOf(false) }
        LaunchedEffect(auto) { ready=false;outline="正在索引…";try { outline=importer.outline(b,auto);ready=true } catch(e:Exception) { outline="无法预览：${e.message}" } }
        AlertDialog({preview=null},title={Text("重新分章")},text={Column { TextButton({auto=!auto}) { Text(if(auto) "识别章节标题 ⇅" else "仅按段落分块 ⇅") };Text(outline) }},confirmButton={TextButton({preview=null;act { importer.reindex(b,auto) }},enabled=ready) { Text("应用") }},dismissButton={TextButton({preview=null}){Text("取消")}})
    }
}
