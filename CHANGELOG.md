# Changelog

## 0.3.3 · 2026-12-03

Learned songs line up sooner after a break, restarting a song early works, and songs no longer get stuck half-learned.

- Restarting a learned song in its first few seconds now starts it afresh, lined up straight away. Before, the restart wasn't noticed and the lyrics and notes ran on ahead of the music.
- Learned songs line up sooner after a break, when OnKey has been quiet for a while: OnKey corrected a start that was a second or two ahead, then undid its own correction. The correction now stays. On some songs the music app still reports a place a little ahead at first, and OnKey lines up from the music a few seconds in.
- Fix: if a song's first play was stopped or restarted early, OnKey could keep only that short bit, and set aside every later play that couldn't be lined up with it, so the song never got learned. A fuller play now replaces a bit too short to sing, as Learn again would; a song you can already sing is never replaced this way. A song that's stuck gets learned the next time you play it through.

All the details: https://singonkey.app/changelog/

## 0.3.2 · 2026-12-01

A Tuner for practising single notes, and a cleaner, steadier line for your voice.

- Tuner: a new page in the top bar. Sing or hum any note, with no song playing, and see which note it is and how many cents off you are. Click a note to hear it and aim for it, or practise patterns: five notes up and back, an arpeggio and an octave jump.
- A cleaner line for your voice on a learned song: held notes break up about half as often, stray specks from background noise are gone, and low notes are no longer drawn a fifth too high. At Relaxed the line settles on the note when you're close; at Steady and Pro it's drawn exactly where your voice is. Your score for a song is worked out just as before.
- A mic meter on a first play and in a blind take, where there are no notes to sing against, in place of the white line that followed your pitch.
- A note's bar goes red only when you sang it off the note, not when you sang it right but ended early.
- Fixes: with the music turned right down, a take on Bluetooth headphones is scored as usual (the notice over speakers can now be closed); a single no longer gets another artist's lyrics for a song with the same title; echo cancelling is always on, and its switch is gone; and a few scoring-level descriptions in French, Thai, Vietnamese and Chinese gave the wrong margin for full credit.

All the details: https://singonkey.app/changelog/

## 0.3.1 · 2026-11-11

Send feedback from inside OnKey, and lyrics that stay in time when their timings were made for another version of the song.

- Send feedback: the speech bubble in the top bar (also in Settings and on a take's page) sends a thumb and a few words to Daniel, who makes OnKey. It's sent when you press Send, or when you tap a thumb on a take's card.
- Lyrics timed for another version of a song, with a longer solo or at another speed, are now lined up with the singer when the song is learned. For a song you've already learned, choose Learn again.
- Challenge links are signed: a score changed in the link shows as not checked on singonkey.app.
- Audio interfaces: an input that carries the computer's own sound (a "loopback" input) is never used as your microphone.
- Fixes: "Finish and see your score" no longer stays on screen after YouTube moves on to the next video, and text fits its buttons and guides in every language.

All the details: https://singonkey.app/changelog/

## 0.3.0 · 2026-11-02

OnKey in 19 languages, lyrics that keep time in Spanish, Portuguese, Italian, French and German, and starter songs in your language.

- Choose your language from the globe in the top bar, on the welcome screen or in Settings. Six have full support, lyrics included (Spanish for Latin America and Spain, Portuguese, Italian, French, German); twelve more are early. All are machine translations you can help improve.
- Lyrics in Spanish, Portuguese, Italian, French and German now light up word by word in time with the singer; songs in Japanese, Chinese, Korean, Hindi and other scripts show their lines whole.
- Songs to try in your language, and clicking a starter song now plays it in Spotify, as a Library card does.
- A song with no lyrics says so, and "Look again" asks LRCLIB straight away; when LRCLIB is down, OnKey tells you and the notes carry on.
- The Mac menu bar, system prompts and the website (singonkey.app) are in your language too.
- Fixes: switching songs in Spotify is cleaner, the What's new dot shows only after an update, the microphone is chosen from OnKey's own menu, Report a problem no longer shrinks its text box, and a song's range line is peach when it doesn't simply fit.

All the details: https://singonkey.app/changelog/

## 0.2.0 · 2026-10-31

Scoring levels, your vocal range, Pause listening, and audio interfaces that just work.

- Scoring levels in Settings: Relaxed (as before), Steady and Pro. Vibrato is judged on the note's centre.
- Your vocal range from your takes, in History, with how each song fits it and a filter in the Library.
- Mark a stretch "Not the melody" on a take, such as a backing vocal, and it's left out of the song's score.
- Pause listening (⌘⇧P, the Live chip or the OnKey menu): OnKey hears nothing until you resume.
- Your voice is heard on whichever input of an audio interface your mic is on; virtual devices are listed apart.
- Challenge a friend to beat your score, Fade the guide on songs you know, and Learn a song again.
- Fixes: Play in the Library starts the song, quitting is instant, lyrics line up better, listening back stays in
  step after a skip, a paused song shows when it'll be scored, and long radio streams stop at 20 minutes.

All the details: https://singonkey.app/changelog/

## 0.1.0 · 2026-10-22

The first public release.

- Learns the melody of any song playing in Spotify, Apple Music or YouTube in Chrome, the first time you play it,
  on your Mac. Nothing is uploaded.
- Live pitch line against the singer's notes, with synced lyrics, a score for every take and the best bits marked.
- Takes to hear back, with your voice over the notes, and a short video of a take to share (your voice, no music).
- Starter songs and playlist, a library of learned songs, and an in-app updater.
