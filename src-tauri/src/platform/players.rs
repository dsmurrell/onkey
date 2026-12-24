//! "Other music apps" on Windows and Linux: which of the apps that tell the system what they play (a Windows media
//! session, an MPRIS player on Linux) can be chosen in Settings, and what OnKey knows each by. The engine names an
//! app by one text throughout (settings.json's `other_apps`, listening, the capture): on Windows the session's app
//! id when that's its program ("TunePlayer.exe"), on Linux "mpris:" and the player's name on the bus ("mpris:vlc").
//! The OS calls are in windows/player.rs and linux/player.rs; this is the plain text, so tested on macOS too.

/// The apps to list in Settings and offer on the Sing page, of those that say what they play (`seen`: the text OnKey
/// knows each by, its name, whether it says it's playing): the ones playing whose sound OnKey can hear on its own
/// (`sounds`), each once. As on the Mac, where the list is the apps playing sound now.
pub fn offered(seen: &[(String, String, bool)], sounds: impl Fn(&str) -> bool) -> Vec<(String, String)> {
    let mut out: Vec<(String, String)> = Vec::new();
    for (bundle, name, playing) in seen {
        if *playing && !out.iter().any(|(b, _)| b == bundle) && sounds(bundle) {
            out.push((bundle.clone(), name.clone()));
        }
    }
    out
}

/// The program a Windows media session's app id names (lower case, "tuneplayer.exe"), when it names one: a desktop
/// app that gives Windows no id of its own is known by its program, alone or after its folder. None for a Store app's
/// id ("Maker.App_1a2b3c!App") and for an id an app made up ("Chrome", a browser's): those name no program whose
/// sound could be captured.
#[cfg(any(windows, test))]
pub fn program(app_id: &str) -> Option<String> {
    let file = app_id.rsplit(['\\', '/']).next().unwrap_or("").trim().to_lowercase();
    (file.len() > 4 && file.ends_with(".exe") && !file.contains('!')).then_some(file)
}

/// A Windows app's name as shown, from its app id: its program's, without ".exe" ("TunePlayer.exe": "TunePlayer").
#[cfg(any(windows, test))]
pub fn program_name(app_id: &str) -> String {
    let file = app_id.rsplit(['\\', '/']).next().unwrap_or("").trim();
    file.get(..file.len().saturating_sub(4)).unwrap_or(file).to_string()
}

/// Whether the app behind a Windows media session can be chosen: (the text OnKey knows it by: its app id, its name).
/// Else why not, for the log; nothing to say (None) for an app OnKey knows by itself, which has its own switch in
/// Settings: a browser (`browser`: browsers.rs knows it), Spotify, Apple Music.
#[cfg(any(windows, test))]
pub fn windows_app(app_id: &str, browser: bool) -> Result<(String, String), Option<&'static str>> {
    let id = app_id.to_lowercase();
    // (as media.rs finds Spotify's and Apple Music's sessions: by a word in the app id, the Store's copies too)
    if browser || id.contains("spotify") || id.contains("applemusic") {
        return Err(None);
    }
    match program(app_id) {
        Some(p) if crate::platform::exes::known_program(&p) => Err(None),
        Some(_) => Ok((app_id.to_string(), program_name(app_id))),
        None => Err(Some("its app id names no program whose sound could be heard alone (a Store app, or an id the app gave itself)")),
    }
}

/// What starts the text OnKey knows a Linux player by.
#[cfg(any(target_os = "linux", test))]
pub const MPRIS: &str = "mpris:";

/// An MPRIS player's own name from its bus name: "vlc" for "org.mpris.MediaPlayer2.vlc" and for a second copy's
/// "org.mpris.MediaPlayer2.vlc.instance1234".
#[cfg(any(target_os = "linux", test))]
pub fn mpris_name(bus: &str) -> &str {
    let name = bus.strip_prefix("org.mpris.MediaPlayer2.").unwrap_or(bus);
    name.find(".instance").map_or(name, |i| &name[..i])
}

/// The text OnKey knows a Linux player by, from its bus name ("mpris:vlc").
#[cfg(any(target_os = "linux", test))]
pub fn mpris_bundle(bus: &str) -> String {
    format!("{MPRIS}{}", mpris_name(bus))
}

/// The player's own name that such a text stands for ("vlc"); None for any other app's.
#[cfg(any(target_os = "linux", test))]
pub fn mpris_of(bundle: &str) -> Option<&str> {
    bundle.strip_prefix(MPRIS).filter(|n| !n.is_empty())
}

/// Whether the app behind an MPRIS player can be chosen: (the text OnKey knows it by, its name: what it calls itself,
/// else its name on the bus). None for an app OnKey knows by itself: a browser (`browser`: browsers.rs knows it) or
/// Spotify (as mpris.rs finds its player).
#[cfg(any(target_os = "linux", test))]
pub fn linux_app(bus: &str, identity: &str, browser: bool) -> Option<(String, String)> {
    let name = mpris_name(bus);
    if browser || name.is_empty() || name.eq_ignore_ascii_case("spotify") {
        return None;
    }
    let shown = if identity.trim().is_empty() { name } else { identity.trim() };
    Some((mpris_bundle(bus), shown.to_string()))
}

/// Which of a Linux player's copies to follow (`playing`: each one's word, in the bus's order): one that plays, else
/// the first.
#[cfg(any(target_os = "linux", test))]
pub fn pick(playing: &[bool]) -> Option<usize> {
    playing.iter().position(|p| *p).or((!playing.is_empty()).then_some(0))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn seen(v: &[(&str, &str, bool)]) -> Vec<(String, String, bool)> {
        v.iter().map(|(b, n, p)| (b.to_string(), n.to_string(), *p)).collect()
    }

    #[test]
    fn the_apps_offered_are_playing_and_heard_on_their_own() {
        let all = seen(&[("TunePlayer.exe", "TunePlayer", true), ("FilmBox.exe", "FilmBox", false), ("Quiet.exe", "Quiet", true),
                         ("TunePlayer.exe", "TunePlayer", true)]);
        let heard = |b: &str| b != "Quiet.exe";
        assert_eq!(offered(&all, heard), vec![("TunePlayer.exe".to_string(), "TunePlayer".to_string())],
                   "not the paused one, not the one no sound comes from, and each once");
        assert!(offered(&all, |_| false).is_empty());
        assert!(offered(&[], |_| true).is_empty());
    }

    #[test]
    fn a_windows_app_id_names_its_program_or_none() {
        assert_eq!(program("TunePlayer.exe").as_deref(), Some("tuneplayer.exe"));
        assert_eq!(program(r"{6D809377-6AF0-444B-8957-A3773F02200E}\Tune Player\TunePlayer.exe").as_deref(), Some("tuneplayer.exe"));
        assert_eq!(program_name("TunePlayer.exe"), "TunePlayer");
        assert_eq!(program_name(r"C:\Apps\FilmBox64.EXE"), "FilmBox64");
        // a Store app's id, a browser's own, a hash (Firefox): no program named
        for id in ["Maker.TunePlayer_1a2b3c4d5e6f7!App", "Chrome", "MSEdge", "308046B0AF4A39CB", "", ".exe", "Maker.App_1a2b!Tune.exe"] {
            assert_eq!(program(id), None, "{id:?}");
        }
    }

    #[test]
    fn the_apps_onkey_knows_by_itself_are_never_other_apps() {
        // Windows: a desktop player is chosen by its app id; Spotify, Apple Music and the browsers are not
        assert_eq!(windows_app("TunePlayer.exe", false), Ok(("TunePlayer.exe".to_string(), "TunePlayer".to_string())));
        for (id, browser) in [("Spotify.exe", false), ("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify", false), ("AppleInc.AppleMusicWin_nzyj5cx40ttqa!App", false),
                              ("iTunes.exe", false), ("Chrome", true), ("308046B0AF4A39CB", true), ("msedge.exe", false)] {
            assert_eq!(windows_app(id, browser), Err(None), "{id}");
        }
        assert!(matches!(windows_app("Maker.TunePlayer_1a2b3c4d5e6f7!App", false), Err(Some(_))), "a Store app: said why in the log");
        // Linux: any player but Spotify's and a browser's
        assert_eq!(linux_app("org.mpris.MediaPlayer2.vlc.instance9", "VLC media player", false), Some(("mpris:vlc".to_string(), "VLC media player".to_string())));
        assert_eq!(linux_app("org.mpris.MediaPlayer2.mpv", " ", false), Some(("mpris:mpv".to_string(), "mpv".to_string())), "no name of its own: the bus's");
        assert_eq!(linux_app("org.mpris.MediaPlayer2.spotify", "Spotify", false), None);
        assert_eq!(linux_app("org.mpris.MediaPlayer2.spotify.instance12", "Spotify", false), None);
        assert_eq!(linux_app("org.mpris.MediaPlayer2.chromium.instance7", "Chromium", true), None);
        assert!(linux_app("org.mpris.MediaPlayer2.spotifyd", "Spotifyd", false).is_some(), "another program than the Spotify app");
    }

    #[test]
    fn a_linux_player_is_known_by_its_name_on_the_bus() {
        assert_eq!(mpris_name("org.mpris.MediaPlayer2.vlc"), "vlc");
        assert_eq!(mpris_name("org.mpris.MediaPlayer2.vlc.instance1234"), "vlc");
        assert_eq!(mpris_name("org.mpris.MediaPlayer2.io.example.Tunes"), "io.example.Tunes");
        assert_eq!(mpris_bundle("org.mpris.MediaPlayer2.mpv.instance77"), "mpris:mpv");
        assert_eq!(mpris_of("mpris:mpv"), Some("mpv"));
        assert_eq!(mpris_of(&mpris_bundle("org.mpris.MediaPlayer2.io.example.Tunes")), Some("io.example.Tunes"));
        // the apps OnKey knows by itself, and nothing, are no chosen player
        for b in ["com.spotify.client", "org.mozilla.firefox", "mpris:", ""] {
            assert_eq!(mpris_of(b), None, "{b:?}");
        }
        assert!(!crate::listen::known("mpris:vlc") && !crate::listen::known("TunePlayer.exe"), "never taken for an app with its own switch");
    }

    #[test]
    fn the_copy_of_a_player_that_plays_is_the_one_followed() {
        assert_eq!(pick(&[false, true, true]), Some(1));
        assert_eq!(pick(&[false, false]), Some(0), "none plays: the first, paused");
        assert_eq!(pick(&[]), None);
    }
}
