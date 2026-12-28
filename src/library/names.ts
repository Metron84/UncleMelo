// Dot files are the Mac's own. A song such as "...And Justice for All" is not one of them.
export function hiddenName(name: string) {
  return name === "_duplicates" || (name.startsWith(".") && !name.startsWith("..."))
}
