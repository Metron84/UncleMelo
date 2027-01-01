import type { TrackRecord } from "./types.ts"

export function songList(tracks: readonly TrackRecord[]) {
  const lines = [...tracks]
    .sort((a, b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title))
    .map((track) => [track.artist, track.title, track.album, track.year ?? "", track.genre].join(" | "))
  return ["Artist | Title | Album | Year | Genre", ...lines].join("\n")
}

/** Opens the share sheet on a phone. Everywhere else it downloads. Names only, never the music. */
export async function saveSongList(tracks: readonly TrackRecord[]) {
  const file = new File([songList(tracks)], "UncleMelo song list.txt", { type: "text/plain" })
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return
    }
  }
  const link = document.createElement("a")
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
