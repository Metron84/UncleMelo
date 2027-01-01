import { useEffect, useEffectEvent, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent, type RefObject } from "react"
import type { ThemeName } from "../app/theme.ts"
import type { PlayHistory } from "../brain/pick.ts"
import {
  artistInitial,
  artistLetter,
  browseModes,
  buildGroups,
  decadesNewest,
  displayArtist,
  genres,
  genresPresent,
  homeTracks,
  mainGenre,
  searchTracks,
  type BrowseMode,
  type HomeList,
  type LibraryGroup,
} from "../library/browse.ts"
import type { ScanProgress } from "../library/builder.ts"
import { genreScene, nameColour } from "../library/genre-art.ts"
import type { TrackRecord } from "../library/types.ts"
import { ReadingProgress } from "./ReadingProgress.tsx"
import { Icon, glyph } from "./Mark.tsx"
import { saveSongList } from "../library/song-list.ts"
import { SettingsMenu, type HiddenTrack } from "./SettingsMenu.tsx"
import { SongTile } from "./SongTile.tsx"
import { navButton, phoneHeaderRows, phoneHeaderTop, phoneMiniPlayer, phoneRowHeight, phoneTileGap, phoneTileMinHeight, phoneTilePaddingX } from "./phone-layout.ts"

const homePills: readonly HomeList[] = ["Recently played", "Most played", "Rediscover"]
const alphabet = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "#"]

type GroupPage = {
  title: string
  tracks: TrackRecord[]
  filterKind: "decade" | "genre" | null
  mixId?: string
}

export type MixGroup = { id: string; name: string; tracks: TrackRecord[] }

type MenuState = { track: TrackRecord; x: number; y: number }

export type LibraryPanelProps = {
  layout: "sheet" | "pane" | "phone"
  tracks: TrackRecord[]
  history: PlayHistory[]
  art: Record<string, string>
  currentId: string | null
  playing: boolean
  busy: boolean
  message: string | null
  focusToken: number
  onPlay: (list: TrackRecord[], index: number) => void
  onPlayNext: (track: TrackRecord) => void
  onAddToQueue: (track: TrackRecord) => void
  onShuffleGroup: (list: TrackRecord[]) => void
  onShare: (title: string, tracks: TrackRecord[]) => void
  onRescan: () => void
  onCancelScan: () => void
  onLetUncleChoose: () => void
  onClose: () => void
  progress: ScanProgress | null
  sessionOnly: boolean
  theme?: ThemeName
  onToggleTheme?: () => void
  onImport?: (list: FileList) => void
  skipped?: string[]
  lovedIds?: ReadonlySet<string>
  onNotForMe?: (track: TrackRecord) => void
  crossfade?: number
  onCrossfade?: (seconds: number) => void
  hiddenTracks?: HiddenTrack[]
  onRestoreHidden?: (id: string) => void
  onHome: () => void
  onMakeMix: () => void
  mixes: MixGroup[]
  onEditMix: (id: string) => void
  onAddToMix: (track: TrackRecord) => void
  onNeedArt: (tracks: TrackRecord[]) => void
  /** The phone's small player, which sits just above the bottom bar. */
  children?: ReactNode
}

export function LibraryPanel(props: LibraryPanelProps) {
  const [mode, setMode] = useState<BrowseMode>("Genre")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState<GroupPage | null>(null)
  const [filter, setFilter] = useState<string | null>(null)
  const [decade, setDecade] = useState<string | null>(null)
  const [decadeGenre, setDecadeGenre] = useState<string | null>(null)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [seenFocus, setSeenFocus] = useState(props.focusToken)
  const searchRef = useRef<HTMLInputElement>(null)
  const searching = query.trim().length > 0
  const compact = props.layout === "phone"
  if (compact && props.focusToken !== seenFocus) {
    setSeenFocus(props.focusToken)
    if (props.focusToken !== 0) setSearchOpen(true)
  }

  useEffect(() => {
    if (props.focusToken === 0 || compact) return
    searchRef.current?.focus()
  }, [props.focusToken, compact])

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus()
  }, [searchOpen])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return
      if (menu) {
        setMenu(null)
        return
      }
      if (query || searchOpen) {
        setQuery("")
        setSearchOpen(false)
        return
      }
      if (props.layout === "sheet") props.onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [menu, query, searchOpen, props])

  function chooseMode(next: BrowseMode) {
    setMode(next)
    setPage(null)
    setFilter(null)
    setDecade(null)
    setDecadeGenre(null)
  }

  function openGroup(next: GroupPage) {
    setPage(next)
    setFilter(null)
  }

  const tone = props.layout === "sheet" ? "bg-surface" : "bg-bg"
  const openMix = page?.mixId ? props.mixes.find((mix) => mix.id === page.mixId) : undefined
  const filteredGroup = page ? applyFilter(openMix?.tracks ?? page.tracks, page.filterKind, filter) : []
  const editMix = openMix ? () => props.onEditMix(openMix.id) : undefined
  const decadeTracks = decade ? props.tracks.filter((track) => track.decade === decade) : []
  const decadeShown = decadeGenre ? decadeTracks.filter((track) => track.genre === decadeGenre) : decadeTracks

  function closeSearch() {
    setQuery("")
    setSearchOpen(false)
  }

  return (
    <div className={`flex min-h-0 w-full flex-col text-text ${props.layout === "pane" ? "h-full" : "min-h-0 flex-1"} ${tone}`}>
      {compact ? (
        <PhoneHeader
          count={props.tracks.length}
          searchOpen={searchOpen}
          query={query}
          searchRef={searchRef}
          onQuery={setQuery}
          onCloseSearch={closeSearch}
          showLists={!page && !searching}
          onLetUncleChoose={props.onLetUncleChoose}
          onOpenList={(pill) => openGroup({ title: pill, tracks: homeTracks(pill, props.tracks, props.history, Date.now()), filterKind: null })}
          mode={mode}
          onMode={chooseMode}
          onMakeMix={props.onMakeMix}
        />
      ) : (
      <div className={`sticky top-0 z-10 ${tone}`}>
        <div className="flex items-start justify-between gap-4 px-6 pt-2">
          <div className="min-w-0">
            <h2 id="library-title" className="text-title font-medium">
              Library
            </h2>
            <p className="text-meta text-muted">{songs(props.tracks.length)} · offline</p>
            {props.sessionOnly && (
              <p className="text-meta text-muted">On this browser, you'll need to choose your files again next time.</p>
            )}
          </div>
          <button type="button" className="mt-1 h-11 shrink-0 px-1 text-meta text-muted disabled:opacity-60" onClick={props.onRescan} disabled={props.busy}>
            {props.busy ? "Reading" : "Rescan"}
          </button>
        </div>
        {props.progress && (
          <div className="px-6">
            <ReadingProgress done={props.progress.done} total={props.progress.total} label={props.progress.label} onCancel={props.onCancelScan} />
          </div>
        )}
        <div className="mx-6 mt-2 flex flex-wrap gap-2">
          <button type="button" className="h-11 rounded-full bg-accent px-5 text-body font-semibold text-on-accent" onClick={props.onLetUncleChoose}>
            Let Uncle choose
          </button>
          <button type="button" className="h-11 rounded-full border border-line px-5 text-body font-semibold" onClick={props.onMakeMix}>
            Make a mix
          </button>
          <button type="button" className="h-11 rounded-full border border-line px-5 text-body font-semibold" onClick={props.onHome}>
            Home
          </button>
        </div>
        {props.message && <p className="whitespace-pre-line px-6 text-meta text-muted">{props.message}</p>}
        <div className="px-6 pt-2">
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search songs or artists"
            aria-label="Search songs or artists"
            autoComplete="off"
            className="h-12 w-full rounded-full border border-line bg-surface px-5 text-body text-text placeholder:text-muted"
          />
        </div>
        {!searching && (
          <div className="flex gap-2 overflow-x-auto px-6 pt-3">
            {homePills.map((pill) => (
              <button
                key={pill}
                type="button"
                className="h-11 shrink-0 rounded-full border border-line px-4 text-body"
                onClick={() => openGroup({ title: pill, tracks: homeTracks(pill, props.tracks, props.history, Date.now()), filterKind: null })}
              >
                {pill}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-4 gap-1 px-6 pb-3 pt-3" role="tablist" aria-label="Browse by">
          {browseModes.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={item === mode}
              className={`h-11 rounded-full text-meta ${item === mode ? (props.layout === "pane" ? "bg-surface text-text" : "bg-bg text-text") : "text-muted"}`}
              onClick={() => chooseMode(item)}
            >
              {item}
            </button>
          ))}
        </div>
        {!searching && page && (
          <GroupBar
            title={page.title}
            count={filteredGroup.length}
            onBack={() => {
              setPage(null)
              setFilter(null)
            }}
            onPlay={() => props.onPlay(filteredGroup, 0)}
            onShuffle={() => props.onShuffleGroup(filteredGroup)}
            onShare={() => props.onShare(page.title, filteredGroup)}
            onEdit={editMix}
          />
        )}
        {!searching && page?.filterKind === "decade" && (
          <ChipRow layout={props.layout} label="Decades">
            {decadesNewest(page.tracks).map((name) => (
              <Chip key={name} selected={filter === name} onClick={() => setFilter(filter === name ? null : name)}>
                {name}
              </Chip>
            ))}
            {filter && <ClearChip onClick={() => setFilter(null)} />}
          </ChipRow>
        )}
        {!searching && page?.filterKind === "genre" && (
          <ChipRow layout={props.layout} label="Genres">
            {genresPresent(page.tracks).map((name) => (
              <Chip key={name} selected={filter === name} onClick={() => setFilter(filter === name ? null : name)}>
                {name}
              </Chip>
            ))}
            {filter && <ClearChip onClick={() => setFilter(null)} />}
          </ChipRow>
        )}
        {!searching && !page && mode === "Decade" && (
          <>
            <ChipRow layout={props.layout} label="Decades">
              {decadesNewest(props.tracks).map((name) => (
                <Chip
                  key={name}
                  selected={decade === name}
                  onClick={() => {
                    setDecade(decade === name ? null : name)
                    setDecadeGenre(null)
                  }}
                >
                  {name}
                </Chip>
              ))}
            </ChipRow>
            {decade && (
              <>
                <GroupBar
                  title={decadeGenre ? `${decade} · ${decadeGenre}` : decade}
                  count={decadeShown.length}
                  onBack={() => {
                    setDecade(null)
                    setDecadeGenre(null)
                  }}
                  onPlay={() => props.onPlay(decadeShown, 0)}
                  onShuffle={() => props.onShuffleGroup(decadeShown)}
                  onShare={() => props.onShare(decadeGenre ? `${decade} · ${decadeGenre}` : decade, decadeShown)}
                />
                <ChipRow layout={props.layout} label="Genres">
                  {genresPresent(decadeTracks).map((name) => (
                    <Chip key={name} selected={decadeGenre === name} onClick={() => setDecadeGenre(decadeGenre === name ? null : name)}>
                      {name}
                    </Chip>
                  ))}
                  {decadeGenre && <ClearChip onClick={() => setDecadeGenre(null)} />}
                </ChipRow>
              </>
            )}
          </>
        )}
      </div>
      )}
      {compact && props.progress && (
        <div className="px-6">
          <ReadingProgress done={props.progress.done} total={props.progress.total} label={props.progress.label} onCancel={props.onCancelScan} />
        </div>
      )}
      {compact && !searching && page && (
        <GroupBar
          title={page.title}
          count={filteredGroup.length}
          onBack={() => {
            setPage(null)
            setFilter(null)
          }}
          onPlay={() => props.onPlay(filteredGroup, 0)}
          onShuffle={() => props.onShuffleGroup(filteredGroup)}
          onShare={() => props.onShare(page.title, filteredGroup)}
            onEdit={editMix}
        />
      )}
      {compact && !searching && page?.filterKind === "decade" && (
        <ChipRow layout="sheet" label="Decades">
          {decadesNewest(page.tracks).map((name) => (
            <Chip key={name} selected={filter === name} onClick={() => setFilter(filter === name ? null : name)}>
              {name}
            </Chip>
          ))}
          {filter && <ClearChip onClick={() => setFilter(null)} />}
        </ChipRow>
      )}
      {compact && !searching && page?.filterKind === "genre" && (
        <ChipRow layout="sheet" label="Genres">
          {genresPresent(page.tracks).map((name) => (
            <Chip key={name} selected={filter === name} onClick={() => setFilter(filter === name ? null : name)}>
              {name}
            </Chip>
          ))}
          {filter && <ClearChip onClick={() => setFilter(null)} />}
        </ChipRow>
      )}
      {compact && !searching && !page && mode === "Decade" && (
        <>
          <ChipRow layout="sheet" label="Decades">
            {decadesNewest(props.tracks).map((name) => (
              <Chip
                key={name}
                selected={decade === name}
                onClick={() => {
                  setDecade(decade === name ? null : name)
                  setDecadeGenre(null)
                }}
              >
                {name}
              </Chip>
            ))}
          </ChipRow>
          {decade && (
            <>
              <GroupBar
                title={decadeGenre ? `${decade} · ${decadeGenre}` : decade}
                count={decadeShown.length}
                onBack={() => {
                  setDecade(null)
                  setDecadeGenre(null)
                }}
                onPlay={() => props.onPlay(decadeShown, 0)}
                onShuffle={() => props.onShuffleGroup(decadeShown)}
                onShare={() => props.onShare(decadeGenre ? `${decade} · ${decadeGenre}` : decade, decadeShown)}
              />
              <ChipRow layout="sheet" label="Genres">
                {genresPresent(decadeTracks).map((name) => (
                  <Chip key={name} selected={decadeGenre === name} onClick={() => setDecadeGenre(decadeGenre === name ? null : name)}>
                    {name}
                  </Chip>
                ))}
                {decadeGenre && <ClearChip onClick={() => setDecadeGenre(null)} />}
              </ChipRow>
            </>
          )}
        </>
      )}
      <div className={compact ? "min-h-0 flex-1 overflow-hidden" : "min-h-0 flex-1"}>
        {searching ? (
          <TrackList
            tracks={searchTracks(props.tracks, query)}
            art={props.art}
            currentId={props.currentId}
            playing={props.playing}
            empty="No songs match."
            onPlay={props.onPlay}
            onMenu={setMenu}
            onNeedArt={props.onNeedArt}
          />
        ) : page ? (
          <TrackList tracks={filteredGroup} art={props.art} currentId={props.currentId} playing={props.playing} empty="No songs in this group." onPlay={props.onPlay} onMenu={setMenu} onNeedArt={props.onNeedArt} />
        ) : mode === "Genre" ? (
          <GenreGrid
            groups={buildGroups(props.tracks, "Genre")}
            onPlay={(group) => props.onPlay(group.tracks, 0)}
            onOpen={(group) => openGroup({ title: group.name, tracks: group.tracks, filterKind: "decade" })}
          />
        ) : mode === "Decade" ? (
          decade ? (
            <TrackList tracks={decadeShown} art={props.art} currentId={props.currentId} playing={props.playing} empty="No songs in this decade." onPlay={props.onPlay} onMenu={setMenu} onNeedArt={props.onNeedArt} />
          ) : (
            <p className="px-6 pt-2 text-body text-muted">Choose a decade.</p>
          )
        ) : mode === "Artist" ? (
          <ArtistList
            groups={buildGroups(props.tracks, "Artist")}
            tone={tone}
            onOpen={(group) => openGroup({ title: group.name, tracks: group.tracks, filterKind: null })}
          />
        ) : (
          <CollectionList
            phone={compact}
            groups={buildGroups(props.tracks, "Collections", props.lovedIds)}
            mixes={props.mixes}
            onOpenMix={(mix) => openGroup({ title: mix.name, tracks: mix.tracks, filterKind: null, mixId: mix.id })}
            onMakeMix={props.onMakeMix}
            onOpen={(group) => openGroup({ title: group.name, tracks: group.tracks, filterKind: null })}
          />
        )}
      </div>
      {props.children}
      {compact && (
        <PhoneNav
          panel={props}
          onSearch={() => {
            setSearchOpen(true)
            searchRef.current?.focus()
          }}
          onMixes={() => {
            closeSearch()
            chooseMode("Collections")
          }}
        />
      )}
      {menu && (
        <TrackMenu
          menu={menu}
          onClose={() => setMenu(null)}
          onPlayNext={() => {
            props.onPlayNext(menu.track)
            setMenu(null)
          }}
          onAdd={() => {
            props.onAddToQueue(menu.track)
            setMenu(null)
          }}
          onAddToMix={() => {
            props.onAddToMix(menu.track)
            setMenu(null)
          }}
          onNotForMe={
            props.onNotForMe
              ? () => {
                  props.onNotForMe?.(menu.track)
                  setMenu(null)
                }
              : undefined
          }
          onArtist={() => {
            const name = displayArtist(menu.track)
            const group = buildGroups(props.tracks, "Artist").find((item) => item.name === name)
            setMode("Artist")
            setQuery("")
            openGroup({ title: name, tracks: group?.tracks ?? props.tracks.filter((track) => displayArtist(track) === name), filterKind: null })
            setMenu(null)
          }}
        />
      )}
    </div>
  )
}

export function PhoneMiniPlayer({
  track,
  coverUrl,
  playing,
  elapsed,
  duration,
  onToggle,
  onOpen,
  onPrevious,
  loved,
  onLove,
}: {
  track: TrackRecord | null
  coverUrl: string | null
  playing: boolean
  elapsed: number
  duration: number
  onToggle: () => void
  onOpen: () => void
  onPrevious: () => void
  loved: boolean
  onLove: () => void
}) {
  const progress = duration === 0 ? 0 : Math.min(100, (elapsed / duration) * 100)
  return (
    <div className="relative shrink-0 bg-bg" style={{ backgroundColor: "var(--bg)" }}>
      <div className="absolute inset-x-0 top-0 h-[2px] bg-line" aria-hidden="true">
        <div className="h-full bg-text" style={{ width: `${progress}%` }} />
      </div>
      <div className="flex items-center gap-3 px-4" style={{ height: phoneMiniPlayer }}>
        <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={onOpen}>
          <SongTile title={track?.title ?? ""} genre={track?.genre ?? ""} cover={coverUrl} className="h-11 w-11 rounded-[10px]" />
          <span className="min-w-0">
            <span className="block truncate text-[15px]">{track?.title ?? "Nothing playing"}</span>
            <span className="block truncate text-[12px] text-muted">{track?.artist ?? "Choose a song"}</span>
          </span>
        </button>
        <button
          type="button"
          className={`grid h-11 w-11 shrink-0 place-items-center ${loved ? "text-accent" : "text-muted"}`}
          aria-label={loved ? "Loved" : "Love"}
          aria-pressed={loved}
          onClick={onLove}
          disabled={!track}
        >
          <HeartMark filled={loved} />
        </button>
        <button type="button" className="grid h-11 w-11 shrink-0 place-items-center" aria-label="Previous track" onClick={onPrevious} disabled={!track}>
          <PreviousMark />
        </button>
        <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent" aria-label={playing ? "Pause" : "Play"} onClick={onToggle} disabled={!track}>
          {playing ? <PauseMark /> : <PlayMark />}
        </button>
      </div>
    </div>
  )
}

function PhoneHeader({
  count,
  searchOpen,
  query,
  searchRef,
  onQuery,
  onCloseSearch,
  showLists,
  onLetUncleChoose,
  onOpenList,
  mode,
  onMode,
  onMakeMix,
}: {
  count: number
  searchOpen: boolean
  query: string
  searchRef: RefObject<HTMLInputElement | null>
  onQuery: (value: string) => void
  onCloseSearch: () => void
  showLists: boolean
  onLetUncleChoose: () => void
  onOpenList: (pill: HomeList) => void
  mode: BrowseMode
  onMode: (mode: BrowseMode) => void
  onMakeMix: () => void
}) {
  return (
    <header className="shrink-0 bg-bg" style={{ paddingTop: `calc(env(safe-area-inset-top, 0px) + ${phoneHeaderTop}px)`, backgroundColor: "var(--bg)" }}>
      {searchOpen ? (
        <div className="flex items-center gap-2 px-4" style={{ height: phoneHeaderRows[0] }}>
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Search songs or artists"
            aria-label="Search songs or artists"
            autoComplete="off"
            className="h-11 min-w-0 flex-1 rounded-full bg-surface px-4 text-[16px] text-text placeholder:text-muted"
          />
          <button type="button" className="h-11 shrink-0 px-2 text-[15px] font-semibold" onClick={onCloseSearch}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex items-baseline gap-2 px-5" style={{ height: phoneHeaderRows[0] }}>
          <h2 id="library-title" className="text-[28px] font-semibold leading-[44px]">Library</h2>
          <p className="min-w-0 truncate text-[14px] text-muted">{songs(count)}</p>
        </div>
      )}
      {showLists && (
        <div className="unclemelo-scroll flex items-center gap-2 overflow-x-auto px-4" style={{ height: phoneHeaderRows[1] }}>
          <button type="button" className="h-10 shrink-0 rounded-full bg-accent px-4 text-[14px] font-semibold text-on-accent" onClick={onLetUncleChoose}>
            Let Uncle choose
          </button>
          <button type="button" className="h-10 shrink-0 rounded-full border border-line px-4 text-[14px]" onClick={onMakeMix}>
            Make a mix
          </button>
          {homePills.map((pill) => (
            <button key={pill} type="button" className="h-10 shrink-0 rounded-full border border-line px-4 text-[14px]" onClick={() => onOpenList(pill)}>
              {pill}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-4 items-center px-2" style={{ height: phoneHeaderRows[2] }} role="tablist" aria-label="Browse by">
        {browseModes.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={item === mode}
            className={`h-10 rounded-full text-[13px] ${item === mode ? "bg-surface font-semibold text-text" : "text-muted"}`}
            onClick={() => onMode(item)}
          >
            {item}
          </button>
        ))}
      </div>
    </header>
  )
}

/** Everything that used to sit at the top of the screen, down where a thumb can reach it. */
function PhoneNav({ panel, onSearch, onMixes }: { panel: LibraryPanelProps; onSearch: () => void; onMixes: () => void }) {
  const night = (panel.theme ?? "night") === "night"
  return (
    <nav className="flex shrink-0 border-t border-line bg-bg px-1" style={{ borderTop: "1px solid var(--line)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }} aria-label="Main">
      <button type="button" className={navButton} onClick={panel.onHome}>
        <Icon size={22}>{glyph.home}</Icon>
        Home
      </button>
      <button type="button" className={navButton} onClick={onSearch}>
        <Icon size={22}>{glyph.search}</Icon>
        Search
      </button>
      <button type="button" className={navButton} onClick={onMixes}>
        <Icon size={22}>{glyph.mixes}</Icon>
        My mixes
      </button>
      <SettingsMenu
        onSaveList={() => void saveSongList(panel.tracks)}
        bar
        busy={panel.busy}
        onRescan={panel.onRescan}
        onImport={panel.onImport}
        skipped={panel.skipped ?? []}
        sessionOnly={panel.sessionOnly}
        crossfade={panel.crossfade}
        onCrossfade={panel.onCrossfade}
        hiddenTracks={panel.hiddenTracks}
        onRestoreHidden={panel.onRestoreHidden}
      />
      <button type="button" className={navButton} aria-label={night ? "Use daylight theme" : "Use late night theme"} onClick={panel.onToggleTheme}>
        {night ? <SunMark /> : <MoonMark />}
        {night ? "Light" : "Dark"}
      </button>
    </nav>
  )
}

function GroupBar({
  title,
  count,
  onBack,
  onPlay,
  onShuffle,
  onShare,
  onEdit,
}: {
  title: string
  count: number
  onBack: () => void
  onPlay: () => void
  onShuffle: () => void
  onShare: () => void
  onEdit?: () => void
}) {
  return (
    <div className="px-5 pb-2">
      <div className="flex items-center gap-2">
        <button type="button" className="-ml-2 flex h-11 shrink-0 items-center pr-1 text-[14px] font-semibold" onClick={onBack}>
          <Chevron />
          Back
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-body font-semibold">{title}</p>
          <p className="text-meta text-muted">{songs(count)}</p>
        </div>
        {onEdit && (
          <button type="button" className="h-11 shrink-0 px-1 text-[14px] font-semibold" onClick={onEdit}>
            Edit
          </button>
        )}
        <button type="button" className="flex h-11 shrink-0 items-center gap-1 text-[14px] font-semibold disabled:opacity-50" onClick={onShare} disabled={count === 0}>
          <ShareIcon />
          Share
        </button>
      </div>
      <div className="mt-2 flex gap-2">
        <button type="button" className="h-12 flex-1 rounded-full bg-accent text-body font-medium text-on-accent" onClick={onPlay}>
          Play
        </button>
        <button type="button" className="h-12 flex-1 rounded-full border border-line text-body" onClick={onShuffle}>
          Shuffle with Uncle
        </button>
      </div>
    </div>
  )
}

function ChipRow({ layout, label, children }: { layout: "sheet" | "pane" | "phone"; label: string; children: ReactNode }) {
  return (
    <div className={`gap-2 px-6 pb-3 ${layout === "pane" ? "flex flex-wrap" : "flex overflow-x-auto"}`} aria-label={label}>
      {children}
    </div>
  )
}

function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`h-11 shrink-0 rounded-full px-4 text-body ${selected ? "bg-accent text-on-accent" : "border border-line"}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function ClearChip({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line text-body" aria-label="Clear filter" onClick={onClick}>
      ×
    </button>
  )
}

function GenreGrid({ groups, onOpen, onPlay }: { groups: LibraryGroup[]; onOpen: (group: LibraryGroup) => void; onPlay: (group: LibraryGroup) => void }) {
  const ordered = genres.map((genre) => {
    const found = groups.find((group) => group.name === genre.name)
    return found ?? { name: genre.name, count: 0, tracks: [] }
  })
  const extra = groups.filter((group) => !genres.some((genre) => genre.name === group.name))
  return (
    <ul className="h-full overflow-y-auto pb-3">
      {[...ordered, ...extra].map((group) => (
          <li key={group.name} className="flex items-stretch" style={{ height: phoneRowHeight, opacity: group.count === 0 ? 0.45 : 1 }}>
            <button type="button" className="flex min-w-0 flex-1 items-center gap-4 pl-5 text-left" onClick={() => onOpen(group)} disabled={group.count === 0}>
              <img src={genreScene(group.name)} alt="" className="h-[66px] w-[66px] shrink-0 rounded-[10px] bg-surface object-cover" />
              <span className="min-w-0">
                <span className="block truncate text-[17px] font-semibold leading-[1.25]">{group.name}</span>
                <span className="block text-[13px] leading-[1.3] text-muted">{group.count === 0 ? "No songs yet" : `See ${songs(group.count)}`}</span>
              </span>
            </button>
            <button type="button" className="grid w-[72px] shrink-0 place-items-center" aria-label={`Play ${group.name}`} onClick={() => onPlay(group)} disabled={group.count === 0}>
              <span className="grid h-10 w-10 place-items-center rounded-full" style={{ border: "1.5px solid var(--accent)" }}>
                <Icon size={16}>{glyph.play}</Icon>
              </span>
            </button>
          </li>
      ))}
    </ul>
  )
}

function CollectionList({
  phone,
  groups,
  mixes,
  onOpen,
  onOpenMix,
  onMakeMix,
}: {
  phone: boolean
  groups: LibraryGroup[]
  mixes: MixGroup[]
  onOpen: (group: LibraryGroup) => void
  onOpenMix: (mix: MixGroup) => void
  onMakeMix: () => void
}) {
  return (
    <div className="h-full overflow-y-auto pb-4" style={{ paddingLeft: phone ? phoneTilePaddingX : 24, paddingRight: phone ? phoneTilePaddingX : 24 }}>
      <h3 className="pb-2 pt-1 text-[17px] font-semibold">My mixes</h3>
      {mixes.length === 0 ? (
        <button type="button" className="flex min-h-[62px] w-full items-center gap-3 rounded-[16px] border border-accent px-4 text-left" onClick={onMakeMix}>
          <Icon size={22}>{glyph.plus}</Icon>
          <span>
            <span className="block text-[16px] font-semibold">Make your first mix</span>
            <span className="block text-[13px] text-muted">Or tap Add to mix while a song plays.</span>
          </span>
        </button>
      ) : (
        <Tiles items={mixes.map((mix) => ({ key: mix.id, name: mix.name, tracks: mix.tracks, open: () => onOpenMix(mix) }))} />
      )}
      <h3 className="pb-2 pt-5 text-[17px] font-semibold">Collections</h3>
      <Tiles items={groups.map((group) => ({ key: group.name, name: group.name, tracks: group.tracks, open: () => onOpen(group) }))} />
    </div>
  )
}

function Tiles({ items }: { items: { key: string; name: string; tracks: TrackRecord[]; open: () => void }[] }) {
  return (
    <div className="grid grid-cols-2 min-[640px]:grid-cols-3" style={{ gap: phoneTileGap }}>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          className="relative isolate flex min-w-0 flex-col justify-end overflow-hidden rounded-[14px] p-3 text-left text-[#f2ede4]"
          style={{ minHeight: phoneTileMinHeight }}
          onClick={item.open}
        >
          <img src={genreScene(item.name === "Loved" ? "R&B & Soul" : mainGenre(item.tracks))} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
          <span className="tile-shade absolute inset-0 -z-10" />
          <span className="line-clamp-2 text-[15px] font-semibold leading-[1.15]">{item.name}</span>
          <span className="text-[13px] leading-[1.3]">{songs(item.tracks.length)}</span>
        </button>
      ))}
    </div>
  )
}

function ArtistList({ groups, tone, onOpen }: { groups: LibraryGroup[]; tone: string; onOpen: (group: LibraryGroup) => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  const rows = artistRows(groups)
  const windowed = rows.length > 200
  const [scrollTop, setScrollTop] = useState(0)
  const [height, setHeight] = useState(640)

  useEffect(() => {
    const node = scroller.current
    if (!node) return
    const measure = () => setHeight(node.clientHeight || 640)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const offsets = rowOffsets(rows)
  function jump(letter: string) {
    const index = rows.findIndex((row) => row.kind === "letter" && row.letter === letter)
    if (index < 0 || !scroller.current) return
    scroller.current.scrollTop = offsets[index]
  }

  const start = windowed ? findStart(offsets, scrollTop) : 0
  const end = windowed ? findEnd(offsets, start, height) : rows.length
  const currentLetter = letterAt(rows, offsets, scrollTop)

  return (
    <div className="relative h-full">
      <div ref={scroller} className="h-full overflow-y-auto pr-8" onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}>
        {windowed && (
          <div className={`sticky top-0 z-10 px-6 py-1 text-meta text-muted ${tone}`}>{currentLetter}</div>
        )}
        <div className="relative" style={{ height: windowed ? offsets[rows.length] : undefined }}>
          {rows.slice(start, end).map((row, offset) => {
            const index = start + offset
            const style = windowed
              ? { position: "absolute" as const, top: offsets[index], height: rowHeight(row), left: 0, right: 0 }
              : { height: rowHeight(row) }
            if (row.kind === "letter") {
              return (
                <div key={row.letter} className={`z-10 flex items-end px-6 text-meta text-muted ${tone} ${windowed ? "" : "sticky top-0"}`} style={style}>
                  {row.letter}
                </div>
              )
            }
            return (
              <div key={row.group.name} style={style}>
                <button type="button" className="flex h-14 w-full items-center gap-3 px-6 text-left" onClick={() => onOpen(row.group)}>
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-body font-semibold text-[#0b1f45]"
                    style={{ background: nameColour(row.group.name) }}
                  >
                    {artistInitial(row.group.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body">{row.group.name}</span>
                    <span className="block text-meta text-muted">{songs(row.group.count)}</span>
                  </span>
                </button>
              </div>
            )
          })}
        </div>
      </div>
      <div
        className="absolute bottom-2 right-0 top-2 flex w-8 touch-none flex-col items-center justify-between py-1"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          jump(letterFromRail(event))
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) jump(letterFromRail(event))
        }}
      >
        {alphabet.map((letter) => (
          <span key={letter} className="text-[10px] leading-none text-muted">
            {letter}
          </span>
        ))}
      </div>
    </div>
  )
}

function TrackList({
  tracks,
  art,
  currentId,
  playing,
  empty,
  onPlay,
  onMenu,
  onNeedArt,
}: {
  tracks: TrackRecord[]
  art: Record<string, string>
  currentId: string | null
  playing: boolean
  empty: string
  onPlay: (list: TrackRecord[], index: number) => void
  onMenu: (menu: MenuState) => void
  onNeedArt: (tracks: TrackRecord[]) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [height, setHeight] = useState(480)
  const windowed = tracks.length > 200
  const hold = useRef<number | null>(null)
  const suppress = useRef(false)

  useEffect(() => {
    const node = scroller.current
    if (!node) return
    const measure = () => setHeight(node.clientHeight || 480)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const first = Math.max(0, Math.floor(scrollTop / 56) - 2)
  const onScreen = tracks.slice(first, first + Math.ceil(height / 56) + 6)
  const onScreenKey = onScreen.map((track) => track.id).join()
  const askForArt = useEffectEvent(() => onNeedArt(onScreen))
  useEffect(() => {
    // Wait for the list to settle, so a fast scroll does not open every file on the way.
    const timer = window.setTimeout(() => askForArt(), 150)
    return () => window.clearTimeout(timer)
  }, [onScreenKey])

  if (tracks.length === 0) return <p className="px-6 pt-4 text-body text-muted">{empty}</p>

  const start = windowed ? Math.max(0, Math.floor(scrollTop / 56) - 8) : 0
  const count = windowed ? Math.ceil(height / 56) + 16 : tracks.length
  const slice = tracks.slice(start, start + count)

  function openMenu(track: TrackRecord, x: number, y: number) {
    suppress.current = true
    onMenu({ track, x, y })
  }

  return (
    <div ref={scroller} className="h-full overflow-y-auto" onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}>
      <div className="relative" style={{ height: windowed ? tracks.length * 56 : undefined }}>
        {slice.map((track, offset) => {
          const index = start + offset
          const current = track.id === currentId
          return (
            <div
              key={track.id}
              style={windowed ? { position: "absolute", top: index * 56, height: 56, left: 0, right: 0 } : { height: 56 }}
            >
              <button
                type="button"
                className="flex h-14 w-full items-center gap-3 px-6 text-left"
                onClick={() => {
                  if (suppress.current) {
                    suppress.current = false
                    return
                  }
                  onPlay(tracks, index)
                }}
                onContextMenu={(event) => {
                  event.preventDefault()
                  openMenu(track, event.clientX, event.clientY)
                }}
                onPointerDown={(event) => {
                  if (event.pointerType === "mouse" && event.button !== 0) return
                  hold.current = window.setTimeout(() => openMenu(track, event.clientX, event.clientY), 480)
                }}
                onPointerUp={() => {
                  if (hold.current) window.clearTimeout(hold.current)
                }}
                onPointerLeave={() => {
                  if (hold.current) window.clearTimeout(hold.current)
                }}
              >
                <SongTile title={track.title} genre={track.genre} cover={art[track.id]} className="h-11 w-11 rounded-[10px]" />
                <span className="min-w-0">
                  <span className={`flex items-center gap-2 text-body ${current ? "text-accent" : ""}`}>
                    <span className="truncate">{track.title}</span>
                    {current && <Equaliser active={playing} />}
                  </span>
                  <span className="block truncate text-meta text-muted">
                    {track.artist} · {track.decade}
                  </span>
                </span>
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function TrackMenu({
  menu,
  onClose,
  onPlayNext,
  onAdd,
  onAddToMix,
  onNotForMe,
  onArtist,
}: {
  menu: MenuState
  onClose: () => void
  onPlayNext: () => void
  onAdd: () => void
  onAddToMix: () => void
  onNotForMe?: () => void
  onArtist: () => void
}) {
  const left = Math.min(menu.x, window.innerWidth - 196)
  const top = Math.min(menu.y, window.innerHeight - 240)
  return (
    <>
      <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label="Close menu" onClick={onClose} />
      <div className="fixed z-50 w-44 overflow-hidden rounded-[14px] bg-surface shadow-art" style={{ left, top }} role="menu">
        <MenuButton label="Play next" onClick={onPlayNext} />
        <MenuButton label="Add to queue" onClick={onAdd} />
        <MenuButton label="Add to a mix" onClick={onAddToMix} />
        <MenuButton label="Go to artist" onClick={onArtist} />
        {onNotForMe && <MenuButton label="Not for me" onClick={onNotForMe} />}
      </div>
    </>
  )
}

function MenuButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" className="block h-11 w-full px-4 text-left text-body" onClick={onClick}>
      {label}
    </button>
  )
}

function Equaliser({ active }: { active: boolean }) {
  return (
    <span className="flex h-3 items-end gap-0.5" aria-hidden="true">
      {[0, 1, 2].map((bar) => (
        <span
          key={bar}
          className="w-0.5 origin-bottom bg-accent"
          style={{
            height: 12,
            animation: active ? `unclemelo-eq 0.8s ${bar * 0.15}s ease-in-out infinite` : undefined,
            transform: active ? undefined : "scaleY(0.45)",
          }}
        />
      ))}
    </span>
  )
}

function letterFromRail(event: ReactPointerEvent<HTMLDivElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  const ratio = (event.clientY - rect.top) / rect.height
  const index = Math.min(alphabet.length - 1, Math.max(0, Math.floor(ratio * alphabet.length)))
  return alphabet[index]
}

type ArtistRow = { kind: "letter"; letter: string } | { kind: "artist"; group: LibraryGroup }

function artistRows(groups: LibraryGroup[]): ArtistRow[] {
  const buckets = new Map<string, LibraryGroup[]>()
  for (const group of groups) {
    const letter = artistLetter(group.name)
    const list = buckets.get(letter)
    if (list) list.push(group)
    else buckets.set(letter, [group])
  }
  const rows: ArtistRow[] = []
  for (const letter of alphabet) {
    const items = buckets.get(letter)
    if (!items?.length) continue
    rows.push({ kind: "letter", letter })
    for (const group of items) rows.push({ kind: "artist", group })
  }
  return rows
}

function rowHeight(row: ArtistRow) {
  return row.kind === "letter" ? 32 : 56
}

function rowOffsets(rows: ArtistRow[]) {
  const offsets = [0]
  for (const row of rows) offsets.push(offsets[offsets.length - 1] + rowHeight(row))
  return offsets
}

function findStart(offsets: number[], scrollTop: number) {
  let low = 0
  let high = offsets.length - 1
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (offsets[mid + 1] <= scrollTop) low = mid + 1
    else high = mid
  }
  return Math.max(0, low - 6)
}

function findEnd(offsets: number[], start: number, height: number) {
  const limit = offsets[start] + height + 56 * 8
  let end = start
  while (end < offsets.length - 1 && offsets[end] < limit) end += 1
  return end
}

function letterAt(rows: ArtistRow[], offsets: number[], scrollTop: number) {
  let letter = "#"
  for (let index = 0; index < rows.length; index += 1) {
    if (offsets[index] > scrollTop + 8) break
    const row = rows[index]
    if (row.kind === "letter") letter = row.letter
  }
  return letter
}

function applyFilter(tracks: TrackRecord[], kind: GroupPage["filterKind"], filter: string | null) {
  if (!filter || !kind) return tracks
  return tracks.filter((track) => (kind === "decade" ? track.decade === filter : track.genre === filter))
}

function songs(count: number) {
  return `${count} song${count === 1 ? "" : "s"}`
}

function Chevron() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.5 6.5 8.5 12l6 5.5" />
    </svg>
  )
}

function SunMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3.25" />
      <path d="M12 3.5v1.75M12 18.75V20.5M3.5 12h1.75M18.75 12H20.5M5.7 5.7l1.25 1.25M17.05 17.05l1.25 1.25M18.3 5.7l-1.25 1.25M6.95 17.05l-1.25 1.25" />
    </svg>
  )
}

function MoonMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16.2 14.8A6.2 6.2 0 0 1 9.2 7.8 6.4 6.4 0 1 0 16.2 14.8z" />
    </svg>
  )
}

function HeartMark({ filled }: { filled: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 18.5s-5.6-3.4-5.6-7.2A3.1 3.1 0 0 1 12 8.6a3.1 3.1 0 0 1 5.6 2.7c0 3.8-5.6 7.2-5.6 7.2z" />
    </svg>
  )
}

function PreviousMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 6.5v11" stroke="currentColor" strokeWidth="1.5" />
      <path d="M17.5 6.75 9 12l8.5 5.25V6.75z" />
    </svg>
  )
}

function PlayMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8.75 6.25v11.5L17.75 12 8.75 6.25z" />
    </svg>
  )
}

function PauseMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M9 6.5v11M15 6.5v11" />
    </svg>
  )
}

function ShareIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4v9" />
      <path d="M8.5 7 12 3.75 15.5 7" />
      <path d="M6 11.5V19h12v-7.5" />
    </svg>
  )
}
