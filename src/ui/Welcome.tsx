import { useEffect, useRef } from "react"
import type { LibraryView } from "../app/useLibrary.ts"
import type { ScanProgress } from "../library/builder.ts"
import { handheld, isIosPlayback } from "../engine/device.ts"
import { supportsDirectoryPicker } from "../library/folder.ts"
import { runningStandalone } from "../library/zip.ts"
import { Crate } from "./Crate.tsx"
import { glyph, Icon, Wordmark } from "./Mark.tsx"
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
  const working = busy || progress !== null
  const ios = isIosPlayback()
  const phone = handheld()
  const installFirst = ios && !runningStandalone() && !reconnecting
  const inputRef = useRef<HTMLInputElement>(null)

  // iPhone and iPad pick songs or a zip. Everything else picks the whole folder.
  useEffect(() => {
    const input = inputRef.current
    if (!input || ios || !("webkitdirectory" in HTMLInputElement.prototype)) return
    input.setAttribute("webkitdirectory", "")
    input.setAttribute("directory", "")
  }, [ios])

  function add() {
    if (reconnecting) onReconnect()
    else if (supportsDirectoryPicker()) onChoose()
    else inputRef.current?.click()
  }

  if (view === "loading") {
    return (
      <main data-theme="night" className="welcome">
        <Wordmark />
      </main>
    )
  }

  const title = reconnecting ? "Welcome back. Same records?" : working ? "Filling the crate" : "Uncle Melo needs your records"
  const intro = reconnecting
    ? "Your browser wants a yes from you before it opens your music folder again."
    : `Add your songs once. They play from this ${phone ? "phone" : "computer"}, even with no internet.`

  return (
    <main data-theme="night" className="welcome">
      <Wordmark />
      <div className="welcome-body">
        <Crate still={working} />
        <div className="welcome-words">
          <h1>{title}</h1>
          {!working && <p className="welcome-intro">{intro}</p>}
          {progress && <ReadingProgress done={progress.done} total={progress.total} label={progress.label} onCancel={onCancel} />}
          {busy && !progress && <p className="welcome-intro" role="status">Reading your music</p>}
          {message && <p className="welcome-message" role="status">{message}</p>}
          {!working && (
            <>
              {installFirst && (
                <div className="welcome-first">
                  <Icon size={26}>{glyph.phone}</Icon>
                  <p>
                    <strong>Do this first</strong>
                    Open the Share menu and tap Add to Home Screen. Then open Uncle Melo from there, because songs added here stay in this browser.
                  </p>
                </div>
              )}
              <div className="welcome-actions">
                <button type="button" className="welcome-main" onClick={add}>
                  <Icon size={22}>{ios ? glyph.plus : glyph.folder}</Icon>
                  {reconnecting ? "Reconnect my music" : ios ? "Add my songs" : "Choose my music folder"}
                </button>
                <a href="/sync" className="welcome-second">
                  <Icon size={22}>{phone ? glyph.laptop : glyph.phone}</Icon>
                  {phone ? "Get songs from my laptop" : "Send songs to my phone"}
                </a>
              </div>
              {ios && !reconnecting && (
                <p className="welcome-note">
                  <strong>Got a whole folder?</strong> In the Files app, hold the folder and tap Compress. Then tap Add my songs and pick the zip. You need enough free space for a second copy.
                </p>
              )}
              <p className="welcome-note">Nothing is uploaded. Your music stays yours.</p>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            aria-label="Add my songs"
            onChange={(event) => {
              const files = event.target.files
              if (files && files.length > 0) onFiles(files)
              event.target.value = ""
            }}
          />
        </div>
      </div>
    </main>
  )
}
