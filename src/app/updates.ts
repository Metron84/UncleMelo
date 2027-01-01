let working = false
let waiting = false

/** True while songs are being added, so an update never cuts that short. */
export function setWorking(on: boolean) {
  working = on
  if (!on && waiting && document.hidden) reloadWhenSafe()
}

export function safeToReload(state: { working: boolean; playing: boolean; path: string; hidden: boolean; openFor: number }) {
  if (state.working || state.playing || state.path.startsWith("/sync")) return false
  return state.hidden || state.openFor < 20_000
}

function reloadWhenSafe() {
  const playing = navigator.mediaSession?.playbackState === "playing"
  if (!safeToReload({ working, playing, path: window.location.pathname, hidden: document.hidden, openFor: performance.now() })) return
  waiting = false
  window.location.reload()
}

/** Takes up a new version by itself: straight away if the app was just opened, otherwise when it is next put down. */
export function followUpdates() {
  if (!("serviceWorker" in navigator)) return
  navigator.serviceWorker.addEventListener("message", (event: MessageEvent<{ type?: string }>) => {
    if (event.data?.type !== "new-version") return
    event.ports[0]?.postMessage("ok")
    waiting = true
    reloadWhenSafe()
  })
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (waiting) reloadWhenSafe()
      return
    }
    // A Home Screen app can sit in the background for days without loading again, so ask each time it comes back.
    void navigator.serviceWorker.getRegistration().then((registration) => registration?.update()).catch(() => {})
  })
}
