export const names=['피아노','바이올린','리코더']
export const solfege='도레미파솔라시'
export const keys=['a','s','d','f','g','h','j','k','l',';','\'','z','x','c','v']
export const sharpKeys=['w','e','','t','y','u','','o','p','','b','n','m']
export const natural=[0,2,4,5,7,9,11]
export const noteName=(i:number,octave:number)=>'CDEFGAB'[Math.floor(i)%7]+(i%1?'♯':'')+(4+Math.floor(i/7)+octave)
export const songs=[
  {name:'작은 별',notes:[0,0,4,4,5,5,4,3,3,2,2,1,1,0]},
  {name:'환희의 송가',notes:[2,2,3,4,4,3,2,1,0,0,1,2,2,1,1]},
  {name:'학교종',notes:[4,4,5,5,4,4,2,4,4,2,2,1,4,4,5,5,4,4,2,4,2,1,2,0]},
]
export const defaults={volume:70,octaves:[0,0,0],tone:[65,65,65],mirror:true,skeleton:true,threshold:60,facing:'user'}
export type Settings=typeof defaults
const recordings:Record<number,string>={48:'C3',57:'A3',60:'C4',64:'E4',67:'G4',69:'A4',72:'C5',76:'E5',79:'G5',81:'A5',84:'C6',88:'E6',91:'G6',93:'A6',96:'C7'}

class Instrument {
  private context?:AudioContext
  private master?:GainNode
  private buffers=new Map<string,Promise<AudioBuffer|null>>()
  private playing=new Map<string,()=>void>()

  unlock(){
    if(!this.context){
      const ac=this.context=new AudioContext()
      this.master=ac.createGain()
      const limiter=ac.createDynamicsCompressor()
      this.master.connect(limiter).connect(ac.destination)
    }
    if(this.context.state==='suspended')void this.context.resume()
    return this.context
  }
  volume(value:number){this.master?.gain.setTargetAtTime(value/100,this.context!.currentTime,.01)}
  stop(id:string){this.playing.get(id)?.();this.playing.delete(id)}
  stopAll(){for(const key of this.playing.keys())this.stop(key)}

  async start(id:string,n:number,mode:number,s:Settings){
    this.stop(id)
    const ac=this.unlock()
    this.volume(s.volume)
    const midi=60+natural[Math.floor(n)%7]+12*(Math.floor(n/7)+s.octaves[mode])+(n%1?1:0)
    const frequency=440*2**((midi-69)/12)
    let release:(()=>void)|undefined, ended=false
    const finish=()=>{ended=true;release?.()}
    this.playing.set(id,finish)
    let sample:AudioBuffer|null=null,root=midi
    if(mode<2){
      root=Object.keys(recordings).map(Number).filter(v=>mode===0||v>=57).reduce((p,v)=>Math.abs(v-midi)<Math.abs(p-midi)?v:p)
      const url=`${import.meta.env.BASE_URL}sounds/${mode?'violin':'piano'}${recordings[root]}.mp3`
      if(!this.buffers.has(url))this.buffers.set(url,fetch(url).then(r=>r.arrayBuffer()).then(data=>ac.decodeAudioData(data)).catch(()=>null))
      sample=await this.buffers.get(url)??null
      if(this.playing.has(id)&&this.playing.get(id)!==finish)return
    }
    const filter=ac.createBiquadFilter(),amp=ac.createGain(),now=ac.currentTime
    filter.type='lowpass';filter.frequency.value=Math.min(18000,frequency*(1.1+s.tone[mode]*.14))
    filter.connect(amp).connect(this.master!)
    const sources:AudioScheduledSourceNode[]=[]
    if(sample){
      const source=ac.createBufferSource();source.buffer=sample;source.playbackRate.value=2**((midi-root)/12)
      if(mode===1&&sample.duration>1.1){source.loop=true;source.loopStart=sample.duration*.35;source.loopEnd=sample.duration*.72}
      source.connect(filter);sources.push(source)
    }else{
      const osc=ac.createOscillator()
      const wave=mode===2?[0,1,.12,.21,.056,.042,.03]:[0,1,.5,.33,.28,.12]
      osc.setPeriodicWave(ac.createPeriodicWave(new Float32Array(wave.length),Float32Array.from(wave)))
      osc.frequency.setValueAtTime(frequency*.985,now);osc.frequency.linearRampToValueAtTime(frequency,now+.04)
      const vibrato=ac.createOscillator(),depth=ac.createGain()
      vibrato.frequency.value=5.3;depth.gain.value=frequency*.0025;vibrato.connect(depth).connect(osc.frequency)
      osc.connect(filter);sources.push(osc,vibrato)
    }
    const peak=sample?.duration?(mode===0?1.25:.67):.24
    amp.gain.setValueAtTime(0,now);amp.gain.linearRampToValueAtTime(peak,now+(mode===0?.004:.04))
    for(const source of sources)source.start(now)
    release=()=>{
      const when=Math.max(now+(mode===0?.09:.22),ac.currentTime)
      amp.gain.setTargetAtTime(0,when,mode===0?.25:.055)
      for(const source of sources)source.stop(when+(mode===0?1.5:.36))
    }
    if(ended)release()
  }
}
export const audio=new Instrument()
