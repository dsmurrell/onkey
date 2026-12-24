# platform/

Everything OnKey asks of the OS, one folder per OS. Each folder has the same modules with the same functions;
`mod.rs` re-exports the current OS's (`pub use os::{…}`), so shared code calls `platform::shell::open(…)` with no
`#[cfg]`, and a missing function is a compile error rather than a silent fallback.

| module | what | macOS (`mac/`) | Windows (`windows/`) | Linux (`linux/`) |
|---|---|---|---|---|
| `spotify`, `music`, `youtube` | what the app plays, control, seek, play a track | AppleScript (`applescript.rs`), JavaScript in the browser's tab | one system media session reader (`media.rs`) for all three (`browsers.rs` for YouTube) | one MPRIS reader on the session D-Bus (`mpris.rs`; `browsers.rs` for YouTube); no Apple Music |
| `player` | an app you chose in Settings ("Other music apps") that says itself what it plays: state, control, seek | none does (followed by its sound alone) | its media session (`player.rs`, read as a browser's) | its MPRIS player (`player.rs`, read as Spotify's) |
| `shell` | open, reveal, clipboard, home, privacy settings | `open`, `open -R`, `pbcopy` | ShellExecute, Explorer, the clipboard API | `xdg-open`, the file manager's D-Bus, GTK's clipboard, the sound settings |
| `sys` | memory, CPU, machine, region, preferred languages, power, priority, user names, app running, fonts | sysctl, rusage, NSLocale, IOKit, QoS | registry, process APIs, Toolhelp (`procs.rs`), GetUserDefaultGeoName, GetUserPreferredUILanguages | /proc, /sys, /etc/os-release, LANG, LANGUAGE, nice (`procs.rs`) |
| `app` | menu, window buttons, Dock, OS-only events, report location | AppKit through Tauri | Tauri's decorations; no menu | as Windows |
| `diag` | report and log extras | nothing extra | crash logging, WebView2, mic switches, summary.txt | panic logging, WebKitGTK, the sound server, MPRIS players, summary.txt |
| `native` | the Swift library's C interface | `extern "C"` (native/*.swift) | the same functions in Rust (WASAPI, Media Foundation…) | the same functions in Rust (the sound server through the PulseAudio protocol, Symphonia) |
| `signature` | song signatures and their catalog | ShazamKit | landmark.rs | landmark.rs |
| `gpu` | where a model runs, CPU fallback | Core ML (`pitch::load_coreml`) | DirectML | the CPU |

Shared code keeps what's the same job everywhere: ids, covers, title cleaning, the stale-id check, song rules,
settings (spotify.rs, music.rs, youtube.rs, source.rs…). A function is in the platform only where the mechanism
differs, and each OS's version does only its own thing (no branches for the other OS inside).

Left in shared code on purpose (same job, small OS difference): store.rs's C time functions (Windows spells
`localtime_r` differently), report.rs's "Mac"/"PC" wording and its Windows profile-path redaction, listen.rs's app
list (Windows adds Opera and Vivaldi), takeaudio.rs's tests of each OS's AAC encoder (skipped on Linux, which has
none yet), and engine.rs's Windows-only "app vs sound" measurement (digest.rs, compiled on Windows and Linux).

"Other music apps" (Settings: any app you choose is followed) is shared code too: listen.rs follows whatever
`other_apps` in settings.json names, after the apps it knows. Two things are the platform's:
- the list of apps playing now that could be chosen (`native::onkey_sounding_apps`, through
  `capture::sounding_apps`): on the Mac the apps Core Audio says play sound; on Windows the apps with a media session
  playing, on Linux those with an MPRIS player playing, in both only those whose own sound OnKey finds too
  (`player::playing`), and never Spotify, Apple Music or a browser, which have their own switches;
- what a chosen app says itself (`player`): nothing on the Mac, where it's followed by its sound alone (Shazam names
  the song, no control). On Windows and Linux its media session or MPRIS player names the song and its place and
  takes play, pause, next, previous and seek where the app allows them: read like a browser's session (Windows) and
  like Spotify's player (Linux), as `Source::Other` with an id made from the song's names ("app:media-…"). What's
  kept as the app's `bundle` in settings.json is the session's app id on Windows ("TunePlayer.exe": only apps whose
  id names their program, which is what the capture finds their sound by) and "mpris:" with the player's name on
  Linux ("mpris:vlc": its sound is found by the program that owns that name on the bus). The plain-text rules are in
  platform/players.rs, tested on macOS.

Not handled for a chosen app, on purpose (nothing Spotify's path does either): a title that's a file's name, no
artist, a film in a video player (followed as a song; learning stops by itself only if it sounds like talking). Not
yet: Store apps on Windows (their app id names no program), Flatpak players on Linux (their bus name belongs to a
D-Bus proxy, so their sound isn't found). Neither has run on a real PC: see "Other music apps: hand tests" below.

## Adding an OS

Add a folder with every module `mod.rs` re-exports, then the two `#[cfg(target_os = …)]` lines in `mod.rs`
(`pub mod <os>;`, `use self::<os> as os;`). The compiler lists what's missing. `linux/` is the latest example: what
the OS can't do yet is a stand-in that fails the way the Swift function does (`native.rs`), so the engine carries on
without that part.

## Linux status (first version, 30 Oct 2026; review fixes the same night)

Built and tested by CI only (`.github/workflows/linux.yml`, Ubuntu 22.04): unit tests on PulseAudio, the Linux
audio tests again on PipeWire 0.3.48 (pipewire-pulse), clippy, the AppImage, and a launch check that opens the
AppImage on a virtual display with a session D-Bus and PulseAudio, checks the window loads and it stays up, then
makes a report. In CI, on both sound servers, OnKey captures only its own stream (per-app) and hears its tone, and on
PipeWire the demo and voice playback keep time with the wall clock. Nothing here has been run on a real Linux
desktop with a real music app yet.

What's real:
- Following songs: Spotify through its MPRIS player (Spotify's own ids, ads and episodes as `spotify:ad:` /
  `spotify:episode:` so the engine skips them as on the Mac, covers, play, pause, next, seek, a track opened by its
  `spotify:track:` link through OpenUri). Its position is run on from when Spotify's Position last changed (as for
  the browsers), and the log says, 10 s into each song, whether Spotify's own Position moved. YouTube and YouTube
  Music in Chrome, Chromium, Edge, Brave, Vivaldi, Opera and Firefox through the browser's MPRIS player (the song
  named from title and artist, as on Windows; KDE's plasma-browser-integration and playerctld copies left out;
  Restart in Firefox, which takes no position, is Previous). Apple Music: none (there's no app). Listening mode uses
  Windows' app list (Opera and Vivaldi in, no Safari or Arc to ask about).
- Audio: the sound server spoken to in the PulseAudio protocol (the `pulseaudio` crate, plain Rust: nothing to
  link, nothing for the AppImage to carry). PipeWire answers it through pipewire-pulse (the default on Ubuntu 22.10+,
  Fedora 34+, Debian 12 with GNOME…); PulseAudio itself does too. Capture is per-app: a record stream on the
  output's monitor tied to the music app's own playback stream (`direct_on_input`, what pavucontrol's per-app meters
  use), following the app to its next stream when one ends; if the server refuses that, the whole default output
  (its monitor) is heard instead, and the log says so. `ONKEY_LINUX_CAPTURE=system` forces the whole output. The
  mic is the chosen input (else the default), listed and metered for setup's mic check. The engine's device
  questions share one kept-open connection, answers kept for a second.
- OnKey's own sound (the demo song, a take played with the song): a playback stream at the output's own volume, its
  clock read from the server's latency reports; Windows' demo.rs and voice.rs unchanged apart from the decoder.
- Decoding takes, the demo song and anything else in Rust (Symphonia), with an .m4a's edit list followed (mp4.rs).
- Facts for the log and reports: distribution, kernel, session, desktop, GDK's real display (Wayland or X11) and
  GDK_BACKEND, the WebKit switches, WebKitGTK, the sound server and its devices, the MPRIS players and how each is
  installed (native, snap, flatpak), and per song how far the app's position was from the sound ("app vs sound", as
  on Windows: the number `HANDOFF` and MPRIS's accuracy need). Panics are logged. Reports (Settings → Report a problem) are saved to the
  Desktop (else the home folder) with a summary.txt, and shown in the file manager.
- Song signatures: landmark.rs, as Windows. The models run on the CPU.
- The window says "Linux", "this PC", the sound settings and the file manager where Windows' says Windows, and where
  a report was really saved.
- The clipboard ("Challenge a friend", the share clock) through GTK, the window's own toolkit: nothing to install.
- Links open with `xdg-open`, never holding the window more than a second; programs OnKey starts (the sound
  settings, a browser) get the environment without the AppImage's own GTK, GIO and library paths.
- Mini mode on Wayland: no app may place its window or keep it on top there, so the bar stays put (drag it) and the
  log says so once; on X11 it floats as on Windows. In practice the AppImage's GTK hook sets `GDK_BACKEND=x11`
  (CI's log: "display GdkX11Display (GDK_BACKEND x11…)"), so on a Wayland desktop OnKey runs under XWayland: mini mode
  floats, but the window can look soft at fractional scaling. Left as it is for now; `GDK_BACKEND=wayland
  ./OnKey_*.AppImage` runs it natively.

Stand-ins (fail the way the Swift functions do; the engine carries on without them):
- AAC encoding: takes' recordings stay WAV (about 5.8 MB a minute instead of 0.5 MB). The usual encoder, FDK AAC,
  has a licence to decide on first; an Opus or FLAC file would need the players and takeaudio.rs to take it.
- The share video (no video encoder yet), Shazam (Apple's: songs not learned are named by the music app), the
  development ear, wakes from sleep (logind's PrepareForSleep would do it), echo cancelling (off).
- The GPU: the models run on the CPU. ONNX Runtime could use CUDA or TensorRT (NVIDIA), ROCm or MIGraphX (AMD),
  OpenVINO (Intel) or WebGPU; each needs its own ONNX Runtime build and libraries shipped with the app, so none is
  built yet.
- Updates: latest.json has no `linux-x86_64` entry yet, so a Linux copy doesn't check at all (updater.rs
  `supported` is macOS only, as for Windows: else every check would fail). To ship Linux updates: build with
  `createUpdaterArtifacts` on, sign the AppImage, add `"linux-x86_64": {"signature": "<the .AppImage.sig>", "url":
  "<the .AppImage on the release>"}` to latest.json's `platforms` (the updater then replaces the AppImage file in
  place), and let `supported` say yes on Linux. Release scripts unchanged.

Needs a real Linux machine to check:
- Per-app capture of a real music app (CI checks it with OnKey's own stream on PulseAudio 15 and PipeWire 0.3.48),
  and how Chrome's and Firefox's streams come and go between videos; the gap between the music and the mic (the
  engine measures it); a real microphone (CI has none, so the mic channel is silence there).
- Spotify's MPRIS position (some older clients always said 0; the log says what it gave, once per song) and whether
  OpenUri plays a track or only shows it.
- The voice playback clock against the music (`HANDOFF` in voice.rs is 0 until measured).
- A blank window: WebKitGTK has two switches for it. OnKey sets `WEBKIT_DISABLE_DMABUF_RENDERER=1` itself when
  NVIDIA's driver is loaded and `WEBKIT_DISABLE_COMPOSITING_MODE=1` when there's no GPU device (/dev/dri: most VMs),
  unless already set (diag.rs). On Ubuntu 24.04, AppArmor's limit on unprivileged user namespaces can stop WebKit's
  sandbox ("bwrap: setting up uid map: Permission denied" in the terminal).
- Spotify's web player in a browser is followed as "YouTube in your browser" (named from its title and artist, no
  Spotify id); the desktop app is the one that's Spotify.

### For testers

Runs on 64-bit Intel/AMD Linux with glibc 2.35 or newer (built on Ubuntu 22.04): Ubuntu 22.04+, Debian 12+, Fedora
36+, Linux Mint 21+, Pop!_OS 22.04+, recent Arch. Needs a desktop with PipeWire (with pipewire-pulse) or PulseAudio,
which nearly every desktop has.

1. Download `OnKey_<version>_amd64.AppImage` (CI artifact `onkey-linux-<commit>`, a zip holding it, kept by runs on
   linux-port / lp-* and by hand; a push to develop builds it but keeps no artifact), then
   `chmod +x OnKey_*.AppImage` and run it (double-click, or `./OnKey_*.AppImage` in a terminal to see its output).
   If it says FUSE is missing: install `libfuse2` (Ubuntu 22.04: `sudo apt install libfuse2`; 24.04:
   `sudo apt install libfuse2t64`), or run it with `--appimage-extract-and-run`.
2. Play a song in the Spotify desktop app, or a music video in YouTube / YouTube Music in Chrome or Firefox (turn
   on "YouTube in your browser" in OnKey's Settings for that), and sing along with a microphone.
3. The first time, run it from a terminal (`./OnKey_*.AppImage`) and keep what it prints: a crash before OnKey's
   own log starts (GTK, FUSE, WebKit's sandbox) only shows there.
4. If the window is blank: try `WEBKIT_DISABLE_DMABUF_RENDERER=1 ./OnKey_*.AppImage`, then
   `WEBKIT_DISABLE_COMPOSITING_MODE=1 ./OnKey_*.AppImage`. On Ubuntu 24.04, if the terminal says "bwrap: setting up
   uid map: Permission denied", `sudo sysctl kernel.apparmor_restrict_unprivileged_userns=0` lets it run (until the
   next restart); tell us either way.
5. If OnKey doesn't hear the music: try `ONKEY_LINUX_CAPTURE=system ./OnKey_*.AppImage` (it then hears everything the
   computer plays, not only the music app) and tell us whether that helped.
6. Use the Spotify desktop app, not Spotify in a browser: Spotify's web player is followed as "YouTube in your
   browser", without Spotify's own song ids.

When something goes wrong: Settings → Report a problem saves `OnKey-report-<time>.zip` to the Desktop (or the home
folder when there's no Desktop folder; the dialog says which) and shows it; send that, with what the terminal
printed, and say: your distribution, whether you're on Wayland or X11 (Settings → About on GNOME), and how Spotify
and your browser are installed (from the distribution, Snap or Flatpak). The live log is `/tmp/onkey.log`; each
day's log is kept in `~/.local/share/audio.onkey.app/records/logs/` (OnKey's data folder: takes, songs learned,
settings).

### Other music apps: hand tests (Windows and Linux; never run on a real PC yet)

Windows: a desktop player that shows in Windows' media controls (the volume flyout names the song): QQ Music, NetEase
Cloud Music, PotPlayer, foobar2000, MusicBee, AIMP; VLC only shows there in its Store version, which isn't offered.
Linux: VLC, Rhythmbox, Strawberry, Audacious, mpv with the mpris plugin; installed from the distribution, not Flatpak.

1. Listening mode on (the default). Play a song in the player. Within about 10 s the Sing page offers "<app> is
   playing. Follow it?"; Settings → Other music apps lists it too ("Playing now"). Follow it.
2. The song's name and artist show as the player gives them, a take starts, the pitch line and (when found) lyrics
   run. A first play learns the song; play it again and the bars are there.
3. Pause and play from OnKey (Space), restart, the end card's "Sing it again", skip forward in a learned song: each
   happens in the player, or does nothing where the player takes no position (the log's "seek not allowed").
4. Play something else at the same time (a browser video, a game): OnKey must hear only the player.
5. Spotify playing too: Spotify is followed first; stop it and the player is followed.
6. Turn the app off in Settings: it's no longer followed, and listed again as one that could be.
7. A film in a video player, a file with no tags: say what OnKey did (it's followed as a song; nothing special is
   done yet).

Send the report (Settings → Report a problem) and say which player and version. In the log (Windows): "other music
apps: following the media session of …", "other music apps: \"…\" gave title …" (one per song: timeline, seek,
how the position is found), "capture (Windows): only <program> (pid …)" (not "everything the default output
plays"), "isn't offered: …" or "says it's playing, but no program of that name plays sound" for a player that never
appears. Linux: "MPRIS: players on the session bus now: …" at launch, "other music apps: following the MPRIS player
…", "MPRIS: <name> (…): …" (one per song), "capture (Linux): hearing only <program>'s stream #…, per-app" (not "the
whole output").
