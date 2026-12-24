//! Which Windows program a macOS bundle id stands for (windows/procs.rs). The engine names apps by their macOS bundle
//! ids throughout (settings, records, the window); this is where they meet. Plain text, so tested on macOS too.

/// The program names (lower case, "spotify.exe") that a bundle id, or one under it ("com.google.Chrome.helper"),
/// means on Windows; none for "" or anything else.
pub fn exes_for(bundle: &str) -> &'static [&'static str] {
    const MAP: &[(&str, &[&str])] = &[
        ("com.spotify.client", &["spotify.exe"]),
        ("com.apple.Music", &["applemusic.exe", "itunes.exe"]),
        ("com.google.Chrome", &["chrome.exe"]),
        ("com.microsoft.edgemac", &["msedge.exe"]),
        ("org.mozilla.firefox", &["firefox.exe"]),
        ("com.brave.Browser", &["brave.exe"]),
        ("company.thebrowser.Browser", &["arc.exe"]),
        ("com.operasoftware.Opera", &["opera.exe"]),
        ("com.vivaldi.Vivaldi", &["vivaldi.exe"]),
    ];
    // (only a bundle id under an app's: the start of one, "" or "com", is no app, not the first in the list)
    MAP.iter().find(|(b, _)| bundle.starts_with(b)).map_or(&[], |(_, e)| e)
}

/// The program names that the text OnKey knows an app by means: a bundle id's (`exes_for`), or an app you chose in
/// Settings, known by its media session's app id, which names its program (platform/players.rs).
pub fn programs(bundle: &str) -> Vec<String> {
    let known = exes_for(bundle);
    if known.is_empty() {
        return crate::platform::players::program(bundle).into_iter().collect();
    }
    known.iter().map(|e| e.to_string()).collect()
}

/// Whether a program (lower case) is one of an app OnKey knows by itself (Spotify, Apple Music, the browsers: each
/// has its own switch in Settings), so never one of the "Other music apps".
pub fn known_program(program: &str) -> bool {
    crate::listen::APPS.iter().any(|(b, _)| exes_for(b).contains(&program))
}

#[cfg(test)]
mod tests {
    use super::{exes_for, known_program, programs};

    #[test]
    fn an_app_you_chose_is_its_own_program() {
        assert_eq!(programs("TunePlayer.exe"), vec!["tuneplayer.exe"]);
        assert_eq!(programs("com.spotify.client"), vec!["spotify.exe"]);
        assert_eq!(programs("com.apple.Music"), vec!["applemusic.exe", "itunes.exe"]);
        assert!(programs("Maker.TunePlayer_1a2b3c4d5e6f7!App").is_empty() && programs("").is_empty() && programs("com").is_empty());
        // Spotify's, Apple Music's and a browser's own programs are never offered as another app
        // (Opera and Vivaldi too on Windows, where listen.rs's list has them)
        for p in ["spotify.exe", "itunes.exe", "chrome.exe", "msedge.exe", "firefox.exe", "brave.exe"] {
            assert!(known_program(p), "{p}");
        }
        assert!(!known_program("tuneplayer.exe") && !known_program(""));
    }

    #[test]
    fn bundle_ids_map_to_programs() {
        assert_eq!(exes_for("com.spotify.client"), &["spotify.exe"]);
        assert_eq!(exes_for("com.google.Chrome"), &["chrome.exe"]);
        assert_eq!(exes_for("com.google.Chrome.helper"), &["chrome.exe"]);
        assert!(exes_for("com.example.nothing").is_empty());
    }

    #[test]
    fn no_bundle_or_the_start_of_one_is_no_app() {
        for b in ["", "com", "com.spotify", "com.apple.WebKit.GPU"] {
            assert!(exes_for(b).is_empty(), "{b:?}");
        }
    }
}
