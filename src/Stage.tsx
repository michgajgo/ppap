import { useEffect, useRef, type RefObject } from 'react'
import { Hand, Piano, Volume2, X } from 'lucide-react'
import { audio, names, keys, sharpKeys, noteName, type Settings } from './music'

export function Icon({mode}:{mode:number}){
  if(!mode)return <Piano/>
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    {mode===1?<><path d="M14.8 6.3C12 3.6 9.4 5 8.8 7.6c1.8.7.9 3-.7 3.1-1.3-1.1-3-.6-4.4.9-2.3 2.3-1.1 5.1 1 7.2 2.4 2.4 5.3 3.4 7.4 1.3 1.4-1.4 1.9-3.3.7-4.6.1-1.7 2.6-2.5 3.3-.7 2.5-.6 3.6-3.4.9-6.1Z"/><path d="m8 16 13-13M19 3l2 2m-11.5 7.5 2 2M5 19l1.8-1.8"/></>:<g transform="rotate(42 12 12)"><path d="m11 1-1.2 4V19L9 22h6l-.8-3V5L13 1zM10 6h4M10 9h4"/><path d="M12 11.5v.1m0 2v.1m0 2v.1m0 2v.1"/></g>}
  </svg>
}

export function CameraGuide(){
  return <div aria-hidden="true" className="guide">
    <svg viewBox="0 0 76 64" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M2 17V9Q2 2 9 2H18M58 2H67Q74 2 74 9V17M74 47V55Q74 62 67 62H58M18 62H9Q2 62 2 55V47"/></svg>
    <Hand strokeWidth={1.45}/>
  </div>
}

export function Prop({mode,pitch}:{mode:number;pitch:number}){
  if(mode===1)return <><img width="260" height="680" src={`${import.meta.env.BASE_URL}violin.webp`} alt="바이올린" draggable={false}/><span className="bow"/></>
  return <><img width="98" height="820" src={`${import.meta.env.BASE_URL}recorder.svg`} alt="리코더" draggable={false}/>
    {[40,46.8,53.6,62.3,69.2,75.7,89.8].map((y,i)=>pitch>=0&&i<7-pitch&&<span key={y} style={{top:`${y}%`,left:i===6?'61%':i===5?'46%':'50%'}} className="covered"/>)}</>
}

type PianoProps={
  board:RefObject<HTMLDivElement|null>;count:number;pressed:number[];octave:number
  press:(id:string,n:number)=>void; release:(id:string)=>void
}
export function PianoKeys({board,count,pressed,octave,press,release}:PianoProps){
  const key=(n:number)=>{
    const black=n%1!==0, name=noteName(n,octave)
    const letter=(black?sharpKeys:keys)[Math.floor(n)].toUpperCase()
    return <button key={n} data-note={n} aria-label={`${name} (${letter})`} aria-pressed={pressed.includes(n)} title={`${name} · ${letter}`}
      className={black?'black':'white'}
      style={black?{left:`${(n+.5)*100/count}%`,width:`${59/count}%`}:undefined}
      onPointerDown={e=>{if(e.button===0){e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);press('ptr'+e.pointerId,n)}}}
      onPointerMove={e=>{
        if(!e.currentTarget.hasPointerCapture(e.pointerId))return
        const el=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-note]')
        if(el)press('ptr'+e.pointerId,Number(el.dataset.note))
        else release('ptr'+e.pointerId)
      }}
      onClick={e=>{if(e.detail===0){press('access'+n,n);release('access'+n)}}}>
      {!black&&<span>{name}</span>}
    </button>
  }
  return <div className="case"><div ref={board} className="keys" role="group" aria-label="피아노 건반">
    {Array.from({length:count},(_,i)=>key(i))}
    {Array.from({length:count-1},(_,i)=>sharpKeys[i]?key(i+.5):null)}
  </div></div>
}

const directions=[
  ['손과 손가락이 모두 보이도록 카메라 앞에 앉으세요.','화면의 손끝 표시를 건반에 올리면 소리가 나고, 건반 밖으로 빼면 멈춰요. 여러 손가락으로 화음도 낼 수 있어요.'],
  ['두 어깨와 양쪽 손목이 보일 만큼 카메라에서 떨어져 주세요.','화면 왼쪽 손목을 높이면 높은 음, 내리면 낮은 음이 나요. 화면 오른쪽 팔로 활을 긋듯 움직일 때 소리가 나요.'],
  ['얼굴과 양손을 카메라에 보이게 하고 손으로 입을 가리지 마세요.','입을 살짝 벌리면 연주가 시작돼요. 양 주먹을 쥐면 도, 엄지를 제외한 손가락을 하나씩 펴면 레부터 높은 도까지 올라가요. 입을 다물면 멈춰요.'],
]

function Range({label,value,change}:{label:string;value:number;change:(n:number)=>void}){
  return <label>{label}<input type="range" value={value} onChange={e=>change(+e.target.value)}/><output>{value}</output></label>
}
type Options={panel:'help'|'settings';mode:number;prefs:Settings;update:(patch:Partial<Settings>)=>void;close:()=>void}
export function ControlPanel({panel,mode,prefs,update,close}:Options){
  const modal=useRef<HTMLDialogElement>(null)
  const sampleTimeout=useRef<number>(0)
  useEffect(()=>{
    const element=modal.current!
    element.showModal()
    return ()=>{element.close();clearTimeout(sampleTimeout.current);audio.stop('sample')}
  },[])
  const preview=()=>{
    clearTimeout(sampleTimeout.current)
    void audio.start('sample',0,mode,prefs)
    sampleTimeout.current=window.setTimeout(()=>audio.stop('sample'),800)
  }
  const replace=(arr:number[],n:number)=>arr.map((v,i)=>i===mode?n:v)
  return <dialog ref={modal} aria-labelledby="title" onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div className="sheet">
      <div className="title"><h2 id="title">{panel==='help'?names[mode]+' 연주 방법':'설정'}</h2><button onClick={close} aria-label="닫기"><X/></button></div>
      {panel==='help'?<>
        <h3>카메라 위치</h3><p>{directions[mode][0]}</p>
        <h3>연주 동작</h3><p>{directions[mode][1]}</p>
        <h3>카메라 없이 연주하기</h3><p>{mode===0?'화면에서 건반을 직접 누르거나 키보드의 ':'키보드의 '}A S D F G H J K로 도부터 높은 도까지 연주하세요. 반음은 W E T Y U예요.</p>
        <a href={`${import.meta.env.BASE_URL}credits.txt`} target="_blank" rel="noreferrer">악기 사진과 음원 출처</a>
      </>:<>
        <h3>{names[mode]} 소리</h3>
        <Range label="음량" value={prefs.volume} change={volume=>update({volume})}/>
        <Range label="음색 밝기" value={prefs.tone[mode]} change={n=>update({tone:replace(prefs.tone,n)})}/>
        <label>음역<select value={prefs.octaves[mode]} onChange={e=>update({octaves:replace(prefs.octaves,+e.target.value)})}><option value={-1}>한 옥타브 낮게</option><option value={0}>기본 음역</option><option value={1}>한 옥타브 높게</option></select></label>
        <button className="sample" onClick={preview}><Volume2/>소리 미리 듣기</button>
        <h3>카메라</h3>
        <label>카메라 방향<select value={prefs.facing} onChange={e=>update({facing:e.target.value})}><option value="user">전면</option><option value="environment">후면</option></select></label>
        <Range label="인식 민감도" value={prefs.threshold} change={threshold=>update({threshold})}/>
        <label>좌우 반전<input type="checkbox" checked={prefs.mirror} onChange={()=>update({mirror:!prefs.mirror})}/></label>
        <label>관절선 표시<input type="checkbox" checked={prefs.skeleton} onChange={()=>update({skeleton:!prefs.skeleton})}/></label>
        <small>영상은 기기 안에서만 처리해요. 설정만 이 브라우저에 저장돼요.</small>
      </>}
    </div>
  </dialog>
}
