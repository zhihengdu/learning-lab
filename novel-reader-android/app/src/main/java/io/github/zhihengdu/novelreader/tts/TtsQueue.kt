package io.github.zhihengdu.novelreader.tts

import io.github.zhihengdu.novelreader.reader.*

data class Sentence(val anchor:Anchor,val text:String)
object SentenceSplitter {
    private val stop=Regex("""[。！？；!?;…]+[。！？；!?;…”’」』）】》\"']*|\.+[”’」』）\"']*(?=\s|$)""")
    fun split(body:Body)=buildList {
        body.blocks.forEachIndexed { i,b ->
            if(b.type!="paragraph" && b.type!="heading")return@forEachIndexed
            var start=0
            fun emit(end:Int) {
                while(start<end) {
                    val limit=minOf(start+96,end)
                    val comma=if(limit<end)b.text.lastIndexOfAny(charArrayOf('，',',','、'),limit-1) else -1
                    val next=boundary(b.text,if(comma>start+28)comma+1 else limit).takeIf { it>start } ?: end
                    val s=b.text.substring(start,next)
                    if(s.isNotBlank())add(Sentence(Anchor(body.bookId,body.contentVersion,body.chapterId,b.id,start,mode="listen",paragraphIndex=i),s))
                    start=next
                }
            }
            stop.findAll(b.text).forEach { emit(it.range.last+1) };emit(b.text.length)
        }
    }
}
class TtsQueue {
    private var generation=0L
    private var list=emptyList<Sentence>()
    private var index=0
    fun invalidate(){generation++}
    fun token()="u-${++generation}-$index"
    fun accepts(id:String)=id=="u-$generation-$index"
    fun current()=list.getOrNull(index)
    fun step(d:Int):Boolean {if(index+d !in list.indices)return false;invalidate();index+=d;return true}
    fun set(items:List<Sentence>,a:Anchor,last:Boolean=false){
        invalidate();list=items
        index=if(last)items.lastIndex else items.indexOfFirst { s -> s.anchor.paragraphIndex>a.paragraphIndex ||
            (s.anchor.paragraphIndex==a.paragraphIndex && s.anchor.charOffset+s.text.length>a.charOffset) }.let { if(it<0)items.lastIndex else it }
    }
}
