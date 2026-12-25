package io.github.zhihengdu.novelreader.lan

import android.net.ConnectivityManager
import android.net.NetworkCapabilities.*
import io.github.zhihengdu.novelreader.app.AppContainer
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.net.*

data class LocalAddress(val nic:String,val ip:String,val label:String)
data class LanStatus(val active:Boolean=false,val address:String="",val message:String="共享已关闭")
class LanManager(private val c:AppContainer) {
    private val prefs=c.app.getSharedPreferences("lan-v2",0)
    val status=MutableStateFlow(LanStatus())
    val candidates=MutableStateFlow(emptyList<LocalAddress>())
    var port:Int get()=prefs.getInt("port",8080);set(v) { prefs.edit().putInt("port",v).apply() }
    var nic:String get()=prefs.getString("nic","").orEmpty();set(v) { prefs.edit().putString("nic",v).apply() }
    var ip:String get()=prefs.getString("ip","").orEmpty();set(v) { prefs.edit().putString("ip",v).apply() }
    private val lock=Mutex()
    private var job:Job?=null
    private val uploads=Uploads(c)
    private val server=CioServer { pages(c.api,uploads) }
    @Suppress("DEPRECATION")
    fun scan():List<LocalAddress> {
        val cm=c.app.getSystemService(ConnectivityManager::class.java)
        val nets=cm.allNetworks.mapNotNull { n -> cm.getLinkProperties(n)?.interfaceName?.let { it to cm.getNetworkCapabilities(n) } }.toMap()
        val found=NetworkInterface.getNetworkInterfaces()?.toList().orEmpty().flatMap { net ->
            val cap=nets[net.name]
            if(!net.isUp || net.isLoopback || net.isPointToPoint || cap?.hasTransport(TRANSPORT_CELLULAR)==true || cap?.hasTransport(TRANSPORT_VPN)==true ||
                Regex("^(rmnet|ccmni|pdp|tun|ppp|v4-|wg|ipsec|clat)").containsMatchIn(net.name)) return@flatMap emptyList()
            val label=when { cap?.hasTransport(TRANSPORT_WIFI)==true -> "Wi-Fi";cap?.hasTransport(TRANSPORT_ETHERNET)==true -> "以太网";else -> "热点 / 局域网" }
            net.inetAddresses.toList().filterIsInstance<Inet4Address>().filter { it.isSiteLocalAddress || it.isLinkLocalAddress }.map { LocalAddress(net.name,it.hostAddress.orEmpty(),label) }
        }.sortedBy { if(it.ip==ip && it.nic==nic) 0 else if(it.nic==nic) 1 else if(it.label=="Wi-Fi" || it.nic.startsWith("ap")) 2 else 3 }
        candidates.value=found;return found
    }
    fun start(requested:Int) {
        job?.cancel();status.value=LanStatus(true,message="正在连接…")
        job=c.appScope.launch {
            lock.withLock {
                var bound="";var last="";var target=requested
                try {
                    while(isActive) {
                        val list=runCatching { scan() }.getOrDefault(emptyList())
                        val selected=list.find { it.nic==nic && it.ip==ip } ?: list.find { it.nic==nic } ?: list.firstOrNull()?.takeIf { nic.isBlank() }
                        if(bound!=selected?.ip.orEmpty() || (selected==null && last.isEmpty())) {
                            server.stop();bound=""
                            status.value=LanStatus(true,message="网络已断开，等待原网卡恢复或选择其他地址")
                            if(selected!=null) try {
                                val host=selected.ip
                                val actual=server.startAvailable(host,target)
                                Socket().use { s ->
                                    s.connect(InetSocketAddress(host,actual),3000);s.soTimeout=4000
                                    s.getOutputStream().write("GET /api/v1/health HTTP/1.1\r\nHost: $host:$actual\r\nConnection: close\r\n\r\n".toByteArray())
                                    check(s.getInputStream().bufferedReader().readText().contains("\"ok\""))
                                }
                                ensureActive();bound=host;target=actual;port=actual;nic=selected.nic;ip=host
                                val url="http://$host:$actual/"
                                status.value=LanStatus(true,url,if(last.isNotEmpty() && last!=url) "地址已变，请重新扫码" else if(actual!=requested) "端口占用，已改用 $actual · ${selected.nic}" else "正在共享 · ${selected.nic}")
                                last=url
                            } catch(e:Exception) { ensureActive();server.stop();status.value=LanStatus(true,message="连接失败，检查热点隔离或切换地址：${e.message}") }
                        }
                        delay(2000)
                    }
                } finally { server.stop() }
            }
        }
    }
    fun stop() { uploads.stop();job?.cancel();job=null;status.value=LanStatus() }
}
