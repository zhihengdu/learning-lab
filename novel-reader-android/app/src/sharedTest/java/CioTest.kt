package io.github.zhihengdu.novelreader

import io.github.zhihengdu.novelreader.lan.CioServer
import io.github.zhihengdu.novelreader.lan.startAvailable
import java.net.Socket
import io.ktor.server.routing.*
import io.ktor.server.response.*
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test

class CioTest {
    @Test(timeout=20000) fun occupiedPort() = runBlocking {
        val host="127.0.0.1"
        val server=CioServer()
        java.net.ServerSocket(0,1,java.net.InetAddress.getByName(host)).use { occupied ->
            try {
                val alternative=server.startAvailable(host,occupied.localPort)
                assertNotEquals(occupied.localPort,alternative)
                Socket(host,alternative).use { assertTrue(it.isConnected) }
            } finally { server.stop() }
        }
    }
    @Test(timeout = 25000) fun healthStopAndRebind() = runBlocking {
        val server = CioServer { get("/api/v1/health") { call.respondText("ok") } }
        val host = "127.0.0.1"
        var port = 0
        repeat(2) {
            try {
                val actual = server.start(host, port)
                if (port != 0) assertEquals(port, actual)
                port = actual
                Socket(host, port).use { socket ->
                    socket.soTimeout = 5000
                    socket.getOutputStream().write("GET /api/v1/health HTTP/1.1\r\nHost: $host:$port\r\nConnection: close\r\n\r\n".toByteArray())
                    val response = socket.getInputStream().bufferedReader().readText()
                    assertTrue(response, response.startsWith("HTTP/1.1 200"))
                    assertEquals("ok", response.substringAfter("\r\n\r\n"))
                }
            } finally { server.stop() }
        }
    }
}
