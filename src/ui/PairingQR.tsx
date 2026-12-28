import { useEffect, useRef, useState } from "react"
import qrcode from "../sync/vendor/qrcode.mjs"
import jsQR from "../sync/vendor/jsqr.mjs"
import { encodePairing } from "../sync/pairing.ts"

export function PairingQR({code}:{code:string}){
  const [image,setImage]=useState("")
  const [error,setError]=useState("")
  useEffect(()=>{
    let active=true
    setImage("");setError("")
    void encodePairing(code).then(encoded=>{
      const qr=qrcode(0,"L")
      qr.addData(encoded)
      qr.make()
      if(active)setImage(qr.createDataURL(6,24))
    }).catch(()=>{if(active)setError("QR is unavailable. Use the private copy-and-paste code below.")})
    return()=>{active=false}
  },[code])
  return image?<img src={image} width={360} height={360} className="mx-auto h-auto w-full max-w-[360px] rounded-xl bg-white" alt="Private device pairing QR code"/>:<p role="status" className="text-meta text-muted">{error||"Generating pairing QR…"}</p>
}

export function QRScanner({onScan,onClose}:{onScan:(value:string)=>void;onClose:()=>void}){
  const video=useRef<HTMLVideoElement>(null)
  const callbacks=useRef({onScan,onClose})
  callbacks.current={onScan,onClose}
  const [error,setError]=useState("")
  useEffect(()=>{
    let active=true, frame=0, stream:MediaStream|undefined
    const canvas=document.createElement("canvas")
    const context=canvas.getContext("2d",{willReadFrequently:true})
    function stop(){active=false;cancelAnimationFrame(frame);stream?.getTracks().forEach(t=>t.stop())}
    async function start(){
      try{
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false})
        if(!active){stream.getTracks().forEach(t=>t.stop());return}
        const v=video.current
        if(!v||!context)throw new Error("Camera unavailable")
        v.srcObject=stream
        await v.play()
        let last=0
        function tick(now:number){
          if(!active||!v||!context)return
          if(now-last>150&&v.videoWidth&&v.videoHeight){
            last=now
            const scale=Math.min(1,960/Math.max(v.videoWidth,v.videoHeight))
            canvas.width=Math.round(v.videoWidth*scale);canvas.height=Math.round(v.videoHeight*scale)
            context.drawImage(v,0,0,canvas.width,canvas.height)
            const pixels=context.getImageData(0,0,canvas.width,canvas.height)
            const result=jsQR(pixels.data,pixels.width,pixels.height)
            if(result?.data.startsWith("UM1:")){
              stop();callbacks.current.onScan(result.data);return
            }
          }
          frame=requestAnimationFrame(tick)
        }
        frame=requestAnimationFrame(tick)
      }catch(e){if(active)setError(e instanceof Error?e.message:"Camera permission is unavailable. Use the manual code instead.");stop()}
    }
    void start()
    return stop
  },[])
  return <div className="rounded-card border border-line bg-surface p-3">
    <video ref={video} autoPlay muted playsInline className="max-h-72 w-full rounded-lg bg-black object-contain" aria-label="Point camera at the pairing QR code"/>
    <p role="status" className="mt-2 text-meta text-muted">{error||"Point your camera at the QR on the other device."}</p>
    <button className="mt-3 rounded-full border border-line px-4 py-2" onClick={()=>callbacks.current.onClose()}>Close camera</button>
  </div>
}
