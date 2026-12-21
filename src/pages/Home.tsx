import { useEffect, useRef, useState } from 'react'
import { CircleHelp, Maximize, Minimize, Settings, Video, VideoOff, X } from 'lucide-react'
import { Icon, Prop, PianoKeys, ControlPanel, CameraGuide } from '../Stage'
import { audio, defaults, keys, names, sharpKeys, type Settings as Preferences } from '../music'
import { movement, track } from '../motion'

const settingsKey='camera-instruments:v2'
function readSettings():Preferences {
  try {
    const stored=localStorage.getItem(settingsKey)
    if(stored)return {...defaults,...JSON.parse(stored)}
    const previous=JSON.parse(localStorage.getItem('airnote-options:v1')||'{}')
    return {...defaults,...previous,skeleton:false}
  } catch {return defaults}
}

const instructions=[
  '카메라에 손을 보이고 손끝을 아래 건반에 맞춰 보세요.',
  '화면 왼쪽 손으로 음을 짚고 오른쪽 팔로 활을 그어 보세요.',
  '입을 살짝 벌리고 손가락을 하나씩 펴 보세요.',
]

export default function Home(){
  const [mode,setMode]=useState(0)
  const [prefs,setPrefs]=useState(readSettings)
  const [panel,setPanel]=useState<'help'|'settings'|null>(null)
  const [cam,setCam]=useState<'off'|'loading'|'on'>('off')
  const [error,setError]=useState('')
  const [hint,setHint]=useState('')
  const [fullscreen,setFullscreen]=useState(false)
  const [pressed,setPressed]=useState<number[]>([])
  const [compact,setCompact]=useState(()=>innerWidth<640)
  const held=useRef(new Map<string,number>())
  const video=useRef<HTMLVideoElement>(null),canvas=useRef<HTMLCanvasElement>(null)
  const board=useRef<HTMLDivElement>(null),prop=useRef<HTMLDivElement>(null)
  const input=useRef<AbortController|null>(null)
  const sense=useRef(movement())
  const whiteCount=mode||compact?8:15
  const latest=useRef({mode,prefs,panel,whiteCount})
  latest.current={mode,prefs,panel,whiteCount}

  function update(values:Partial<Preferences>){
    const s={...prefs,...values}
    setPrefs(s);audio.volume(s.volume)
    try{localStorage.setItem(settingsKey,JSON.stringify(s))}catch{/* Private browsing */}
    if(values.facing&&cam!=='off')void startCamera(values.facing)
  }
  function release(id:string){
    if(!held.current.delete(id))return
    audio.stop(id);setPressed([...held.current.values()])
  }
  function silence(){
    audio.stopAll();held.current.clear();setPressed([]);sense.current=movement()
  }
  function press(id:string,n:number){
    const {mode,prefs,panel,whiteCount}=latest.current
    if(panel||n<0||n>whiteCount-1||held.current.get(id)===n)return
    held.current.set(id,n);setPressed([...held.current.values()])
    void audio.start(id,n,mode,prefs)
  }
  function stopCamera(){
    input.current?.abort();input.current=null;silence();setCam('off');setHint('')
  }
  async function startCamera(facing=prefs.facing){
    stopCamera();setError('');audio.unlock()
    const controller=new AbortController();input.current=controller;setCam('loading')
    const fail=(text:string)=>{if(!controller.signal.aborted){stopCamera();setError(text)}}
    try{
      await track(video.current!,canvas.current!,controller.signal,()=>({...latest.current.prefs,facing,mode:latest.current.mode}),frame=>{
        const {panel,mode,prefs}=latest.current
        if(panel)return
        const result=sense.current(frame,mode,prefs.threshold,board.current,prop.current)
        setHint(result.hint)
        for(const [id,n] of held.current)if(id.startsWith('cam')&&!result.notes.has(n))release(id)
        for(const n of result.notes)press('cam'+n,n)
      },fail)
      if(!controller.signal.aborted)setCam('on')
    }catch(e){fail((e as Error).message)}
  }
  async function screen(){
    if(fullscreen&&!document.fullscreenElement){setFullscreen(false);return}
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
      else setFullscreen(true)
    }catch{setFullscreen(true)}
  }
  useEffect(()=>{
    const resize=()=>{setCompact(innerWidth<640);silence()}
    const onFull=()=>setFullscreen(!!document.fullscreenElement)
    const down=(e:KeyboardEvent)=>{
      if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||latest.current.panel)return
      if(e.key==='Escape')setFullscreen(false)
      const k=e.code.startsWith('Key')?e.code.slice(3).toLowerCase():e.key.toLowerCase()
      const i=keys.indexOf(k),j=sharpKeys.indexOf(k)
      if(i>=0||j>=0){e.preventDefault();press('key'+e.code,i>=0?i:j+.5)}
    }
    const up=(e:KeyboardEvent)=>release('key'+e.code)
    const end=(e:PointerEvent)=>release('ptr'+e.pointerId)
    const blur=()=>silence()
    const hide=()=>{if(document.hidden)stopCamera()}
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('resize',resize)
    window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);window.addEventListener('blur',blur)
    document.addEventListener('fullscreenchange',onFull);document.addEventListener('visibilitychange',hide)
    return ()=>{
      input.current?.abort();audio.stopAll()
      window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('resize',resize)
      window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);window.removeEventListener('blur',blur)
      document.removeEventListener('fullscreenchange',onFull);document.removeEventListener('visibilitychange',hide)
    }
  },[])
  const live=cam==='on'
  const loading=cam==='loading'
  return <main className={`studio mode${mode} ${live?'live':''} ${fullscreen?'full':''}`} aria-label="카메라 악기 연주">
    <video aria-label="실시간 카메라 화면" ref={video} playsInline muted style={{transform:prefs.mirror?'scaleX(-1)':'none'}}/>
    <canvas ref={canvas} aria-hidden="true"/>
    <header>
      <nav aria-label="악기 선택">{names.map((name,i)=>
        <button key={name} aria-pressed={mode===i} onClick={()=>{silence();setMode(i);setHint('')}}><Icon mode={i}/>{name}</button>)}</nav>
      <div className="tools">
        {live&&<button className="stop" aria-label="카메라 끄기" title="카메라 끄기" onClick={stopCamera}><VideoOff/><span>카메라 끄기</span></button>}
        <button title="연주 방법" aria-label="연주 방법" onClick={()=>{silence();setPanel('help')}}><CircleHelp/><span>연주 방법</span></button>
        <button title="설정" aria-label="설정" onClick={()=>{silence();setPanel('settings')}}><Settings/></button>
        <button title={fullscreen?'전체 화면 종료':'전체 화면'} aria-label={fullscreen?'전체 화면 종료':'전체 화면'} onClick={screen}>{fullscreen?<Minimize/>:<Maximize/>}</button>
      </div>
    </header>
    <section className="view" aria-label={names[mode]}>
      {mode!==0&&<div key={`${mode}${live}`} ref={prop} className="instrument"><Prop mode={mode} pitch={pressed.at(-1)??-1}/></div>}
      {!live?<div className="welcome">
        {mode===0&&<CameraGuide/>}
        <p role="status">{loading?'카메라와 동작 인식을 준비하고 있어요…':error||instructions[mode]}</p>
        <button className="camera" onClick={()=>loading?stopCamera():startCamera()}>{loading?<X/>:<Video/>}{loading?'취소':error?'다시 시도':'카메라 켜기'}</button>
      </div>:hint&&<p className="hint" role="status">{hint}</p>}
    </section>
    {mode===0&&<PianoKeys board={board} count={whiteCount} pressed={pressed} octave={prefs.octaves[0]} press={press} release={release}/>}
    {panel&&<ControlPanel panel={panel} mode={mode} prefs={prefs} update={update} close={()=>{silence();setPanel(null)}}/>}
  </main>
}
