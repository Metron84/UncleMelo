import { useEffect, useState } from "react"
import { db } from "../library/db.ts"
import { freeName, toggleInMix, type SavedMix } from "../library/mixes.ts"

export function useMixes() {
  const [mixes, setMixes] = useState<SavedMix[]>([])

  useEffect(() => {
    let live = true
    db.mixes
      .toArray()
      .then((rows) => {
        if (live) setMixes(newestFirst(rows))
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  /** Resolves once the mix is on the device, and rejects if it could not be written. */
  async function save(id: string, name: string, trackIds: string[]) {
    const mix: SavedMix = { id, name: freeName(name, mixes, id), trackIds, updatedAt: Date.now() }
    await db.mixes.put(mix)
    setMixes((existing) => newestFirst([mix, ...existing.filter((item) => item.id !== id)]))
    return mix
  }

  async function toggleSong(id: string, trackId: string) {
    const mix = mixes.find((item) => item.id === id)
    if (!mix) return
    const next = { ...mix, trackIds: toggleInMix(mix.trackIds, trackId), updatedAt: Date.now() }
    await db.mixes.put(next)
    // Keep the order, so the row does not jump away from the finger.
    setMixes((existing) => existing.map((item) => (item.id === id ? next : item)))
  }

  async function remove(id: string) {
    await db.mixes.delete(id)
    setMixes((existing) => existing.filter((item) => item.id !== id))
  }

  return { mixes, save, toggleSong, remove }
}

export function newMixId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function newestFirst(mixes: SavedMix[]) {
  return [...mixes].sort((a, b) => b.updatedAt - a.updatedAt)
}
