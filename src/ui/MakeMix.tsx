import { useState } from "react"
import { searchTracks, sortLibrary } from "../library/browse.ts"
import type { TrackRecord } from "../library/types.ts"
import { mixLimit } from "../share/mix.ts"
import { GlassBar, Icon, Wordmark, glyph } from "./Mark.tsx"

const step = 60

type MakeMixProps = {
  tracks: TrackRecord[]
  start: TrackRecord[]
  startName: string
  saved: boolean
  onHome: () => void
  onPlay: (list: TrackRecord[]) => void
  onShare: (title: string, list: TrackRecord[]) => void
  /** Resolves with the name the mix was saved under. */
  onSave: (name: string, list: TrackRecord[]) => Promise<string>
  onDelete: () => void
}

export function MakeMix({ tracks, start, startName, saved, onHome, onPlay, onShare, onSave, onDelete }: MakeMixProps) {
  const [name, setName] = useState(startName)
  const [status, setStatus] = useState("")
  const [sure, setSure] = useState(false)
  const [query, setQuery] = useState("")
  const [shown, setShown] = useState(step)
  const [picked, setPicked] = useState<TrackRecord[]>(start)
  const ids = new Set(picked.map((track) => track.id))
  const found = query.trim() ? searchTracks(tracks, query) : sortLibrary(tracks)
  const list = [...picked, ...found.filter((track) => !ids.has(track.id))].slice(0, Math.max(shown, picked.length))
  const full = picked.length >= mixLimit
  const total = `${picked.length} song${picked.length === 1 ? "" : "s"}`

  async function save() {
    try {
      const kept = await onSave(name, picked)
      setName(kept)
      setStatus(`Saved. Find ${kept} in My mixes.`)
    } catch {
      setStatus("That didn't save. Your phone may be out of space.")
    }
  }

  function tap(track: TrackRecord) {
    setStatus("")
    if (ids.has(track.id)) setPicked(picked.filter((item) => item.id !== track.id))
    else if (!full) setPicked([...picked, track])
  }

  return (
    <main data-theme="night" className="flex h-dvh flex-col bg-bg text-text" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
      <div className="mx-auto flex min-h-0 w-full max-w-[640px] flex-1 flex-col px-5">
        <header className="flex shrink-0 items-center justify-between py-3">
          <Wordmark />
          <button type="button" className="glass flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold" onClick={onHome}>
            <Icon size={17}>{glyph.home}</Icon>
            Home
          </button>
        </header>
        <h1 className="mt-2 shrink-0 text-[34px] font-semibold leading-[1.06]">{saved ? "Your mix" : "Make a mix"}</h1>
        <label htmlFor="mix-name" className="mt-4 shrink-0 text-[15px] font-semibold">
          Name your mix
        </label>
        <input id="mix-name" value={name} maxLength={40} autoComplete="off" placeholder="Type a name" className="h-12 w-full shrink-0 rounded-none text-[22px] font-semibold placeholder:text-muted" style={{ borderBottom: "1px solid var(--accent)" }} onChange={(event) => { setName(event.target.value); setStatus("") }} />
        <label htmlFor="mix-search" className="mt-5 shrink-0 text-[15px] font-semibold">
          Tap songs to add them
        </label>
        <input
          id="mix-search"
          value={query}
          autoComplete="off"
          placeholder="Search songs or artists"
          className="mt-2 h-11 w-full shrink-0 rounded-full bg-surface px-4 text-[16px] placeholder:text-muted"
          onChange={(event) => {
            setQuery(event.target.value)
            setShown(step)
          }}
        />
        <ul className="mt-2 min-h-0 flex-1 overflow-y-auto">
          {list.map((track) => {
            const on = ids.has(track.id)
            return (
              <li key={track.id} style={{ borderBottom: "1px solid var(--line)" }}>
                <button type="button" aria-pressed={on} className="flex min-h-[62px] w-full items-center justify-between gap-3 text-left disabled:opacity-50" onClick={() => tap(track)} disabled={full && !on}>
                  <span className="min-w-0">
                    <span className="block truncate text-[16px] font-semibold">{track.title}</span>
                    <span className="block truncate text-[14px] text-muted">{track.artist}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-[11px] text-[14px]">
                    {on ? "Added" : "Add"}
                    <span className="grid h-[34px] w-[34px] place-items-center rounded-full" style={on ? { background: "var(--accent)", color: "var(--on-accent)" } : { border: "1px solid rgba(242,237,228,.55)" }}>
                      <Icon size={17}>{on ? glyph.tick : glyph.plus}</Icon>
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
          {picked.length + found.filter((track) => !ids.has(track.id)).length > list.length && (
            <li>
              <button type="button" className="h-14 w-full text-[15px] font-semibold underline underline-offset-4" onClick={() => setShown(shown + step)}>
                Show more songs
              </button>
            </li>
          )}
          {list.length === 0 && <li className="py-4 text-[15px] text-muted">No songs match.</li>}
        </ul>
        <div className="shrink-0 pt-3" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 18px)" }}>
          <p className="mb-2 text-center text-[14px] text-muted" role="status">
            {status ? status : full ? `${total}. That is the most a mix can hold.` : picked.length === 0 ? "Add at least one song." : `${total} in this mix.`}
          </p>
          <GlassBar
            items={[
              { label: "Play", icon: glyph.play, onClick: () => { onPlay(picked); void save() }, disabled: picked.length === 0 },
              { label: "Save", icon: glyph.save, onClick: () => void save(), disabled: picked.length === 0 },
              {
                label: "Share",
                icon: glyph.share,
                onClick: () => {
                  // Share first: phones only open the share sheet straight from the tap.
                  onShare(name.trim() || "My mix", picked)
                  void save()
                },
                disabled: picked.length === 0,
              },
            ]}
          />
          {saved && (
            <button type="button" className="mx-auto mt-2 block h-11 px-4 text-[14px] font-semibold underline underline-offset-4" onClick={() => (sure ? onDelete() : setSure(true))}>
              {sure ? "Tap again to delete this mix" : "Delete this mix"}
            </button>
          )}
        </div>
      </div>
    </main>
  )
}
