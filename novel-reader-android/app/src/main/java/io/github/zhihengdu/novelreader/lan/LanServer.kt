package io.github.zhihengdu.novelreader.lan

import io.ktor.server.application.*
import io.ktor.server.cio.*
import io.ktor.server.engine.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import io.ktor.server.plugins.contentnegotiation.*
import io.ktor.serialization.kotlinx.json.*
import kotlinx.coroutines.*
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

interface LanServer {
    suspend fun start(host: String, port: Int): Int
    suspend fun stop()
}

class CioServer(private val routes: Route.() -> Unit = {}) : LanServer {
    private val lock = Mutex()
    private var active: EmbeddedServer<CIOApplicationEngine, CIOApplicationEngine.Configuration>? = null

    // 不让 embeddedServer 捕获 withContext 的临时作用域，否则启动方会等待服务退出。
    private fun newEngine(host: String, port: Int) = CoroutineScope(Dispatchers.IO + CoroutineExceptionHandler { _, error ->
        // CIO 的监听协程会另行报告绑定异常；启动方从 resolvedConnectors 或超时获知失败。
        if(error !is java.net.BindException) error.printStackTrace()
    }).embeddedServer(CIO, host = host, port = port) {
        install(ContentNegotiation) { json() }
        routing {
            routes()
        }
    }

    override suspend fun start(host: String, port: Int) = withContext(Dispatchers.IO) {
        lock.withLock {
            check(active == null) { "服务已启动" }
            val server = newEngine(host, port)
            try {
                server.start(wait = false)
                val bound = withTimeout(5000) { server.engine.resolvedConnectors().single().port }
                active = server
                bound
            } catch (failure: Throwable) {
                server.stop(0, 1000)
                throw failure
            }
        }
    }

    override suspend fun stop() = withContext(Dispatchers.IO + NonCancellable) {
        lock.withLock {
            active?.stop(100, 1000)
            active = null
        }
    }
}

suspend fun LanServer.startAvailable(host:String,preferred:Int):Int = try {
    if(preferred!=0) withContext(Dispatchers.IO) {
        java.net.ServerSocket().use { socket ->
            socket.reuseAddress=true
            socket.bind(java.net.InetSocketAddress(host,preferred))
        }
    }
    start(host,preferred)
} catch(e:Exception) {
    currentCoroutineContext().ensureActive()
    if(preferred==0) throw e
    start(host,0)
}
