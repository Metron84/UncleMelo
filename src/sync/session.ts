import { requestWakeLock } from "../library/import-zip.ts"
import type { FileEntry } from "../library/builder.ts"
import { mailbox, receiveMusic, sendMusic, type Mail, type Progress } from "./direct.ts"
import { openRelay, type Relay, type Signal } from "./relay.ts"

export type SyncState =
  | { step: "waiting"; online: boolean }
  | { step: "connecting"; slow: boolean }
  | { step: "ready" }
  | { step: "progress"; progress: Progress }
  | { step: "lost" }
  | { step: "stopped"; message: string }

const networkPhrases = ["Connection ended", "The other device stopped answering."]
const dropped = (error: unknown) => !(error instanceof Error) || networkPhrases.includes(error.message) || error.name === "InvalidStateError" || error.name === "OperationError" || error.name === "NetworkError"

// All of a side's addresses are gathered first, so one message each way is enough.
async function described(pc: RTCPeerConnection) {
  if (pc.iceGatheringState !== "complete") {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 4000)
      pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { window.clearTimeout(timer); resolve() } })
    })
  }
  return pc.localDescription?.sdp ?? ""
}

// The laptop shows the QR and waits. It answers whoever knows the secret, and carries on by itself after a drop.
export function startLaptop(secret: string, tell: (state: SyncState) => void) {
  let relay: Relay | null = null
  let pc: RTCPeerConnection | null = null
  let link: { id: string; channel: RTCDataChannel; mail: Mail } | null = null
  let current = ""
  let entries: FileEntry[] = []
  let sending = false
  let over = false

  async function pump() {
    const using = link
    if (!using || sending || !entries.length) return
    sending = true
    const release = await requestWakeLock()
    try {
      await sendMusic(using.channel, using.mail, entries, (progress) => { if (!over) tell({ step: "progress", progress }) })
      entries = []
    } catch (error) {
      if (!over && !dropped(error)) {
        entries = []
        tell({ step: "stopped", message: error instanceof Error ? error.message : "The transfer stopped." })
      } else using.channel.close()
    } finally {
      sending = false
      await release()
      if (link && link !== using) void pump()
    }
  }

  async function onSignal(signal: Signal) {
    if (signal.kind === "hello") {
      if (signal.id === current) return
      if (link?.channel.readyState === "open" && pc?.connectionState === "connected") {
        link.channel.close()
        link = null
      }
      current = signal.id
      pc?.close()
      const peer = new RTCPeerConnection({ iceServers: [] })
      pc = peer
      const channel = peer.createDataChannel("unclemelo", { ordered: true })
      const mail = mailbox(channel)
      channel.onopen = () => { link = { id: signal.id, channel, mail }; if (!entries.length) tell({ step: "ready" }); void pump() }
      channel.onclose = () => { if (link?.channel === channel) { link = null; if (!over) tell({ step: "lost" }) } }
      if (!entries.length) tell({ step: "connecting", slow: false })
      await peer.setLocalDescription(await peer.createOffer())
      await relay?.send({ kind: "offer", id: signal.id, sdp: await described(peer) })
    } else if (signal.kind === "answer" && signal.id === current && pc?.signalingState === "have-local-offer") {
      await pc.setRemoteDescription({ type: "answer", sdp: signal.sdp })
    }
  }

  void openRelay(secret, (signal) => void onSignal(signal).catch(() => undefined), (online) => { if (!current && !over) tell({ step: "waiting", online }) }).then((value) => {
    if (over) value.close()
    else relay = value
  })
  return {
    send(list: FileEntry[]) { entries = list; void pump() },
    stop() { over = true; entries = []; relay?.close(); pc?.close() },
  }
}

// The phone knocks until the laptop answers, and knocks again if the connection drops.
export function startPhone(secret: string, tell: (state: SyncState) => void, onConnected: () => void) {
  let relay: Relay | null = null
  let pc: RTCPeerConnection | null = null
  let id = ""
  let offered = false
  let over = false
  let connected = false
  let knock = 0
  let limit = 0
  let releaseWake: (() => Promise<void> | void) | null = null

  function attempt() {
    if (over) return
    window.clearInterval(knock)
    window.clearTimeout(limit)
    pc?.close()
    pc = null
    offered = false
    connected = false
    id = crypto.randomUUID()
    const hello = () => { if (!offered) void relay?.send({ kind: "hello", id }) }
    hello()
    knock = window.setInterval(hello, 2500)
    limit = window.setTimeout(() => { tell({ step: "connecting", slow: true }); attempt() }, 15000)
  }

  async function onSignal(signal: Signal) {
    if (over || signal.kind !== "offer" || signal.id !== id || offered) return
    offered = true
    const peer = new RTCPeerConnection({ iceServers: [] })
    pc = peer
    peer.ondatachannel = ({ channel }) => {
      const mail = mailbox(channel)
      const begin = () => void run(channel, mail)
      if (channel.readyState === "open") begin()
      else channel.onopen = begin
    }
    await peer.setRemoteDescription({ type: "offer", sdp: signal.sdp })
    await peer.setLocalDescription(await peer.createAnswer())
    await relay?.send({ kind: "answer", id: signal.id, sdp: await described(peer) })
  }

  async function run(channel: RTCDataChannel, mail: Mail) {
    if (over || connected) return
    connected = true
    window.clearInterval(knock)
    window.clearTimeout(limit)
    onConnected()
    tell({ step: "ready" })
    const receive = () => receiveMusic(mail, (progress) => { if (!over) tell({ step: "progress", progress }) })
    try {
      if (navigator.locks) await navigator.locks.request("unclemelo-direct-sync", receive)
      else await receive()
    } catch (error) {
      channel.close()
      if (over) return
      if (!dropped(error)) {
        stop()
        tell({ step: "stopped", message: error instanceof Error ? error.message : "The transfer stopped." })
        return
      }
      tell({ step: "lost" })
      attempt()
    }
  }

  function stop() {
    over = true
    window.clearInterval(knock)
    window.clearTimeout(limit)
    pc?.close()
    relay?.close()
    void releaseWake?.()
  }

  tell({ step: "connecting", slow: false })
  void requestWakeLock().then((release) => { if (over) void release(); else releaseWake = release })
  void openRelay(secret, (signal) => void onSignal(signal).catch(() => undefined), () => undefined).then((value) => {
    if (over) { value.close(); return }
    relay = value
    attempt()
  })
  return { stop }
}
