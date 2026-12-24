//! No blip of the next song before the end card (endcard.rs): the music app is muted for the very end of a song the
//! card will follow, so the moment of the next song that plays before OnKey's pause lands isn't heard. Its volume
//! is put back in the same request that pauses the next song at its start.
//!
//! Spotify and Apple Music on the Mac only (their AppleScript `sound volume`, 0-100; the app's own volume, not the
//! Mac's). Elsewhere nothing is muted and the pause is as it was.
//!
//! The order of things, for a learned song you sang (or finished in its outro) playing out in an app OnKey controls:
//!   - `ARM_BEFORE_S` before its end, the app's volume is read and remembered (`arm`): "armed";
//!   - `MUTE_BEFORE_S` before its end (by the app's own position, run on from when it was read), the volume is written
//!     down in settings.json (`end_mute`) and then set to 0 (`mute`). Only an armed song is muted: one you sought into
//!     its last moment never was, and a song that isn't about to end by itself is never muted;
//!   - the next song appears: paused, put back to its start and the volume restored, in one script (`pause_and_restore`).
//!
//! The volume is ALWAYS put back (`must_restore`, `restore`): when the next song hasn't appeared `RESTORE_AFTER_S`
//! after muting, when the app is paused, stopped or gone, when another song is there that the card's pause didn't
//! take, when the same song is somewhere else (you sought back) or playing again (repeat: as soon as it's seen
//! `ROUND_START_S` in), when listening is paused, and when OnKey quits. A restore that failed, or never ran (OnKey
//! crashed, the Mac lost power), is still written in settings.json: it's done at the next launch and tried again
//! every few seconds while the app runs (`restore_pending`), if the app is still at volume 0 (a volume you've set
//! since is yours). A song that can't be written down first isn't muted. Restores are sent even to an app OnKey is
//! leaving alone after it didn't answer.
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Instant;

use serde_json::{json, Value};

use crate::source::Source;

/// The app's volume is read this long before the song's end (s): the song is in its last seconds (endcard::END_NEAR_S).
pub const ARM_BEFORE_S: f64 = 5.0;
/// The app is muted this long before the song's end (s). The owner asked for about half a second; the request itself
/// takes about 0.1 s, and the position it's judged by is the app's own as last read (0.15-0.4 s ago), run on.
pub const MUTE_BEFORE_S: f64 = 0.6;
/// The next song hasn't appeared this long after muting (s): the volume is put back.
pub const RESTORE_AFTER_S: f64 = 3.0;

/// Where a song `duration` long is, at `pos`, for muting its end.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Phase {
    /// not in its last seconds (or its length isn't known, or it's well past its end: the position can't be trusted)
    Early,
    /// in its last `ARM_BEFORE_S`: the volume is read and remembered
    Arm,
    /// in its last `MUTE_BEFORE_S` (or up to a second past its length: lengths are rounded): muted, if armed
    Mute,
}

pub fn phase(duration: f64, pos: f64) -> Phase {
    let left = duration - pos;
    if duration <= 0.0 || left > ARM_BEFORE_S || left < -1.0 {
        Phase::Early
    } else if left > MUTE_BEFORE_S {
        Phase::Arm
    } else {
        Phase::Mute
    }
}

/// A song that played out and is back at its start is playing again (repeat), not about to give way to the next
/// one, once it's this far in (s): the volume goes back then, without waiting out endcard::END_ROUND_WAIT_S (at a
/// track change Spotify says the old track at 0:00, not further in).
pub const ROUND_START_S: f64 = 0.5;

/// Must the volume be put back now? The app was muted for the end of `muted_track` (`duration` long) `muted_s` ago;
/// `now`: what the music app says (track id, playing, position), None when it says nothing (the engine allows it a
/// second of that at a track change); `waiting`: that song played out and is back at its start, waited on for the
/// next one (endcard::came_round: still its end, until it's `ROUND_START_S` in: then it's on repeat).
/// Yes unless the muted song is still playing out its end. (The next song arriving for the end card is taken by the
/// card's own pause, which restores the volume itself, before this is asked.)
pub fn must_restore(muted_track: &str, now: Option<(&str, bool, f64)>, duration: f64, waiting: bool, muted_s: f64) -> bool {
    let Some((id, playing, pos)) = now else { return true };
    muted_s > RESTORE_AFTER_S || !playing || id != muted_track
        || if waiting { pos >= ROUND_START_S } else { phase(duration, pos) != Phase::Mute }
}

/// The AppleScript (inside `tell application`) that puts the app's volume back to `volume`. Spotify takes one off
/// what it's asked for (checked live, 4 Dec: at 69, asked for 69 it read 68, asked for 70 it read 69), but nothing
/// says it always will: asked for the volume itself, and for one more only if it then reads lower. One Apple event.
pub fn restore_script(volume: i64) -> String {
    let v = volume.clamp(1, 100);
    if v >= 100 {
        return "set sound volume to 100".to_string();
    }
    format!("set sound volume to {v}\nif sound volume < {v} then set sound volume to {}", v + 1)
}

/// The same, only if the app is silent now: for a restore left over from earlier (`restore_pending`). A volume
/// that isn't 0 was set since (by you, or by a restore that did get through), and is left as it is.
pub fn restore_if_silent_script(volume: i64) -> String {
    format!("if sound volume is 0 then\n{}\nend if", restore_script(volume))
}

/// What the app says when its volume is read to arm (`arm_script`): its volume, and whether it's set to repeat the
/// one song (then its end isn't muted: the same song plays on, and a mute would only make a hole in it). Spotify
/// doesn't say which kind of repeat is on, so it's never taken as repeating one here (`must_restore` ends its mute
/// half a second into the repeat instead).
pub fn read_armed(answer: &str) -> Option<(i64, bool)> {
    let mut parts = answer.trim().split('|');
    let volume = parts.next()?.trim().parse::<i64>().ok().filter(|v| (1..=100).contains(v))?;
    Some((volume, parts.next().is_some_and(|r| r.trim() == "one")))
}

fn arm_script(src: Source) -> &'static str {
    if src == Source::Music { "(sound volume as string) & \"|\" & (song repeat as string)" } else { "sound volume" }
}

/// The apps that can be muted here: Spotify and Apple Music, on the Mac.
pub fn supported(src: Source) -> bool {
    cfg!(target_os = "macos") && key(src).is_some()
}

#[derive(Debug, Clone, PartialEq)]
enum State {
    Idle,
    /// the volume as read, for the take `version` whose song is in its last seconds
    Armed { src: Source, volume: i64, version: u64 },
    /// muted for the end of `track`, since `at`; `volume` is what goes back
    Muted { src: Source, volume: i64, track: String, at: Instant },
}

static STATE: Mutex<State> = Mutex::new(State::Idle);
/// One request to the app at a time, so a mute and a restore asked close together land in the order they were asked.
static APP: Mutex<()> = Mutex::new(());
static PENDING_BUSY: AtomicBool = AtomicBool::new(false);

fn state() -> std::sync::MutexGuard<'static, State> {
    STATE.lock().unwrap_or_else(|e| e.into_inner())
}

/// The app's name in settings.json's `end_mute`; None for an app that's never muted.
fn key(src: Source) -> Option<&'static str> {
    match src {
        Source::Spotify => Some("spotify"),
        Source::Music => Some("music"),
        Source::YouTube | Source::Other | Source::Demo => None,
    }
}

/// The volume to put back, as written down in settings.json: (app, volume), if a restore is pending.
fn pending() -> Option<(Source, i64)> {
    pending_in(&crate::settings::get_value("end_mute"))
}

fn pending_in(v: &Value) -> Option<(Source, i64)> {
    let src = [Source::Spotify, Source::Music].into_iter().find(|s| key(*s) == v["app"].as_str())?;
    Some((src, v["volume"].as_i64().filter(|x| (1..=100).contains(x))?))
}

/// Tell the app something (AppleScript inside `tell application`); None when it didn't take it. `now`: sent even
/// while the app is being left alone after not answering (a restore mustn't wait a minute).
#[cfg(not(test))]
fn tell(src: Source, body: &str, now: bool) -> Option<String> {
    #[cfg(target_os = "macos")]
    {
        let (app, name) = if src == Source::Music { ("Apple Music", "Music") } else { ("Spotify", "Spotify") };
        let script = format!("tell application \"{name}\"\n{body}\nend tell");
        if now { crate::platform::mac::applescript::osa_now(app, &script) } else { crate::platform::mac::applescript::osa(app, &script) }
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (src, body, now);
        None
    }
}

/// (tests: what the app was told, in order, and what it answers: None, it doesn't)
#[cfg(test)]
static TOLD: Mutex<(Vec<String>, Option<&'static str>)> = Mutex::new((Vec::new(), Some("70")));
#[cfg(test)]
fn tell(src: Source, body: &str, _now: bool) -> Option<String> {
    let mut t = TOLD.lock().unwrap_or_else(|e| e.into_inner());
    t.0.push(format!("{}: {}", key(src).unwrap_or("?"), body.replace('\n', "; ")));
    t.1.map(String::from)
}

/// Off the engine's thread (an Apple event takes ~0.1 s, longer from a busy app); at once in tests.
fn off_thread(f: impl FnOnce() + Send + 'static) {
    if cfg!(test) {
        f();
    } else {
        std::thread::spawn(f);
    }
}

fn running(src: Source) -> bool {
    if cfg!(test) {
        return true;
    }
    if src == Source::Music { crate::music::running() } else { crate::spotify::running() }
}

/// Take `version`'s song is in its last seconds and the end card will follow it: read the app's volume, to mute its
/// very end (`mute`). A volume of 0 (you muted it yourself) is left alone, and so is a song set to repeat.
pub fn arm(src: Source, version: u64) {
    if !supported(src) {
        return;
    }
    off_thread(move || {
        let _one = APP.lock().unwrap_or_else(|e| e.into_inner());
        let Some((volume, repeating)) = tell(src, arm_script(src), false).as_deref().and_then(read_armed) else { return };
        if repeating {
            crate::engine::log(&format!("{} is set to repeat the song: its end isn't muted", src.name()));
            return;
        }
        let mut s = state();
        if *s == State::Idle || matches!(*s, State::Armed { .. }) {
            *s = State::Armed { src, volume, version };
        }
    });
}

/// Is the volume read for take `version` (`arm`)?
pub fn armed(version: u64) -> bool {
    matches!(*state(), State::Armed { version: v, .. } if v == version)
}

/// The song is no longer in its last seconds (you sought back): the volume read for it is forgotten, and read again
/// if it gets there again (it may have changed).
pub fn disarm() {
    let mut s = state();
    if matches!(*s, State::Armed { .. }) {
        *s = State::Idle;
    }
}

/// Mute the app for the very end of take `version`'s song (`track`), if it's armed: the volume to put back is
/// written down first, so it's restored even if OnKey doesn't live to do it (and if it can't be written down, the
/// app isn't muted). The mute itself reads the volume once more as it sets it to 0 (it may have changed since it
/// was armed): that's what goes back. True if it was muted.
pub fn mute(version: u64, track: &str) -> bool {
    let Some(name) = ({
        let s = state();
        match &*s {
            State::Armed { src, version: v, .. } if *v == version => key(*src),
            _ => None,
        }
    }) else { return false };
    let (src, volume) = {
        let mut s = state();
        let State::Armed { src, volume, .. } = *s else { return false };
        if crate::settings::try_set_value("end_mute", json!({"app": name, "volume": volume})).is_err() {
            crate::engine::log(&format!("{}: not muted for the song's last moment (its volume couldn't be written down first)", src.name()));
            *s = State::Idle;
            return false;
        }
        *s = State::Muted { src, volume, track: track.to_string(), at: Instant::now() };
        (src, volume)
    };
    crate::engine::log(&format!("{}: muted for the song's last moment (volume {volume}, put back as the next song is paused)", src.name()));
    off_thread(move || {
        let _one = APP.lock().unwrap_or_else(|e| e.into_inner());
        // (restored already, the request for it ahead of this one: nothing to mute)
        if !matches!(*state(), State::Muted { .. }) {
            return;
        }
        match tell(src, "set v to sound volume\nset sound volume to 0\nreturn v", false).and_then(|v| v.trim().parse::<i64>().ok()) {
            None => crate::engine::log(&format!("{} didn't take the mute", src.name())),
            // at 0 already (you muted it in the song's last seconds): nothing of OnKey's to put back
            Some(0) => {
                unmute();
                crate::settings::set_value("end_mute", Value::Null);
            }
            // changed since it was armed: what it was just now is what goes back
            Some(v) if v != volume && (1..=100).contains(&v) => {
                crate::settings::set_value("end_mute", json!({"app": name, "volume": v}));
                if let State::Muted { volume, .. } = &mut *state() {
                    *volume = v;
                }
            }
            Some(_) => {}
        }
    });
    true
}

/// The song the app is muted for, how long it is since, if it's muted.
pub fn muted() -> Option<(String, f64)> {
    match &*state() {
        State::Muted { track, at, .. } => Some((track.clone(), at.elapsed().as_secs_f64())),
        _ => None,
    }
}

/// A restore that didn't go through is said in the log once a minute at most (it's tried again every few seconds).
fn log_failed(src: Source, volume: i64) {
    static SAID: Mutex<Option<Instant>> = Mutex::new(None);
    let mut said = SAID.lock().unwrap_or_else(|e| e.into_inner());
    if said.map_or(true, |t| t.elapsed().as_secs() >= 60) {
        *said = Some(Instant::now());
        crate::engine::log(&format!("{} didn't take its volume back ({volume}): tried again shortly, and at the next launch", src.name()));
    }
}

/// Set the app's volume back (after `with`, the card's pause, in the same script) and, once it took it, forget the
/// restore written down. What goes back is what's written down (the mute's own reading of it), else `volume`. False
/// when the app didn't take it (the restore stays pending: `restore_pending`). Call with `APP` held.
fn set_back(src: Source, volume: i64, with: &str) -> bool {
    let volume = pending().filter(|p| p.0 == src).map_or(volume, |p| p.1);
    let script = restore_script(volume);
    let done = tell(src, &format!("{with}{script}"), true).is_some()
        // (the pause and the volume together didn't go through: the volume alone, once more)
        || (!with.is_empty() && tell(src, &script, true).is_some());
    if done {
        crate::settings::set_value("end_mute", Value::Null);
    } else {
        log_failed(src, volume);
    }
    done
}

/// Put the volume back now, if the app is muted (see `must_restore` for when), saying `why` in the log.
pub fn restore(why: &str) {
    let Some((src, volume)) = unmute() else { return };
    crate::engine::log(&format!("{}: volume put back to {volume} ({why})", src.name()));
    off_thread(move || {
        let _one = APP.lock().unwrap_or_else(|e| e.into_inner());
        set_back(src, volume, "");
    });
}

/// As OnKey quits, waited for: the volume put back if the app is muted now, and a restore still written down from
/// earlier done too (if the app is running and silent).
pub fn restore_blocking() {
    let was = unmute();
    let _one = APP.lock().unwrap_or_else(|e| e.into_inner());
    if let Some((src, volume)) = was {
        crate::engine::log(&format!("{}: volume put back to {volume} (OnKey is quitting)", src.name()));
        set_back(src, volume, "");
    } else if let Some((src, volume)) = pending().filter(|p| running(p.0)) {
        left_over(src, volume);
    }
}

/// No longer muted (or armed), as far as OnKey's own state goes: what to put back, if it was muted.
fn unmute() -> Option<(Source, i64)> {
    match std::mem::replace(&mut *state(), State::Idle) {
        State::Muted { src, volume, .. } => Some((src, volume)),
        _ => None,
    }
}

/// The end card's pause of the next song in `src`: if that app is muted, the volume to put back with the pause
/// (`pause_and_restore`), the mute being over as far as OnKey's state goes. None: not muted (the plain pause).
pub fn take_for_pause(src: Source) -> Option<i64> {
    let mut s = state();
    match &*s {
        State::Muted { src: m, volume, .. } if *m == src => {
            let v = *volume;
            *s = State::Idle;
            Some(v)
        }
        _ => None,
    }
}

/// Pause the song the app just moved on to, put it back to its start and put the volume back, in one script (what
/// `Source::control("pause_at_start")` does, with the volume). Call it off the engine's thread.
pub fn pause_and_restore(src: Source, volume: i64) {
    crate::engine::log(&format!("asked {} to pause_at_start, and its volume back to {volume}", src.name()));
    // (another song now, named afresh when it plays: as source.rs `control` says for the plain pause)
    crate::listen::moved(None);
    let _one = APP.lock().unwrap_or_else(|e| e.into_inner());
    set_back(src, volume, "pause\nset player position to 0\n");
}

/// A restore left over from earlier, done if the app is silent now; forgotten once the app took the question. Call
/// with `APP` held.
fn left_over(src: Source, volume: i64) -> bool {
    let done = tell(src, &restore_if_silent_script(volume), true).is_some();
    if done {
        crate::settings::set_value("end_mute", Value::Null);
        crate::engine::log(&format!("{}: a volume left muted earlier put back to {volume} (if it was still at 0)", src.name()));
    } else {
        log_failed(src, volume);
    }
    done
}

/// A restore written down and not done (OnKey quit or crashed while the app was muted, or the app didn't take it):
/// done now, if the app is running (asking one that isn't would open it), is still at volume 0, and isn't muted for
/// a song ending right now. Asked at launch and every few seconds.
pub fn restore_pending() {
    let Some((src, volume)) = pending() else { return };
    if matches!(*state(), State::Muted { .. }) || !running(src) || PENDING_BUSY.swap(true, Ordering::SeqCst) {
        return;
    }
    off_thread(move || {
        let _one = APP.lock().unwrap_or_else(|e| e.into_inner());
        // (muted again meanwhile for a song's end: that one's own restore follows)
        if !matches!(*state(), State::Muted { .. }) {
            left_over(src, volume);
        }
        PENDING_BUSY.store(false, Ordering::SeqCst);
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_end_is_muted_in_its_last_moment_only() {
        // a 244.6 s song
        let d = 244.6;
        assert_eq!(phase(d, 120.0), Phase::Early);
        assert_eq!(phase(d, 239.5), Phase::Early);
        assert_eq!(phase(d, 239.7), Phase::Arm, "its last 5 s: the volume is read");
        assert_eq!(phase(d, 243.9), Phase::Arm);
        assert_eq!(phase(d, 244.0), Phase::Mute, "0.6 s from the end");
        // read 0.3 s late (the app is asked every 0.15-0.4 s; the position is run on from the read): still muted in time
        assert_eq!(phase(d, 244.3), Phase::Mute);
        assert_eq!(phase(d, 245.2), Phase::Mute, "a length rounded down: a little past it");
        assert_eq!(phase(d, 246.0), Phase::Early, "well past its length: not to be trusted");
        assert_eq!(phase(0.0, 244.0), Phase::Early, "a song whose length isn't known is never muted");
    }

    #[test]
    fn the_volume_goes_back_unless_the_muted_song_is_still_ending() {
        let d = 244.6;
        // still playing out its last moment: stays muted
        assert!(!must_restore("a", Some(("a", true, 244.3)), d, false, 0.3));
        // back at its start, waited on for the next song (Spotify says so for one read): still its end
        assert!(!must_restore("a", Some(("a", true, 0.0)), d, true, 0.8));
        // …but half a second into it again, it's on repeat: back at once, not after the 1.5 s wait
        assert!(must_restore("a", Some(("a", true, 0.6)), d, true, 1.0));
        // the next song never appeared
        assert!(must_restore("a", Some(("a", true, 244.9)), d, false, 3.1));
        assert!(must_restore("a", Some(("a", true, 0.3)), d, true, 3.1));
        // you paused; the app stopped or quit; another song is there that the card's pause didn't take
        assert!(must_restore("a", Some(("a", false, 244.3)), d, false, 0.3));
        assert!(must_restore("a", None, d, false, 0.3));
        assert!(must_restore("a", Some(("b", true, 0.2)), d, false, 0.9));
        // you sought back, or it's on repeat and playing again
        assert!(must_restore("a", Some(("a", true, 100.0)), d, false, 0.3));
        assert!(must_restore("a", Some(("a", true, 2.1)), d, false, 1.6));
    }

    #[test]
    fn the_volume_is_asked_for_as_it_was_and_one_more_only_if_it_reads_lower() {
        assert_eq!(restore_script(69), "set sound volume to 69\nif sound volume < 69 then set sound volume to 70");
        assert_eq!(restore_script(100), "set sound volume to 100");
        assert_eq!(restore_if_silent_script(69), "if sound volume is 0 then\nset sound volume to 69\nif sound volume < 69 then set sound volume to 70\nend if");
    }

    #[test]
    fn a_song_on_repeat_or_an_app_already_silent_isnt_armed() {
        assert_eq!(read_armed("70"), Some((70, false)));
        assert_eq!(read_armed("70|off"), Some((70, false)));
        assert_eq!(read_armed("70|all"), Some((70, false)), "the playlist repeats: its songs still end");
        assert_eq!(read_armed("70|one"), Some((70, true)));
        assert_eq!(read_armed("0"), None, "you muted it yourself");
        assert_eq!(read_armed(""), None);
    }

    #[test]
    fn a_restore_written_down_is_read_back() {
        assert_eq!(pending_in(&json!({"app": "spotify", "volume": 69})), Some((Source::Spotify, 69)));
        assert_eq!(pending_in(&json!({"app": "music", "volume": 100})), Some((Source::Music, 100)));
        assert_eq!(pending_in(&Value::Null), None);
        assert_eq!(pending_in(&json!({"app": "spotify", "volume": 0})), None, "never restored to silence");
        assert_eq!(pending_in(&json!({"app": "vlc", "volume": 50})), None);
        assert_eq!((key(Source::YouTube), key(Source::Other), key(Source::Demo)), (None, None, None));
    }

    fn told() -> Vec<String> {
        std::mem::take(&mut TOLD.lock().unwrap().0)
    }

    fn answers(a: Option<&'static str>) {
        TOLD.lock().unwrap().1 = a;
    }

    const BACK_70: &str = "set sound volume to 70; if sound volume < 70 then set sound volume to 71";

    /// (one test: the mute's state is the process's)
    #[test]
    fn muted_is_always_followed_by_the_volume_going_back() {
        if !supported(Source::Spotify) {
            return;
        }
        *state() = State::Idle;
        crate::settings::set_value("end_mute", Value::Null);
        answers(Some("70"));
        told();
        // never armed (sought into the last moment): never muted
        assert!(!mute(7, "a") && muted().is_none() && told().is_empty());
        // armed for take 7 (the app says 70), muted at its end: written down first, and read again as it's muted
        arm(Source::Spotify, 7);
        assert!(armed(7) && !armed(8));
        assert!(!mute(8, "b"), "another take's volume isn't this one's");
        assert!(mute(7, "a"));
        assert_eq!(pending(), Some((Source::Spotify, 70)));
        assert_eq!(muted().map(|m| m.0), Some("a".to_string()));
        assert_eq!(told(), ["spotify: sound volume", "spotify: set v to sound volume; set sound volume to 0; return v"]);
        // the next song arrives: paused, at its start, volume back, in one script; nothing left pending
        let v = take_for_pause(Source::Spotify).unwrap();
        assert!(muted().is_none());
        pause_and_restore(Source::Spotify, v);
        assert_eq!(told(), [format!("spotify: pause; set player position to 0; {BACK_70}")]);
        assert_eq!(pending(), None);
        restore("nothing to do");
        assert!(told().is_empty(), "not muted: nothing is asked");

        // sought back out of the last seconds: the volume read is forgotten, and no mute follows
        arm(Source::Spotify, 8);
        disarm();
        assert!(!armed(8) && !mute(8, "b"));
        // turned down to 55 between the read and the mute: 55 is what goes back
        arm(Source::Spotify, 9);
        answers(Some("55"));
        assert!(mute(9, "c"));
        assert_eq!(pending(), Some((Source::Spotify, 55)));
        assert!(take_for_pause(Source::Music).is_none(), "another app's pause doesn't take it");
        told();
        restore("the next song didn't come");
        assert_eq!(told(), ["spotify: set sound volume to 55; if sound volume < 55 then set sound volume to 56"]);
        assert!(muted().is_none() && pending().is_none());
        // silenced by you between the read and the mute: nothing of OnKey's to put back
        answers(Some("70"));
        arm(Source::Spotify, 10);
        answers(Some("0"));
        assert!(mute(10, "d"));
        assert!(muted().is_none() && pending().is_none());

        // the app doesn't answer the restore: it stays written down, and is done once it answers (or at the next
        // launch), if the app is still silent
        answers(Some("70"));
        arm(Source::Spotify, 11);
        assert!(mute(11, "e"));
        told();
        answers(None);
        pause_and_restore(Source::Spotify, take_for_pause(Source::Spotify).unwrap());
        assert_eq!(told().len(), 2, "the pause with the volume, then the volume alone");
        assert_eq!(pending(), Some((Source::Spotify, 70)));
        answers(Some(""));
        restore_pending();
        assert_eq!(told(), [format!("spotify: if sound volume is 0 then; {BACK_70}; end if")]);
        assert_eq!(pending(), None);

        // OnKey quit or crashed while muted: only the note in settings.json is left, and the next launch acts on it
        answers(Some("70"));
        arm(Source::Spotify, 12);
        assert!(mute(12, "f"));
        *state() = State::Idle;
        told();
        restore_pending();
        assert_eq!(told(), [format!("spotify: if sound volume is 0 then; {BACK_70}; end if")]);
        assert_eq!(pending(), None);
        // quitting while muted puts it back before going; quitting with a restore left over does that one
        arm(Source::Spotify, 13);
        assert!(mute(13, "g"));
        told();
        restore_blocking();
        assert_eq!(told(), [format!("spotify: {BACK_70}")]);
        assert!(muted().is_none() && pending().is_none());
        crate::settings::set_value("end_mute", json!({"app": "spotify", "volume": 70}));
        restore_blocking();
        assert_eq!(told(), [format!("spotify: if sound volume is 0 then; {BACK_70}; end if")]);
        assert_eq!(pending(), None);
    }
}
