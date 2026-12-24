// Which takes count. A take is kept in History when a tenth of the singer's notes were sung (take.rs
// `SUNG_COVERAGE`). One the engine kept as "Maybe not you" (take.rs `doubt`: a voice between the singer's lines too,
// like talking, or the song's own singer from the speakers) is listed with its score all the same, but doesn't count
// towards a best, a trend, an average or a song's number of plays until you say "It was me". Every such number in
// the window is taken from takes through `counts` (History, a song's page, the end card: lib/endCard.ts); the
// engine's own are through store.rs `counts`.
type T = { coverage: number; doubt?: string | null };

/** Kept in History: sung enough to be a take. */
export const kept = (tk: T) => tk.coverage >= 0.1;
/** Counts towards your bests, trend and plays: kept, and not in doubt. */
export const counts = (tk: T) => kept(tk) && !tk.doubt;
