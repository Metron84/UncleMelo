import type { TrackRecord } from "../library/types.ts"
import { matchMix, type MixPayload } from "../share/mix.ts"
import { GlassBar, Icon, PlayRound, Wordmark, glyph } from "./Mark.tsx"

export function MixPage({ mix, tracks, loading, onPlay, onHome, onMake }: { mix: MixPayload | null; tracks: TrackRecord[]; loading: boolean; onPlay: (list: TrackRecord[], index: number) => void; onHome: () => void; onMake: () => void }) {
  const matched = mix ? matchMix(mix.s, tracks) : []
  const here = matched.filter((track): track is TrackRecord => track !== null)
  const hasMusic = tracks.length > 0
  return (
    <main data-theme="night" className="relative isolate min-h-dvh overflow-x-hidden bg-bg text-text">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[600px] overflow-hidden" aria-hidden="true">
        <img src="/stage/soul-01.webp" alt="" className="mix-picture" />
        <div className="mix-shade absolute inset-0" />
      </div>
      <div className="mx-auto flex min-h-dvh max-w-[640px] flex-col px-5" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 18px)", paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 22px)" }}>
        <Wordmark />
        {mix ? (
          <>
            <p className="mt-[300px] text-[16px] font-semibold">{mix.by ? `${mix.by} made you a mix` : "Someone made you a mix"}</p>
            <h1 className="mb-5 mt-1 break-words text-[42px] font-semibold leading-[1.04]">{mix.t}</h1>
            {here.length > 0 && <PlayRound label="Play the mix" onClick={() => onPlay(here, 0)} />}
            {!loading && here.length < mix.s.length && (
              <p className="mt-4 text-[15px] leading-[1.45] text-muted" role="status">
                {here.length === 0 ? (hasMusic ? "None of these songs are on this device yet." : "Uncle Melo plays songs saved on your own device. Add your music to hear this mix.") : `${here.length} of ${mix.s.length} songs are on this device.`}
              </p>
            )}
            <ol className="mt-4">
              {mix.s.map(([artist, title], index) => {
                const track = matched[index]
                const text = (
                  <>
                    <span className="w-6 shrink-0 text-[16px] font-semibold text-accent">{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold">{title}</span>
                      <span className="block truncate text-[14px] text-muted">{artist}</span>
                    </span>
                  </>
                )
                return (
                  <li key={`${artist}-${title}-${index}`} style={{ borderBottom: "1px solid var(--line)" }}>
                    {track ? (
                      <button type="button" className="flex min-h-[70px] w-full items-center gap-3 text-left" onClick={() => onPlay(here, here.indexOf(track))}>
                        {text}
                        <span className="flex shrink-0 items-center gap-[11px] text-[14px]">
                          Play
                          <span className="grid h-[34px] w-[34px] place-items-center rounded-full" style={{ border: "1px solid rgba(242,237,228,.5)" }}>
                            <Icon size={14}>{glyph.play}</Icon>
                          </span>
                        </span>
                      </button>
                    ) : (
                      <div className="flex min-h-[70px] items-center gap-3">
                        {text}
                        {!loading && <span className="shrink-0 text-[13px] text-muted">Not on this device</span>}
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          </>
        ) : (
          <>
            <h1 className="mt-[320px] text-[34px] font-semibold leading-[1.06]">This mix link is incomplete</h1>
            <p className="mt-3 text-[16px] text-muted">Ask your friend to copy the whole link and send it again.</p>
          </>
        )}
        <div className="mt-auto pt-8">
          <GlassBar items={hasMusic ? [{ label: "Home", icon: glyph.home, onClick: onHome }, { label: "Make your own", icon: glyph.mix, onClick: onMake }] : [{ label: "Add my music", icon: glyph.plus, onClick: onHome }]} />
        </div>
      </div>
    </main>
  )
}
