"""Original, offline fixtures for use on an isolated test shelf only."""
from pathlib import Path
import sys, subprocess, zipfile

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
lines = '''天还没亮，沿河的小街上已经有了人声。阿棠把木窗推开一条缝，听见远处传来一声悠长的汽笛。
“这么早就要走吗？”她问。屋檐下的人没回答，只把手里的纸包往上举了举，露出一角青蓝色的地图。
窗外下着很细的雨。灯火映在水面上，像一封写在深绿信纸上、还来不及读完的信。
阿棠披上外衣，沿着石级往码头走去。昨夜涨了潮，最后三级台阶都浸在水里。
“等一等——”她喊道，“你还记得去年秋天，渡口那株开得很晚的桂花吗？”
那人回过头，朝她笑了一下。远处的山在晨雾里慢慢显了出来，连绵起伏，一直延伸到镇子的另一头。
风从桥洞里穿过来，吹散了拢在船边的薄雾。她这才发现，船头还坐着一只白猫。'''.splitlines()
with (out/'雾中的渡口.txt').open('w',encoding='utf8') as f:
    for i, title in enumerate(['清晨的来信','木船','潮声','远山','渡河','白猫','重逢','归途']):
        print(f'第{i+1}章　{title}',file=f)
        if i in (1,2): print('出发吧。',file=f);continue
        for j in range(392):
            print(('　　' if j%4==0 else '')+lines[j%7],file=f)
            if j%7==6: print(f'这是她离开小镇后的第{j//7+1}天。',file=f)
(out/'静夜来客.txt').write_bytes(('第一章 夜行\r\n'+'\r\n'.join(lines)).encode('gbk'))
(out/'三千里路.txt').write_text(''.join(f'第{i}章 行路\n'+lines[i%7]+'\n' for i in range(1,1501)),encoding='utf8')
(out/'沿河漫记.txt').write_text('序章\n' + ''.join(lines)*72,encoding='utf8')
(out/'时间的回声.txt').write_text('引子\n\n\n「回来吧……」——“何时？”👩‍🚀e\u0301\n<script>throw 1</script>\n'+('AcrossTheRiver'*110),encoding='utf8')
subprocess.run([sys.executable,str(Path(__file__).with_name('images.py')),str(out/'illustrated.epub')],check=True)
# A small original offline illustration: layered mountains and a low sun.
import math, struct, zlib

def chunk(tag, data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))

def landscape():
    rows = bytearray()
    for y in range(360):
        rows.append(0)
        for x in range(640):
            tint = (240, 229, 207) if (x-360)**2+(y-88)**2>34**2 else (207, 121, 85)
            for i, color in enumerate([(167,182,175),(105,142,138),(53,96,94),(39,69,72)]):
                if y>148+i*61+40*math.sin(x/88+i*4)+14*math.cos(x/37+i)+3*math.sin(x/7):
                    tint = color
            rows.extend(tint)
    return (b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',640,360,8,2,0,0,0))
            +chunk(b'IDAT',zlib.compress(rows))+chunk(b'IEND',b''))

with zipfile.ZipFile(out/'illustrated.epub') as original, zipfile.ZipFile(out/'山中纪事·图本.epub','w') as target:
    for name in original.namelist():
        data=landscape() if name.endswith('river.png') else original.read(name)
        if name.endswith('c.xhtml'):
            paras=''.join(f'<p>{line}</p>' for line in lines)*32
            data=data.replace(b'<h2',('<script>throw 1</script>'+paras+'<h2').encode())
        if name.endswith('opf'): data=data.replace('山行图记'.encode(),'山中纪事·图本'.encode()).replace('测试'.encode(),'沈青'.encode())
        target.writestr(zipfile.ZipInfo(name),data)
