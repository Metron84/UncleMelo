import { audioExtensions, type FileEntry } from "../library/builder.ts"
import { db, loadDirectory, saveImported } from "../library/db.ts"
import { listPhoneFiles, openLibrarySink, type ByteSink } from "../library/phone.ts"
import { tracksFromPhone } from "../app/useLibrary.ts"

type Header = { type: "file"; path: string; size: number }
type Control = Header | { type: "ready" | "skip" | "conflict" | "ack" | "end" | "done" | "complete" } | { type: "error"; message: string }
export const chunkSize = 16 * 1024
export const batchSize = 16
export function safePath(path: string) {
  const parts = path.normalize("NFC").split("/")
  if (parts.some(p => !p || p.startsWith(".") || p === "_duplicates" || /[\\\x00-\x1f]/.test(p))) throw new Error("Invalid music path")
  if (!audioExtensions.has(parts.at(-1)!.split(".").at(-1)!.toLowerCase())) throw new Error("Unsupported audio file")
  return parts.join("/")
}
export function decision(existing: number | undefined, incoming: number) {
  return existing === undefined ? "ready" : existing === incoming ? "skip" : "conflict"
}
export function localDescription(pc: RTCPeerConnection): Promise<string> {
  return new Promise((resolve, reject) => {
    const finish = () => { clearTimeout(timer); pc.removeEventListener("icegatheringstatechange", check); if (!pc.localDescription) reject(new Error("No connection details")); else resolve(JSON.stringify(pc.localDescription)) }
    const check = () => { if (pc.iceGatheringState === "complete") finish() }
    const timer = window.setTimeout(() => { pc.removeEventListener("icegatheringstatechange", check); reject(new Error("Connection details timed out. Try again on the same Wi-Fi.")) }, 15000)
    pc.addEventListener("icegatheringstatechange", check)
    check()
  })
}
export function readCode(code: string, type: "offer" | "answer"): RTCSessionDescriptionInit {
  const data = JSON.parse(code.trim())
  if (!data || typeof data !== "object") throw new Error("Wrong connection code")
  if (data.type !== type || typeof data.sdp !== "string" || data.sdp.length > 100000) throw new Error("Wrong connection code")
  return { type, sdp: data.sdp }
}
export function mailbox(channel: RTCDataChannel, signal: AbortSignal) {
  const queue: (string | ArrayBuffer)[] = []
  let wake: (() => void) | undefined
  channel.binaryType = "arraybuffer"
  channel.addEventListener("message", e => { queue.push(e.data); wake?.() })
  const notify = () => wake?.()
  channel.addEventListener("close", notify)
  signal.addEventListener("abort", notify)
  async function next() {
    while (!queue.length) {
      if (signal.aborted || channel.readyState === "closed" || channel.readyState === "closing") throw new Error("Connection ended")
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => { wake = undefined; reject(new Error("Connection timed out. Restart sync to continue.")) }, 120000)
        wake = () => { clearTimeout(timer); resolve() }
      })
      wake = undefined
    }
    if (signal.aborted) throw new Error("Transfer cancelled")
    return queue.shift()!
  }
  function send(data: Control) { channel.send(JSON.stringify(data)) }
  async function control(): Promise<Control> {
    const data = await next()
    if (typeof data !== "string") throw new Error("Unexpected audio data")
    const parsed = JSON.parse(data) as Control
    if (parsed.type === "error") throw new Error(parsed.message)
    return parsed
  }
  return { next, send, control }
}
type Mail = ReturnType<typeof mailbox>
type Progress = (message: string) => void
export async function sendMusic(channel: RTCDataChannel, mail: Mail, entries: FileEntry[], signal: AbortSignal, progress: Progress) {
  let sent = 0, skipped = 0, conflicts = 0
  for (const [i, entry] of entries.entries()) {
    if (signal.aborted) throw new Error("Transfer cancelled")
    const path = safePath(entry.path)
    if (!entry.size) continue
    mail.send({ type: "file", path, size: entry.size })
    const reply = await mail.control()
    if (reply.type === "skip") { skipped++; continue }
    if (reply.type === "conflict") { conflicts++; continue }
    if (reply.type !== "ready") throw new Error("Receiver is not ready")
    progress(`Sending ${i+1}/${entries.length}: ${entry.name}`)
    let chunks = 0
    for (let offset = 0; offset < entry.size; offset += chunkSize) {
      if (signal.aborted) throw new Error("Transfer cancelled")
      channel.send(await entry.file.slice(offset, offset + chunkSize).arrayBuffer())
      chunks++
      if (chunks % batchSize === 0 || offset + chunkSize >= entry.size) {
        if ((await mail.control()).type !== "ack") throw new Error("Audio was not acknowledged")
      }
    }
    mail.send({ type: "end" })
    if ((await mail.control()).type !== "done") throw new Error("File was not saved")
    sent++
  }
  mail.send({ type: "complete" })
  if ((await mail.control()).type !== "done") throw new Error("Library was not indexed")
  progress(`Finished: ${sent} transferred, ${skipped} already present, ${conflicts} filename conflicts left untouched.`)
}
const pendingKey = "directSyncPending"
async function recoverPending() {
  const row = await db.settings.get(pendingKey)
  const value = row?.value as {path?: string; size?: number} | undefined
  if (!value?.path || !value.size) return
  const path = safePath(value.path)
  const existing = (await listPhoneFiles()).find(f => f.path === path)
  if (existing && existing.file.size !== value.size) {
    const root = await navigator.storage.getDirectory()
    let dir = await root.getDirectoryHandle("library")
    const parts = path.split("/")
    for (const p of parts.slice(0,-1)) dir = await dir.getDirectoryHandle(p)
    await dir.removeEntry(parts.at(-1)!)
  } else if (existing) await saveImported(path, value.size)
  await db.settings.delete(pendingKey)
}
async function indexMusic(progress: Progress) {
  progress("Updating your offline library…")
  const entries = (await listPhoneFiles()).map(({path,file}) => ({path,file,name:file.name,size:file.size,lastModified:file.lastModified,collection:path.includes("/") ? path.split("/")[0] : null}))
  if (!entries.length) return
  await tracksFromPhone(entries, null, new AbortController().signal, p => progress(`Reading music ${p.done}/${p.total}`))
  await db.settings.put({key:"phoneLibrary",value:true})
}
export async function receiveMusic(mail: Mail, signal: AbortSignal, progress: Progress) {
  if (await loadDirectory()) throw new Error("This browser has a computer library. Receive on your phone instead.")
  await navigator.storage.persist?.().catch(() => false)
  await recoverPending()
  const existing = new Map((await listPhoneFiles()).map(f => [f.path,f.file.size]))
  let sink: ByteSink | null = null
  let count = 0
  try {
    while (!signal.aborted) {
      const header = await mail.control()
      if (header.type === "complete") {
        await indexMusic(progress)
        mail.send({type:"done"})
        progress(`Finished: ${count} new songs saved offline.`)
        return
      }
      if (header.type !== "file" || typeof header.path !== "string" || header.path.length > 4096 || !Number.isSafeInteger(header.size) || header.size <= 0) throw new Error("Invalid file header")
      const path = safePath(header.path)
      const action = decision(existing.get(path),header.size)
      if (action !== "ready") { mail.send({type:action}); continue }
      const {quota,usage} = await navigator.storage.estimate()
      if (quota !== undefined && usage !== undefined && quota-usage < header.size * 1.1) throw new Error("Not enough storage for the next song")
      await db.settings.put({key:pendingKey,value:{path,size:header.size}})
      sink = await openLibrarySink(path)
      mail.send({type:"ready"})
      let bytes = 0, chunks = 0
      while (bytes < header.size) {
        const data = await mail.next()
        if (!(data instanceof ArrayBuffer) || !data.byteLength || data.byteLength > chunkSize || bytes + data.byteLength > header.size) throw new Error("Invalid audio chunk")
        await sink.write(new Uint8Array(data))
        bytes += data.byteLength
        chunks++
        if (chunks % batchSize === 0 || bytes === header.size) mail.send({type:"ack"})
      }
      if ((await mail.control()).type !== "end") throw new Error("Incomplete file")
      await sink.close()
      sink = null
      await saveImported(path,header.size)
      await db.settings.delete(pendingKey)
      existing.set(path,header.size)
      count++
      mail.send({type:"done"})
      progress(`Saved ${count} songs · ${path.split("/").at(-1)}`)
    }
    throw new Error("Transfer cancelled")
  } catch (error) {
    if (sink) { await sink.abort(); await db.settings.delete(pendingKey) }
    try { mail.send({type:"error",message:error instanceof Error ? error.message : "Transfer failed"}) } catch { /* disconnected */ }
    await indexMusic(progress).catch(() => undefined)
    throw error
  }
}
