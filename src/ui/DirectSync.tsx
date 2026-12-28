import { useEffect, useRef, useState, type ReactNode } from "react"
import { applyTheme, readTheme } from "../app/theme.ts"
import { handheld, isIosPlayback } from "../engine/device.ts"
import { collectAudio, filesFromList, type FileEntry } from "../library/builder.ts"
import { loadDirectory } from "../library/db.ts"
import { pickMusicFolder, requestReadPermission, supportsDirectoryPicker } from "../library/folder.ts"
import { phoneStorageAvailable } from "../library/phone.ts"
import { runningStandalone } from "../library/zip.ts"
import { libraryPath, type Progress } from "../sync/direct.ts"
import { newSecret, pairLink, secretFrom } from "../sync/relay.ts"
import { startLaptop, startPhone, type SyncState } from "../sync/session.ts"
import { PairingQR, QRScanner } from "./PairingQR.tsx"

const main = "h-12 self-start rounded-full bg-accent px-6 text-body font-medium text-on-accent disabled:opacity-60"
const second = "h-12 self-start rounded-full border border-line px-6 text-body disabled:opacity-60"
const songs = (count: number) => `${count} ${count === 1 ? "song" : "songs"}`

export function DirectSync() {
  const [phone, setPhone] = useState(handheld)
  useEffect(() => { applyTheme(readTheme()) }, [])
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-bg px-6 text-text" style={{ paddingTop: "max(20px, env(safe-area-inset-top))", paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}>
      <a href="/" className="flex h-11 items-center self-start text-body text-muted">Back to UncleMelo</a>
      {phone ? <Phone /> : <Laptop />}
      <button type="button" className="mt-auto h-11 self-start pt-6 text-meta text-muted" onClick={() => setPhone((value) => !value)}>
        {phone ? "I'm on the laptop" : "I'm on the phone"}
      </button>
    </main>
  )
}

function Laptop() {
  const [secret] = useState(newSecret)
  const [state, setState] = useState<SyncState>({ step: "waiting", online: false })
  const [note, setNote] = useState("")
  const [reading, setReading] = useState(false)
  const [library, setLibrary] = useState<FileSystemDirectoryHandle | null>(null)
  const session = useRef<ReturnType<typeof startLaptop> | null>(null)
  const files = useRef<HTMLInputElement>(null)
  const folder = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const running = startLaptop(secret, setState)
    session.current = running
    void loadDirectory().then(setLibrary).catch(() => undefined)
    return () => running.stop()
  }, [secret])
  useEffect(() => { folder.current?.setAttribute("webkitdirectory", "") })

  function send(list: FileEntry[]) {
    if (!list.length) { setNote("No songs were found there."); return }
    setNote("")
    session.current?.send(list)
  }
  async function read(source: () => Promise<FileSystemDirectoryHandle | null>, whole: boolean) {
    setNote("")
    setReading(true)
    try {
      const directory = await source()
      if (!directory) return
      const list = await collectAudio(directory, new AbortController().signal)
      send(whole ? list : libraryPath(list, directory.name))
    } catch (error) {
      setNote(error instanceof Error ? error.message : "That folder can't be opened here.")
    } finally {
      setReading(false)
    }
  }
  function fromInput(list: FileList | null) {
    if (!list?.length) return
    const root = list[0].webkitRelativePath.split("/")[0]
    const found = filesFromList(list)
    send(root ? libraryPath(found.map((entry) => ({ ...entry, path: entry.path.split("/").slice(1).join("/") })), root) : found)
  }

  const picking = state.step === "ready" || state.step === "stopped" || (state.step === "progress" && state.progress.phase === "done")
  if (state.step === "waiting" || state.step === "connecting") {
    return (
      <>
        <h1 className="mt-6 text-title font-medium">Scan this with UncleMelo on your phone</h1>
        <p className="mb-6 mt-3 text-body text-muted">Open UncleMelo from your Home Screen, tap the gear, then "Get songs from my laptop".</p>
        <PairingQR link={pairLink(window.location.origin, secret)} />
        <Status>{state.step === "connecting" ? "Phone found. Connecting" : state.online ? "Waiting for your phone" : "Getting ready. This page needs the internet to find your phone"}</Status>
        <p className="mt-2 text-meta text-muted">Both on the same Wi-Fi. Your songs go straight to the phone, never online.</p>
      </>
    )
  }
  return (
    <>
      <h1 className="mt-6 text-title font-medium">
        {state.step === "lost" ? "The phone dropped off" : state.step === "stopped" ? "The transfer stopped" : state.step === "ready" ? "Your phone is connected" : state.progress.phase === "done" ? "All done" : "Sending to your phone"}
      </h1>
      {state.step === "lost" && <p className="mt-3 text-body text-muted">Open UncleMelo on the phone again. It reconnects by itself and carries on where it stopped.</p>}
      {state.step === "stopped" && <p className="mt-3 text-body text-muted">{state.message}</p>}
      {state.step === "ready" && <p className="mt-3 text-body text-muted">Choose what to send. Songs already on the phone are skipped.</p>}
      {state.step === "progress" && <Moving progress={state.progress} />}
      {picking && (
        <div className="mt-8 flex flex-col gap-3">
          <button type="button" className={main} disabled={reading} onClick={() => files.current?.click()}>Choose songs</button>
          <button type="button" className={second} disabled={reading} onClick={() => (supportsDirectoryPicker() ? void read(pickMusicFolder, false) : folder.current?.click())}>Choose a folder</button>
          {library && <button type="button" className={second} disabled={reading} onClick={() => void read(async () => ((await requestReadPermission(library)) === "granted" ? library : null), true)}>Send my whole library</button>}
        </div>
      )}
      <input ref={files} type="file" multiple accept=".mp3,.m4a,.aac,.flac,.wav,.ogg" className="hidden" data-testid="songs" onChange={(event) => { fromInput(event.target.files); event.target.value = "" }} />
      <input ref={folder} type="file" multiple className="hidden" data-testid="folder" onChange={(event) => { fromInput(event.target.files); event.target.value = "" }} />
      {reading && <Status>Reading the folder</Status>}
      {note && <Status>{note}</Status>}
    </>
  )
}

function Phone() {
  const [state, setState] = useState<SyncState | null>(null)
  const [linked] = useState(() => secretFrom(window.location.href))
  const [here, setHere] = useState(() => !(isIosPlayback() && !runningStandalone()))
  const session = useRef<ReturnType<typeof startPhone> | null>(null)
  const camera = useRef<(() => void) | null>(null)

  function begin(secret: string, release: () => void) {
    session.current?.stop()
    camera.current?.()
    camera.current = release
    window.history.replaceState(null, "", "/sync")
    session.current = startPhone(secret, setState, release)
  }
  const opening = useRef(begin)
  useEffect(() => { if (here && linked) opening.current(linked, () => undefined) }, [here, linked])
  useEffect(() => () => { session.current?.stop(); camera.current?.() }, [])
  function again() {
    session.current?.stop()
    session.current = null
    camera.current?.()
    setState(null)
  }

  if (!phoneStorageAvailable()) return <><h1 className="mt-6 text-title font-medium">This browser can't keep songs</h1><p className="mt-3 text-body text-muted">Open UncleMelo from your Home Screen instead.</p></>
  if (!here) {
    return (
      <>
        <h1 className="mt-6 text-title font-medium">Open UncleMelo from your Home Screen</h1>
        <p className="mt-3 text-body text-muted">This is Safari, which keeps its songs apart from the app. In the app, tap the gear, then "Get songs from my laptop", and scan the code there.</p>
        <button type="button" className={`${second} mt-8`} onClick={() => setHere(true)}>Keep songs in Safari instead</button>
      </>
    )
  }
  if (!state) {
    return (
      <>
        <h1 className="mt-6 text-title font-medium">Scan the code on your laptop</h1>
        <p className="mb-6 mt-3 text-body text-muted">On the laptop, open {window.location.host}/sync</p>
        <QRScanner onScan={begin} />
      </>
    )
  }
  const finished = state.step === "progress" && state.progress.phase === "done"
  return (
    <>
      <h1 className="mt-6 text-title font-medium">
        {state.step === "ready" ? "Connected to your laptop" : state.step === "lost" ? "Reconnecting to your laptop" : state.step === "stopped" ? "The transfer stopped" : state.step === "progress" ? (finished ? "Your songs are here" : "Getting your songs") : "Finding your laptop"}
      </h1>
      {state.step === "ready" && <p className="mt-3 text-body text-muted">Now choose the songs on the laptop. Keep this screen open.</p>}
      {(state.step === "connecting" || state.step === "lost") && <p className="mt-3 text-body text-muted">{state.step === "connecting" && state.slow ? "Still trying. Check that both are on the same Wi-Fi, no VPN is on, and the laptop's browser is allowed to use the local network." : "This takes a few seconds."}</p>}
      {state.step === "stopped" && <p className="mt-3 text-body text-muted">{state.message}</p>}
      {state.step === "progress" && <Moving progress={state.progress} />}
      <div className="mt-8 flex flex-col gap-3">
        {finished && <a href="/" className={`${main} inline-flex items-center`}>Play them</a>}
        {!finished && <button type="button" className={second} onClick={again}>{state.step === "stopped" ? "Scan again" : "Stop"}</button>}
      </div>
      {finished && <p className="mt-4 text-meta text-muted">Leave this open to send more from the laptop.</p>}
    </>
  )
}

function Moving({ progress }: { progress: Progress }) {
  const { phase, at, of, name, moved, present, kept } = progress
  if (phase === "done") {
    return (
      <div className="mt-3 text-body text-muted">
        <p>{songs(moved)} added.</p>
        {present > 0 && <p>{songs(present)} already on the phone.</p>}
        {kept > 0 && <p>{songs(kept)} left out: a different version is already on the phone, or the file can't be used.</p>}
      </div>
    )
  }
  const label = phase === "indexing" ? (of ? `Adding to the library, ${at} of ${of}` : "Adding to the library") : `${at} of ${of}`
  return (
    <div className="mt-5" role="status">
      <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent" style={{ width: `${of ? Math.max(2, (100 * at) / of) : 4}%` }} /></div>
      <p className="mt-3 text-body">{label}</p>
      <p className="mt-1 truncate text-body text-muted">{name || "\u00a0"}</p>
      <p className="mt-3 text-meta text-muted">Keep both screens open.</p>
    </div>
  )
}

function Status({ children }: { children: ReactNode }) {
  return <p role="status" className="mt-5 text-body">{children}</p>
}
