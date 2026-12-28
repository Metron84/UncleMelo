import { useEffect, useMemo, useRef, useState } from "react"
import qrcode from "../sync/vendor/qrcode.mjs"
import jsQR from "../sync/vendor/jsqr.mjs"
import { secretFrom } from "../sync/relay.ts"

export function PairingQR({ link }: { link: string }) {
  const image = useMemo(() => {
    const qr = qrcode(0, "M")
    qr.addData(link)
    qr.make()
    return qr.createDataURL(8, 32) as string
  }, [link])
  return <img src={image} width={340} height={340} style={{ imageRendering: "pixelated" }} className="h-auto w-full max-w-[340px] rounded-card bg-white" alt="QR code to scan with UncleMelo on your phone" />
}

// The camera stays on after the scan until `onScan`'s owner calls the function it is given: while the camera is
// allowed, iPhone shares its real Wi-Fi address with the laptop, which makes the connection far more reliable.
export function QRScanner({ onScan }: { onScan: (secret: string, release: () => void) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const callback = useRef(onScan)
  const [problem, setProblem] = useState("")
  const [turn, setTurn] = useState(0)
  useEffect(() => { callback.current = onScan }, [onScan])
  useEffect(() => {
    let live = true
    let handed = false
    let timer = 0
    let stream: MediaStream | undefined
    const canvas = document.createElement("canvas")
    const context = canvas.getContext("2d", { willReadFrequently: true })
    const release = () => stream?.getTracks().forEach((track) => track.stop())
    function look() {
      const view = video.current
      if (!live || !view || !context) return
      if (view.videoWidth) {
        const scale = Math.min(1, 800 / Math.max(view.videoWidth, view.videoHeight))
        canvas.width = Math.round(view.videoWidth * scale)
        canvas.height = Math.round(view.videoHeight * scale)
        context.drawImage(view, 0, 0, canvas.width, canvas.height)
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
        const secret = secretFrom(jsQR(pixels.data, pixels.width, pixels.height)?.data ?? "")
        if (secret) {
          live = false
          handed = true
          callback.current(secret, release)
          return
        }
      }
      timer = window.setTimeout(look, 120)
    }
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera")
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false })
        if (!live) { release(); return }
        const view = video.current
        if (!view) return
        view.srcObject = stream
        await view.play()
        look()
      } catch {
        if (live) setProblem("UncleMelo needs the camera to scan. Allow it, then try again.")
      }
    }
    void start()
    return () => {
      live = false
      window.clearTimeout(timer)
      if (!handed) release()
    }
  }, [turn])
  if (problem) {
    return (
      <div className="rounded-card bg-surface p-5">
        <p className="text-body">{problem}</p>
        <button type="button" className="mt-4 h-12 rounded-full bg-accent px-6 text-body font-medium text-on-accent" onClick={() => { setProblem(""); setTurn((value) => value + 1) }}>Try the camera again</button>
      </div>
    )
  }
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-card bg-black">
      <video ref={video} autoPlay muted playsInline className="h-full w-full object-cover" aria-label="Camera, point it at the QR code on your laptop" />
      <div className="pointer-events-none absolute inset-[16%] rounded-card border-4 border-white/90" />
    </div>
  )
}
