package io.github.zhihengdu.novelreader.ui.settings
import android.graphics.Bitmap
import androidx.compose.ui.Alignment
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.*
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import io.github.zhihengdu.novelreader.app.AppContainer
import io.github.zhihengdu.novelreader.data.preferences.*
import io.github.zhihengdu.novelreader.lan.*
import kotlinx.coroutines.*

@Composable fun PreferencesScreen(c:AppContainer,s:PreferencesState) {
    val scope=rememberCoroutineScope()
    fun update(fn:(PreferencesState)->PreferencesState) { scope.launch { c.settings.update(fn) } }
    Column(Modifier.verticalScroll(rememberScrollState())) {
        Text("阅读设置",style=MaterialTheme.typography.titleLarge)
        Text("音量键翻屏");Switch(s.volumeKeys,{ v->update { it.copy(volumeKeys=v) } })
        Text("阅读时保持亮屏");Switch(s.keepAwake,{ v->update { it.copy(keepAwake=v) } })
        Text("阅读亮度 · ${if(s.brightness<0) "跟随系统" else "${(s.brightness*100).toInt()}%"}")
        Slider(s.brightness.coerceAtLeast(.04f),{ v->update { it.copy(brightness=v) } },valueRange=.04f..1f)
        TextButton({update { it.copy(brightness=-1f) }}) { Text("跟随系统亮度") }
        Text("字号、翻页与听书在阅读时轻点屏幕中间设置。")
    }
}
@Composable fun Sharing(c:AppContainer,book:String?) {
    val permission=androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.RequestPermission()) { }
    val m=c.lanManager;val state by m.status.collectAsState();val addresses by m.candidates.collectAsState()
    val clip=LocalClipboardManager.current
    var port by remember { mutableStateOf(m.port.toString()) };var selected by remember { mutableStateOf(m.ip) }
    LaunchedEffect(state.active) { while(!state.active) { withContext(Dispatchers.IO) { runCatching { m.scan() } };delay(2000) } }
    LaunchedEffect(state.address) { if(state.address.isNotEmpty()) { port=m.port.toString();selected=m.ip } }
    val addr=addresses.find { it.ip==selected }?:addresses.firstOrNull()
    Column(Modifier.verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)) {
        Text("局域网传书",style=MaterialTheme.typography.headlineSmall)
        Text("同一网络内能连到此地址的设备均可访问书架",style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
        Text(state.message, color=MaterialTheme.colorScheme.primary,style=MaterialTheme.typography.titleMedium)
        if(android.os.Build.VERSION.SDK_INT>=35) Text("后台共享每日限时 6 小时",style=MaterialTheme.typography.bodySmall)
        if(addresses.isEmpty()) Text("请开启个人热点或连接 Wi-Fi。无法访问时检查客户端隔离。")
        addresses.forEach { a -> TextButton({ selected=a.ip;m.nic=a.nic;m.ip=a.ip;if(state.active) m.start(m.port) }) { Text("${if(addr==a) "✓" else ""} ${a.label} · ${a.nic} · ${a.ip}") } }
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(20.dp)) {
        OutlinedTextField(port,{port=it.filter(Char::isDigit).take(5)},Modifier.weight(1f),label={Text("端口")},singleLine=true,enabled=!state.active)
        Button({ if(state.active) LanService.stop(c.app) else addr?.let { m.nic=it.nic;m.ip=it.ip;LanService.start(c.app,port.toInt())
            if(android.os.Build.VERSION.SDK_INT>=33 && c.app.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED)
                permission.launch(android.Manifest.permission.POST_NOTIFICATIONS) } },enabled=state.active || (addr!=null && (port.toIntOrNull()?:0) in 1024..65535)) { Text(if(state.active) "停止共享" else "启动共享") }
        }
        if(state.address.isNotBlank()) {
            Column(Modifier.padding(top=14.dp).background(MaterialTheme.colorScheme.surfaceContainerLowest,MaterialTheme.shapes.large).padding(14.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment=Alignment.CenterVertically) {
                Text(state.address,Modifier.weight(1f),style=MaterialTheme.typography.titleMedium)
                TextButton({clip.setText(AnnotatedString(state.address))}) { Text("复制地址") }
            }
            HorizontalDivider(Modifier.padding(bottom=18.dp))
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(12.dp)) {
                Column(Modifier.weight(1f),horizontalAlignment=Alignment.CenterHorizontally) { Qr("扫码打开书架",state.address) }
                if(book!=null) Column(Modifier.weight(1f),horizontalAlignment=Alignment.CenterHorizontally) { Qr("继续阅读",state.address+"?book=$book&resume=1") }
            }
            }
        }
    }
}
@Composable private fun Qr(label:String,url:String) {
    Text(label);val image=remember(url) {
        val matrix=QRCodeWriter().encode(url,BarcodeFormat.QR_CODE,480,480)
        Bitmap.createBitmap(IntArray(480*480) { if(matrix[it%480,it/480]) -16777216 else -1 },480,480,Bitmap.Config.ARGB_8888).asImageBitmap()
    };Image(image,label,Modifier.widthIn(max=208.dp).fillMaxWidth().aspectRatio(1f))
}
