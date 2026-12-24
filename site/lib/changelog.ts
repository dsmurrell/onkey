// What's new in OnKey: the site's /changelog/ page (the app's present button opens it). Features newest first,
// each with the day it was built and the release that brought it to you. Written for people who sing, not
// developers; CHANGELOG.md in the repo is the short record.
//
// The words are in site/messages/changelog/en.json (and one file per language beside it, made with
// `node i18n/translate.mjs changelog`): `releases.<version, dots as dashes>.note` (and `.link`, the link's label),
// and for each entry `entries.<id>.title`, `.summary` and `.p1`, `.p2`… for its points. This file holds what isn't
// words: the order, dates, versions and kinds. To add a release: a RELEASES row and its note, then an ENTRIES row
// and its words per feature. `npm test` checks the two agree.

export type Kind = "new" | "better" | "fix";

export type Entry = {
  /** The key of its words in the changelog catalog, and its anchor on the page (#id): the English title in lower
   *  case with dashes between words. Fixed once written, as translations and links hang off it. */
  id: string;
  /** ISO date it was built */
  date: string;
  /** the release it's in */
  version: string;
  /** something new, something better, or a fix to something that went wrong */
  kind: Kind;
};

export type Release = {
  version: string;
  date: string;
  /** a page about the release (its label is `releases.<version>.link` in the catalog; `track` names the click for analytics) */
  link?: { href: string; track: string };
};

/** A version as a key: "0.2.0" → "0-2-0" (keys can't hold dots), and an entry's title as its id. */
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** Each release, newest first: a divider in the timeline above the features it brought. */
export const RELEASES: Release[] = [
  { version: "0.3.8", date: "2026-12-24" },
  { version: "0.3.7", date: "2026-12-20" },
  { version: "0.3.6", date: "2026-12-10" },
  { version: "0.3.5", date: "2026-12-07" },
  { version: "0.3.4", date: "2026-12-05" },
  { version: "0.3.3", date: "2026-12-03" },
  { version: "0.3.2", date: "2026-12-01" },
  { version: "0.3.1", date: "2026-11-11" },
  { version: "0.3.0", date: "2026-11-02" },
  { version: "0.2.0", date: "2026-10-31" },
  { version: "0.1.0", date: "2026-10-22", link: { href: "https://news.ycombinator.com/item?id=50195488", track: "Launched on Hacker News" } },
];

export const ENTRIES: Entry[] = [
  { id: "follow-any-music-app", date: "2026-12-24", version: "0.3.8", kind: "new" },
  { id: "a-songs-own-lyrics-not-a-remixs", date: "2026-12-24", version: "0.3.8", kind: "better" },
  { id: "a-take-the-speakers-drowned-out-says-so", date: "2026-12-24", version: "0.3.8", kind: "better" },
  { id: "a-little-christmas", date: "2026-12-24", version: "0.3.8", kind: "new" },
  { id: "small-fixes-0-3-8", date: "2026-12-24", version: "0.3.8", kind: "fix" },
  { id: "fewer-gaps-in-choruses-and-quiet-parts", date: "2026-12-20", version: "0.3.7", kind: "better" },
  { id: "see-which-songs-learned-with-gaps", date: "2026-12-20", version: "0.3.7", kind: "new" },
  { id: "the-singers-line-stays-with-the-note-bars", date: "2026-12-20", version: "0.3.7", kind: "fix" },
  { id: "the-next-lyric-line-waits-in-its-own-row", date: "2026-12-10", version: "0.3.6", kind: "better" },
  { id: "a-song-you-stopped-learning-can-be-learned-again", date: "2026-12-09", version: "0.3.6", kind: "new" },
  { id: "attach-a-problem-report", date: "2026-12-09", version: "0.3.6", kind: "new" },
  { id: "challenge-a-friend-from-the-end-card", date: "2026-12-09", version: "0.3.6", kind: "better" },
  { id: "youtube-after-spotify-and-playlists", date: "2026-12-09", version: "0.3.6", kind: "fix" },
  { id: "small-fixes-0-3-6", date: "2026-12-09", version: "0.3.6", kind: "fix" },
  { id: "finish-now-shows-your-score-at-once", date: "2026-12-05", version: "0.3.5", kind: "better" },
  { id: "maybe-not-you", date: "2026-12-06", version: "0.3.5", kind: "new" },
  { id: "the-end-card-no-longer-moves-you", date: "2026-12-07", version: "0.3.5", kind: "better" },
  { id: "live-score-then-your-score", date: "2026-12-05", version: "0.3.5", kind: "better" },
  { id: "a-steadier-tuner", date: "2026-12-06", version: "0.3.5", kind: "better" },
  { id: "check-for-updates-in-the-menu", date: "2026-12-07", version: "0.3.5", kind: "new" },
  { id: "small-fixes-0-3-5", date: "2026-12-07", version: "0.3.5", kind: "fix" },
  { id: "what-to-sing-next", date: "2026-12-04", version: "0.3.4", kind: "new" },
  { id: "no-blip-of-the-next-song", date: "2026-12-04", version: "0.3.4", kind: "new" },
  { id: "learning-now-in-the-library", date: "2026-12-05", version: "0.3.4", kind: "new" },
  { id: "a-take-restarted-early-is-not-kept", date: "2026-12-04", version: "0.3.4", kind: "better" },
  { id: "the-next-lyric-line-is-larger", date: "2026-12-05", version: "0.3.4", kind: "better" },
  { id: "lyric-words-light-up-on-time", date: "2026-12-04", version: "0.3.4", kind: "fix" },
  { id: "restart-plays-from-the-top", date: "2026-12-04", version: "0.3.4", kind: "fix" },
  { id: "two-copies-of-a-song-no-longer-swap", date: "2026-12-04", version: "0.3.4", kind: "fix" },
  { id: "restarting-a-song-early-starts-it-afresh", date: "2026-12-03", version: "0.3.3", kind: "fix" },
  { id: "learned-songs-line-up-sooner-after-a-break", date: "2026-12-03", version: "0.3.3", kind: "better" },
  { id: "a-song-no-longer-gets-stuck-half-learned", date: "2026-12-03", version: "0.3.3", kind: "fix" },
  { id: "tuner", date: "2026-11-12", version: "0.3.2", kind: "new" },
  { id: "a-cleaner-line-for-your-voice", date: "2026-11-20", version: "0.3.2", kind: "better" },
  { id: "a-mic-meter-when-there-are-no-notes", date: "2026-11-19", version: "0.3.2", kind: "better" },
  { id: "notes-go-red-only-when-you-sing-them-off", date: "2026-11-19", version: "0.3.2", kind: "fix" },
  { id: "music-turned-right-down", date: "2026-11-12", version: "0.3.2", kind: "fix" },
  { id: "the-right-lyrics-for-a-single", date: "2026-11-20", version: "0.3.2", kind: "fix" },
  { id: "small-fixes-0-3-2", date: "2026-11-20", version: "0.3.2", kind: "fix" },
  { id: "send-feedback", date: "2026-11-03", version: "0.3.1", kind: "new" },
  { id: "lyrics-timed-for-another-version-of-the-song", date: "2026-11-11", version: "0.3.1", kind: "better" },
  { id: "challenge-links-are-signed", date: "2026-11-11", version: "0.3.1", kind: "better" },
  { id: "a-loopback-input-is-never-your-microphone", date: "2026-11-11", version: "0.3.1", kind: "fix" },
  { id: "small-fixes-0-3-1", date: "2026-11-11", version: "0.3.1", kind: "fix" },
  { id: "onkey-in-your-language", date: "2026-11-01", version: "0.3.0", kind: "new" },
  { id: "lyrics-keep-time-in-more-languages", date: "2026-11-01", version: "0.3.0", kind: "new" },
  { id: "songs-to-try-in-your-language", date: "2026-11-01", version: "0.3.0", kind: "new" },
  { id: "when-a-song-has-no-lyrics", date: "2026-11-01", version: "0.3.0", kind: "new" },
  { id: "smoother-switching-in-spotify", date: "2026-11-02", version: "0.3.0", kind: "better" },
  { id: "a-clearer-settings-page", date: "2026-11-01", version: "0.3.0", kind: "better" },
  { id: "small-fixes-0-3-0", date: "2026-11-01", version: "0.3.0", kind: "fix" },
  { id: "pause-listening", date: "2026-10-30", version: "0.2.0", kind: "new" },
  { id: "see-when-a-paused-take-will-be-scored", date: "2026-10-30", version: "0.2.0", kind: "new" },
  { id: "audio-interfaces-and-your-microphone-list", date: "2026-10-30", version: "0.2.0", kind: "better" },
  { id: "listening-back-stays-in-step-after-a-skip", date: "2026-10-30", version: "0.2.0", kind: "fix" },
  { id: "reliability-fixes", date: "2026-10-30", version: "0.2.0", kind: "fix" },
  { id: "songs-start-cleanly", date: "2026-10-29", version: "0.2.0", kind: "fix" },
  { id: "guides-and-help-and-beyond-pitch", date: "2026-10-29", version: "0.2.0", kind: "new" },
  { id: "smoother-setup-and-youtube", date: "2026-10-29", version: "0.2.0", kind: "better" },
  { id: "learn-a-song-again", date: "2026-10-28", version: "0.2.0", kind: "new" },
  { id: "a-tidier-app-page-by-page", date: "2026-10-28", version: "0.2.0", kind: "better" },
  { id: "scoring-levels-relaxed-steady-and-pro", date: "2026-10-26", version: "0.2.0", kind: "new" },
  { id: "leave-out-what-isn-t-the-melody", date: "2026-10-26", version: "0.2.0", kind: "new" },
  { id: "your-vocal-range", date: "2026-10-26", version: "0.2.0", kind: "new" },
  { id: "challenge-a-friend-and-share-your-best-takes", date: "2026-10-26", version: "0.2.0", kind: "new" },
  { id: "fade-the-guide", date: "2026-10-26", version: "0.2.0", kind: "new" },
  { id: "lyrics-line-up-better", date: "2026-10-26", version: "0.2.0", kind: "better" },
  { id: "onkey-s-first-release", date: "2026-10-22", version: "0.1.0", kind: "new" },
];
