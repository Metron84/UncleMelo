import { songScene } from "../library/genre-art.ts"

/** A song's own cover, or its genre's drawn scene. */
export function SongTile({ title, genre, cover, className }: { title: string; genre: string; cover?: string | null; className: string }) {
  return <img src={cover || songScene(genre, title)} alt="" className={`shrink-0 bg-surface object-cover ${className}`} />
}
