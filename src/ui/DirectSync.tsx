import { useEffect, useRef, useState } from "react"
import { collectAudio, filesFromList, type FileEntry } from "../library/builder.ts"
import { pickMusicFolder, supportsDirectoryPicker } from "../library/folder.ts"
import { phoneStorageAvailable } from "../library/phone.ts"
import { requestWakeLock } from "../library/import-zip.ts"
import { applyTheme, readTheme } from "../app/theme.ts"
import { localDescription, readCode, mailbox, sendMusic, receiveMusic } from "../sync/direct.ts"

export function DirectSync() {
  const [role,setRole] = useState<"send"|"receive"|null>(null)
  const [entries,setEntries] = useState<FileEntry[]>([])
  const [code,setCode] = useState("")
  const [remote,setRemote] = useState("")
  const [status,setStatus] = useState("Choose how to sync.")
  const [connected,setConnected] = useState(false)
  const [busy,setBusy] = useState(false)
  const [finished,setFinished] = useState(false)
  const peer = useRef<RTCPeerConnection|null>(null)
  const channel = useRef<RTCDataChannel|null>(null)
  const inbox = useRef<ReturnType<typeof mailbox>|null>(null)
  const controller = useRef(new AbortController())
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { applyTheme(readTheme()); return () => {controller.current.abort();peer.current?.close()} }, [])
  useEffect(() => { input.current?.setAttribute("webkitdirectory","") }, [role])
  function fail(e: unknown) { setStatus(e instanceof Error ? e.message : "Sync failed");setBusy(false) }
  function reset() {
    controller.current.abort();peer.current?.close();controller.current=new AbortController()
    peer.current=null;channel.current=null;inbox.current=null
    setRole(null);setCode("");setRemote("");setEntries([]);setConnected(false);setBusy(false);setFinished(false);setStatus("Choose how to sync.")
  }
  function setup(mode: "send"|"receive") {
    const pc = new RTCPeerConnection({iceServers:[]})
    peer.current=pc
    function attach(dc: RTCDataChannel) {
      channel.current=dc
      const mail=mailbox(dc,controller.current.signal)
      inbox.current=mail
      dc.onopen=() => {
        setConnected(true);setStatus(mode==="send" ? "Connected. Select Start transfer." : "Connected. Waiting for music…")
        if (mode==="receive") {
          setBusy(true)
          void (async () => {
            const release=await requestWakeLock()
            try {await receiveMusic(mail,controller.current.signal,setStatus);setFinished(true)}
            catch(e){fail(e)}
            finally{await release();setBusy(false)}
          })()
        }
      }
      dc.onclose=()=>setConnected(false)
    }
    pc.onconnectionstatechange=()=>{if(pc.connectionState==="failed")setStatus("Connection failed. Check both devices are on the same Wi-Fi, then restart.")}
    if(mode==="send")attach(pc.createDataChannel("unclemelo-sync",{ordered:true}))
    else pc.ondatachannel=e=>attach(e.channel)
    return pc
  }
  async function chooseFolder() {
    try {
      if(!supportsDirectoryPicker()){input.current?.click();return}
      const dir=await pickMusicFolder()
      if(dir)setEntries(await collectAudio(dir,controller.current.signal))
    } catch(e){fail(e)}
  }
  async function offer() {
    try {
      setBusy(true);const pc=setup("send")
      await pc.setLocalDescription(await pc.createOffer())
      setCode(await localDescription(pc));setStatus("Send this offer code to your phone.");setBusy(false)
    } catch(e){fail(e)}
  }
  async function answer() {
    try {
      if(!phoneStorageAvailable())throw new Error("This browser cannot save offline music.")
      setBusy(true);const pc=setup("receive")
      await pc.setRemoteDescription(readCode(remote,"offer"))
      await pc.setLocalDescription(await pc.createAnswer())
      setCode(await localDescription(pc));setStatus("Send this answer code back to your Mac.");setBusy(false)
    } catch(e){fail(e)}
  }
  async function connect() {
    try {await peer.current?.setRemoteDescription(readCode(remote,"answer"));setStatus("Connecting…")} catch(e){fail(e)}
  }
  async function transfer() {
    if(!channel.current||!inbox.current)return
    setBusy(true)
    const release=await requestWakeLock()
    try {await sendMusic(channel.current,inbox.current,entries,controller.current.signal,setStatus);setFinished(true)}
    catch(e){fail(e)}
    finally{await release();setBusy(false)}
  }
  const button="rounded-full bg-accent px-5 py-3 text-on-accent disabled:opacity-50"
  const secondary="rounded-full border border-line px-5 py-3 disabled:opacity-50"
  return <main className="mx-auto min-h-dvh max-w-[640px] bg-bg px-6 py-10 text-text">
    <a href="/" className="text-meta text-muted">← UncleMelo</a>
    <h1 className="mt-6 text-title font-medium">Direct Sync</h1>
    <p className="mt-3 text-body text-muted">Same Wi-Fi. No cloud storage or ZIP files. Keep both screens open. This preview uses two private connection codes.</p>
    <div className="mt-6 flex flex-col gap-4">
      {!role && <><button className={button} onClick={()=>setRole("send")}>Send music · Mac</button><button className={secondary} onClick={()=>setRole("receive")}>Receive music · iPhone</button></>}
      {role==="send" && !code && <><button className={secondary} onClick={()=>void chooseFolder()} disabled={busy}>Choose music folder</button><input ref={input} type="file" multiple className="hidden" onChange={e=>{if(e.target.files)setEntries(filesFromList(e.target.files).map(f=>({...f,path:f.file.webkitRelativePath ? f.path.split("/").slice(1).join("/") : f.path})))}}/><p>{entries.length} songs selected</p><button className={button} disabled={!entries.length||busy} onClick={()=>void offer()}>Create offer code</button></>}
      {role==="receive" && !code && <><label htmlFor="remote">Paste Mac offer code</label><textarea id="remote" className="min-h-28 rounded-card border border-line bg-surface p-3" value={remote} onChange={e=>setRemote(e.target.value)}/><button className={button} disabled={!remote||busy} onClick={()=>void answer()}>Create answer code</button></>}
      {code && !connected && !finished && <><label htmlFor="local">{role==="send"?"Offer code":"Answer code"}</label><textarea id="local" readOnly className="min-h-28 rounded-card border border-line bg-surface p-3" value={code} onFocus={e=>e.target.select()}/><button className={secondary} onClick={()=>void navigator.clipboard.writeText(code).then(()=>setStatus("Code copied. Share privately with your other device.")).catch(()=>setStatus("Select and copy the code manually."))}>Copy code</button>{role==="send" && <><label htmlFor="answer">Paste iPhone answer code</label><textarea id="answer" className="min-h-28 rounded-card border border-line bg-surface p-3" value={remote} onChange={e=>setRemote(e.target.value)}/><button className={button} disabled={!remote} onClick={()=>void connect()}>Connect devices</button></>}</>}
      {role==="send" && connected && !finished && <button className={button} disabled={busy} onClick={()=>void transfer()}>Start transfer</button>}
      <p role="status" className="whitespace-pre-line rounded-card bg-surface p-4 text-body">{status}</p>
      {role && <button className={secondary} disabled={busy&&controller.current.signal.aborted} onClick={()=>{if(busy){controller.current.abort();peer.current?.close();setStatus("Stopping; keeping finished songs…")}else reset()}}>{busy?"Cancel transfer":"Restart sync"}</button>}
      {finished && <a href="/" className={button}>Return to player</a>}
      <p className="text-meta text-muted">Existing filenames are never overwritten. Identical path and size are skipped; conflicts are left untouched. Restart to continue with missing songs.</p>
    </div>
  </main>
}
