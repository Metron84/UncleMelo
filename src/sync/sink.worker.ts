import { openLibrarySink, type ByteSink } from "../library/phone.ts"

// iPhone only lets a worker write into the app's own storage reliably, so the received bytes are saved here.
type Call = { id: number; type: "open"; path: string } | { id: number; type: "write"; data: ArrayBuffer } | { id: number; type: "close" | "abort" }
const scope = globalThis as unknown as { onmessage: ((event: MessageEvent<Call>) => void) | null; postMessage: (message: unknown) => void }
let sink: ByteSink | null = null
let line = Promise.resolve()

scope.onmessage = ({ data: call }) => {
  line = line.then(async () => {
    try {
      if (call.type === "open") sink = await openLibrarySink(call.path)
      else if (call.type === "write") await sink?.write(new Uint8Array(call.data))
      else {
        const current = sink
        sink = null
        await current?.[call.type]()
      }
      scope.postMessage({ id: call.id })
    } catch (error) {
      scope.postMessage({ id: call.id, error: error instanceof Error ? error.message : "The song could not be saved." })
    }
  })
}
