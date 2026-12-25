"""仅供 SAF 和 LAN 回归；生成到调用者指定的临时文件。"""
import sys
with open(sys.argv[1],'w') as f:
 for n,title in enumerate(['雨落长街','河畔人家','归舟']):
  print(f'第{n+1}章 {title}',file=f)
  for i in range(1,161 if n==0 else 28):
   print(f'第{i}盏灯亮了。她撑着伞，在河边等了很久。“船到哪里了？”岸上的人笑了笑，指向雾里的石桥。水面有风，芦苇轻轻摇动。',file=f)
  if n==0: print('　　旅人说：“回家吧！”👩‍🚀e\u0301'+('春风又绿江南岸。'*1400)+'Example'*80,file=f)
