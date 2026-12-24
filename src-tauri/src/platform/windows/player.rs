//! An app you chose in Settings ("Other music apps") on Windows, through its system media session: what it says it
//! plays and where, and its controls where it takes them. Any app that shows in Windows' own media controls (the
//! volume flyout) has one. Read as a browser's is (browsers.rs: the position run on from when it was seen to change,
//! OnKey's own clock when the app gives no timeline), named as Spotify's songs are here (an id made from the song's
//! names: no cleaning of titles, nothing looked up but the cover).
//!
//! Which apps: those whose session's app id names their program ("TunePlayer.exe": a desktop app that gave Windows no
//! id of its own), since that's what the sound is captured by (procs.rs). A Store app's session, or one under an id
//! the app made up, names no program: not offered (the log says so once).
//!
//! Never run on a real PC yet (written and type-checked on a Mac).
use std::sync::Mutex;
use std::time::Instant;

use super::browsers::{self, Clock};
use super::media;
use crate::platform::players;
use crate::source::{Source, State, Track};

/// The app asked about last: the text OnKey knows it by (its session's app id), whether it has a session now, and
/// what that last said.
#[derive(Default)]
struct Followed {
    bundle: String,
    there: bool,
    can_seek: bool,
    exact: bool,
    clock: Clock,
    /// the song logged last
    song: String,
}

static FOLLOWED: Mutex<Option<Followed>> = Mutex::new(None);

/// Log `msg` once under `key` (per run).
fn once(key: String, msg: impl FnOnce() -> String) {
    static SAID: Mutex<Vec<String>> = Mutex::new(Vec::new());
    let mut said = SAID.lock().unwrap_or_else(|e| e.into_inner());
    if !said.contains(&key) {
        said.push(key);
        drop(said);
        crate::engine::log(&msg());
    }
}

/// The apps that could be chosen and are playing now, for "Other music apps" in Settings and the Sing page's offer:
/// (the session's app id, the app's name). Those with a media session that says it's playing something, whose app
/// id names a program with sound playing (so OnKey can hear it alone); never Spotify, Apple Music or a browser.
pub fn playing() -> Vec<(String, String)> {
    let firefox = std::cell::OnceCell::new();
    let firefox_running = || *firefox.get_or_init(|| crate::source::app_running("org.mozilla.firefox"));
    let seen: Vec<(String, String, bool)> = media::sessions().into_iter().filter_map(|s| {
        match players::windows_app(&s.app, browsers::browser_of(&s.app, firefox_running).is_some()) {
            Ok((bundle, name)) => Some((bundle, name, s.playing)),
            Err(why) => {
                if let Some(why) = why {
                    once(format!("no:{}", s.app), || format!("other music apps: the media session of app id \"{}\" (\"{}\" by \"{}\") isn't offered: {why}", s.app, s.title, s.artist));
                }
                None
            }
        }
    }).collect();
    players::offered(&seen, |bundle| {
        let sounds = super::audio::app_sounding(bundle);
        if !sounds {
            once(format!("silent:{bundle}"), || format!("other music apps: \"{bundle}\" says it's playing, but no program of that name plays sound on the default output: not offered"));
        }
        sounds
    })
}

/// What the app you chose (`bundle`: its session's app id) says it plays and where; None when it has no session now,
/// or names nothing.
pub fn state(bundle: &str) -> Option<State> {
    let said = media::said_of(bundle);
    let now = Instant::now();
    let mut g = FOLLOWED.lock().unwrap_or_else(|e| e.into_inner());
    let f = g.get_or_insert_with(Followed::default);
    if f.bundle != bundle {
        *f = Followed { bundle: bundle.to_string(), ..Default::default() };
    }
    let Some(s) = said else {
        f.there = false;
        return None;
    };
    let id = media::media_id(crate::trackids::APP_MEDIA, &s.artist, &s.title, &s.album);
    let (position, exact) = f.clock.read(&id, &s, now);
    if !f.there {
        crate::engine::log(&format!("other music apps: following the media session of \"{bundle}\""));
    }
    f.there = true;
    f.can_seek = s.can_seek;
    f.exact = exact;
    if f.song != id {
        f.song.clone_from(&id);
        let timeline = if s.duration > 0.0 { format!("a timeline ({:.0} s long, at {:.1} s)", s.duration, s.position) } else { "no timeline".into() };
        let how = match (s.duration > 0.0, exact) {
            (true, true) => "from the app's timeline, run on from its last change",
            (true, false) => "from the app's timeline once it changes (it may be stale when first read); until then OnKey's alignment once learned",
            _ => "OnKey's own clock from when it began playing, then OnKey's alignment once learned",
        };
        crate::engine::log(&format!("other music apps: \"{bundle}\" gave title \"{}\", artist \"{}\", album \"{}\", {}, with {timeline}, seek {}; followed as {id}; position {how}",
                                    s.title, s.artist, s.album, if s.playing { "playing" } else { "paused" }, if s.can_seek { "allowed" } else { "not allowed" }));
    }
    // (the cover from Apple's iTunes Search, as Spotify's songs get theirs here: media.rs)
    let cover = crate::music::cover_cached(&id, &s.artist, &s.title);
    let (art, link) = cover.map_or((None, None), |c| (Some(c.art), c.link));
    Some(State {
        playing: s.playing,
        track: Track { id, name: s.title, artist: s.artist, album: s.album, duration: s.duration, art, link },
        position,
        source: Source::Other,
    })
}

/// The app followed (its session's app id) and whether it takes a new position, while it has a session.
fn followed() -> Option<(String, bool)> {
    FOLLOWED.lock().unwrap_or_else(|e| e.into_inner()).as_ref().filter(|f| f.there).map(|f| (f.bundle.clone(), f.can_seek))
}

/// "restart", "next", "previous", "playpause", "pause", "play"… to the app followed, as to a browser's session.
pub fn control(action: &str) {
    if let Some((app, can_seek)) = followed() {
        browsers::control_session(&app, can_seek, action);
    }
}

/// Jump to a position (seconds), where the app takes one.
pub fn seek(seconds: f64) {
    if let Some((app, _)) = followed().filter(|(_, can_seek)| *can_seek) {
        media::seek_app(&app, seconds);
    }
}

/// Whether the app listened to now is one you chose whose media session OnKey reads: its controls go there.
pub fn controls() -> bool {
    followed().is_some_and(|(app, _)| crate::listen::want_bundle() == Some(app.as_str()))
}

/// The position `state` gave last comes from the app's own timeline, seen current.
pub fn exact_position() -> bool {
    FOLLOWED.lock().unwrap_or_else(|e| e.into_inner()).as_ref().is_some_and(|f| f.exact)
}
