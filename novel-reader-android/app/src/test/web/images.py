"""产生带封面、内嵌图片及两处导航锚点的离线测试 EPUB。"""
import sys, struct, zlib, zipfile

def chunk(tag, body):
    return struct.pack('>I',len(body))+tag+body+struct.pack('>I',zlib.crc32(tag+body))

with zipfile.ZipFile(sys.argv[1],'w') as z:
    z.writestr('mimetype','application/epub+zip')
    z.writestr('META-INF/container.xml','<container><rootfiles><rootfile full-path="OPS/package.opf"/></rootfiles></container>')
    z.writestr('OPS/package.opf','''<package version="3.0"><metadata><dc:title>山行图记</dc:title><dc:creator>测试</dc:creator></metadata><manifest>
    <item id="nav" properties="nav" href="nav.xhtml"/><item id="pic" properties="cover-image" href="river.png"/><item id="c" href="c.xhtml"/></manifest><spine><itemref idref="nav"/><itemref idref="c"/></spine></package>''')
    z.writestr('OPS/nav.xhtml','<nav epub:type="toc"><a href="c.xhtml#p1">山行</a><a href="c.xhtml#p2">日暮</a></nav>')
    z.writestr('OPS/c.xhtml','<html><body><h1 id="p1">山行</h1><p>小船静静地泊在岸边。</p><img src="river.png" alt="水色"/><p>风又起了。</p><h2 id="p2">日暮</h2><p>终于回到了家。</p></body></html>')
    z.writestr('OPS/river.png',b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',640,360,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\0'+bytes([80,115+y//5,135+y//4])*640 for y in range(360))))+chunk(b'IEND',b''))
