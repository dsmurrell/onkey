// "Other music apps" (Settings): apps OnKey follows because you chose them, beyond the ones it knows (Spotify, Apple
// Music, YouTube in a browser): by their sound alone on the Mac; on Windows and Linux an app that tells the system
// what it plays, which names the song itself. The engine lists the apps chosen and the others playing now
// (src-tauri/src/listen.rs `others`).

/** `on`: chosen, so followed; `sounding`: playing sound now. */
export type OtherApp = { bundle: string; name: string; on: boolean; sounding: boolean };

/** The rows to show: the engine's list now, and after it every app shown earlier on this visit to the page that
 *  isn't in it any more (one just turned off, or one that stopped playing), as off and silent, so a row never
 *  goes from under the pointer and a switch turned off by mistake can be turned back on. */
export function otherAppRows(shown: OtherApp[], now: OtherApp[]): OtherApp[] {
  const gone = shown.filter(a => !now.some(n => n.bundle === a.bundle));
  return [...now, ...gone.map(a => ({ ...a, on: false, sounding: false }))];
}
