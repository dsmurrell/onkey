//! An app you chose in Settings ("Other music apps") on Linux, through its MPRIS player: what it says it plays and
//! where, and its controls where it takes them. Nearly every Linux music player publishes one (VLC, Rhythmbox,
//! Strawberry, Audacious, Elisa…; mpv with its mpris plugin). Read as Spotify's is (mpris.rs: the same reader and
//! the same clock), named by an id made from the song's names; no cleaning of titles, nothing looked up but the
//! cover.
//!
//! The app is known by its player's name on the bus ("mpris:vlc"); its sound is captured by the program that owns
//! that name (/proc/<pid>/comm), as Spotify's is by "spotify" (pulse.rs). A player whose bus name belongs to another
//! program than the one playing the sound (a Flatpak's D-Bus proxy, a remote for a daemon) has no sound to hear: it
//! isn't offered.
//!
//! Never run on a real Linux desktop yet (written and type-checked on a Mac).
use std::sync::Mutex;
use std::time::Instant;

use super::browsers::{self, Clock};
use super::mpris::{self, Said};
use crate::platform::players;
use crate::source::{Source, State, Track};

/// The app asked about last: the text OnKey knows it by ("mpris:vlc"), the bus name of its player followed (None
/// when it has none now), and what that last said.
#[derive(Default)]
struct Followed {
    bundle: String,
    app: Option<String>,
    can_seek: bool,
    exact: bool,
    clock: Clock,
}

static FOLLOWED: Mutex<Option<Followed>> = Mutex::new(None);

/// The program that owns a bus name (lower case, as /proc/<pid>/comm says it: 15 characters at most).
fn program_of(bus: &str) -> Option<String> {
    let pid = mpris::pid_of(bus)?;
    let comm = std::fs::read_to_string(format!("/proc/{pid}/comm")).ok()?;
    Some(comm.trim().to_lowercase()).filter(|c| !c.is_empty())
}

/// The programs that own the players called `name` on the bus now ("vlc": one for each copy running), for hearing
/// the app's sound (procs.rs `programs`).
pub fn programs(name: &str) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for p in mpris::players().iter().filter(|b| players::mpris_name(b) == name).filter_map(|b| program_of(b)) {
        if !out.contains(&p) {
            out.push(p);
        }
    }
    out
}

/// The apps that could be chosen and are playing now, for "Other music apps" in Settings and the Sing page's offer:
/// (the text OnKey knows each by, its name). Those with an MPRIS player that says it's playing something, whose
/// program has a sound stream playing (so OnKey can hear it alone); never Spotify or a browser.
pub fn playing() -> Vec<(String, String)> {
    let seen: Vec<(String, String, bool)> = mpris::sessions().into_iter().filter_map(|s| {
        let about = format!("{} {} {} {}", players::mpris_name(&s.app), s.identity, s.desktop, program_of(&s.app).unwrap_or_default());
        let (bundle, name) = players::linux_app(&s.app, &s.identity, browsers::browser_of(&about).is_some())?;
        Some((bundle, name, s.playing))
    }).collect();
    players::offered(&seen, super::pulse::app_sounding)
}

/// What the app you chose (`bundle`: "mpris:vlc") says it plays and where; None when it has no player on the bus
/// now, or names nothing. Of several copies, one that plays.
pub fn state(bundle: &str) -> Option<State> {
    let name = players::mpris_of(bundle).unwrap_or("");
    let all: Vec<Said> = mpris::players().iter().filter(|b| !name.is_empty() && players::mpris_name(b) == name).filter_map(|b| mpris::read(b)).collect();
    let said = players::pick(&all.iter().map(|s| s.playing).collect::<Vec<_>>()).map(|i| all[i].clone());
    let now = Instant::now();
    let mut g = FOLLOWED.lock().unwrap_or_else(|e| e.into_inner());
    let f = g.get_or_insert_with(Followed::default);
    if f.bundle != bundle {
        *f = Followed { bundle: bundle.to_string(), ..Default::default() };
    }
    let Some(s) = said else {
        f.app = None;
        return None;
    };
    // what it says is playing (each change), as Spotify's is
    mpris::said_once(name, &s);
    let id = mpris::media_id(crate::trackids::APP_MEDIA, &s.artist, &s.title, &s.album);
    let (position, exact) = f.clock.read(&id, &s, now);
    if f.app.as_deref() != Some(s.app.as_str()) {
        crate::engine::log(&format!("other music apps: following the MPRIS player {} (\"{}\") as {bundle}", s.app, s.identity));
    }
    f.app = Some(s.app.clone());
    f.can_seek = s.can_seek;
    f.exact = exact;
    // (the cover from Apple's iTunes Search, as a browser's songs get theirs: a player's own is mostly a file here)
    let cover = crate::music::cover_cached(&id, &s.artist, &s.title);
    let (art, link) = cover.map_or((None, None), |c| (Some(c.art), c.link));
    Some(State {
        playing: s.playing,
        track: Track { id, name: s.title, artist: s.artist, album: s.album, duration: s.duration, art, link },
        position,
        source: Source::Other,
    })
}

/// The app followed (what OnKey knows it by, its player's bus name, whether it takes a new position), while it has
/// a player.
fn followed() -> Option<(String, String, bool)> {
    let g = FOLLOWED.lock().unwrap_or_else(|e| e.into_inner());
    let f = g.as_ref()?;
    Some((f.bundle.clone(), f.app.clone()?, f.can_seek))
}

/// "restart", "next", "previous", "playpause", "pause", "play"… to the app followed, as to a browser's player.
pub fn control(action: &str) {
    if let Some((_, app, can_seek)) = followed() {
        browsers::control_player(&app, can_seek, action);
    }
}

/// Jump to a position (seconds), where the app takes one.
pub fn seek(seconds: f64) {
    if let Some((_, app, _)) = followed().filter(|(_, _, can_seek)| *can_seek) {
        mpris::seek_app(&app, seconds);
    }
}

/// Whether the app listened to now is one you chose whose MPRIS player OnKey reads: its controls go there.
pub fn controls() -> bool {
    followed().is_some_and(|(bundle, _, _)| crate::listen::want_bundle() == Some(bundle.as_str()))
}

/// The position `state` gave last is the player's own, seen to move.
pub fn exact_position() -> bool {
    FOLLOWED.lock().unwrap_or_else(|e| e.into_inner()).as_ref().is_some_and(|f| f.exact)
}
