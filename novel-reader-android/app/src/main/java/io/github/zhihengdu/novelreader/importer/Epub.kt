package io.github.zhihengdu.novelreader.importer

import android.graphics.BitmapFactory
import io.github.zhihengdu.novelreader.data.repository.stableId
import io.github.zhihengdu.novelreader.reader.Block
import org.jsoup.Jsoup
import org.jsoup.nodes.*
import org.jsoup.parser.Parser
import org.jsoup.select.*
import java.io.File
import java.net.URI
import java.util.zip.*

object Epub {
    // XML mode does not reliably mark XHTML paragraph and heading tags as blocks.
    private val blocks = setOf("body", "section", "article", "div", "p", "li", "blockquote", "pre",
        "h1", "h2", "h3", "h4", "h5", "h6", "figure", "figcaption", "td", "tr", "dt", "dd")
    private fun Element.boundary() = isBlock || normalName() in blocks
    data class Meta(val title:String,val author:String?,val cover:String?)
    private fun resolve(base:String,href:String):String {
        val uri=URI(href.replace(" ","%20"))
        require(!uri.isAbsolute && uri.authority==null && !uri.path.startsWith('/') && '\\' !in uri.path) { "非法书内路径" }
        if(uri.path.isEmpty()) return base
        val parts=base.split('/').dropLast(1).toMutableList()
        for(part in uri.path.split('/')) when(part) {
            "", "." -> Unit
            ".." -> { require(parts.isNotEmpty()) { "书内路径越界" };parts.removeAt(parts.lastIndex) }
            else -> parts.add(part)
        }
        return parts.joinToString("/")
    }
    fun read(file:File,dir:File,emit:(String,List<Block>)->Unit):Meta=try {
        ZipFile(file).use { zip ->
            var total=0L
            require(zip.size()<=20000) { "EPUB 文件数超限" }
            val paths=hashSetOf<String>()
            for(e in zip.entries()) {
                require(!e.name.startsWith('/') && ".." !in e.name.split('/') && '\\' !in e.name && paths.add(e.name)) { "非法 EPUB 路径" }
                total+=e.size
                require(e.size in 0..32L*1024*1024 && total<=512L*1024*1024) { "EPUB 展开体积超限" }
            }
            require("META-INF/encryption.xml" !in paths && "META-INF/rights.xml" !in paths) { "不支持受保护或加密的 EPUB" }
            fun bytes(path:String,max:Int):ByteArray {
                val e=zip.getEntry(path) ?: error("EPUB 缺少 ${path.take(100)}")
                require(e.size<=max) { "EPUB 资源过大" }
                val out=ByteArray(e.size.toInt())
                zip.getInputStream(e).use { input -> java.io.DataInputStream(input).readFully(out);require(input.read()==-1) }
                require(CRC32().apply { update(out) }.value==e.crc) { "EPUB 校验失败" }
                return out
            }
            fun xml(path:String)=Jsoup.parse(bytes(path,6*1024*1024).inputStream(),null,"",Parser.xmlParser())
            val opf=xml("META-INF/container.xml").selectFirst("rootfile")?.attr("full-path") ?: error("EPUB 缺少 OPF 路径")
            val doc=xml(opf)
            require(doc.select("meta[property=rendition:layout]").text()!="pre-paginated" && doc.select("itemref[properties*=pre-paginated]").isEmpty()) { "不支持固定版式 EPUB" }
            val items=doc.select("manifest item").associateBy { it.id() }
            fun path(e:Element)=resolve(opf,e.attr("href"))
            val nav=items.values.find { "nav" in it.attr("properties").split(' ') }
            val ncx=items.values.find { it.attr("media-type")=="application/x-dtbncx+xml" }
            val titles=linkedMapOf<Pair<String,String>,String>()
            fun link(base:String,href:String,title:String) {
                val to=runCatching { resolve(base,href) }.getOrNull() ?: return
                titles[to to URI(href.replace(" ","%20")).fragment.orEmpty()]=title.take(240)
            }
            ncx?.let { e -> xml(path(e)).select("navPoint").forEach { point ->
                point.selectFirst("content[src]")?.let { link(path(e),it.attr("src"),point.selectFirst("navLabel")?.text().orEmpty()) }
            } }
            nav?.let { e ->
                val list=xml(path(e)).select("nav")
                val toc=list.find { "toc" in it.attr("epub:type") } ?: list.first()
                toc?.select("a[href]")?.forEach { link(path(e),it.attr("href"),it.text()) }
            }
            val images=mutableMapOf<String,Block>()
            fun image(ref:String):Block? {
                if(ref !in paths) return null
                return images.getOrPut(ref) {
                    val data=bytes(ref,16*1024*1024)
                    val opt=BitmapFactory.Options().apply { inJustDecodeBounds=true }
                    BitmapFactory.decodeByteArray(data,0,data.size,opt)
                    val ext=when(opt.outMimeType) { "image/jpeg"->"jpg";"image/png"->"png";"image/gif"->"gif";"image/webp"->"webp";else->return null }
                    require(opt.outWidth>0 && opt.outHeight>0 && opt.outWidth.toLong()*opt.outHeight<=40000000) { "插图尺寸超限" }
                    val id=stableId(ref)+".$ext";dir.resolve(id).writeBytes(data)
                    Block(id,"image",resourceId=id,width=opt.outWidth,height=opt.outHeight)
                }
            }
            val cover=items.values.find { "cover-image" in it.attr("properties") } ?: items[doc.selectFirst("meta[name=cover]")?.attr("content")]
            val coverId=cover?.let { image(path(it))?.resourceId }
            for((idx,item) in doc.select("spine itemref").withIndex()) {
                val entry=items[item.attr("idref")] ?: error("EPUB spine 引用缺失")
                if(entry==nav || entry==ncx) continue
                val src=path(entry)
                val page=xml(src);page.select("script,style,iframe,object,embed,audio,video,nav,form,noscript,link").remove()
                val body=page.selectFirst("body") ?: continue
                var title=titles[src to ""] ?: page.selectFirst("h1,h2,title")?.text().orEmpty()
                val blocks=mutableListOf<Block>();val pending=StringBuilder();var seq=0;var heading=false;var size=0
                fun nextId()="s$idx-${seq++}"
                fun flush() {
                    if(blocks.isNotEmpty()) { emit(title.ifBlank { "第 ${idx+1} 节" },blocks.toList());blocks.clear();size=0 }
                }
                fun text() {
                    val s=pending.toString().replace(Regex("[\\t\\r\\n ]+")," ").trim(' ');pending.clear()
                    if(s.isNotBlank()) { blocks+=Block(nextId(),if(heading) "heading" else "paragraph",s);size+=s.length }
                    if(size>50000 || blocks.size>1000) flush()
                }
                NodeTraversor.traverse(object:NodeVisitor {
                    override fun head(node:Node,depth:Int) {
                        if(node is TextNode) pending.append(node.wholeText)
                        if(node !is Element) return
                        if(node.boundary() || node.tagName() in listOf("br","hr","img","image")) text()
                        if(node.id().isNotEmpty()) titles[src to node.id()]?.let { text();flush();title=it }
                        when(node.tagName()) {
                            "h1","h2","h3","h4","h5","h6" -> heading=true
                            "hr" -> blocks+=Block(nextId(),"separator")
                            "img","image" -> {
                                val href=listOf("src","href","xlink:href").map(node::attr).firstOrNull { it.isNotBlank() } ?: return
                                val ref=runCatching { resolve(src,href) }.getOrNull() ?: return
                                image(ref)?.let { blocks+=it.copy(id=nextId(),text=node.attr("alt")) }
                            }
                        }
                    }
                    override fun tail(node:Node,depth:Int) {
                        if(node is Element && node.boundary()) { text();heading=false }
                    }
                },body)
                text();flush()
            }
            Meta(doc.selectFirst("dc|title,title")?.text().orEmpty(),doc.selectFirst("dc|creator,creator")?.text(),coverId)
        }
    } catch(e:ZipException) { throw IllegalArgumentException("EPUB 包损坏或受保护",e) }
}
