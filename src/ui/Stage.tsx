import { useEffect, useState } from "react"
import { genreLight, stageShots, type ThemeId } from "../library/stage.ts"

/** Full-size picture behind the player. A new song brings the next picture. */
export function Stage({ songId, theme }: { songId: string | null; theme: ThemeId }) {
  const [seen, setSeen] = useState({ id: songId, turn: 0 })
  if (songId !== seen.id) setSeen({ id: songId, turn: seen.id === null ? seen.turn : seen.turn + 1 })
  const shots = stageShots(theme)
  const shot = shots[seen.turn % shots.length]
  const upcoming = shots[(seen.turn + 1) % shots.length].src

  // Fetch the next picture early so it is ready when the song changes.
  useEffect(() => {
    new Image().src = upcoming
  }, [upcoming])

  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <img
        src={shot.src}
        alt=""
        onError={(event) => {
          // Offline and not seen before: fall back to the picture that ships with the app.
          if (!event.currentTarget.src.endsWith("/stage/soul-01.webp")) event.currentTarget.src = "/stage/soul-01.webp"
        }}
        className="stage-move h-full w-full object-cover object-top"
        style={{ transform: `scale(${shot.scale})`, transformOrigin: shot.origin }}
      />
      {shot.light && <div className="stage-light absolute inset-0" style={{ background: shot.light }} />}
      <div className="stage-shade absolute inset-0" />
    </div>
  )
}

/** The small lit microphone at the end of a genre row. */
export function StageBeam({ genre }: { genre: string }) {
  const light = genreLight(genre)
  return (
    <span className="pointer-events-none absolute inset-y-0 right-0 w-[260px] overflow-hidden" aria-hidden="true">
      <img src="/stage/soul-01.webp" alt="" className="absolute max-w-none" style={{ width: 380, left: -56, top: "calc(50% - 121px)" }} />
      {light && <span className="absolute inset-0" style={{ background: light, mixBlendMode: "color" }} />}
      <span className="stage-beam absolute inset-0" />
    </span>
  )
}
