import { useEffect, useState } from "react"
import { NoteMark } from "./Mark.tsx"

const sleeves = [
  { src: "football-blue-04", at: "50% 42%" },
  { src: "new-york-04", at: "50% 6%" },
  { src: "los-angeles-02", at: "50% 62%" },
  { src: "football-red-04", at: "50% 22%" },
  { src: "time-travel-05", at: "50% 40%" },
  { src: "crime-family-03", at: "50% 45%" },
  { src: "los-angeles-03", at: "50% 46%" },
  { src: "epic-quest-02", at: "50% 38%" },
] as const

const shown = 5

/** A crate of record sleeves made from the app's own pictures. The front one tips forward to show the next. */
export function Crate({ still = false }: { still?: boolean }) {
  const [turn, setTurn] = useState(0)

  useEffect(() => {
    if (still || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setTurn((value) => value + 1)
    }, 3600)
    return () => window.clearInterval(timer)
  }, [still])

  return (
    <div className="crate" aria-hidden="true">
      <div className="crate-record">
        <span><NoteMark size={20} /></span>
      </div>
      {sleeves.map((sleeve, index) => {
        const depth = (index - (turn % sleeves.length) + sleeves.length) % sleeves.length
        const gone = depth === sleeves.length - 1 && turn > 0
        const place = Math.min(depth, shown)
        return (
          <div
            key={sleeve.src}
            className={`crate-sleeve ${gone ? "crate-gone" : ""}`}
            style={{
              zIndex: gone ? 20 : 10 - place,
              opacity: gone || depth >= shown ? 0 : 1,
              transform: gone ? undefined : `translateY(${place * -7.5}%) scale(${1 - place * 0.055})`,
            }}
          >
            <img
              src={`/stage/${sleeve.src}.webp`}
              alt=""
              style={{ objectPosition: sleeve.at }}
              onError={(event) => {
                if (!event.currentTarget.src.endsWith("/stage/soul-01.webp")) event.currentTarget.src = "/stage/soul-01.webp"
              }}
            />
            <i style={{ opacity: gone ? 0 : place * 0.13 }} />
          </div>
        )
      })}
    </div>
  )
}
