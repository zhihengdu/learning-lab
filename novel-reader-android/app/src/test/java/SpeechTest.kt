import io.github.zhihengdu.novelreader.reader.*
import io.github.zhihengdu.novelreader.tts.*
import org.junit.Assert.*
import org.junit.Test

class SpeechTest {
    private val content="“回家吗？”她笑了；好！ Yes. Then…"+"春".repeat(195)+"👩‍🚀e\u0301".repeat(200)
    private val list=SentenceSplitter.split(Body("b",1,"c",1,"夜",listOf(Block("pic","image","跳过"),Block("text",text=content))))
    @Test fun offsets(){
        assertEquals(content,list.joinToString(""){it.text});assertEquals("“回家吗？”",list.first().text)
        for(s in list){assertEquals(1,s.anchor.paragraphIndex);assertEquals(s.anchor.charOffset,boundary(content,s.anchor.charOffset));assertTrue(s.text.length<=220);assertTrue(content.startsWith(s.text,s.anchor.charOffset))}
    }
    @Test fun lateCallbacks(){
        val q=TtsQueue();q.set(list,list[1].anchor.copy(charOffset=list[1].anchor.charOffset+1))
        assertEquals(list[1],q.current());repeat(10){val id=q.token();q.invalidate();assertFalse(q.accepts(id));assertTrue(q.accepts(q.token()));assertFalse(q.accepts(id))}
        val old=q.token();q.set(list,list[0].anchor);assertFalse(q.accepts(old));assertFalse(q.step(-1));assertTrue(q.step(1));assertEquals(list[1],q.current())
    }
}
