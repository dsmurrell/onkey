//! An app you chose in Settings ("Other music apps") as an app that says itself what it plays: none does on macOS.
//! There is no "now playing" a Mac app can be asked without its own scripting, so a chosen app is followed by its
//! sound alone (listen.rs: Shazam names the song) and can't be controlled. Windows' and Linux's versions read the
//! app's media session or MPRIS player.
use crate::source::State;

/// (No chosen app says what it plays on macOS: listening names the song.)
pub fn state(_bundle: &str) -> Option<State> {
    None
}

/// (Nothing to send a chosen app on macOS.)
pub fn control(_action: &str) {}

pub fn seek(_seconds: f64) {}

/// A chosen app can't be controlled on macOS.
pub fn controls() -> bool {
    false
}

/// (Nothing is followed from it: the question never comes up.)
pub fn exact_position() -> bool {
    true
}
