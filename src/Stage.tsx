import { Piano } from 'lucide-react'

export function Icon({mode}:{mode:number}){
  if(!mode)return <Piano/>
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    {mode===1?<><path d="M14.8 6.3C12 3.6 9.4 5 8.8 7.6c1.8.7.9 3-.7 3.1-1.3-1.1-3-.6-4.4.9-2.3 2.3-1.1 5.1 1 7.2 2.4 2.4 5.3 3.4 7.4 1.3 1.4-1.4 1.9-3.3.7-4.6.1-1.7 2.6-2.5 3.3-.7 2.5-.6 3.6-3.4.9-6.1Z"/><path d="m8 16 13-13M19 3l2 2m-11.5 7.5 2 2M5 19l1.8-1.8"/></>:<g transform="rotate(42 12 12)"><path d="m11 1-1.2 4V19L9 22h6l-.8-3V5L13 1zM10 6h4M10 9h4"/><path d="M12 11.5v.1m0 2v.1m0 2v.1m0 2v.1"/></g>}
  </svg>
}

export function ScoreSky(){
  return <svg className="staff" aria-hidden="true" viewBox="0 0 1500 640" preserveAspectRatio="none">
    <defs>
      <linearGradient id="staffInk"><stop stopColor="#ab92ff"/><stop offset=".23" stopColor="#80cfff" stopOpacity=".6"/><stop offset=".36" stopColor="#bba0ff" stopOpacity="0"/><stop offset=".64" stopColor="#a9adff" stopOpacity="0"/><stop offset=".84" stopColor="#c5a4ff" stopOpacity=".75"/><stop offset="1" stopColor="#b0e6ff"/></linearGradient>
      <g id="quaver" fill="currentColor"><ellipse cx="-10" cy="-4" rx="14" ry="9" transform="rotate(-20 -10 -4)"/><rect x="-.5" y="-51" width="4" height="47" rx="2"/><path d="M-.5-51h4c4 15 27 18 13 39 5-17-11-18-17-23Z"/></g>
      <g id="pair" fill="currentColor"><ellipse cx="-9" cy="-2" rx="12" ry="8" transform="rotate(-18 -9 -2)"/><ellipse cx="26" cy="-12" rx="12" ry="8" transform="rotate(-18 26 -12)"/><path d="M-1-3v-43l39-11v45h-4v-34L3-37v34Z"/></g>
    </defs>
    {Array.from({length:5},(_,i)=><path key={i} d={`M-40 ${250+i*21} C120 ${485+i*12} 300 ${465+i*10} 530 ${300+i*17} S960 ${180+i*10} 1130 ${320+i*17} S1410 ${435+i*14} 1560 ${195+i*24}`} stroke="url(#staffInk)" opacity=".59" fill="none" strokeWidth="1.4"/>)}
    <g className="notes">
      <use href="#quaver" transform="translate(77 336) rotate(-18) scale(.72)" color="#bda9ff"/>
      <use href="#pair" transform="translate(230 425) rotate(9) scale(.88)" color="#b1ddff"/>
      <use href="#quaver" transform="translate(354 314) rotate(18) scale(.6)" color="#c2afff"/>
      <use href="#pair" transform="translate(1154 324) rotate(-11) scale(.69)" color="#b6bcff"/>
      <use href="#quaver" transform="translate(1290 438) rotate(15) scale(1.04)" color="#e7baff"/>
      <use href="#quaver" transform="translate(1425 331) rotate(8) scale(.65)" color="#b4dfff"/>
    </g>
  </svg>
}

export function Prop({mode,pitch}:{mode:number;pitch:number}){
  if(mode===1)return <><img width="260" height="680" src={`${import.meta.env.BASE_URL}violin.webp`} alt="바이올린" draggable={false}/><span className="bow"/></>
  return <><img width="98" height="820" src={`${import.meta.env.BASE_URL}recorder.svg`} alt="리코더" draggable={false}/>{[40,46.8,53.6,62.3,69.2,75.7,89.8].map((y,i)=><span key={y} style={{top:`${y}%`}} className={`hole ${pitch>=0 && i<7-pitch?'covered':''}`}/>)}</>
}
