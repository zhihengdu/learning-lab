import {$,el,btn,row,select,range,toggle,load,keep} from './ui.js'
const desktop=matchMedia('(min-width:960px)'),dark=matchMedia('(prefers-color-scheme: dark)')
const presets={紧凑:[17,1.6,.35,16],舒适:desktop.matches?[21,1.9,.55,22]:[19,1.85,.55,22],宽松:[23,2.1,.9,28]}
const defaults={preset:'舒适',size:presets.舒适[0],leading:presets.舒适[1],space:.55,margin:22,tracking:0,width:36,indent:true,align:'justify',weight:400,font:'serif',theme:'paper',trim:true,compress:true,repair:false,mode:'page',double:false,slide:true,speed:32,interval:15}
export const legacy=window.Shiyue?JSON.parse(window.Shiyue.preferences()):{}
const prior=legacy.imported?{size:legacy.font,leading:legacy.lineHeight,margin:legacy.margin,space:legacy.spacing/legacy.font,theme:['paper','green','dark','black'][legacy.theme]||'paper',mode:legacy.paged?'page':'scroll',interval:legacy.autoSeconds,preset:'自定义'}:{}
export const config={...defaults,...load('layout-v2',prior)}
if(window.Shiyue)keep('layout-v2',config)
// 部分 Android WebView 宣称支持 dvh，但初始计算结果为 0。
function fit(){if(innerHeight>0&&(!visualViewport||visualViewport.scale===1))document.documentElement.style.setProperty('--height',innerHeight+'px')}
fit();window.addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit)
function theme(){document.documentElement.dataset.theme=config.theme==='auto'?(dark.matches?'dark':'paper'):config.theme}
dark.addListener(theme);theme()
export function style(){
 fit();const c=config,s=$('reader').style;theme()
 for(const [name,value] of Object.entries({size:c.size+'px',leading:c.leading,space:c.space+'em',tracking:c.tracking+'em',margin:c.margin+'px',indent:c.indent?'2em':'0',weight:c.weight,align:c.align,font:c.font,width:'none'}))s.setProperty('--'+name,value)
 const box=$('viewport');box.classList.toggle('scroll',c.mode==='scroll')
 const size=parseFloat(getComputedStyle(box).fontSize),dual=c.double&&c.mode==='page'&&box.clientWidth>=48*size+48
 s.setProperty('--width',dual?`calc(${Math.max(48,2*c.width)}em + 48px)`:c.width+'em')
 s.setProperty('--sheet',box.clientHeight+'px');s.setProperty('--cols',dual?2:1);s.setProperty('--image',Math.floor(box.clientHeight*.89)+'px')
 box.dataset.cols=dual?2:1
}
export function layoutPanel(reflow,startAuto){
 const c=config,p=$('panel');p.replaceChildren()
 function edit(key,value,redraw=false){c[key]=value;if(['size','leading','space','margin','tracking','font','weight'].includes(key)){c.preset='自定义';p.firstChild?.querySelectorAll('button').forEach(b=>b.classList.toggle('selected',b.textContent===c.preset))}keep('layout-v2',c);reflow();if(redraw)layoutPanel(reflow,startAuto)}
 const pick=(key,label,options)=>select(label,options,c[key],v=>edit(key,v,true))
 const slider=(key,label,min,max,step=1)=>range(label,c[key],min,max,step,v=>edit(key,v))
 const check=(key,label)=>toggle(label,c[key],v=>edit(key,v))
 p.append(row(...[...Object.keys(presets),'自定义'].map(name=>btn(name,()=>{
  if(presets[name])[c.size,c.leading,c.space,c.margin]=presets[name];edit('preset',name,true)
 },c.preset===name?'selected':''))),pick('mode','阅读方式',{page:'左右翻页',scroll:'连续滚动'}),
 slider('size','字号',12,40),slider('leading','行高',1.3,2.4,.05),slider('space','段距',0,1.6,.05),slider('tracking','字距',0,.15,.01),slider('margin','页边距',6,64),slider('width','行宽 / 字',24,52),
 pick('theme','纸张',{paper:'米白',green:'护眼绿',dark:'深灰',black:'纯黑',auto:'跟随系统'}),pick('font','字体',{'sans-serif':'系统黑体',serif:'系统衬线'}),slider('weight','字重',300,800,100),pick('align','对齐',{left:'左对齐',justify:'两端对齐'}),check('indent','首行缩进两字'),check('compress','压缩连续空行'),check('trim','去行首多余空格'),check('repair','修复 TXT 等宽断行'),check('double','宽屏双页 · 每栏至少 24 字'),check('slide','轻滑动动画'),
 c.mode==='page'?slider('interval','翻屏间隔 / 秒',3,120):slider('speed','滚动速度 / 秒',8,120),btn(c.mode==='page'?'开始定时翻屏':'开始自动滚动',startAuto,'accent'),btn('还原默认排版',()=>{Object.assign(c,defaults);edit('preset','舒适',true)}))
}
