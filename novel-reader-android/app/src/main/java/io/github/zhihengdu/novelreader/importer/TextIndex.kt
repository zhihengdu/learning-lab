package io.github.zhihengdu.novelreader.importer

import io.github.zhihengdu.novelreader.reader.*
import java.io.*
import java.nio.charset.*

object TextIndex {
    val encodings=listOf("UTF-8","GB18030","GBK","UTF-16LE","UTF-16BE")
    private val heading=Regex("""^(?:第[零〇一二三四五六七八九十百千万两壹贰叁肆伍陆柒捌玖拾\d０-９]+[卷章节回部篇集]|卷[零〇一二三四五六七八九十百千万两\d]+|序章|序言|引子|前言|后记|终章|楔子|番外[一二三四五六七八九十\d]*|尾声|Chapter\s+\d+)(?:[\s　:：、.·—～\-].{0,50})?$""",RegexOption.IGNORE_CASE)
    fun title(s:String)=s.trim().let { it.length<=60 && heading.matches(it) }
    fun detect(bytes:ByteArray):String {
        fun starts(vararg b:Int)=b.indices.all { bytes.getOrNull(it)?.toInt()?.and(255)==b[it] }
        if(starts(255,254)) return "UTF-16LE"
        if(starts(254,255)) return "UTF-16BE"
        if(starts(239,187,191)) return "UTF-8"
        for(i in 0..1) if((i until bytes.size step 2).count { bytes[it].toInt()==0 } > bytes.size/8 && bytes.size>=4) return if(i==0) "UTF-16BE" else "UTF-16LE"
        // 无 BOM 中文里少有零字节，用换行、标点与常见字的字节序作补充判断。
        if (bytes.size>=4) {
            fun score(name:String):Int = String(bytes,charset(name)).sumOf { ch ->
                when(ch) {
                    '\r','\n' -> 8L
                    in "，。！？、：；“”第章的了在是一有他回上和来" -> 3L
                    in '\u4e00'..'\u9fff' -> 1L
                    in ' '..'~' -> 0L
                    else -> -2L
                }
            }.toInt()
            val le=score("UTF-16LE"); val be=score("UTF-16BE")
            if(maxOf(le,be)>bytes.size/2 && kotlin.math.abs(le-be)>=5) return if(le>be) "UTF-16LE" else "UTF-16BE"
        }
        val utf=Charsets.UTF_8.newDecoder().decode(java.nio.ByteBuffer.wrap(bytes),java.nio.CharBuffer.allocate(bytes.size),false)
        return if(!utf.isError) "UTF-8" else "GB18030"
    }
    fun sample(input:InputStream):ByteArray {
        val buf=ByteArray(65536);var n=0
        while(n<buf.size) { val count=input.read(buf,n,buf.size-n); if(count<0) break; n+=count }
        return buf.copyOf(n)
    }
    fun parse(file:File,encoding:String,recognize:Boolean=true,emit:(String,List<Block>)->Unit) {
        require(encoding in encodings)
        val group=mutableListOf<Block>();var length=0;var ordinal=0;var line=0
        var name=""; var seenTitle=false
        fun flush() {
            if(group.isNotEmpty()) {
                emit(name.ifBlank { if(!seenTitle && ordinal==0) "序言" else "正文 ${ordinal+1}" },group.toList())
                ordinal++;group.clear();length=0;name=""
            }
        }
        fun add(s:String,part:Int,whole:Boolean) {
            val isTitle=recognize && whole && part==0 && title(s)
            if(isTitle || length+s.length>32000 || group.size>=800) flush()
            if(isTitle) { name=s.trim();seenTitle=true }
            group+=Block("l$line-$part",if(isTitle) "heading" else if(s.isBlank()) "separator" else "paragraph",s)
            length+=s.length
        }
        val buf=CharArray(8192);var cr=false;val pending=StringBuilder();var part=0
        fun endLine() { add(pending.toString(),part,true);pending.clear();part=0;line++ }
        InputStreamReader(file.inputStream(),charset(encoding).newDecoder()).use { reader ->
            while(true) {
                val read=reader.read(buf);if(read<0) break
                for(i in 0 until read) {
                    val ch=buf[i]
                    if(line==0 && part==0 && pending.isEmpty() && ch=='\uFEFF') continue
                    if(ch=='\n' && cr) { cr=false;continue }
                    cr=ch=='\r'
                    if(cr || ch=='\n') { endLine();continue }
                    pending.append(ch)
                    if(pending.length>=8200) {
                        val split=boundary(pending.toString(),8192)
                        require(split>0) { "组合字符过长" }
                        add(pending.substring(0,split),part,false);pending.delete(0,split);part+=split
                    }
                }
            }
        }
        if(pending.isNotEmpty()) endLine()
        if(ordinal==0 && !seenTitle) name="正文"
        flush()
    }
}
