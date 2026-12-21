import { useEffect, useRef, useState } from 'react'
import { AudioLines, Camera, Check, ChevronRight, CircleHelp, Gamepad2, Maximize, Minimize, Music2, RefreshCw, Settings2, Settings, Trophy, Video, VideoOff, Volume2, VolumeX, X } from 'lucide-react'
import { Icon, Prop, ScoreSky } from '../Stage'
import { audio, defaults, keys, names, noteName, sharpKeys, solfege, songs, type Settings as Preferences } from '../music'
import { movement, track } from '../motion'

const guide=[
  '양손이 보이게 서서 손끝을 화면 아래 건반에 맞추세요. 손끝을 건반 위로 올리면 소리가 멈춰요. 여러 손가락으로 화음도 낼 수 있어요.',
  '두 어깨와 손목이 보이게 서세요. 화면 왼쪽 손목을 높이 들수록 높은 음이 나요. 오른쪽 손목으로 활을 긋듯 움직여 소리를 내세요.',
  '입을 살짝 벌리면 소리가 나고 다물면 멈춰요. 두 주먹을 쥐면 도, 엄지를 빼고 손가락을 하나씩 펼치면 레부터 높은 도까지 올라가요.',
]
const titles=['','설정','연주 방법','곡 선택','연주 완료']
const settingsKey='airnote-options:v1'
const readSettings=():Preferences=>{try{return {...defaults,...JSON.parse(localStorage.getItem(settingsKey)||'{}')}}catch{return defaults}}
type Round={song:number;step:number;misses:number}
export default function Home(){
  const [mode,setMode]=useState(0)
  const [prefs,setPrefs]=useState(readSettings)
  const [panel,setPanel]=useState(0)
  const [cam,setCam]=useState<'off'|'loading'|'on'>('off')
  const [error,setError]=useState('')
  const [status,setStatus]=useState('')
  const [fullscreen,setFullscreen]=useState(false)
  const [pressed,setPressed]=useState<number[]>([])
  const [round,setRound]=useState<Round|null>(null)
  const [feedback,setFeedback]=useState('')
  const [compact,setCompact]=useState(()=>innerWidth<680)
  const held=useRef(new Map<string,number>())
  const video=useRef<HTMLVideoElement>(null),canvas=useRef<HTMLCanvasElement>(null),board=useRef<HTMLDivElement>(null),prop=useRef<HTMLDivElement>(null)
  const modal=useRef<HTMLDialogElement>(null)
  const input=useRef<AbortController|null>(null)
  const sense=useRef(movement())
  const prevVolume=useRef(70)
  const whiteCount=mode||compact?8:15
  const song=round?songs[round.song]:null
  const target=round&&song?song.notes[round.step]:-1
  const octave=prefs.octaves[mode]
  const latest=useRef({mode,prefs,panel,round,whiteCount})
  latest.current={mode,prefs,panel,round,whiteCount}

  function update(values:Partial<Preferences>){
    const s={...prefs,...values};setPrefs(s)
    audio.volume(s.volume)
    try{localStorage.setItem(settingsKey,JSON.stringify(s))}catch{/* Private browsing */}
  }
  function toggleMute(){
    if(prefs.volume)prevVolume.current=prefs.volume
    update({volume:prefs.volume?0:prevVolume.current})
  }
  function release(id:string){
    if(!held.current.delete(id))return
    audio.stop(id);setPressed([...held.current.values()])
  }
  function silence(){audio.stopAll();held.current.clear();setPressed([]);sense.current=movement()}
  function press(id:string,n:number){
    const {mode,prefs,panel,round,whiteCount}=latest.current
    if(panel||n<0||n>whiteCount-1||held.current.get(id)===n)return
    held.current.set(id,n);setPressed([...held.current.values()])
    void audio.start(id,n,mode,prefs)
    if(!round)return
    const tune=songs[round.song]
    if(round.step>=tune.notes.length)return
    const correct=n===tune.notes[round.step]
    const next={...round,step:round.step+Number(correct),misses:round.misses+Number(!correct)}
    latest.current.round=next;setRound(next)
    setFeedback(correct?'좋아요!':'다시 시도해요')
    if(next.step===tune.notes.length)setPanel(4)
  }
  function startRound(song:number){silence();setFeedback('');setRound({song,step:0,misses:0});setPanel(0)}
  function stopCamera(){
    input.current?.abort();input.current=null;silence();setCam('off');setStatus('')
  }
  async function startCamera(facing=prefs.facing){
    stopCamera();setError('');audio.unlock()
    const controller=new AbortController();input.current=controller;setCam('loading')
    const fail=(text:string)=>{if(!controller.signal.aborted){stopCamera();setError(text)}}
    try{
      await track(video.current!,canvas.current!,controller.signal,()=>({...latest.current.prefs,facing}),frame=>{
        const {panel,mode,prefs}=latest.current
        const seen=frame.body[11]?.visibility>.45
        setStatus([seen?'전신':'',frame.hands.length?`손 ${frame.hands.length}`:'',frame.lips.length?'입술':''].filter(Boolean).join(' · ')||'사람을 찾고 있어요')
        if(panel||!board.current)return
        const active=sense.current(frame,mode,prefs.threshold,board.current,prop.current)
        for(const [id,n] of held.current)if(id.startsWith('cam')&&!active.has(n))release(id)
        for(const n of active)press('cam'+n,n)
      },fail)
      if(!controller.signal.aborted)setCam('on')
    }catch(e){fail((e as Error).message)}
  }
  async function screen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
      else setFullscreen(s=>!s)
    }catch{setFullscreen(s=>!s)}
  }
  useEffect(()=>{
    if(panel){modal.current?.showModal();silence()}
    else modal.current?.close()
  },[panel])
  useEffect(()=>{
    const resize=()=>{setCompact(innerWidth<680);silence()}
    const onFull=()=>setFullscreen(!!document.fullscreenElement)
    const down=(e:KeyboardEvent)=>{
      if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||latest.current.panel||e.target instanceof HTMLInputElement)return
      const k=e.key.toLowerCase(),i=keys.indexOf(k),j=sharpKeys.indexOf(k)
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
  const closePanel=()=>{if(panel===4)setRound(null);setPanel(0)}
  const keyButton=(i:number)=>{
    const sharp=i%1!==0,name=noteName(i,octave),hint=(sharp?sharpKeys:keys)[Math.floor(i)].toUpperCase()
    return <button key={i} data-note={i} aria-label={`${name} (${hint})`} aria-pressed={pressed.includes(i)} title={`${name} · ${hint}`}
      className={`${sharp?'black':'white'} ${target===i?'target':''} ${pressed.includes(i)?'pressed':''}`}
      style={sharp?{left:`${(i+.5)*100/whiteCount}%`,width:`${60/whiteCount}%`}:undefined}
      onPointerDown={e=>{if(e.button===0){e.preventDefault();press('ptr'+e.pointerId,i)}}}
      onClick={e=>{if(e.detail===0){press('access'+i,i);release('access'+i)}}}>
      {!sharp&&<>{target===i&&<b>{solfege[i%7]}</b>}<span>{name}</span></>}
    </button>
  }
  const pitch=pressed.at(-1)??-1
  const playing=cam==='on'
  const level=<div className="volume"><button aria-label={prefs.volume?'음소거':'소리 켜기'} onClick={toggleMute}>{prefs.volume?<Volume2/>:<VolumeX/>}</button><input aria-label="음량" type="range" value={prefs.volume} onChange={e=>update({volume:+e.target.value})} style={{background:`linear-gradient(90deg,#c4adff ${prefs.volume}%,#ffffff4a ${prefs.volume}%)`}}/></div>
  return <main className={`stage inst${mode} ${playing?'live':''} ${fullscreen?'full':''}`}>
    <div className="landscape"><ScoreSky/></div>
    <video aria-label="실시간 카메라 화면" ref={video} playsInline muted style={{transform:prefs.mirror?'scaleX(-1)':'none'}}/>
    <canvas ref={canvas} aria-hidden="true"/>
    <header>
      <h1><AudioLines strokeWidth={2.7}/>AirNote</h1>
      <nav aria-label="악기 선택">{names.map((name,i)=><button key={name} aria-pressed={mode===i} onClick={()=>{silence();setMode(i);setFeedback('')}}><Icon mode={i}/>{name}</button>)}</nav>
      <div className="tools"><button aria-label="설정" title="설정" onClick={()=>setPanel(1)}><Settings/></button><button title="전체 화면" aria-label={fullscreen?'전체 화면 종료':'전체 화면'} onClick={screen}>{fullscreen?<Minimize/>:<Maximize/>}</button></div>
    </header>
    {mode!==0&&<div key={`${mode}${playing}`} ref={prop} className={`prop ${pitch>=0?'sounding':''}`}><Prop mode={mode} pitch={pitch}/></div>}
    <section className="center">
      {round&&song?<section className="game">
        <div><Music2 size={17}/><strong>{song.name}</strong><span>{round.step} / {song.notes.length}</span><button aria-label="게임 종료" onClick={()=>{setRound(null);silence()}}><X size={18}/></button></div>
        <progress value={round.step} max={song.notes.length}/>
        <div className="sequence">{song.notes.slice(round.step,round.step+6).map((n,i)=><span key={round.step+i}>{solfege[n%7]}</span>)}</div>
        <p aria-live="polite">{feedback||'빛나는 건반을 순서대로 연주하세요'}</p>
      </section>:cam==='off'?<div className="intro">
        <h2>손끝으로 연주해요</h2>
        <p>카메라를 켜고 몸의 움직임으로 {['피아노를','바이올린을','리코더를'][mode]} 연주해 보세요.</p>
        <div className="actions"><button className="primary" onClick={()=>startCamera()}><Video/>카메라 켜기</button><button className="secondary" onClick={()=>setPanel(3)}><Gamepad2/>게임 시작</button></div>
      </div>:cam==='loading'?<div className="loading" role="status"><RefreshCw/>카메라와 동작 인식을 준비하고 있어요…</div>:null}
      {error&&<div role="alert" className="error">{error}<button aria-label="안내 닫기" onClick={()=>setError('')}><X size={17}/></button></div>}
    </section>
    <aside className="rail">
      <button className="status" onClick={()=>cam==='off'?startCamera():stopCamera()} aria-label={cam==='off'?'카메라 켜기':cam==='loading'?'카메라 준비 취소':'카메라 끄기'}>
        {cam==='off'?<VideoOff/>:<Video/>}{cam==='off'?'카메라 꺼짐':cam==='loading'?'준비 취소':'카메라 끄기'}</button>
      {playing&&<span className="tracking">{status}</span>}
      <div className="spacer"/>
      {playing&&!round&&<button className="start" onClick={()=>setPanel(3)}><Gamepad2/>게임 시작</button>}
      <button className="help" onClick={()=>setPanel(2)} aria-label="연주 방법"><CircleHelp/><span>연주 방법</span></button><i/>{level}
    </aside>
    <div className="piano-shell"><div ref={board} className="keyboard" role="group" aria-label="연주 건반" onPointerMove={e=>{
      const id='ptr'+e.pointerId
      if(!held.current.has(id))return
      const el=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-note]')
      if(el && Number(el.dataset.note)!==held.current.get(id)){release(id);press(id,Number(el.dataset.note))}
    }}>{Array.from({length:whiteCount},(_,i)=>keyButton(i))}{Array.from({length:whiteCount-1},(_,i)=>sharpKeys[i]?keyButton(i+.5):null)}</div></div>
    <dialog ref={modal} aria-label={titles[panel]} onCancel={e=>{e.preventDefault();closePanel()}} onClick={e=>{if(e.target===e.currentTarget)closePanel()}}>
      <div className="sheet"><div className="sheet-title"><h2>{titles[panel]}</h2><button onClick={closePanel} aria-label="닫기"><X/></button></div>
        {panel===1&&<>
          <h3><Settings2/>{names[mode]} 소리</h3>
          <label>음량 <input type="range" value={prefs.volume} onChange={e=>update({volume:+e.target.value})}/><output>{prefs.volume}</output></label>
          <label>음색 밝기 <input type="range" value={prefs.tone[mode]} onChange={e=>update({tone:prefs.tone.map((v,i)=>i===mode?+e.target.value:v)})}/><output>{prefs.tone[mode]}</output></label>
          <label>음역<select value={octave} onChange={e=>update({octaves:prefs.octaves.map((v,i)=>i===mode?+e.target.value:v)})}><option value={-1}>한 옥타브 낮게</option><option value={0}>기본 음역</option><option value={1}>한 옥타브 높게</option></select></label>
          <button className="sample" onClick={()=>{void audio.start('sample',0,mode,prefs);setTimeout(()=>audio.stop('sample'),660)}}><Volume2/>소리 미리 듣기</button>
          <h3><Camera/>카메라 인식</h3>
          <label>카메라 방향<select value={prefs.facing} onChange={e=>{update({facing:e.target.value});if(cam!=='off')void startCamera(e.target.value)}}><option value="user">전면</option><option value="environment">후면</option></select></label>
          <label>인식 민감도<input type="range" value={prefs.threshold} onChange={e=>update({threshold:+e.target.value})}/><output>{prefs.threshold}</output></label>
          <label>좌우 반전<input type="checkbox" checked={prefs.mirror} onChange={()=>update({mirror:!prefs.mirror})}/></label>
          <label>관절선 표시<input type="checkbox" checked={prefs.skeleton} onChange={()=>update({skeleton:!prefs.skeleton})}/></label>
          <p>카메라 영상은 기기에서만 처리하며 저장하지 않아요. 설정은 이 브라우저에 저장돼요.</p>
        </>}
        {panel===2&&<>
          <h3><Icon mode={mode}/>{names[mode]} 연주</h3><p>{guide[mode]}</p>
          <h3><PianoHelp/>화면과 키보드</h3><p>건반을 누르거나 키보드의 A S D F G H J K로 도부터 높은 도까지 연주하세요. 검은 건반은 W E T Y U예요.</p>
          <h3><Gamepad2/>게임 시작</h3><p>곡을 선택하고 빛나는 건반을 순서대로 연주하세요. 같은 음이 이어지면 손을 뗀 뒤 다시 누르세요.</p>
          <p className="subtle">밝은 곳에서 한 명만 화면에 들어오세요. 관절선은 화면에 보이는 몸의 자세를 추정한 결과예요.</p>
          <a className="credits" href={`${import.meta.env.BASE_URL}credits.txt`} target="_blank" rel="noreferrer">사진·음원 출처</a>
        </>}
        {panel===3&&<><p>빛나는 건반을 따라 한 곡을 완성해 보세요.</p>{songs.map((s,i)=><button className="song" key={s.name} onClick={()=>startRound(i)}><Music2/>{s.name}<small>{s.notes.length}음</small><ChevronRight/></button>)}</>}
        {panel===4&&round&&song&&<div className="finished"><Trophy/><h3>{song.name}</h3><strong>정확도 {Math.round(100*round.step/(round.step+round.misses))}%</strong><p>{round.step}음을 모두 연주했어요. 틀린 음은 {round.misses}개예요.</p><div className="actions"><button className="primary" onClick={()=>startRound(round.song)}><RefreshCw/>한 번 더</button><button className="secondary" onClick={closePanel}><Check/>마치기</button></div></div>}
      </div>
    </dialog>
  </main>
}
function PianoHelp(){return <Icon mode={0}/>}
