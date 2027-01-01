import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CameraController } from '../src/camera.js'

function video() { return { srcObject:null, readyState:4, videoWidth:1920, videoHeight:1080, setAttribute(){}, async play(){} } }
function stream() {
  const track={ readyState:'live', stop(){this.readyState='ended'}, getSettings(){return {deviceId:'rear',facingMode:'environment'}} }
  return {track,getTracks(){return [track]},getVideoTracks(){return [track]}}
}
test('摄像头 stop 取消等待授权的请求并释放迟到流',async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  let resolveMedia
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:()=>new Promise(r=>{resolveMedia=r}),enumerateDevices:async()=>[]}}})
  try {
    const camera=new CameraController(video()),pending=camera.start()
    await new Promise(r=>setTimeout(r,0)); await camera.stop()
    const late=stream(); resolveMedia(late)
    await assert.rejects(pending,{name:'AbortError'})
    assert.equal(late.track.readyState,'ended'); assert.equal(camera.stream,null)
  } finally { if(original) Object.defineProperty(globalThis,'navigator',original); else delete globalThis.navigator }
})
test('并发 start 只保留最新流，切换时释放上一流',async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  const resolvers=[]
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:()=>new Promise(r=>resolvers.push(r)),enumerateDevices:async()=>[]}}})
  try {
    const camera=new CameraController(video()),first=camera.start()
    const rejected=assert.rejects(first,{name:'AbortError'})
    await new Promise(r=>setTimeout(r,0))
    const second=camera.start(); await new Promise(r=>setTimeout(r,0))
    const old=stream(),current=stream();resolvers[1](current);await second;resolvers[0](old);await rejected
    assert.equal(old.track.readyState,'ended');assert.equal(camera.stream,current)
    await camera.stop();assert.equal(current.track.readyState,'ended');assert.equal(camera.video.srcObject,null)
  } finally { if(original) Object.defineProperty(globalThis,'navigator',original); else delete globalThis.navigator }
})
