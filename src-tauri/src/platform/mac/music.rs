//! Apple Music (the Music app) through its AppleScript interface: what's playing and where (by the track's
//! persistent ID), playback control, and playing a track from your library.
use super::applescript;
use crate::music::ID_PREFIX;
use crate::source::{Source, State, Track};

fn osa(script: &str) -> Option<String> {
    applescript::osa("Apple Music", script)
}

/// What Music is playing (fields separated by a character that can't appear in titles; its cover: music.rs).
/// Asking a running Music app never launches it; a stopped player (nothing loaded) is None.
pub fn state() -> Option<State> {
    let out = osa(r#"tell application "Music"
        set d to ASCII character 31
        set s to player state as string
        if s is "stopped" then return s
        return s & d & (persistent ID of current track) & d & (name of current track) & d & ¬
            (artist of current track) & d & (album of current track) & d & (duration of current track) & d & (player position)
    end tell"#)?;
    let f: Vec<&str> = out.split('\u{1f}').collect();
    if f.len() < 7 || f[1].is_empty() {
        return None;
    }
    Some(State {
        playing: f[0] == "playing",
        track: Track {
            id: format!("{ID_PREFIX}{}", f[1]),
            name: f[2].to_string(),
            artist: f[3].to_string(),
            album: f[4].to_string(),
            duration: f[5].replace(',', ".").parse().unwrap_or(0.0),
            art: None,
            link: None,
        },
        position: f[6].replace(',', ".").parse().unwrap_or(0.0),
        source: Source::Music,
    })
}

/// "restart", "next", "previous", "playpause", "pause", "play" or "pause_at_start".
pub fn control(action: &str) {
    if let Some(script) = control_script(action) {
        osa(&script);
    }
}

/// The script for `control`. Restart is from the top and playing, in one script: moved to 0 alone, a paused song
/// sat there, still paused (live, 4 Dec: the restart button pressed five times on a paused song, nothing heard).
fn control_script(action: &str) -> Option<String> {
    let cmd = match action {
        "restart" => return Some("tell application \"Music\"\nset player position to 0\nplay\nend tell".to_string()),
        // the song it just moved on to, held at its start for the end card (endcard.rs): paused first, so as little
        // of it as can be is heard, then put back to 0 (where it stays paused), in one script
        "pause_at_start" => return Some("tell application \"Music\"\npause\nset player position to 0\nend tell".to_string()),
        // the end card's "Play the next song" after a take finished while paused (endcard.rs): on to it, and playing
        "next_play" => return Some("tell application \"Music\"\nnext track\nplay\nend tell".to_string()),
        // the end card's "Sing it again" while the next song waits at its start: back to the song before, and playing
        // (the playlist stays as it was; lib.rs `sing_again_previous` checks it got there)
        "previous_play" => return Some("tell application \"Music\"\nprevious track\nplay\nend tell".to_string()),
        "next" => "next track",
        "previous" => "previous track",
        "playpause" => "playpause",
        "pause" => "pause",
        "play" => "play",
        _ => return None,
    };
    Some(format!(r#"tell application "Music" to {cmd}"#))
}

/// The position `state` gives is Music's own: always.
pub fn exact_position() -> bool {
    true
}

/// Jump to a position in the current track (seconds).
pub fn seek(seconds: f64) {
    osa(&format!("tell application \"Music\" to set player position to {:.2}", seconds.max(0.0)));
}

/// Play a track from your library by its id (tracks only streamed, not added to the library, can't be found);
/// false when Music didn't (not found, refused, or no answer). Music is started if it isn't running.
pub fn play_track(id: &str) -> bool {
    let Some(pid) = id.strip_prefix(ID_PREFIX) else { return false };
    if pid.is_empty() || !pid.chars().all(|c| c.is_ascii_alphanumeric()) {
        return false;
    }
    // (asked even while Music is left alone for not answering, as Spotify is: spotify.rs `play_track`)
    let done = applescript::osa_now("Apple Music", &format!(r#"tell application "Music" to play (some track of library playlist 1 whose persistent ID is "{pid}")"#)).is_some();
    if !done {
        crate::engine::log(&format!("Apple Music didn't play {id} (not in your library, or Music didn't answer)"));
    }
    done
}

#[cfg(test)]
mod tests {
    #[test]
    fn restart_goes_to_the_top_and_plays_in_one_script() {
        assert_eq!(super::control_script("restart").unwrap(), "tell application \"Music\"\nset player position to 0\nplay\nend tell");
        assert_eq!(super::control_script("next").unwrap(), r#"tell application "Music" to next track"#);
        assert!(super::control_script("dance").is_none());
        assert_eq!(super::control_script("pause_at_start").unwrap(), "tell application \"Music\"\npause\nset player position to 0\nend tell");
    }
}
