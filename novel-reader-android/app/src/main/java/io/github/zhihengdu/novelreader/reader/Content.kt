package io.github.zhihengdu.novelreader.reader

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

val codec = Json { encodeDefaults=true; ignoreUnknownKeys=true }
@Serializable data class Block(val id:String, val type:String="paragraph", val text:String="",
    val resourceId:String?=null, val width:Int=0, val height:Int=0)
@Serializable data class Body(val bookId:String,val contentVersion:Int,val chapterId:String,
    val ordinal:Int,val title:String,val blocks:List<Block>)
@Serializable data class Entry(val chapterId:String,val title:String,val ordinal:Int,val chars:Int)
@Serializable data class Summary(val bookId:String,val title:String,val author:String?,val cover:Boolean,
    val contentVersion:Int,val createdAt:Long,val updatedAt:Long,val percent:Float,val kind:String,val chapter:String="")
@Serializable data class Anchor(val bookId:String,val contentVersion:Int,val chapterId:String,
    val blockId:String="",val charOffset:Int=0,val anchorText:String="",val chapterRatio:Double=0.0,
    val mode:String="read",val revision:Long=0,val baseRevision:Long=revision,val operationId:String="",
    val paragraphIndex:Int=0,val name:String="",val id:String="")
class Missing(message:String):Exception(message)
class Conflict(val latest:Anchor):Exception("另一设备已更新位置")

// UTF-16 索引，不在代理对、变体选择符、组合附标和 ZWJ 表情中间拆分。
fun boundary(s:String,offset:Int):Int {
    var i=offset.coerceIn(0,s.length)
    while(i in 1 until s.length) {
        val cp=s.codePointAt(i)
        if(!s[i].isLowSurrogate() && cp!=0x200d && s[i-1]!='\u200d' && cp !in 0x1f3fb..0x1f3ff &&
            Character.getType(cp) !in listOf(6,7,8)) break
        i--
    }
    return i
}
