import { GlassBar, PlayRound, Wordmark, glyph } from "./Mark.tsx"

export function Home({ count, onPlay, onLibrary, onMix, resume }: { count: number; onPlay: () => void; onLibrary: () => void; onMix: () => void; resume: { title: string; open: () => void } | null }) {
  return (
    <main data-theme="night" className="home relative isolate flex h-dvh flex-col overflow-hidden bg-bg px-5 text-text lg:px-14" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 18px)", paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 22px)" }}>
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <img src="/stage/soul-01.webp" alt="" className="home-picture" />
        <div className="home-shade absolute inset-0" />
      </div>
      <Wordmark />
      <div className="mt-auto lg:my-auto lg:max-w-[560px]">
        <h1 className="text-[42px] font-semibold leading-[1.04] lg:text-[84px] lg:leading-none">The stage is yours</h1>
        <p className="mb-6 mt-3 max-w-[34ch] text-[17px] leading-[1.45] text-muted lg:text-[20px]">Press play and Uncle Melo picks from your {count.toLocaleString("en")} songs.</p>
        <PlayRound label="Play something" onClick={onPlay} disabled={count === 0} />
        <div className="mt-6 lg:max-w-[400px]">
          <GlassBar
            items={[
              { label: "Pick a genre", icon: glyph.grid, onClick: onLibrary },
              { label: "Make a mix", icon: glyph.mix, onClick: onMix, disabled: count === 0 },
            ]}
          />
        </div>
        {resume && (
          <button type="button" className="mt-3 block h-11 max-w-full truncate text-left text-[15px] text-muted underline underline-offset-4" onClick={resume.open}>
            Back to {resume.title}
          </button>
        )}
      </div>
    </main>
  )
}
