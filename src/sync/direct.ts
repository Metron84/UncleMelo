import { audioExtensions, type FileEntry } from "../library/builder.ts"
import { hiddenName } from "../library/names.ts"
import { db, loadDirectory, saveImported } from "../library/db.ts"
import { listPhoneFiles } from "../library/phone.ts"
import { tracksFromPhone } from "../app/useLibrary.ts"

type Header = { type: "file"; path: string; size: number; n: number; of: number }
type Control = Header | { type: "ready" | "skip" | "conflict" | "ack" | "end" | "done" | "complete" } | { type: "error"; message: string }
export type Progress = { phase: "moving" | "indexing" | "done"; at: number; of: number; name: string; moved: number; present: number; kept: number }
type Report = (progress: Progress) => void

export const chunkSize = 16 * 1024
const batchSize = 16

export function safePath(path: string) {
  const parts = path.normalize("NFC").split("/")
  if (parts.some((part) => !part || part === ".." || hiddenName(part) || /[\\\p{Cc}]/u.test(part))) throw new Error("Invalid music path")
  if (!audioExtensions.has(parts.at(-1)!.split(".").at(-1)!.toLowerCase())) throw new Error("Unsupported audio file")
  return parts.join("/")
}

// A whole library is a folder of artist folders, so its own name is dropped. A single artist's folder keeps its name.
export function libraryPath(entries: FileEntry[], root: string) {
  const nested = entries.some((entry) => entry.path.includes("/"))
  return nested ? entries : entries.map((entry) => ({ ...entry, path: `${root}/${entry.path}`, collection: root }))
}

const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1)

export function decision(existing: Map<string, number>, names: Set<string>, path: string, size: number) {
  const known = existing.get(path)
  if (known === size || names.has(`${fileName(path)}|${size}`)) return "skip"
  return known === undefined ? "ready" : "conflict"
}

export function mailbox(channel: RTCDataChannel) {
  const queue: (string | ArrayBuffer)[] = []
  let wake: (() => void) | undefined
  let closed = false
  channel.binaryType = "arraybuffer"
  channel.addEventListener("message", (event) => { queue.push(event.data); wake?.() })
  channel.addEventListener("close", () => { closed = true; wake?.() })
  async function next(patient = false) {
    while (!queue.length) {
      if (closed || channel.readyState === "closed" || channel.readyState === "closing") throw new Error("Connection ended")
      await new Promise<void>((resolve, reject) => {
        const timer = patient ? 0 : window.setTimeout(() => reject(new Error("The other device stopped answering.")), 45000)
        wake = () => { window.clearTimeout(timer); resolve() }
      })
      wake = undefined
    }
    return queue.shift()!
  }
  function send(data: Control) { channel.send(JSON.stringify(data)) }
  async function control(patient = false): Promise<Control> {
    const data = await next(patient)
    if (typeof data !== "string") throw new Error("Unexpected audio data")
    const parsed = JSON.parse(data) as Control
    if (parsed.type === "error") throw new Error(parsed.message)
    return parsed
  }
  return { next, send, control }
}
export type Mail = ReturnType<typeof mailbox>

export async function sendMusic(channel: RTCDataChannel, mail: Mail, entries: FileEntry[], report: Report) {
  const progress: Progress = { phase: "moving", at: 0, of: entries.length, name: "", moved: 0, present: 0, kept: 0 }
  for (const [index, entry] of entries.entries()) {
    Object.assign(progress, { at: index + 1, name: entry.name })
    report({ ...progress })
    let path: string
    try { path = safePath(entry.path) } catch { progress.kept++; continue }
    if (!entry.size) { progress.kept++; continue }
    mail.send({ type: "file", path, size: entry.size, n: index + 1, of: entries.length })
    const reply = await mail.control()
    if (reply.type === "skip") { progress.present++; continue }
    if (reply.type === "conflict") { progress.kept++; continue }
    if (reply.type !== "ready") throw new Error("The phone is not ready")
    let chunks = 0
    for (let offset = 0; offset < entry.size; offset += chunkSize) {
      channel.send(await entry.file.slice(offset, offset + chunkSize).arrayBuffer())
      chunks++
      if ((chunks % batchSize === 0 || offset + chunkSize >= entry.size) && (await mail.control()).type !== "ack") throw new Error("The song did not arrive whole")
    }
    mail.send({ type: "end" })
    if ((await mail.control()).type !== "done") throw new Error("The song was not saved")
    progress.moved++
  }
  mail.send({ type: "complete" })
  report({ ...progress, phase: "indexing", name: "" })
  if ((await mail.control(true)).type !== "done") throw new Error("The phone could not update its library")
  report({ ...progress, phase: "done", name: "" })
}

function workerSink() {
  const worker = new Worker(new URL("./sink.worker.ts", import.meta.url), { type: "module" })
  const waiting = new Map<number, { resolve: () => void; reject: (error: Error) => void }>()
  let id = 0
  worker.onmessage = ({ data }: MessageEvent<{ id: number; error?: string }>) => {
    const call = waiting.get(data.id)
    waiting.delete(data.id)
    if (data.error) call?.reject(new Error(data.error))
    else call?.resolve()
  }
  worker.onerror = () => { waiting.forEach((call) => call.reject(new Error("The song could not be saved."))); waiting.clear() }
  function call(message: object, transfer: Transferable[] = []) {
    return new Promise<void>((resolve, reject) => {
      waiting.set(++id, { resolve, reject })
      worker.postMessage({ ...message, id }, transfer)
    })
  }
  return {
    open: (path: string) => call({ type: "open", path }),
    write: (data: ArrayBuffer) => call({ type: "write", data }, [data]),
    close: () => call({ type: "close" }),
    abort: () => call({ type: "abort" }).catch(() => undefined),
    end: () => worker.terminate(),
  }
}

const pendingKey = "directSyncPending"
// If the phone was closed in the middle of a song, the half song is removed before starting again.
async function recoverPending() {
  const row = await db.settings.get(pendingKey)
  const value = row?.value as { path?: string; size?: number } | undefined
  if (!value?.path || !value.size) return
  const path = safePath(value.path)
  const existing = (await listPhoneFiles()).find((item) => item.path === path)
  if (existing && existing.file.size !== value.size) {
    let folder = await (await navigator.storage.getDirectory()).getDirectoryHandle("library")
    const parts = path.split("/")
    for (const part of parts.slice(0, -1)) folder = await folder.getDirectoryHandle(part)
    await folder.removeEntry(parts.at(-1)!)
  } else if (existing) await saveImported(path, value.size)
  await db.settings.delete(pendingKey)
}

async function indexMusic(report: (done: number, total: number) => void) {
  const entries = (await listPhoneFiles()).map(({ path, file }) => ({ path, file, name: file.name, size: file.size, lastModified: file.lastModified, collection: path.includes("/") ? path.split("/")[0] : null }))
  if (!entries.length) return
  await tracksFromPhone(entries, null, new AbortController().signal, (p) => report(p.done, p.total))
  await db.settings.put({ key: "phoneLibrary", value: true })
}

// Runs until the connection ends, so the laptop can send more than once without another scan.
export async function receiveMusic(mail: Mail, report: Report) {
  if (await loadDirectory()) throw new Error("This browser already plays music from a folder on this computer. Open UncleMelo on your phone to receive songs.")
  await navigator.storage.persist?.().catch(() => false)
  await recoverPending()
  const existing = new Map((await listPhoneFiles()).map((item) => [item.path, item.file.size]))
  const names = new Set([...existing].map(([path, size]) => `${fileName(path)}|${size}`))
  const sink = workerSink()
  let writing = false
  let unread = false
  const fresh = (): Progress => ({ phase: "moving", at: 0, of: 0, name: "", moved: 0, present: 0, kept: 0 })
  let progress = fresh()
  const index = () => indexMusic((done, total) => report({ ...progress, phase: "indexing", at: done, of: total, name: "" }))
  try {
    for (;;) {
      const header = await mail.control(true)
      if (header.type === "complete") {
        report({ ...progress, phase: "indexing", at: 0, of: 0, name: "" })
        if (unread) await index()
        unread = false
        mail.send({ type: "done" })
        report({ ...progress, phase: "done", name: "" })
        progress = fresh()
        continue
      }
      if (header.type !== "file" || typeof header.path !== "string" || header.path.length > 4096 || !Number.isSafeInteger(header.size) || header.size <= 0) throw new Error("Invalid file header")
      const path = safePath(header.path)
      Object.assign(progress, { at: Number(header.n) || 0, of: Number(header.of) || 0, name: fileName(path) })
      report({ ...progress })
      const action = decision(existing, names, path, header.size)
      if (action !== "ready") {
        if (action === "skip") progress.present++
        else progress.kept++
        mail.send({ type: action })
        continue
      }
      const { quota, usage } = await navigator.storage.estimate()
      if (quota !== undefined && usage !== undefined && quota - usage < header.size * 1.1) throw new Error("This phone is out of space for more songs.")
      await db.settings.put({ key: pendingKey, value: { path, size: header.size } })
      writing = true
      await sink.open(path)
      mail.send({ type: "ready" })
      let bytes = 0
      let held: ArrayBuffer[] = []
      while (bytes < header.size) {
        const data = await mail.next()
        if (!(data instanceof ArrayBuffer) || !data.byteLength || data.byteLength > chunkSize || bytes + data.byteLength > header.size) throw new Error("Invalid audio chunk")
        held.push(data)
        bytes += data.byteLength
        if (held.length < batchSize && bytes < header.size) continue
        await sink.write(await new Blob(held).arrayBuffer())
        held = []
        mail.send({ type: "ack" })
      }
      if ((await mail.control()).type !== "end") throw new Error("Incomplete file")
      await sink.close()
      writing = false
      unread = true
      await saveImported(path, header.size)
      await db.settings.delete(pendingKey)
      existing.set(path, header.size)
      names.add(`${fileName(path)}|${header.size}`)
      progress.moved++
      mail.send({ type: "done" })
    }
  } catch (error) {
    if (writing) { await sink.abort(); await db.settings.delete(pendingKey) }
    try { mail.send({ type: "error", message: error instanceof Error ? error.message : "Transfer failed" }) } catch { /* already disconnected */ }
    if (unread) await index().catch(() => undefined)
    throw error
  } finally {
    sink.end()
  }
}
