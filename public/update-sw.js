// Runs inside the service worker. Moves open pages onto a new version as soon as it is ready.
let isUpdate = false

self.addEventListener("install", () => {
  isUpdate = Boolean(self.registration.active)
})

self.addEventListener("activate", (event) => {
  if (!isUpdate) return
  event.waitUntil(self.clients.claim().then(() => self.clients.matchAll({ type: "window" })).then((pages) => { pages.forEach((page) => void move(page)) }))
})

/** Pages that know about updates answer, and reload when it will not interrupt anything. Older pages cannot answer, so they are reloaded here. */
async function move(page) {
  if (new URL(page.url).pathname.startsWith("/sync")) return
  const answered = await new Promise((resolve) => {
    const channel = new MessageChannel()
    channel.port1.onmessage = () => resolve(true)
    page.postMessage({ type: "new-version" }, [channel.port2])
    setTimeout(() => resolve(false), 1500)
  })
  if (!answered) await page.navigate(page.url).catch(() => {})
}
