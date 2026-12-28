// How the laptop and the phone find each other. The QR holds a random secret; both sides turn it into a room name and
// a key. The relay (Supabase Realtime, no tables) only passes a few encrypted lines. Songs never go through it.
const host = "ydffdymjgkpoogrgzjvy.supabase.co"
const publicKey = "sb_publishable_5dviexRrRcnzAaYWBWI-Sw_0e_RJVoK"

export type Signal = { kind: "hello"; id: string } | { kind: "offer" | "answer"; id: string; sdp: string }
export type Relay = { send(signal: Signal): Promise<void>; close(): void }

const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")
const fromBase64 = (text: string) => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0))

export function newSecret() {
  return base64(crypto.getRandomValues(new Uint8Array(16)))
}

export function pairLink(origin: string, secret: string) {
  return `${origin}/sync#pair-${secret}`
}

export function secretFrom(text: string) {
  return /#pair-([A-Za-z0-9_-]{22})$/.exec(text.trim())?.[1] ?? null
}

async function digest(label: string, secret: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`unclemelo ${label} ${secret}`)))
}

export async function sealer(secret: string) {
  const room = base64(await digest("room", secret))
  const key = await crypto.subtle.importKey("raw", await digest("key", secret), "AES-GCM", false, ["encrypt", "decrypt"])
  return {
    room,
    async seal(signal: Signal) {
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(signal))))
      return `${base64(iv)}.${base64(data)}`
    },
    async open(text: string): Promise<Signal | null> {
      try {
        const [iv, data] = text.split(".").map(fromBase64)
        const signal = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data))) as Signal
        return signal && typeof signal.id === "string" ? signal : null
      } catch {
        return null
      }
    },
  }
}

export async function openRelay(secret: string, onSignal: (signal: Signal) => void, onOnline: (online: boolean) => void): Promise<Relay> {
  const { room, seal, open } = await sealer(secret)
  const topic = `realtime:unclemelo-${room}`
  let socket: WebSocket | null = null
  let joined = false
  let closed = false
  let ref = 0
  let tries = 0
  let beat = 0
  let retry = 0
  let waiting: string[] = []

  function push(event: string, payload: unknown, to = topic) {
    socket?.send(JSON.stringify({ topic: to, event, payload, ref: String(++ref), join_ref: to === topic ? "1" : null }))
  }
  function broadcast(text: string) {
    push("broadcast", { type: "broadcast", event: "signal", payload: { text } })
  }
  function connect() {
    if (closed) return
    joined = false
    const ws = new WebSocket(`wss://${host}/realtime/v1/websocket?apikey=${publicKey}&vsn=1.0.0`)
    socket = ws
    ws.onopen = () => {
      push("phx_join", { config: { broadcast: { self: false, ack: false }, presence: { key: "" }, private: false } })
      beat = window.setInterval(() => push("heartbeat", {}, "phoenix"), 25000)
    }
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data as string) as { topic: string; event: string; payload?: { status?: string; payload?: { text?: string } } }
      if (message.topic !== topic) return
      if (message.event === "phx_reply" && message.payload?.status === "ok" && !joined) {
        joined = true
        tries = 0
        onOnline(true)
        waiting.splice(0).forEach(broadcast)
      } else if (message.event === "broadcast" && typeof message.payload?.payload?.text === "string") {
        void open(message.payload.payload.text).then((signal) => { if (signal && !closed) onSignal(signal) })
      } else if (message.event === "phx_error" || message.event === "phx_close" || (message.event === "phx_reply" && message.payload?.status === "error" && !joined)) {
        ws.close()
      }
    }
    ws.onclose = () => {
      window.clearInterval(beat)
      if (closed || socket !== ws) return
      joined = false
      onOnline(false)
      retry = window.setTimeout(connect, Math.min(8000, 500 * 2 ** tries++))
    }
  }
  connect()
  return {
    async send(signal) {
      const text = await seal(signal)
      if (closed) return
      if (joined) broadcast(text)
      else waiting = [...waiting.slice(-3), text]
    },
    close() {
      closed = true
      window.clearTimeout(retry)
      window.clearInterval(beat)
      socket?.close()
    },
  }
}
