import { parseBlob, selectCover } from "music-metadata"
import { loadCover, saveCover } from "./db.ts"

const coverSide = 600

/** Covers inside music files can be several megabytes. Nothing in the app shows one larger than this. */
async function shrink(blob: Blob) {
  try {
    const picture = await createImageBitmap(blob)
    const scale = Math.min(1, coverSide / Math.max(picture.width, picture.height))
    if (scale === 1 && blob.size < 200_000) {
      picture.close()
      return blob
    }
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(picture.width * scale)
    canvas.height = Math.round(picture.height * scale)
    canvas.getContext("2d")?.drawImage(picture, 0, 0, canvas.width, canvas.height)
    picture.close()
    const small = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86))
    return small && small.size < blob.size ? small : blob
  } catch {
    return blob
  }
}

export async function artworkFor(id: string, file: File) {
  const cached = await loadCover(id)
  if (cached) return cached
  try {
    const metadata = await parseBlob(file, { duration: false })
    const picture = selectCover(metadata.common.picture)
    if (!picture) return null
    const bytes = picture.data.buffer.slice(
      picture.data.byteOffset,
      picture.data.byteOffset + picture.data.byteLength,
    ) as ArrayBuffer
    const blob = await shrink(new Blob([bytes], { type: picture.format || "image/jpeg" }))
    await saveCover(id, blob)
    return blob
  } catch {
    return null
  }
}
