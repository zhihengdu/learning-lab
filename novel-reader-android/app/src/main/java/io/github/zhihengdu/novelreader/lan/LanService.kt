package io.github.zhihengdu.novelreader.lan

import android.app.Notification
import kotlinx.coroutines.*
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import io.github.zhihengdu.novelreader.MainActivity
import io.github.zhihengdu.novelreader.R
import io.github.zhihengdu.novelreader.app.ReaderApplication

/**
 * 局域网服务前台服务：由可见页面手动启动，常驻通知提供停止按钮。
 * targetSdk 35 下使用 dataSync 类型并声明 FOREGROUND_SERVICE_DATA_SYNC；
 * 不冒用其他类型；Android 15 起 dataSync 每 24 小时有 6 小时时限，界面向用户说明。
 */
class LanService : Service() {
    companion object {
        const val CHANNEL_ID = "lan_service"
        const val NOTIFICATION_ID = 1001
        const val ACTION_START = "io.github.zhihengdu.novelreader.action.LAN_START"
        const val ACTION_STOP = "io.github.zhihengdu.novelreader.action.LAN_STOP"
        const val EXTRA_PORT = "port"
        fun start(context:Context, port:Int) {
            val intent = Intent(context, LanService::class.java).setAction(ACTION_START).putExtra(EXTRA_PORT, port)
            context.startForegroundService(intent)
        }
        fun stop(context:Context) {
            context.startService(Intent(context, LanService::class.java).setAction(ACTION_STOP))
        }
    }
    override fun onBind(intent:Intent?):IBinder? = null
    override fun onCreate() {
        super.onCreate()
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL_ID, getString(R.string.channel_lan_name), NotificationManager.IMPORTANCE_LOW))
    }
    private fun notification(text:String):Notification {
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val stop = PendingIntent.getService(this, 1, Intent(this, LanService::class.java).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE)
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle(getString(R.string.app_name))
            .setContentText(text)
            .setOngoing(true)
            .setContentIntent(open)
            .addAction(0, "停止服务", stop)
            .build()
    }
    private var statusJob:Job?=null
    override fun onStartCommand(intent:Intent?, flags:Int, startId:Int):Int {
        when(intent?.action) {
            ACTION_START -> {
                val port = intent.getIntExtra(EXTRA_PORT, 8080)
                val manager = (application as ReaderApplication).container.lanManager
                val text = "正在准备局域网共享"
                if(Build.VERSION.SDK_INT>=Build.VERSION_CODES.Q)
                    startForeground(NOTIFICATION_ID, notification(text), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
                else startForeground(NOTIFICATION_ID, notification(text))
                manager.start(port)
                statusJob?.cancel()
                statusJob=scope.launch { manager.status.collect { state ->
                    if(state.active) getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID,notification(state.message+" "+state.address))
                } }
            }
            ACTION_STOP -> {
                (application as ReaderApplication).container.lanManager.stop()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
        }
        return START_NOT_STICKY
    }
    private val scope=CoroutineScope(SupervisorJob()+Dispatchers.Main)
    override fun onTimeout(startId:Int,fgsType:Int) { stopSelf() }
    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
        (application as ReaderApplication).container.lanManager.stop()
    }
}
