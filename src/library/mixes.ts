import { mixLimit } from "../share/mix.ts"
import type { TrackRecord } from "./types.ts"

export type SavedMix = { id: string; name: string; trackIds: string[]; updatedAt: number }

/** Adds the song, or takes it out if it is already there. A full mix stays as it is. */
export function toggleInMix(trackIds: readonly string[], id: string) {
  if (trackIds.includes(id)) return trackIds.filter((item) => item !== id)
  return trackIds.length >= mixLimit ? [...trackIds] : [...trackIds, id]
}

/** "Road trip" becomes "Road trip 2" when another mix already has the name. */
export function freeName(wanted: string, mixes: readonly SavedMix[], ownId?: string) {
  const base = wanted.trim() || "My mix"
  const taken = new Set(mixes.filter((mix) => mix.id !== ownId).map((mix) => mix.name.toLocaleLowerCase()))
  if (!taken.has(base.toLocaleLowerCase())) return base
  let number = 2
  while (taken.has(`${base} ${number}`.toLocaleLowerCase())) number += 1
  return `${base} ${number}`
}

/** The mix's songs in order, without any that are no longer on this device. */
export function mixTracks(mix: SavedMix, tracks: readonly TrackRecord[]) {
  const byId = new Map(tracks.map((track) => [track.id, track]))
  return mix.trackIds.map((id) => byId.get(id)).filter((track): track is TrackRecord => track !== undefined)
}
