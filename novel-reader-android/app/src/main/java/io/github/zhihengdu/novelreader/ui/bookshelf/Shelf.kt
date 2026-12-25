package io.github.zhihengdu.novelreader.ui.bookshelf

import android.graphics.BitmapFactory
import androidx.compose.ui.res.painterResource
import io.github.zhihengdu.novelreader.R
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.sp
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

private fun percent(value: Float) = java.lang.String.format(java.util.Locale.ROOT, "%.1f%%", value*100)

@Composable private fun Cover(b:Book,width:Int) {
    var bitmap by remember(b.coverPath) { mutableStateOf<android.graphics.Bitmap?>(null) }
    LaunchedEffect(b.coverPath) {
        bitmap=withContext(Dispatchers.IO) { b.coverPath?.let { path ->
            val o=BitmapFactory.Options().apply { inJustDecodeBounds=true;inSampleSize=1 };BitmapFactory.decodeFile(path,o)
            o.inJustDecodeBounds=false;while(o.outWidth/o.inSampleSize>400) o.inSampleSize*=2
            BitmapFactory.decodeFile(path,o)
        } }
    }
    val colors=listOf(0xff49685e,0xff596980,0xff8f6056,0xff867354,0xff635c70,0xff386570)
    val tint=Color(colors[(b.id.take(6).toIntOrNull(16)?:0)%colors.size])
    Box(Modifier.width(width.dp).aspectRatio(2f/3).clip(RoundedCornerShape(4.dp)).background(tint)) {
        val image=bitmap
        if(image!=null) Image(image.asImageBitmap(),b.title,Modifier.fillMaxSize(),contentScale=ContentScale.Crop)
        else {
            Canvas(Modifier.fillMaxSize()) {
                val origin=androidx.compose.ui.geometry.Offset(0f,size.height)
                repeat(4){drawCircle(Color.White.copy(alpha=.22f),size.width*(.48f+it*.07f),origin,style=Stroke(1.dp.toPx()))}
                drawLine(Color.Black.copy(alpha=.2f),androidx.compose.ui.geometry.Offset(size.width*.06f,0f),androidx.compose.ui.geometry.Offset(size.width*.06f,size.height),2.dp.toPx())
            }
            val vertical = b.title.length in 1..6 && b.title.all { it in '\u3400'..'\u9fff' }
            Text(if(vertical) b.title.toList().joinToString("\n") else b.title,
                Modifier.align(Alignment.TopEnd).padding(horizontal=(width/8).dp,vertical=(width/7).dp),
                fontSize=(width/7).sp,lineHeight=(width/6).sp,fontFamily=FontFamily.Serif,
                color=Color.White,maxLines=6,overflow=TextOverflow.Ellipsis)
            Text("拾 阅",Modifier.align(Alignment.BottomEnd).padding(7.dp),color=Color.White,fontSize=9.sp)
        }
    }
}
@OptIn(ExperimentalFoundationApi::class)
@Composable fun Shelf(lib:Library,books:List<Book>,recent:List<Book>,history:Boolean,grid:Boolean,open:(String,String)->Unit,act:(suspend ()->Unit)->Unit) {
    val importer=(LocalContext.current.applicationContext as ReaderApplication).container.importer
    val positions by remember { lib.dao.positions() }.collectAsState(emptyList())
    val pos=remember(positions) { positions.associateBy { it.bookId } }
    var menu by remember { mutableStateOf<Book?>(null) };var preview by remember { mutableStateOf<Book?>(null) }
    var sort by rememberSaveable { mutableIntStateOf(0) }
    val sorted=when { history->books;sort==1->books.sortedByDescending { it.createdAt };sort==2->books.sortedBy { it.title };else->books.sortedByDescending { pos[it.id]?.updatedAt?:0 } }
    val muted=MaterialTheme.colorScheme.onSurfaceVariant
    LazyVerticalGrid(if(grid) GridCells.Adaptive(94.dp) else GridCells.Fixed(1),Modifier.fillMaxSize(),contentPadding=PaddingValues(vertical=14.dp),verticalArrangement=Arrangement.spacedBy(18.dp),horizontalArrangement=Arrangement.spacedBy(16.dp)) {
        if(!history) (books.maxByOrNull { pos[it.id]?.updatedAt?:0 }?.takeIf { pos.containsKey(it.id) } ?: recent.firstOrNull { it.inShelf })?.let { b ->
            item(span={GridItemSpan(maxLineSpan)}) {
                val p=pos[b.id]
                var chapter by remember(b.id) { mutableStateOf("") }
                LaunchedEffect(p?.chapterId,b.id) {
                    chapter=p?.let { lib.dao.chapter(it.chapterId) }?.title ?: lib.dao.firstChapter(b.activeSourceId)?.title.orEmpty()
                }
                Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceContainerLowest,RoundedCornerShape(14.dp)).padding(12.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(14.dp)) {
                    Cover(b,78)
                    Column(Modifier.weight(1f)) {
                        Text(p?.let { "上次阅读 · "+java.text.SimpleDateFormat("M月d日 HH:mm",java.util.Locale.CHINA).format(Date(it.updatedAt)) }?:"最近打开",color=muted,fontSize=11.sp,maxLines=1)
                        Text(b.title,style=MaterialTheme.typography.titleLarge,maxLines=1,overflow=TextOverflow.Ellipsis)
                        Text("${b.author?:"佚名"} · $chapter · ${percent(p?.percent?:0f)}",fontSize=12.sp,maxLines=1,overflow=TextOverflow.Ellipsis)
                        Box(Modifier.padding(vertical=8.dp).fillMaxWidth().height(4.dp).background(muted.copy(alpha=.12f))) {
                            Box(Modifier.fillMaxWidth(p?.percent?.coerceIn(0f,1f)?:0f).fillMaxHeight().background(MaterialTheme.colorScheme.primary))
                        }
                        Row(verticalAlignment=Alignment.CenterVertically) {
                            Button({open(b.id,"")},contentPadding=PaddingValues(horizontal=10.dp)) { Text("继续阅读") }
                            TextButton({open(b.id,"listen")},contentPadding=PaddingValues(horizontal=6.dp)) {
                                Icon(painterResource(R.drawable.ic_listen),null,Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("继续听书")
                            }
                        }
                    }
                }
            }
        }
        if(books.isEmpty()) item(span={GridItemSpan(maxLineSpan)}) { Column(Modifier.fillMaxWidth().padding(vertical=72.dp),horizontalAlignment=Alignment.CenterHorizontally) {
            Text(if(history) "暂无阅读历史" else "从第一本书开始",style=MaterialTheme.typography.titleLarge)
            if(!history) Text("导入 TXT 或 EPUB",color=muted)
        } }
        else item(span={GridItemSpan(maxLineSpan)}) { Row(verticalAlignment=Alignment.CenterVertically) {
            Text(if(history) "阅读历史" else "我的书架",Modifier.weight(1f),style=MaterialTheme.typography.titleLarge)
            if(!history) TextButton({sort=(sort+1)%3}) { Text(listOf("最近阅读","导入时间","书名")[sort]) }
        } }
        items(sorted,key={it.id}) { b ->
            Row(Modifier.fillMaxWidth().combinedClickable(onClick={open(b.id,"")},onLongClick={menu=b}),verticalAlignment=Alignment.CenterVertically) {
                if(!grid) Cover(b,62)
                Column(Modifier.weight(1f).padding(start=if(grid) 0.dp else 16.dp)) {
                    if(grid) { Cover(b,112);Spacer(Modifier.height(7.dp)) }
                    Text(b.title,style=MaterialTheme.typography.titleMedium,maxLines=1,overflow=TextOverflow.Ellipsis)
                    Text((b.author?:b.kind.name)+" · "+(pos[b.id]?.let { percent(it.percent) }?:"未读"),color=muted,style=MaterialTheme.typography.bodySmall,maxLines=1,overflow=TextOverflow.Ellipsis)
                }
                if(!grid) TextButton({menu=b}) { Text("管理") }
            }
        }
    }
    menu?.let { b -> AlertDialog(onDismissRequest={menu=null},title={Text(b.title)},text={Column {
        Text("${b.author?:"佚名"} · ${b.kind} · ${DateFormat.getDateInstance().format(Date(b.createdAt))}")
        TextButton({menu=null;open(b.id,"marks")}) { Text("管理书签") }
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
