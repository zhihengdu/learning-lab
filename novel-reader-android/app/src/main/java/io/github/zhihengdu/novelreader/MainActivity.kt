package io.github.zhihengdu.novelreader

import android.os.Bundle
import android.view.KeyEvent
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import io.github.zhihengdu.novelreader.app.ReaderNavigation

class MainActivity : ComponentActivity() {
    /** 仅阅读页启用音量键翻页时设置；离开阅读页清空。 */
    var onVolumeKey:((Boolean)->Boolean)? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { ReaderNavigation() }
    }
    override fun onKeyDown(keyCode:Int, event:KeyEvent):Boolean {
        if(keyCode==KeyEvent.KEYCODE_VOLUME_UP) onVolumeKey?.let { if(it(true)) return true }
        if(keyCode==KeyEvent.KEYCODE_VOLUME_DOWN) onVolumeKey?.let { if(it(false)) return true }
        return super.onKeyDown(keyCode,event)
    }
}
