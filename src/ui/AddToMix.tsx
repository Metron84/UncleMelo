import { useEffect, useState, type FormEvent } from "react"
import type { SavedMix } from "../library/mixes.ts"
import type { TrackRecord } from "../library/types.ts"
import { mixLimit } from "../share/mix.ts"
import { Icon, glyph } from "./Mark.tsx"

export function AddToMix({ track, mixes, onToggle, onCreate, onClose }: { track: TrackRecord; mixes: SavedMix[]; onToggle: (id: string) => Promise<void>; onCreate: (name: string) => Promise<unknown>; onClose: () => void }) {
  const [name, setName] = useState("")
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  function run(work: Promise<unknown>) {
    setFailed(false)
    work.catch(() => setFailed(true))
  }

  function create(event: FormEvent) {
    event.preventDefault()
    run(onCreate(name).then(() => setName("")))
  }

  return (
    <div data-theme="night" className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 text-text" data-no-swipe>
      <button type="button" className="absolute inset-0 cursor-default" aria-label="Close" onClick={onClose} />
      <div className="relative flex max-h-[82%] w-full max-w-[560px] flex-col rounded-t-[22px] bg-bg px-5 pt-4" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)" }} role="dialog" aria-modal="true" aria-label="Add to a mix">
        <div className="flex shrink-0 items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[22px] font-semibold leading-tight">Add to a mix</h2>
            <p className="truncate text-[14px] text-muted">{track.title}, {track.artist}</p>
          </div>
          <button type="button" className="h-11 shrink-0 rounded-full bg-accent px-5 text-[15px] font-semibold text-on-accent" onClick={onClose}>
            Done
          </button>
        </div>
        <form className="mt-4 flex shrink-0 gap-2" onSubmit={create}>
          <input
            value={name}
            maxLength={40}
            autoComplete="off"
            aria-label="Name a new mix"
            placeholder="Name a new mix"
            className="h-12 min-w-0 flex-1 rounded-full bg-surface px-4 text-[16px] placeholder:text-muted"
            onChange={(event) => setName(event.target.value)}
          />
          <button type="submit" className="flex h-12 shrink-0 items-center gap-1.5 rounded-full border border-accent px-4 text-[14px] font-semibold">
            <Icon size={17}>{glyph.plus}</Icon>
            New mix
          </button>
        </form>
        {failed && <p className="mt-3 text-[14px]" role="alert">That didn't save. Your phone may be out of space. Try again.</p>}
        <ul className="mt-2 min-h-[120px] flex-1 overflow-y-auto">
          {mixes.length === 0 && <li className="py-4 text-[15px] leading-[1.45] text-muted">No mixes yet. Name one above and this song goes in first.</li>}
          {mixes.map((mix) => {
            const on = mix.trackIds.includes(track.id)
            const full = !on && mix.trackIds.length >= mixLimit
            return (
              <li key={mix.id} style={{ borderBottom: "1px solid var(--line)" }}>
                <button type="button" aria-pressed={on} disabled={full} className="flex min-h-[62px] w-full items-center justify-between gap-3 text-left disabled:opacity-50" onClick={() => run(onToggle(mix.id))}>
                  <span className="min-w-0">
                    <span className="block truncate text-[16px] font-semibold">{mix.name}</span>
                    <span className="block text-[14px] text-muted">{mix.trackIds.length} song{mix.trackIds.length === 1 ? "" : "s"}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-[11px] text-[14px]">
                    {full ? "Full" : on ? "Added" : "Add"}
                    <span className="grid h-[34px] w-[34px] place-items-center rounded-full" style={on ? { background: "var(--accent)", color: "var(--on-accent)" } : { border: "1px solid var(--accent)" }}>
                      <Icon size={17}>{on ? glyph.tick : glyph.plus}</Icon>
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
