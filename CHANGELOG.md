# Changelog

## 0.3.8 · 2026-12-24

OnKey can follow any music app by listening to it, chooses a song's own lyrics over a remix's, and is dressed for Christmas.

- Follow any music app: when another app has been playing for a few seconds, the Sing page asks whether to follow it, and Settings has "Other music apps". OnKey follows by listening only: play, pause and skip in the app, or with your keyboard's play and pause keys.
- Lyrics: another version of a song (a remix, a live cut) now ranks below the song's own lyrics, and "Learn again" chooses the lyrics afresh.
- Finish on a take the speakers drowned out shows the end card with the reason, instead of an empty page.
- Christmas: a little snow and a hat on the logo through December, and until 26 December the songs to try are eight Christmas songs and carols that are easy to sing. "Seasonal look" in Settings turns it off.
- Fixes: a playlist's next song on Spotify could be learned with no name and no lyrics; a learned song you restarted could be learned again under another name.

All the details: https://singonkey.app/changelog/

## 0.3.7 · 2026-12-20

OnKey hears more of the singer, so songs learn with fewer gaps, and a song that learned badly now says so.

- Choruses and quiet parts: where the singer was buried in the mix or very quiet, OnKey often learned nothing, so there were lyrics but no notes to sing to. It now listens again to those lines and fills in most of them.
- Where several voices sing at once, the singer's line now moves to the voice the note bars follow, instead of sitting an octave or a harmony away.
- "Learned with gaps": a small amber mark beside the title of a song that learned badly, and on its card in the Library. Click it on the Sing page for the reason and a "Learn again" button.
- Songs you already have are checked once after the update, so the mark shows on those too. They stay as they were learned: to get the better version of one, choose Learn again and play it through once.
- Learning a song can take a little longer than before: about half a minute more on the songs we timed.

All the details: https://singonkey.app/changelog/

## 0.3.6 · 2026-12-10

The next lyric line waits in its own row, a song you stopped learning can be learned again, Challenge a friend is on the end card, and feedback can carry a problem report.

- Lyrics in two rows that the lines take in turn: the line to sing next is up whole in the other row while you sing this one, and stays where you read it. Its words still light as they're sung.
- Learn it: after "Stop learning and delete", the Sing page says "Not learning" for that song and has a "Learn it" button. It starts the song over and learns it on that play.
- Challenge a friend is on the end card, under your score (in green on a new best). A challenge link pasted into a chat shows its own picture.
- Send feedback can attach a problem report (a tick box, unticked every time): OnKey's log for the last three days, a summary of each play and your settings. Never lyrics, audio or song files.
- YouTube: a video started after a Spotify song's end card is followed; a second Chrome profile no longer hides the video that's playing; when a playlist moves on, the next video is no longer followed under the last one's name; starting a YouTube song no longer leaves the browser in front.
- Fixes: "Stop learning and delete" sticks (the song could start learning again at once); Play works at once after Spotify or Apple Music was slow to open; a Learning now card has its trash button on the card and keeps its cover while the song finishes learning; the end card's third panel slides in; the YouTube notice can be closed.

All the details: https://singonkey.app/changelog/

## 0.3.5 · 2026-12-07

Finish shows your score at once, takes that may not be you are set aside, and many fixes from a full review of the app.

- Finish on a learned song opens the What's next card straight away, over the song as it plays on. The old "Session finished" screen is gone, and Sing it again starts the song over in place.
- When a song you sang ends while you're on another page, OnKey no longer jumps to the Sing page: a small bar shows your score and leads to the card.
- Maybe not you: a take OnKey isn't sure was you (a song left playing while people talk, say) is kept and marked "Maybe not you". It doesn't count towards your best, your vocal range or Fade the guide until you press "It was me".
- The score at the top right says "Live score" while you sing, then shows the play's own score.
- The Tuner's note name no longer flashes between two notes or jumps an octave for a moment.
- "Check for Updates…" is in the OnKey menu, and "Check now" in Settings works again.
- Fixes: the window opens sooner at launch; the rest-your-voice reminder comes after about 20 minutes of singing and no longer counts songs being learned; headphones connected mid-song switch echo cancelling off; waking the Mac while a song is paused no longer shifts the take; a stray closing bracket in a lyric line no longer drops words; dialogs take the keyboard; History's trend line is in your language.

All the details: https://singonkey.app/changelog/

## 0.3.4 · 2026-12-05

When you've sung a song to its end, OnKey pauses the next one and shows how you did and what to sing next.

- What's next: after a learned song you sang plays to its end, the next song waits at its start and the Sing page shows your score, with your best and last time on the song, and three choices: Sing it again, the song your music app moved on to, or one of three songs from your library, each with a reason to sing it.
- No blip of the next song: Spotify and Apple Music are turned down for the last half second of the song, and their volume is put back as the next song is paused. In YouTube the next video should be paused too, though its start may be heard.
- Prefer the music to carry on? Settings → "At the end of a song you sang" → "Keep playing". Songs you didn't sing along to, and first plays, carry on as always. So does the music while OnKey's window is hidden: no card, mute or pause.
- Learning now: songs being learned show at the top of the Library, whatever the sort, filter or search, each with one progress bar that fills from the first play on.
- A take you restart before half the song has played is no longer scored or put in History. From halfway on it's kept, as before.
- Lyric words light up in time with the singer on many more learned songs (thanks to @altShiftDev for the fix, #4), and the next lyric line is larger.
- Fixes: restart now plays the song from the top when it was paused (in Spotify it sat paused at 0:00, and the paused take was scored a minute later); when a recording is in your library twice, OnKey no longer swaps between the two mid-song.

All the details: https://singonkey.app/changelog/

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
