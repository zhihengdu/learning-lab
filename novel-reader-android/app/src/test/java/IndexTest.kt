package io.github.zhihengdu.novelreader
import io.github.zhihengdu.novelreader.importer.*
import io.github.zhihengdu.novelreader.reader.*
import org.junit.Test
import org.junit.Assert.*
import java.io.File
class IndexTest {
    @Test fun noBom() {
        val s="第一章 山\n他回来了。\n第二章 海\n还有人吗？"
        for(cs in listOf("UTF-16LE","UTF-16BE","UTF-8","GB18030")) assertEquals(cs,TextIndex.detect(s.toByteArray(charset(cs))))
    }
    @Test fun titles() {
        for(s in listOf("第十章","第001回","第一卷","卷三","序章","楔子","番外","尾声","Chapter 1")) assertTrue(s,TextIndex.title(s))
        assertFalse(TextIndex.title("他看完了第三章"))
    }
    @Test fun encodingsAndPreamble() {
        for(cs in TextIndex.encodings) {
            val file=File.createTempFile("txt",".txt")
            try {
                file.writeText((if(cs.startsWith("UTF")) "\uFEFF" else "")+"前言\r第十章\r\n正文\n第二卷\n尾段",charset(cs))
                val parts=mutableListOf<String>()
                TextIndex.parse(file,TextIndex.detect(file.readBytes())) { _,blocks -> parts+=blocks.joinToString("") { it.text } }
                assertEquals(cs,listOf("前言","第十章正文","第二卷尾段"),parts)
            } finally { file.delete() }
        }
    }
    @Test fun longParagraph() {
        val file=File.createTempFile("txt",".txt")
        try {
            val s=("风".repeat(8191)+"👩‍🚀e\u0301").repeat(20);file.writeText(s)
            val all=mutableListOf<Block>();TextIndex.parse(file,"UTF-8") { _,list->all.addAll(list) }
            assertEquals(s,all.joinToString("") { it.text });assertEquals(all.size,all.distinctBy { it.id }.size)
            assertEquals(8191,all.first().text.length)
        } finally { file.delete() }
    }
}
