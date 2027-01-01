import { useState } from "react"
import { quoteFor } from "../library/quotes.ts"
import { openingPicture, readPictureTheme } from "../library/stage.ts"
import type { TrackRecord } from "../library/types.ts"
import { GlassBar, Icon, PlayRound, Wordmark, glyph } from "./Mark.tsx"

type HomeProps = {
  /** Uncle Melo's pick, never the song already on show. */
  onSuggest: (after: TrackRecord | null) => TrackRecord | null
  onPlay: (track: TrackRecord, picture: string) => void
  onLibrary: () => void
  onMix: () => void
  resume: { title: string; open: () => void } | null
}

/** The app opens on a song: its picture, its quote, and play. Every visit brings a different one. */
export function Home({ onSuggest, onPlay, onLibrary, onMix, resume }: HomeProps) {
  const [pick, setPick] = useState(() => onSuggest(null))
  const [theme] = useState(readPictureTheme)
  const picture = openingPicture(pick?.id ?? "", theme)
  const quote = pick ? quoteFor(pick) : null

  return (
    <main data-theme="night" className="opening">
      <div className="opening-picture" aria-hidden="true">
        <img
          key={picture}
          src={picture}
          alt=""
          onError={(event) => {
            if (!event.currentTarget.src.endsWith("/stage/soul-01.webp")) event.currentTarget.src = "/stage/soul-01.webp"
          }}
        />
      </div>
      <Wordmark />
      <div className="opening-words">
        {pick && quote && (
          <div key={pick.id} className="quote-in" aria-live="polite">
            <figure>
              <blockquote className={quote[0].length <= 48 ? "opening-short" : quote[0].length <= 84 ? "opening-medium" : "opening-long"}>“{quote[0]}”</blockquote>
              <figcaption>{quote[1]}</figcaption>
            </figure>
            <div className="opening-song">
              <p>Uncle Melo’s pick</p>
              <h1>{pick.title}</h1>
              <p>{pick.artist}</p>
            </div>
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <PlayRound label="Play it" onClick={() => pick && onPlay(pick, picture)} disabled={!pick} />
          <button type="button" className="glass flex h-12 items-center gap-2 rounded-full px-5 text-[15px] font-semibold disabled:opacity-50" onClick={() => setPick(onSuggest(pick))} disabled={!pick}>
            <Icon size={18}>{glyph.again}</Icon>
            Pick another
          </button>
        </div>
        <div className="mt-5">
          <GlassBar
            items={[
              { label: "All my songs", icon: glyph.grid, onClick: onLibrary },
              { label: "Make a mix", icon: glyph.mix, onClick: onMix, disabled: !pick },
            ]}
          />
        </div>
        {resume && (
          <button type="button" className="mt-2 block h-11 max-w-full truncate text-left text-[15px] text-muted underline underline-offset-4" onClick={resume.open}>
            Back to {resume.title}
          </button>
        )}
      </div>
    </main>
  )
}
