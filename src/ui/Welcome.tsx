import { useEffect, useRef } from "react"
import type { LibraryView } from "../app/useLibrary.ts"
import type { ScanProgress } from "../library/builder.ts"
import { handheld } from "../engine/device.ts"
import { supportsDirectoryPicker } from "../library/folder.ts"
import { Wordmark } from "./Mark.tsx"
import { ReadingProgress } from "./ReadingProgress.tsx"

type WelcomeProps = {
  view: Exclude<LibraryView, "ready">
  busy: boolean
  message: string | null
  progress: ScanProgress | null
  onChoose: () => void
  onFiles: (list: FileList) => void
  onReconnect: () => void
  onCancel: () => void
}

export function Welcome({ view, busy, message, progress, onChoose, onFiles, onReconnect, onCancel }: WelcomeProps) {
  const reconnecting = view === "reconnect"
  const fileChooser = !supportsDirectoryPicker()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const input = inputRef.current
    const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent)
    if (!input || iphone || !("webkitdirectory" in HTMLInputElement.prototype)) return
    input.setAttribute("webkitdirectory", "")
    input.setAttribute("directory", "")
  }, [])

  return (
    <main data-theme="night" className="relative isolate min-h-dvh overflow-hidden bg-bg text-text">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <img src="/stage/soul-01.webp" alt="" className="home-picture" />
        <div className="home-shade absolute inset-0" />
      </div>
      <div className="flex min-h-dvh w-full max-w-[520px] flex-col px-5 pb-8 pt-5 lg:px-14">
      <Wordmark />
      {view !== "loading" && (
        <>
          <h1 className="mt-auto pt-[38vh] text-[32px] font-semibold leading-[1.1]">Your music. Your folders. No internet needed.</h1>
          <p className="mt-4 text-body text-muted">
            {fileChooser
              ? "In Files, hold UncleMelo Music and tap Compress. Then choose the zip here. Several parts can be chosen together. The songs stay on this phone."
              : "Point UncleMelo at your UncleMelo Music folder once."}
          </p>
          {progress ? (
            <ReadingProgress done={progress.done} total={progress.total} label={progress.label} onCancel={onCancel} />
          ) : fileChooser && !reconnecting ? (
            <>
              <button
                type="button"
                className="mt-8 h-12 self-start rounded-full bg-accent px-6 text-body font-medium text-on-accent disabled:opacity-60"
                onClick={() => inputRef.current?.click()}
                disabled={busy}
              >
                Choose the zip
              </button>
              <input
                ref={inputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(event) => {
                  const files = event.target.files
                  if (files && files.length > 0) onFiles(files)
                  event.target.value = ""
                }}
              />
              <p className="mt-4 text-meta text-muted">The phone needs free space for the zip, plus a little extra.</p>
            </>
          ) : (
            <button
              type="button"
              className="mt-8 h-12 self-start rounded-full bg-accent px-6 text-body font-medium text-on-accent disabled:opacity-60"
              onClick={reconnecting ? onReconnect : onChoose}
              disabled={busy}
              aria-busy={busy}
            >
              {reconnecting ? "Reconnect music" : "Build my library"}
            </button>
          )}
          {busy && !progress && <p className="mt-6 text-body">Reading your music</p>}
          {message && <p className="mt-4 whitespace-pre-line text-body text-muted">{message}</p>}
          <a href="/sync" className="mt-6 self-start rounded-full border border-line px-5 py-3 text-body">{handheld() ? "Get songs from my laptop" : "Send songs to my phone"}</a>
          <p className="mt-6 text-meta text-muted">Nothing is uploaded. Files stay where they are.</p>
        </>
      )}
      </div>
    </main>
  )
}
