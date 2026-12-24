//! The end card: what the Sing page shows when you've sung a learned song to its end ("At the end of a song you
//! sang": Settings, on unless you chose "Keep playing"). Your score, and what's next: sing it again, up to three
//! learned songs from your library each with a reason, and the song the music app moved on to, which OnKey pauses
//! at its start so you choose (engine.rs asks for the pause, and sends the card as an "end_card" event).
//!
//! When it shows (`follows`): a learned song's take (not a first play: those carry on to the next song, so a
//! playlist is learned straight through), that you sang (`take::sung`: an unsung play-through also carries on), that
//! reached the song's end by itself (`played_out`), not by a skip OnKey was asked for.
//!
//! And at once when you finish a take you sang (Finish now: `finished_shows`), over the song as it plays on: with no
//! next song yet. Finished after its lyrics, the same card gets its next song when the song has played out
//! (`finished_follows`, `at_end`), unless you closed it (`close`); finished mid-song, it stays until another take starts.
//! A take you finish that the song from the speakers drowned out (`take::Take::drowned`) gets the card too, with no
//! score and the reason in its place: asking for a score and getting an empty page told you nothing.
//!
//! The songs suggested (`pick`) come from the Library's own rows and History's takes, by three plain rules: no model.
use std::sync::Mutex;
use std::time::Instant;

use serde_json::{json, Value};

use crate::take::Mode;

/// A song has played out when the music app's furthest position in it was within this of its end (s). The app is
/// asked where it is every 0.15-0.4 s and a track's last moments are often silence, so a song that ran out is seen
/// within a second or two of its length; 5 s (as `engine::came_to_end` always allowed) also covers a length the
/// app rounds, without taking a skip in the last chorus for the song's end.
/// (Not covered: Spotify's crossfade set longer than this changes track that much before the end: no card then.)
pub const END_NEAR_S: f64 = 5.0;

/// The song (`duration` s long, when known) played on to within `END_NEAR_S` of its end: `last_pos` is the furthest
/// the music app said it got.
pub fn played_out(duration: f64, last_pos: f64) -> bool {
    duration > 0.0 && last_pos >= duration - END_NEAR_S
}

/// Does the end card follow a take that ended because the music app moved on (or stopped at the song's end)? Only a
/// learned song's (`mode`), that you sang (`sung`: Take::sung_so_far), that played out by itself: not when OnKey
/// was just `asked` to move on (its next and previous buttons, a song started from the Library).
pub fn follows(mode: Mode, sung: bool, duration: f64, last_pos: f64, asked: bool) -> bool {
    mode == Mode::Sing && sung && played_out(duration, last_pos) && !asked
}

/// The music app moved on to the next song by itself, rather than being told to, when the song before had got to
/// within this of its end (s) by the app's own position, run on from when it was last read to the change. Tighter
/// than `END_NEAR_S`, because here the next song is PAUSED: a skip in the song's last seconds (in the music app,
/// where OnKey can't see the press), or a switch to another app, must leave the music playing, and Spotify's
/// crossfade (1-12 s) changes track that long before the end, where a pause would cut the song you're still
/// singing. In those cases there's no card at all: a skip stays what it was, and the two can't be told apart.
/// 1.5 s covers the read's age (up to 0.4 s, run on), the moment the change takes to show, and a rounded length.
pub const END_EXACT_S: f64 = 1.5;

/// Did the song end by itself? `run_on`: the furthest the app said it got, run on to now from when that was read.
pub fn natural_end(duration: f64, run_on: f64) -> bool {
    duration > 0.0 && run_on >= duration - END_EXACT_S
}

/// Does the end card follow a take whose song gave way to another one playing? As `follows`, and: the song ended by
/// itself (`natural_end`), the next one plays in the same app (not another app starting up), and OnKey's window
/// can be seen (hidden, minimised or covered, nobody is looking at a card: the music just plays on, unpaused and
/// unmuted).
#[allow(clippy::too_many_arguments)]
pub fn moved_on_follows(mode: Mode, sung: bool, duration: f64, last_pos: f64, run_on: f64, asked: bool, same_app: bool, seen: bool) -> bool {
    follows(mode, sung, duration, last_pos, asked) && natural_end(duration, run_on) && same_app && seen
}

/// How long the next song, asked to pause at its start for the end card, may play on before OnKey takes it that the
/// app didn't pause (s; it's read every 0.15-0.4 s, and an AppleScript pause takes about 0.1 s): then its take
/// starts as it always did, and the card says it's playing.
pub const END_PAUSE_WAIT_S: f64 = 4.0;

/// A song that has played out and is back at its start is waited on this long (s) for the music app to name the
/// next song, before it's taken to be playing again (repeat): at a song's end Spotify says the same track at 0:00
/// for a moment (one read, 0.15-0.4 s apart) before the next track's id (live, 4 Dec, Another Love: that read was
/// taken for a move back, a new take of the same song started and was dropped 0 s later, and the take you sang had
/// ended as "moved back", so no end card followed).
pub const END_ROUND_WAIT_S: f64 = 1.5;

/// What a song's move back means when it had played out (`came_round`).
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Round {
    /// not a song come round at its end: a move back is what it always was (a seek back, a restart)
    No,
    /// played out and back at its start: the song ended. Its take carries on for a moment, and no new take of it
    /// starts, while the music app names the next song
    Wait,
    /// still the same song after `END_ROUND_WAIT_S`: it's playing again (repeat one). A new take of it starts, as
    /// before; no end card and no pause (you set it to repeat: the card's "Sing it again" is already happening)
    Again,
}

/// The song under way (or just finished early), `duration` long, is said to be at `pos` after getting as far as
/// `last_pos`: has it come round at its end? `same_song`: the music app still names it; `back`: it moved back
/// (engine::moved_back); `near_start`: how close to 0 counts as its start (engine::RESTART_NEAR_S); `asked`: OnKey's
/// own restart was just pressed (then it's a restart, at once); `waited`: how long (s) it's been waited on already.
pub fn came_round(same_song: bool, back: bool, pos: f64, last_pos: f64, duration: f64, near_start: f64, asked: bool, waited: Option<f64>) -> Round {
    if !same_song || !back || asked || !played_out(duration, last_pos) || (waited.is_none() && pos >= near_start) {
        Round::No
    } else if waited.unwrap_or(0.0) < END_ROUND_WAIT_S {
        Round::Wait
    } else {
        Round::Again
    }
}

/// The window offers "Finish and see your score" this long after the last lyric line began (ui LiveBits FinishSong).
pub const LAST_LINE_S: f64 = 8.0;

/// Is a take, at `song_time` in its song, past the singing: `LAST_LINE_S` after its last lyric line began and past
/// its last note's end (the outro, where the window offers to finish)? A take finished there was sung to the end
/// in all but the outro: the end card still follows it when the song plays out (`finished_follows`). A take
/// finished before then was stopped. With neither lyrics nor notes there's no telling: false.
pub fn lyrics_over(song_time: Option<f64>, last_line: Option<f64>, last_note_end: Option<f64>) -> bool {
    let Some(t) = song_time else { return false };
    (last_line.is_some() || last_note_end.is_some())
        && last_line.map_or(true, |l| t >= l + LAST_LINE_S) && last_note_end.map_or(true, |n| t >= n)
}

/// Is the song's end the end card's, for a take finished early (Finish now), now that its song has played out and
/// the music app moved on by itself: the next song paused at its start and named on the card (the one up since you
/// finished: `at_end`)? Only a learned song's, finished after its lyrics were over (`lyrics_over`), that you sang;
/// and not when you `closed` its card meanwhile (nobody is waiting on what's next: the music plays on).
pub fn finished_follows(mode: Mode, sung: bool, after_lyrics: bool, duration: f64, last_pos: f64, asked: bool, closed: bool) -> bool {
    after_lyrics && !closed && follows(mode, sung, duration, last_pos, asked)
}

/// Does the end card show for a take you finished (Finish now)? A learned song's that you sang, wherever in the
/// song and whether it plays on or is paused: you asked for your score, so the card shows at once, over the song
/// as it plays out (with no next song to name yet). A first play, or a take not sung, has no score to show: no card.
/// Except a take the song from the speakers `drowned` out (the Sing page's hint was up: `take::Take::drowned`): the
/// mic heard a voice through your part and the singing check counted next to none of it, so there is no score, and
/// the card says why (`card_finished`). Reported 20 Dec 2026: a whole song sung over a laptop's speakers, Finish,
/// and nothing at all.
pub fn finished_shows(mode: Mode, sung: bool, drowned: bool) -> bool {
    mode == Mode::Sing && (sung || drowned)
}

/// OnKey's own next, previous or "play this song" counts as the reason a song changed for this long after it was
/// asked for (s).
const MOVE_ASKED_S: f64 = 5.0;

static MOVE_ASKED: Mutex<Option<Instant>> = Mutex::new(None);

/// OnKey asked the music app for another song (source.rs: next, previous, play_track).
pub fn move_asked() {
    *MOVE_ASKED.lock().unwrap_or_else(|e| e.into_inner()) = Some(Instant::now());
}

pub fn move_just_asked() -> bool {
    MOVE_ASKED.lock().unwrap_or_else(|e| e.into_inner()).is_some_and(|t| t.elapsed().as_secs_f64() < MOVE_ASKED_S)
}

static PLAY_ASKED: Mutex<Option<Instant>> = Mutex::new(None);

/// OnKey asked the music app to play (source.rs: play, playpause, restart, next_play, previous_play: the window's
/// buttons and keys, the card's own).
pub fn play_asked() {
    *PLAY_ASKED.lock().unwrap_or_else(|e| e.into_inner()) = Some(Instant::now());
}

/// Was that since `t`? Then a song playing is one you started: the card's hold on the next song is over (Space
/// pressed while its pause was still landing), and a song starting after the app had stopped isn't paused.
pub fn play_asked_since(t: Instant) -> bool {
    PLAY_ASKED.lock().unwrap_or_else(|e| e.into_inner()).is_some_and(|p| p >= t)
}

/// The next song is paused at its start only if it has only just begun (s into it): further in, it isn't a song
/// the app just moved on to (another app was already playing, say), and it's left alone.
pub const NEXT_FRESH_S: f64 = 10.0;

// ---------------------------------------------------------------- the songs suggested

/// A learned song, as the picker sees it: from its Library row and its takes in History.
#[derive(Debug, Clone, PartialEq)]
pub struct Row {
    /// its Library row's track (id, name, artist, art…), as the window shows it
    pub track: Value,
    /// learned enough to sing (the Library's `ready`)
    pub ready: bool,
    pub favorite: bool,
    /// your latest take of it sung properly (`PRACTISE_COVERAGE`): its score, and when (local time,
    /// 2026-10-13T09:15:00). None when you've only ever sung a little of it
    pub last_score: Option<i64>,
    pub scored_at: Option<String>,
    /// when you last sang it at all (`take::sung`)
    pub last_sung: Option<String>,
}

impl Row {
    fn id(&self) -> &str {
        self.track["id"].as_str().unwrap_or("")
    }
}

/// "Recently", for the song to practise: sung in the last this many days.
const RECENT_DAYS: i64 = 30;
/// A song is worth practising when your last score on it was under this (85 and up is singing it well).
const PRACTISE_UNDER: i64 = 85;
/// A take's score says how you sing the song only if you sang this share of its notes or more. Less is a few lines
/// joined in on, and its low score is mostly the notes you didn't sing (live, 4 Dec: the card said "Practise this
/// one: 4 last time" of a song barely sung).
pub const PRACTISE_COVERAGE: f64 = 0.5;
/// …and only from this score up: lower, with half the song sung, is a take that went wrong (sung an octave out, the
/// wrong version playing), not a song to practise.
const PRACTISE_FROM: i64 = 20;
/// "A while": not sung for this many days or more.
const WHILE_DAYS: i64 = 7;

/// Up to three learned songs to sing next, each with why, in this order:
///   - "practise": of the songs sung properly in the last `RECENT_DAYS`, the one with your lowest latest score, when
///     that's from `PRACTISE_FROM` to under `PRACTISE_UNDER` (`score`: it). A take barely sung doesn't count, as a
///     score or as the latest (`rows`);
///   - "while": the one not sung for longest, `WHILE_DAYS` or more (`days`: how long); when there's none, a learned
///     song never sung yet ("never");
///   - "favourite": a favourite, the one sung least recently (so they take turns).
/// Never the song `just_sang`, none twice, only songs ready to sing; fewer than three when the library is small.
/// `now`: local time as takes are dated. Ties go to the first row (the Library's order: the latest active first).
pub fn pick(rows: &[Row], just_sang: &str, now: &str) -> Vec<Value> {
    let today = day_number(now);
    let since = |at: &Option<String>| match (today, at.as_deref().and_then(day_number)) {
        (Some(t), Some(d)) => Some((t - d).max(0)),
        _ => None,
    };
    let ago = |r: &Row| since(&r.last_sung);
    let mut out: Vec<Value> = Vec::new();
    let mut taken: Vec<&str> = vec![just_sang];
    let free = |r: &&Row, taken: &[&str]| r.ready && !r.id().is_empty() && !taken.contains(&r.id());

    let practise = rows.iter().filter(|r| free(r, &taken))
        .filter(|r| since(&r.scored_at).is_some_and(|d| d <= RECENT_DAYS) && r.last_score.is_some_and(|s| (PRACTISE_FROM..PRACTISE_UNDER).contains(&s)))
        .min_by_key(|r| r.last_score);
    if let Some(r) = practise {
        out.push(json!({"track": r.track, "reason": "practise", "score": r.last_score}));
        taken.push(r.id());
    }
    // (max_by_key gives the last of equals: reversed, so the first row wins a tie)
    let a_while = rows.iter().rev().filter(|r| free(r, &taken)).filter(|r| ago(r).is_some_and(|d| d >= WHILE_DAYS)).max_by_key(|r| ago(r));
    let never = || rows.iter().find(|r| free(r, &taken) && r.last_sung.is_none());
    if let Some(r) = a_while {
        out.push(json!({"track": r.track, "reason": "while", "days": ago(r)}));
        taken.push(r.id());
    } else if let Some(r) = never() {
        out.push(json!({"track": r.track, "reason": "never"}));
        taken.push(r.id());
    }
    // (a favourite never sung counts as sung longest ago)
    let favourite = rows.iter().rev().filter(|r| free(r, &taken) && r.favorite).max_by_key(|r| ago(r).unwrap_or(i64::MAX));
    if let Some(r) = favourite {
        out.push(json!({"track": r.track, "reason": "favourite"}));
    }
    out
}

/// The picker's rows, from the Library's rows (store.rs `library`) and History's takes (`takes`, the newest first):
/// each song's latest sung take says when it was last sung (`take::sung`: an unsung play-through isn't one), and its
/// latest take sung properly (`PRACTISE_COVERAGE`) gives its last score.
pub fn rows(library: &[Value], takes: &[Value]) -> Vec<Row> {
    let mut sung: std::collections::HashMap<&str, &str> = Default::default();
    let mut scored: std::collections::HashMap<&str, (&str, i64)> = Default::default();
    for t in takes {
        let (Some(id), Some(at)) = (t["track"]["id"].as_str(), t["recorded"].as_str()) else { continue };
        let coverage = t["coverage"].as_f64().unwrap_or(0.0);
        if !crate::store::counts(t) {
            continue;
        }
        let e = sung.entry(id).or_insert(at);
        if at > *e {
            *e = at;
        }
        if coverage >= PRACTISE_COVERAGE {
            let score = t["score"].as_i64().unwrap_or(0);
            let e = scored.entry(id).or_insert((at, score));
            if at > e.0 {
                *e = (at, score);
            }
        }
    }
    library.iter().map(|l| {
        let id = l["track"]["id"].as_str().unwrap_or("");
        Row { track: l["track"].clone(), ready: l["ready"].as_bool().unwrap_or(false), favorite: l["favorite"].as_bool().unwrap_or(false),
              last_score: scored.get(id).map(|s| s.1), scored_at: scored.get(id).map(|s| s.0.to_string()), last_sung: sung.get(id).map(|s| s.to_string()) }
    }).collect()
}

/// The songs to suggest after singing `just_sang`, from what's kept on this Mac (the Library and History read as
/// their pages read them).
pub fn suggestions(store: &crate::store::Store, just_sang: &str) -> Vec<Value> {
    pick(&rows(&store.library(), &store.takes()), just_sang, &crate::store::now_iso())
}

/// A date's day number (days since 1970-01-01) from a time as takes are dated ("2026-10-13T09:15:00"); None if it
/// isn't one.
fn day_number(iso: &str) -> Option<i64> {
    let mut p = iso.get(..10)?.split('-').map(|x| x.parse::<i64>().ok());
    let (y, m, d) = (p.next()??, p.next()??, p.next()??);
    if !(1..=12).contains(&m) || !(1..=31).contains(&d) {
        return None;
    }
    // (days from civil, Howard Hinnant's)
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y.rem_euclid(400);
    let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    Some(era * 146_097 + yoe * 365 + yoe / 4 - yoe / 100 + doy - 719_468)
}

// ---------------------------------------------------------------- the card

/// The card as last sent to the window (None: none is up).
static CARD: Mutex<Option<Value>> = Mutex::new(None);

/// The card for the take `version` of `sung`, as it's first sent: its songs to suggest follow (`suggest`). `next`:
/// the song the music app moved on to, whether it's learned here (its notes are ready), and whether OnKey paused
/// it at its start (false: it plays on, in an app OnKey may not control).
pub fn card(version: u64, sung: &crate::source::Track, next: Option<(&crate::source::Track, bool, bool)>) -> Value {
    json!({"version": version, "track": sung,
           "next": next.map(|(t, learned, paused)| json!({"track": t, "learned": learned, "paused": paused})),
           "suggestions": Value::Null})
}

/// The card for a take you finished (`finished_shows`): no next song is known. Finished while the music was paused,
/// the music app's next one is offered unseen ("Play the next song in Spotify") when OnKey may control `app`;
/// None: the song plays on (nothing to skip: its next song follows by itself), or an app OnKey can't skip in, and
/// the card has no such offer. `drowned`: the take wasn't sung as the singing check counts it, because the song from
/// the speakers drowned the mic out (`finished_shows`): the card has no score to show, and says so in the hint's words.
pub fn card_finished(version: u64, sung: &crate::source::Track, app: Option<&str>, drowned: bool) -> Value {
    let mut c = card(version, sung, None);
    c["skip"] = json!(app.map(|a| json!({"app": a})));
    c["drowned"] = json!(drowned);
    c
}

/// The song a take was finished on, paused, is played on: the card stays over it, without its offer of the app's
/// next song (that one follows by itself now).
pub fn played_on(card: &mut Option<Value>) {
    if let Some(c) = card.as_mut().filter(|c| c["next"].is_null()) {
        c["skip"] = Value::Null;
    }
}

/// A take's song has ended, and `new` is its card (as `card` makes it, with the next song if there is one). When that take's card is up already (since Finish now), it's that card still: its next song is filled in,
/// and what it has (the songs suggested) stays. Else `new` goes up.
pub fn at_end(card: &mut Option<Value>, new: Value) {
    match card.as_mut().filter(|c| c["version"] == new["version"]) {
        Some(c) => {
            c["next"] = new["next"].clone();
            c["skip"] = Value::Null;
        }
        None => *card = Some(new),
    }
}

/// The card's "Sing it again", done in the music app as it is (so your playlist stays as it was), and how: what
/// to ask the app (source.rs `control`), or None when it can't be done there and the song is started by its id.
/// `now`: what the app says (is it on the song just sung, is it playing, where: s). On that song still (a take you
/// finished, its song playing on or paused there; or the app stopped on it at its end): "restart", it's started
/// over. On another song, waiting at its start (the next one, paused for the card: further in, "previous" would
/// start that song over): "previous_play", in an app that has a previous track (`has_previous`).
pub fn again_in_app(now: Option<(bool, bool, f64)>, has_previous: bool) -> Option<&'static str> {
    match now? {
        (true, _, _) => Some("restart"),
        (false, false, pos) if pos < 2.0 && has_previous => Some("previous_play"),
        _ => None,
    }
}

/// The take whose card you last closed (the window's ×, Esc, or a choice made on it).
static CLOSED: Mutex<Option<u64>> = Mutex::new(None);

/// You closed the card for take `version` (lib.rs end_card_closed): it comes down, and nothing more is done for
/// it (the song after one still playing out isn't paused: `finished_follows`; `closed`).
pub fn close(app: &tauri::AppHandle, version: u64) {
    *CLOSED.lock().unwrap_or_else(|e| e.into_inner()) = Some(version);
    change(app, |c| {
        if c.as_ref().is_some_and(|c| c["version"] == version) {
            *c = None;
        }
    });
}

/// Did you close the card for take `version`?
pub fn closed(version: u64) -> bool {
    *CLOSED.lock().unwrap_or_else(|e| e.into_inner()) == Some(version)
}

/// Put a card up, change the one that's up, or take it down (`change` leaves None): the window is told, when
/// anything changed.
pub fn change(app: &tauri::AppHandle, change: impl FnOnce(&mut Option<Value>)) {
    let mut g = CARD.lock().unwrap_or_else(|e| e.into_inner());
    let before = g.clone();
    change(&mut g);
    if *g != before {
        crate::engine::emit(app, json!({"type": "end_card", "card": *g}));
    }
}

/// The card's next song is `track`, and its cover has been found since the card went up: shown on it.
pub fn found_cover(card: &mut Option<Value>, track: &crate::source::Track) {
    let Some(c) = card.as_mut().filter(|c| c["next"]["track"]["id"] == track.id.as_str() && c["next"]["track"]["art"].is_null()) else { return };
    c["next"]["track"]["art"] = json!(track.art);
    c["next"]["track"]["link"] = json!(track.link);
}

/// The card went up with the app stopped, and a song then started by itself (the app's "paused" was one read at a
/// track change, or a video's advert began): it's the card's next song now, `paused` there or playing on.
pub fn set_next(card: &mut Option<Value>, track: &crate::source::Track, learned: bool, paused: bool) {
    if let Some(c) = card.as_mut() {
        c["next"] = json!({"track": track, "learned": learned, "paused": paused});
        c["skip"] = Value::Null;
    }
}

/// The card's next song didn't pause after all: it plays on.
pub fn not_paused(card: &mut Option<Value>) {
    if let Some(c) = card.as_mut().filter(|c| c["next"].is_object()) {
        c["next"]["paused"] = json!(false);
    }
}

/// Is a card up?
pub fn up() -> bool {
    CARD.lock().unwrap_or_else(|e| e.into_inner()).is_some()
}

/// Find the songs to suggest on the card for take `version` and add them to it, off the engine's thread (History
/// is read from disk), if that card is still the one up. A card that has its songs keeps them (`at_end`).
pub fn suggest(app: &tauri::AppHandle, store: &crate::store::Store, version: u64, just_sang: &str) {
    if CARD.lock().unwrap_or_else(|e| e.into_inner()).as_ref().is_some_and(|c| c["version"] == version && !c["suggestions"].is_null()) {
        return;
    }
    let (app, store, id) = (app.clone(), store.clone(), just_sang.to_string());
    std::thread::spawn(move || {
        let found = suggestions(&store, &id);
        change(&app, |c| {
            if let Some(c) = c.as_mut().filter(|c| c["version"] == version) {
                c["suggestions"] = json!(found);
            }
        });
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    fn row(id: &str, last: Option<(i64, &str)>, favorite: bool) -> Row {
        Row { track: json!({"id": id, "name": id}), ready: true, favorite, last_score: last.map(|l| l.0), scored_at: last.map(|l| l.1.to_string()),
              last_sung: last.map(|l| l.1.to_string()) }
    }

    fn picked(rows: &[Row], just: &str) -> Vec<(String, String)> {
        pick(rows, just, "2026-12-04T15:00:00").iter()
            .map(|s| (s["track"]["id"].as_str().unwrap().to_string(), s["reason"].as_str().unwrap().to_string())).collect()
    }

    fn pairs(x: &[(&str, &str)]) -> Vec<(String, String)> {
        x.iter().map(|(a, b)| (a.to_string(), b.to_string())).collect()
    }

    #[test]
    fn the_card_follows_only_a_learned_song_sung_to_its_end_by_itself() {
        // a 200 s learned song, sung, that the app moved on from at its end
        assert!(follows(Mode::Sing, true, 200.0, 199.4, false));
        assert!(follows(Mode::Sing, true, 200.0, 195.5, false), "its last seconds are often silence: within 5 s of the end");
        // not sung (a playlist playing through, to be learned): it carries on
        assert!(!follows(Mode::Sing, false, 200.0, 199.4, false));
        // a first play carries on, sung or not
        assert!(!follows(Mode::Learn, true, 200.0, 199.4, false));
        // skipped mid-song in the music app, or by OnKey's own next button near the end
        assert!(!follows(Mode::Sing, true, 200.0, 120.0, false));
        assert!(!follows(Mode::Sing, true, 200.0, 194.0, false));
        assert!(!follows(Mode::Sing, true, 200.0, 199.4, true));
        // a song whose length isn't known can't be said to have ended
        assert!(!follows(Mode::Sing, true, 0.0, 199.4, false));
        assert!(played_out(200.0, 200.3) && !played_out(200.0, 100.0));
    }

    #[test]
    fn a_song_back_at_its_start_after_playing_out_has_ended_not_restarted() {
        // live, 4 Dec, Another Love (244.6 s): Spotify said it at 244.1 s, then the same track at 0.0 s for one read,
        // then the next track. The read at 0 is waited on, not taken for a restart
        let d = 244.6;
        assert_eq!(came_round(true, true, 0.0, 244.1, d, 2.0, false, None), Round::Wait);
        assert_eq!(came_round(true, true, 0.4, 244.1, d, 2.0, false, Some(0.4)), Round::Wait);
        // (the next read names the next song: nothing to wait on, and the take that ends is one that played out)
        assert_eq!(came_round(false, true, 0.2, 244.1, d, 2.0, false, Some(0.4)), Round::No);
        assert!(follows(Mode::Sing, true, d, 244.1, false));
        // still the same song 1.5 s on, by now 2 s in: it's on repeat, and a new take of it starts
        assert_eq!(came_round(true, true, 2.1, 244.1, d, 2.0, false, Some(1.6)), Round::Again);
        // a restart mid-song, or a seek back, isn't waited on ([restart-early], [restart-half] as they were)
        assert_eq!(came_round(true, true, 0.3, 22.9, 238.0, 2.0, false, None), Round::No);
        assert_eq!(came_round(true, true, 0.3, 3.4, 238.0, 2.0, true, None), Round::No);
        assert_eq!(came_round(true, true, 65.0, 95.0, 238.0, 2.0, false, None), Round::No);
        // OnKey's restart pressed in the last seconds: a restart at once
        assert_eq!(came_round(true, true, 0.3, 236.0, 238.0, 2.0, true, None), Round::No);
        // a seek back from the end to mid-song, or no move back at all
        assert_eq!(came_round(true, true, 120.0, 236.0, 238.0, 2.0, false, None), Round::No);
        assert_eq!(came_round(true, false, 237.0, 236.0, 238.0, 2.0, false, None), Round::No);
        // a song whose length isn't known can't be said to have played out
        assert_eq!(came_round(true, true, 0.0, 244.1, 0.0, 2.0, false, None), Round::No);
    }

    #[test]
    fn a_take_finished_in_the_outro_gets_its_next_song_at_the_songs_end_one_finished_mid_song_doesnt() {
        // the last lyric line began at 180 s, the last note ends at 186 s: Finish is offered from 188 s
        assert!(lyrics_over(Some(190.0), Some(180.0), Some(186.0)));
        assert!(!lyrics_over(Some(120.0), Some(180.0), Some(186.0)), "mid-song");
        assert!(!lyrics_over(Some(184.0), Some(180.0), Some(186.0)), "in the last line");
        assert!(!lyrics_over(Some(189.0), Some(180.0), Some(195.0)), "notes still to come");
        assert!(lyrics_over(Some(190.0), None, Some(186.0)), "no lyrics: by its notes");
        assert!(!lyrics_over(Some(190.0), None, None) && !lyrics_over(None, Some(180.0), None));
        // finished in the outro and sung: when the song has played out and the app moves on, the next song is
        // paused for the card
        assert!(finished_follows(Mode::Sing, true, true, 200.0, 199.5, false, false));
        // Finish pressed mid-song: you stopped. The card is up, but the song's end isn't its business
        assert!(!finished_follows(Mode::Sing, true, false, 200.0, 199.5, false, false));
        // not sung; skipped on before the song's end; skipped by OnKey's own next
        assert!(!finished_follows(Mode::Sing, false, true, 200.0, 199.5, false, false));
        assert!(!finished_follows(Mode::Sing, true, true, 200.0, 192.0, false, false));
        assert!(!finished_follows(Mode::Sing, true, true, 200.0, 199.5, true, false));
        // you closed the card while the song played out: the next song just plays
        assert!(!finished_follows(Mode::Sing, true, true, 200.0, 199.5, false, true));
    }

    #[test]
    fn a_sung_take_you_finish_gets_the_card_at_once() {
        // paused on it or playing on, in the outro or mid-song
        assert!(finished_shows(Mode::Sing, true, false));
        // not sung, or a first play: nothing to show
        assert!(!finished_shows(Mode::Sing, false, false));
        assert!(!finished_shows(Mode::Learn, true, false));
        // not sung because the speakers drowned the mic out: the card, to say so (never for a first play)
        assert!(finished_shows(Mode::Sing, false, true));
        assert!(!finished_shows(Mode::Learn, false, true));
        let t = crate::source::Track { id: "a".into(), name: "A".into(), ..Default::default() };
        // finished while paused: the app's next song is offered unseen
        let c = card_finished(7, &t, Some("Spotify"), false);
        assert!(c["next"].is_null(), "no next song is known");
        assert_eq!(c["drowned"].as_bool(), Some(false));
        assert_eq!(card_finished(7, &t, None, true)["drowned"].as_bool(), Some(true), "the card says why it has no score");
        assert_eq!(c["skip"]["app"].as_str(), Some("Spotify"));
        // the song plays on (or an app OnKey can't skip in): no offer
        assert!(card_finished(7, &t, None, false)["skip"].is_null());
        // played on from the pause: the card stays, its offer goes
        let mut up = Some(c);
        played_on(&mut up);
        assert!(up.as_ref().is_some_and(|c| c["skip"].is_null() && c["version"] == 7));
    }

    #[test]
    fn the_card_up_since_you_finished_gets_its_next_song_at_the_songs_end() {
        let t = |id: &str| crate::source::Track { id: id.into(), name: id.into(), ..Default::default() };
        // up since Finish now, its songs found
        let mut up = Some(card_finished(7, &t("a"), None, false));
        up.as_mut().unwrap()["suggestions"] = json!([{"track": {"id": "x"}, "reason": "favourite"}]);
        // the song ends, the next one is paused: the same card, with its next song and the songs it had
        at_end(&mut up, card(7, &t("a"), Some((&t("b"), true, true))));
        let c = up.as_ref().unwrap();
        assert_eq!((c["version"].as_u64(), c["next"]["track"]["id"].as_str(), c["next"]["paused"].as_bool()), (Some(7), Some("b"), Some(true)));
        assert_eq!(c["suggestions"][0]["track"]["id"].as_str(), Some("x"), "kept");
        // finished while paused, played on, and the app stopped at the song's end: no next song, and no offer left
        let mut up = Some(card_finished(7, &t("a"), Some("Spotify"), false));
        at_end(&mut up, card(7, &t("a"), None));
        assert!(up.as_ref().is_some_and(|c| c["next"].is_null() && c["skip"].is_null()));
        // no card up (a song sung to its end), or another take's: the new card
        let mut none = None;
        at_end(&mut none, card(8, &t("c"), Some((&t("d"), false, true))));
        assert_eq!(none.as_ref().unwrap()["version"].as_u64(), Some(8));
        let mut other = Some(card(7, &t("a"), None));
        other.as_mut().unwrap()["suggestions"] = json!([]);
        at_end(&mut other, card(8, &t("c"), None));
        assert!(other.as_ref().is_some_and(|c| c["version"] == 8 && c["suggestions"].is_null()));
    }

    #[test]
    fn sing_it_again_starts_the_song_over_where_the_app_is() {
        // the next song waits at its start: the app's previous track
        assert_eq!(again_in_app(Some((false, false, 0.0)), true), Some("previous_play"));
        // you finished the take and its song plays on (or is paused there, or the app stopped on it): started over,
        // not "previous" (which would be the song before it)
        assert_eq!(again_in_app(Some((true, true, 171.0)), true), Some("restart"));
        assert_eq!(again_in_app(Some((true, false, 171.0)), true), Some("restart"));
        assert_eq!(again_in_app(Some((true, false, 0.0)), false), Some("restart"), "YouTube too");
        // the next song plays on (not paused for the card), or is further in; an app with no previous track; no app
        assert_eq!(again_in_app(Some((false, true, 0.5)), true), None);
        assert_eq!(again_in_app(Some((false, false, 12.0)), true), None);
        assert_eq!(again_in_app(Some((false, false, 0.0)), false), None);
        assert_eq!(again_in_app(None, true), None);
    }

    #[test]
    fn a_card_you_closed_is_remembered_until_you_close_another() {
        // (`close` itself tells the window: here, what it remembers)
        *CLOSED.lock().unwrap() = Some(41);
        assert!(closed(41) && !closed(42));
    }

    #[test]
    fn the_next_song_is_paused_only_after_a_song_that_ended_by_itself_in_the_same_app_with_the_window_seen() {
        let d = 244.6;
        // read at 244.1 s, the change seen 0.3 s later: it ran out
        assert!(natural_end(d, 244.4));
        assert!(moved_on_follows(Mode::Sing, true, d, 244.1, 244.4, false, true, true));
        // skipped in the music app 3 s before the end, or Spotify's crossfade of 5 s: the music plays on, no card
        assert!(!natural_end(d, 241.9) && !natural_end(d, 239.6));
        assert!(!moved_on_follows(Mode::Sing, true, d, 241.6, 241.9, false, true, true));
        assert!(!moved_on_follows(Mode::Sing, true, d, 236.6, 236.9, false, true, true), "a crossfade of 8 s");
        // another app started playing as this one's song ended
        assert!(!moved_on_follows(Mode::Sing, true, d, 244.1, 244.4, false, false, true));
        // OnKey's window hidden, minimised or covered: the music plays on
        assert!(!moved_on_follows(Mode::Sing, true, d, 244.1, 244.4, false, true, false));
        // and all of `follows`: not sung, a first play, OnKey's own skip
        assert!(!moved_on_follows(Mode::Sing, false, d, 244.1, 244.4, false, true, true));
        assert!(!moved_on_follows(Mode::Learn, true, d, 244.1, 244.4, false, true, true));
        assert!(!moved_on_follows(Mode::Sing, true, d, 244.1, 244.4, true, true, true));
        assert!(!natural_end(0.0, 244.4));
    }

    #[test]
    fn a_play_you_asked_for_ends_the_cards_hold() {
        let before = Instant::now();
        assert!(!play_asked_since(Instant::now() + std::time::Duration::from_secs(3600)));
        play_asked();
        assert!(play_asked_since(before), "Space pressed while the next song's pause was landing");
        // a song that starts by itself after the app had stopped becomes the card's next song
        let t = |id: &str| crate::source::Track { id: id.into(), name: id.into(), ..Default::default() };
        let mut up = Some(card_finished(7, &t("a"), Some("YouTube"), false));
        set_next(&mut up, &t("b"), false, true);
        let c = up.unwrap();
        assert_eq!((c["next"]["track"]["id"].as_str(), c["next"]["paused"].as_bool(), c["skip"].is_null()), (Some("b"), Some(true), true));
        let mut none = None;
        set_next(&mut none, &t("b"), false, true);
        assert!(none.is_none(), "no card up: none made");
    }

    #[test]
    fn onkeys_own_skip_is_remembered_for_a_moment() {
        move_asked();
        assert!(move_just_asked());
    }

    #[test]
    fn three_songs_are_suggested_each_for_its_reason() {
        let rows = [
            row("just", Some((90, "2026-12-04T14:55:00")), true),
            row("good", Some((91, "2026-12-01T10:00:00")), false),
            row("low", Some((62, "2026-11-28T10:00:00")), false),
            row("lower_long_ago", Some((40, "2026-09-01T10:00:00")), false),
            row("old", Some((88, "2026-11-20T10:00:00")), false),
            row("fav", Some((95, "2026-12-02T10:00:00")), true),
        ];
        let s = pick(&rows, "just", "2026-12-04T15:00:00");
        assert_eq!(s.len(), 3);
        // the lowest latest score of the songs sung in the last month (not the 40 from three months ago)
        assert_eq!((s[0]["track"]["id"].as_str(), s[0]["reason"].as_str(), s[0]["score"].as_i64()), (Some("low"), Some("practise"), Some(62)));
        // the one not sung for longest
        assert_eq!((s[1]["track"]["id"].as_str(), s[1]["reason"].as_str(), s[1]["days"].as_i64()), (Some("lower_long_ago"), Some("while"), Some(94)));
        assert_eq!((s[2]["track"]["id"].as_str(), s[2]["reason"].as_str()), (Some("fav"), Some("favourite")));
    }

    #[test]
    fn never_the_song_just_sung_and_none_twice() {
        // one song is the lowest, the longest ago and a favourite: suggested once, for the first reason it fits
        let rows = [row("just", Some((50, "2026-11-01T10:00:00")), true), row("only", Some((60, "2026-11-20T10:00:00")), true)];
        assert_eq!(picked(&rows, "just"), pairs(&[("only", "practise")]));
        // the same library after singing the other one
        assert_eq!(picked(&rows, "only"), pairs(&[("just", "while")]), "50 was over a month ago: not 'recently'");
        // nothing else learned: no suggestions
        assert!(picked(&rows[..1], "just").is_empty());
        assert!(picked(&[], "just").is_empty());
    }

    #[test]
    fn a_small_or_fresh_library_gives_fewer() {
        // sung well and recently, no favourites: nothing to say about it
        assert!(picked(&[row("a", Some((92, "2026-12-03T10:00:00")), false)], "just").is_empty());
        // learned but never sung: offered where "not sung for a while" has no song
        let rows = [row("a", Some((92, "2026-12-03T10:00:00")), false), row("new", None, false), row("new2", None, true)];
        assert_eq!(picked(&rows, "just"), pairs(&[("new", "never"), ("new2", "favourite")]));
        // a song not learned enough to sing is never suggested
        let mut partly = row("partly", Some((30, "2026-12-03T10:00:00")), true);
        partly.ready = false;
        assert!(picked(&[partly], "just").is_empty());
    }

    #[test]
    fn favourites_take_turns_and_ties_go_to_the_librarys_first() {
        let rows = [row("f1", Some((90, "2026-12-03T10:00:00")), true), row("f2", Some((90, "2026-12-01T10:00:00")), true)];
        assert_eq!(picked(&rows, "just"), pairs(&[("f2", "favourite")]), "the favourite sung least recently");
        let rows = [row("a", Some((90, "2026-11-01T10:00:00")), false), row("b", Some((90, "2026-11-01T18:00:00")), false)];
        assert_eq!(picked(&rows, "just")[0], ("a".to_string(), "while".to_string()));
    }

    #[test]
    fn rows_take_each_songs_latest_sung_take() {
        let library = [json!({"track": {"id": "a", "name": "A"}, "ready": true, "favorite": true}),
                       json!({"track": {"id": "b", "name": "B"}, "ready": false, "favorite": false})];
        // (newest first, as History gives them; an unsung play-through isn't a take you sang)
        let takes = [json!({"track": {"id": "a"}, "recorded": "2026-12-03T10:00:00", "score": 0, "coverage": 0.02}),
                     json!({"track": {"id": "a"}, "recorded": "2026-12-02T10:00:00", "score": 71, "coverage": 0.8}),
                     json!({"track": {"id": "a"}, "recorded": "2026-11-02T10:00:00", "score": 95, "coverage": 0.9})];
        let r = rows(&library, &takes);
        assert_eq!(r[0], Row { track: json!({"id": "a", "name": "A"}), ready: true, favorite: true, last_score: Some(71),
                               scored_at: Some("2026-12-02T10:00:00".into()), last_sung: Some("2026-12-02T10:00:00".into()) });
        assert_eq!((r[1].ready, r[1].last_score, r[1].last_sung.clone()), (false, None, None));
    }

    #[test]
    fn a_barely_sung_take_is_no_score_to_practise_from() {
        // live, 4 Dec: "Practise this one: 4 last time", of a song joined in on for a few lines
        let lib = |ids: &[&str]| ids.iter().map(|id| json!({"track": {"id": id, "name": id}, "ready": true, "favorite": false})).collect::<Vec<_>>();
        let take = |id: &str, at: &str, score: i64, coverage: f64| json!({"track": {"id": id}, "recorded": at, "score": score, "coverage": coverage});
        // sung a little of it yesterday (4), properly a week before (66): its score is 66, and it was sung yesterday
        let takes = [take("a", "2026-12-03T10:00:00", 4, 0.15), take("a", "2026-11-26T10:00:00", 66, 0.8)];
        let r = rows(&lib(&["a"]), &takes);
        assert_eq!((r[0].last_score, r[0].scored_at.as_deref(), r[0].last_sung.as_deref()), (Some(66), Some("2026-11-26T10:00:00"), Some("2026-12-03T10:00:00")));
        let s = pick(&r, "just", "2026-12-04T15:00:00");
        assert_eq!((s[0]["reason"].as_str(), s[0]["score"].as_i64()), (Some("practise"), Some(66)));
        // only ever barely sung: no score, so never "practise" (it can still come up for another reason)
        let r = rows(&lib(&["b"]), &[take("b", "2026-12-03T10:00:00", 4, 0.15)]);
        assert_eq!((r[0].last_score, r[0].last_sung.as_deref()), (None, Some("2026-12-03T10:00:00")));
        assert!(pick(&r, "just", "2026-12-04T15:00:00").is_empty());
        // half the song sung and still a score of 4: a take that went wrong, not a song to practise
        let r = rows(&lib(&["c", "d"]), &[take("c", "2026-12-03T10:00:00", 4, 0.7), take("d", "2026-12-02T10:00:00", 55, 0.7)]);
        let s = pick(&r, "just", "2026-12-04T15:00:00");
        assert_eq!((s.len(), s[0]["track"]["id"].as_str(), s[0]["score"].as_i64()), (1, Some("d"), Some(55)));
    }

    #[test]
    fn days_between_dates() {
        assert_eq!(day_number("1970-01-01T00:00:00"), Some(0));
        assert_eq!(day_number("2026-12-04T15:00:00").unwrap() - day_number("2026-11-20T23:59:00").unwrap(), 14);
        assert_eq!(day_number("2024-03-01").unwrap() - day_number("2024-02-28").unwrap(), 2, "a leap year");
        assert_eq!(day_number("not a date"), None);
        assert_eq!(day_number(""), None);
    }

    #[test]
    fn a_card_names_the_song_sung_and_the_next() {
        let t = |id: &str| crate::source::Track { id: id.into(), name: id.into(), ..Default::default() };
        let c = card(7, &t("a"), Some((&t("b"), false, true)));
        assert_eq!((c["version"].as_u64(), c["track"]["id"].as_str(), c["next"]["track"]["id"].as_str()), (Some(7), Some("a"), Some("b")));
        assert_eq!((c["next"]["learned"].as_bool(), c["next"]["paused"].as_bool()), (Some(false), Some(true)));
        assert!(c["suggestions"].is_null(), "they follow, once History has been read");
        assert!(card(7, &t("a"), None)["next"].is_null());
        // the next song's cover, found later, is added once; a card with no next song is left as it is
        let mut up = Some(c);
        let with_art = crate::source::Track { art: Some("https://x/y.jpg".into()), ..t("b") };
        found_cover(&mut up, &t("c"));
        found_cover(&mut up, &with_art);
        assert_eq!(up.as_ref().unwrap()["next"]["track"]["art"].as_str(), Some("https://x/y.jpg"));
        not_paused(&mut up);
        assert_eq!(up.as_ref().unwrap()["next"]["paused"].as_bool(), Some(false));
        let mut none_next = Some(card(7, &t("a"), None));
        found_cover(&mut none_next, &with_art);
        not_paused(&mut none_next);
        assert!(none_next.unwrap()["next"].is_null());
    }
}
