import { useState } from "react"
import { quoteFor } from "../library/quotes.ts"
import type { TrackRecord } from "../library/types.ts"

/** The song's own quote. It stays until the next song, or until someone asks for another. */
export function SongQuote({ track }: { track: TrackRecord }) {
  const [turn, setTurn] = useState(0)
  const [text, name] = quoteFor(track, turn)
  return (
    <figure className="quote" aria-live="polite">
      <blockquote key={turn} className="quote-in">“{text}”</blockquote>
      <div className="flex items-center justify-between gap-3">
        <figcaption key={turn} className="quote-in min-w-0">{name}</figcaption>
        <button type="button" className="glass flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-semibold" onClick={() => setTurn((value) => value + 1)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 11a8 8 0 1 0-2.3 6.2M20 5v6h-6" />
          </svg>
          Another quote
        </button>
      </div>
    </figure>
  )
}
