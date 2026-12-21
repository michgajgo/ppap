import type { NormalizedLandmark } from '@mediapipe/tasks-vision'
type Connection = {start:number; end:number}

type Point = { x:number; y:number; visibility:number }
type Landmarks = NormalizedLandmark[]
export type Frame = { body:Point[]; hands:Point[][]; lips:Point[]; open:number; width:number; height:number }
export interface CameraOptions { mirror:boolean; skeleton:boolean; threshold:number; facing:string }

async function loadVision() {
  const { FilesetResolver, FaceLandmarker, HandLandmarker, PoseLandmarker } = await import('@mediapipe/tasks-vision')
  const base = new URL(import.meta.env.BASE_URL,document.baseURI).href
  const model=async (name:string)=>{
    const response=await fetch(base+'models/'+name+'.task')
    if(!response.ok)throw new Error('인식 파일을 불러올 수 없어요.')
    return {runningMode:'VIDEO' as const,baseOptions:{modelAssetBuffer:new Uint8Array(await response.arrayBuffer())}}
  }
  const [library,handOptions,poseOptions,faceOptions]=await Promise.all([
    FilesetResolver.forVisionTasks(base+'wasm'),model('hand'),model('pose'),model('face')
  ])
  const hands = await HandLandmarker.createFromOptions(library,{...handOptions,numHands:2})
  try {
    const body = await PoseLandmarker.createFromOptions(library, poseOptions)
    try {
      const face = await FaceLandmarker.createFromOptions(library, faceOptions)
      return {hands,body,face,handLines:HandLandmarker.HAND_CONNECTIONS,bodyLines:PoseLandmarker.POSE_CONNECTIONS,lipLines:FaceLandmarker.FACE_LANDMARKS_LIPS}
    } catch(e) {body.close();throw e}
  } catch(e) {hands.close();throw e}
}

let ready:ReturnType<typeof loadVision> | undefined

export async function track(video:HTMLVideoElement,canvas:HTMLCanvasElement,signal:AbortSignal,
  options:()=>CameraOptions, render:(frame:Frame)=>void, onError:(s:string)=>void) {
  if(!navigator.mediaDevices?.getUserMedia) throw new Error('카메라를 지원하는 브라우저에서 열어 주세요.')
  let stream:MediaStream
  try {
    stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:options().facing},width:{ideal:1280},height:{ideal:720}}})
  } catch(e) {
    const code=(e as DOMException).name
    throw new Error(code==='NotAllowedError'?'카메라 권한이 꺼져 있어요. 브라우저에서 카메라를 허용해 주세요.':code==='NotFoundError'?'카메라를 찾을 수 없어요. 연결 상태를 확인해 주세요.':'카메라를 열 수 없어요. 다른 앱에서 사용 중인지 확인해 주세요.')
  }
  const ctx=canvas.getContext('2d')!
  let raf=0
  const stop=()=>{
    cancelAnimationFrame(raf)
    stream.getTracks().forEach(t=>t.stop())
    if(video.srcObject===stream) video.srcObject=null
    ctx.clearRect(0,0,canvas.width,canvas.height)
  }
  if(signal.aborted) {stream.getTracks().forEach(t=>t.stop());return}
  signal.addEventListener('abort',stop,{once:true})
  stream.getVideoTracks()[0].onended=()=>onError('카메라 연결이 끊겼어요. 다시 켜 주세요.')
  video.srcObject=stream
  await video.play()
  if(signal.aborted) return
  const vision=await (ready??=loadVision().catch(()=>{ready=undefined;throw new Error('동작 인식 준비에 실패했어요. 연결을 확인하고 다시 켜 주세요.')}))
  let lastTime=-1, count=0, lastFrame=-100, body:Landmarks=[], face:Landmarks=[]
  const frame=(now:number)=>{
    if(signal.aborted) return
    raf=requestAnimationFrame(frame)
    if(video.readyState<2 || lastTime===video.currentTime || now-lastFrame<33) return
    lastFrame=now;lastTime=video.currentTime
    try {
      const timestamp=performance.now()
      const hands=vision.hands.detectForVideo(video,timestamp).landmarks
      if(count%3===0) {
        const pose=vision.body.detectForVideo(video,timestamp)
        body=pose.landmarks[0]||[];pose.close()
      }
      if(count%3===1) face=vision.face.detectForVideo(video,timestamp).faceLandmarks[0]||[]
      count++
      const {mirror,skeleton}=options()
      const width=canvas.clientWidth, height=canvas.clientHeight
      if(!width||!height)return
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
      const scale=Math.max(width/video.videoWidth,height/video.videoHeight)
      const map=({x,y,visibility}:NormalizedLandmark):Point=>({x:width/2+(x-.5)*scale*video.videoWidth*(mirror?-1:1),y:height/2+(y-.5)*scale*video.videoHeight,visibility:visibility??1})
      const pose=body.map(map), fingers=hands.map(h=>h.map(map)), lips=face.map(map)
      const distance=(a:number,b:number)=>Math.hypot(lips[a].x-lips[b].x,lips[a].y-lips[b].y)
      const open=lips.length?distance(13,14)/Math.max(1,distance(61,291)):0
      ctx.clearRect(0,0,width,height)
      const draw=(points:Point[],lines:Connection[],color:string,thick:number)=>{
        if(!points.length)return
        ctx.strokeStyle=color;ctx.lineWidth=thick;ctx.lineCap='round';ctx.beginPath()
        for(const {start,end} of lines){
          const a=points[start],b=points[end]
          if(a.visibility<.45||b.visibility<.45)continue
          ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y)
        }
        ctx.stroke();ctx.fillStyle='white'
        if(thick>1.5)for(const p of points)if(p.visibility>=.45){ctx.beginPath();ctx.arc(p.x,p.y,thick+1,0,Math.PI*2);ctx.fill();ctx.stroke()}
      }
      if(skeleton){
        draw(pose,vision.bodyLines,'#b29bff',2.5)
        draw(lips,vision.lipLines,'#ffc7e9',1.5)
        for(const h of fingers)draw(h,vision.handLines,'#62ede5',2)
      }
      for(const h of fingers)for(const index of [4,8,12,16,20]){
        ctx.beginPath();ctx.fillStyle='#67fff4';ctx.arc(h[index].x,h[index].y,5,0,Math.PI*2);ctx.fill()
      }
      render({body:pose,hands:fingers,lips,open,width,height})
    } catch {onError('동작 인식이 중단됐어요. 카메라를 다시 켜 주세요.')}
  }
  if(!signal.aborted)raf=requestAnimationFrame(frame)
}

const limit=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v))
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
export function movement(){
  let lastBow:Point|undefined, bowUntil=0, lastPitch=0
  const pending=new Map<number,number>()
  const held=new Set<number>()
  return (frame:Frame,mode:number,threshold:number,keyboard:HTMLElement,prop:HTMLElement|null)=>{
    const {body,hands,lips,open,width,height}=frame
    const pitches=new Set<number>()
    const now=performance.now()
    if(mode===0){
      const bounds=keyboard.getBoundingClientRect()
      for(const hand of hands)for(const index of [4,8,12,16,20]){
        const tip=hand[index]
        if(tip.y<bounds.top || tip.x<bounds.left||tip.x>bounds.right||tip.y>bounds.bottom) continue
        const key=document.elementsFromPoint(tip.x,tip.y).find(el=>el.hasAttribute('data-note'))
        if(key)pitches.add(Number(key.getAttribute('data-note')))
      }
    } else if(mode===1){
      const [left,right]=[body[11],body[12]].sort((a,b)=>a.x-b.x)
      if(left?.visibility>.5 && right?.visibility>.5){
        const span=Math.max(distance(left,right),60)
        const angle=Math.atan2(right.y-left.y,right.x-left.x)*180/Math.PI
        const [neck,bow]=[body[15],body[16]].sort((a,b)=>a.x-b.x)
        const size=limit(span*1.28,110,width*.57)
        const tilt=neck.visibility>.45?Math.atan2(neck.y-left.y,left.x-neck.x)*180/Math.PI:0
        prop?.style.setProperty('height',size+'px')
        prop?.style.setProperty('transform',`translate(${left.x}px,${left.y}px) rotate(${-76+angle-limit(tilt,-25,30)}deg) translate(-50%,-78%)`)
        if(bow.visibility>.45 && neck.visibility>.45){
          prop?.style.setProperty('--bow',`${limit((bow.y-left.y)/span,-.5,.5)*55}%`)
          if(lastBow&&distance(lastBow,bow)>span*(.052-threshold*.00045)) bowUntil=now+280
          lastBow=bow
          lastPitch=limit(Math.round((1.02-(neck.y-left.y)/span)*4),0,7)
          if(now<bowUntil)pitches.add(lastPitch)
        }else lastBow=undefined
      }else {prop?.style.removeProperty('height');lastBow=undefined}
    } else if(mode===2&&lips.length){
      const origin=lips[13], wrist=hands[0]?.[0]
      const angle=wrist?limit(Math.atan2(origin.x-wrist.x,wrist.y-origin.y)*180/Math.PI,-35,35):-12
      prop?.style.setProperty('height',limit(distance(lips[61],lips[291])*6,130,height*.62)+'px')
      prop?.style.setProperty('transform',`translate(${origin.x}px,${origin.y}px) rotate(${angle}deg) translateX(-50%)`)
      let up=0
      for(const hand of hands)for(const i of [8,12,16,20])if(distance(hand[0],hand[i])>distance(hand[0],hand[i-2])*1.15)up++
      if(hands.length && open>.26-threshold*.002)pitches.add(Math.min(up,7))
    } else prop?.style.removeProperty('height')
    for(const pitch of new Set([...pitches,...held,...pending.keys()])){
      if(pitches.has(pitch)===held.has(pitch))pending.delete(pitch)
      else if(!pending.has(pitch))pending.set(pitch,now)
      else if(now-pending.get(pitch)!>95-threshold*.8){
        if(pitches.has(pitch))held.add(pitch)
        else held.delete(pitch)
        pending.delete(pitch)
      }
    }
    return held
  }
}
