import { useEffect, useState } from "react"
import { quoteFor, quoteSeconds } from "../library/quotes.ts"
import type { TrackRecord } from "../library/types.ts"

/** Quotes roll up one after another while the song plays, like film credits. They wait when it is paused. */
export function RollingQuote({ track, playing }: { track: TrackRecord; playing: boolean }) {
  const [turn, setTurn] = useState(0)
  const quote = quoteFor(track, turn)
  const last = turn > 0 ? quoteFor(track, turn - 1) : null

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => setTurn((value) => value + 1), quoteSeconds(quote) * 1000)
    return () => window.clearTimeout(timer)
  }, [playing, quote])

  return (
    <>
      {last && (
        <figure key={turn - 1} className="quote quote-out" aria-hidden="true">
          <blockquote>“{last[0]}”</blockquote>
          <figcaption>{last[1]}</figcaption>
        </figure>
      )}
      <figure key={turn} className="quote quote-in">
        <blockquote>“{quote[0]}”</blockquote>
        <figcaption>{quote[1]}</figcaption>
      </figure>
    </>
  )
}
