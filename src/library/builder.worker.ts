import { parseBlob } from "music-metadata"
import type { TagRead } from "./builder.ts"

type InFile = { key: string; file: File }

const largeFileBytes = 40 * 1024 * 1024
type InMessage = { id: number; files: InFile[] }

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<InMessage>) => void) | null
  postMessage: (message: unknown) => void
}

scope.onmessage = (event) => {
  void readBatch(event.data)
}

async function readBatch(message: InMessage) {
  const tags: TagRead[] = []
  for (const item of message.files) {
    tags.push({ key: item.key, ...(await readFile(item.file)) })
  }
  scope.postMessage({ id: message.id, tags })
}

async function readFile(file: File): Promise<Omit<TagRead, "key">> {
  try {
    // Long files (podcasts) would be read end to end to measure duration; estimate it from the bitrate instead.
    const large = file.size > largeFileBytes
    const metadata = await parseBlob(file, { duration: !large, skipCovers: false })
    const year = yearOf(metadata.common.year, metadata.common.date)
    return {
      artist: metadata.common.artist?.trim() ?? "",
      title: metadata.common.title?.trim() ?? "",
      album: metadata.common.album?.trim() ?? "",
      year,
      genre: (metadata.common.genre ?? []).join(", "),
      duration: positive(metadata.format.duration) || estimateDuration(file.size, metadata.format.bitrate),
      bitrate: positive(metadata.format.bitrate) || positive(metadata.format.overallBitrate),
      hasCover: (metadata.common.picture?.length ?? 0) > 0,
    }
  } catch {
    return { artist: "", title: "", album: "", year: null, genre: "", duration: 0, bitrate: 0, hasCover: false }
  }
}

function yearOf(year: number | undefined, date: string | undefined) {
  if (typeof year === "number" && Number.isInteger(year) && year > 0) return year
  const match = /(\d{4})/.exec(date ?? "")
  if (!match) return null
  const parsed = Number(match[1])
  return parsed > 0 ? parsed : null
}

function positive(value: number | undefined) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0
}

function estimateDuration(size: number, bitrate: number | undefined) {
  return typeof bitrate === "number" && bitrate > 0 ? (size * 8) / bitrate : 0
}
