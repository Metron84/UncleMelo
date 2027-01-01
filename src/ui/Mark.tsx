import type { ReactNode } from "react"

export function NoteMark({ size }: { size: number }) {
  return (
    <svg width={size * 0.85} height={size} viewBox="215 160 600 690" aria-hidden="true">
      <path
        fill="var(--accent)"
        d="M392,236L800,170V640C800,712 744,762 672,762C608,762 566,728 566,678C566,622 622,584 690,584C704,584 716,586 728,589V360L464,403V712C464,784 408,834 336,834C272,834 230,800 230,750C230,694 286,656 354,656C368,656 380,658 392,661Z"
      />
    </svg>
  )
}

export function Wordmark() {
  return (
    <p className="flex items-center gap-2 text-[15px] font-semibold tracking-[.14em]">
      <NoteMark size={26} />
      UNCLEMELO
    </p>
  )
}

export function Icon({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      {children}
    </svg>
  )
}

export const glyph = {
  play: <path d="M8 5.2v13.6L19 12z" fill="currentColor" />,
  grid: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />,
  mix: <path d="M4 6h11M4 12h7M4 18h7M17 11v8M13 15h8" />,
  share: <path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v7.5h14V12" />,
  home: <path d="M4 11l8-7 8 7M6.5 9.5V20h11V9.5" />,
  folder: <path d="M3.5 18.5v-13h6l2 2.5h9v10.5z" />,
  phone: <path d="M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3zM12 7.5v6M9 10.5h6" />,
  laptop: <path d="M5 5.5h14v10H5zM2.5 19h19" />,
  again: <path d="M20 11a8 8 0 1 0-2.3 6.2M20 5v6h-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  tick: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  addToMix: <path d="M4 6h12M4 11h8M4 16h6M17 11.500v9M12.500 16h9" />,
  save: <path d="M6 4h12v16.500l-6-4.500-6 4.500z" />,
  mixes: <path d="M7 4h10M5 7.500h14M3.500 11h17v9h-17z" />,
  search: <path d="M17 10.500a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0zM15.300 15.300 20.500 20.500" />,
}

export function PlayRound({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="group flex items-center gap-4 text-left text-[19px] font-semibold disabled:opacity-50" onClick={onClick} disabled={disabled}>
      <span className="play-round grid h-[68px] w-[68px] shrink-0 place-items-center rounded-full">
        <Icon size={29}>{glyph.play}</Icon>
      </span>
      {label}
    </button>
  )
}

export function GlassBar({ items }: { items: { label: string; icon: ReactNode; onClick: () => void; disabled?: boolean }[] }) {
  return (
    <div className="glass flex rounded-full">
      {items.map((item, index) => (
        <button
          key={item.label}
          type="button"
          className={`flex min-h-[52px] min-w-0 flex-1 items-center justify-center gap-2 px-3 text-[15px] font-semibold disabled:opacity-50 ${index > 0 ? "border-l border-[rgba(242,237,228,.2)]" : ""}`}
          style={index > 0 ? { borderLeft: "1px solid rgba(242,237,228,.2)" } : undefined}
          onClick={item.onClick}
          disabled={item.disabled}
        >
          <Icon>{item.icon}</Icon>
          {item.label}
        </button>
      ))}
    </div>
  )
}
