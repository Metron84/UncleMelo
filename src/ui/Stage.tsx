import { useEffect, useState } from "react"
import { stageShots, type ThemeId } from "../library/stage.ts"

/** Full-size picture behind the player. A new song brings the next picture. */
export function Stage({ songId, theme, opening }: { songId: string | null; theme: ThemeId; opening?: { songId: string; src: string } | null }) {
  const [openedWith] = useState(theme)
  const [seen, setSeen] = useState({ id: songId, turn: 0 })
  if (songId !== seen.id) setSeen({ id: songId, turn: seen.id === null ? seen.turn : seen.turn + 1 })
  const shots = stageShots(theme)
  // A song started from the opening screen keeps the picture it was shown with.
  const shot = opening && opening.songId === songId && theme === openedWith ? { src: opening.src, scale: 1, origin: "50% 0%", light: null } : shots[seen.turn % shots.length]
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
