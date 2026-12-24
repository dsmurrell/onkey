//! How well a song was learned, measured once when its syllable bars are made: how many sung lyric lines have no
//! singer line under them, and how many bars sit away from the line they were made from. A song that learned badly
//! (the singer not heard through whole sections, lyrics for another version, notes off) is marked "Learned with gaps"
//! in the app, with one reason and "Learn again".
//!
//! The measure is the one the threshold was chosen with, over a library of learned songs: changing it means choosing
//! the threshold again.

use serde::{Deserialize, Serialize};

/// A ready song scoring under this is marked "Learned with gaps".
pub const PARTLY_LEARNED_BELOW: f64 = 60.0;

/// Frames per second of the song's line (10 ms frames).
const FPS: f64 = 100.0;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Quality {
    /// 0..100: 100 × (1 − empty lines share) × (1 − bars off share)
    pub score: f64,
    /// sung lines with (almost) no singer line under them, of the sung lines counted
    pub empty_lines: usize,
    pub sung_lines: usize,
    /// bars more than 1.5 semitones from the median of the line under them, of the bars counted
    pub bars_off: usize,
    pub bars: usize,
    /// sung lines starting at or after the song's end (lyrics for another version of the song)
    pub past_end: usize,
    pub v: u32,
}

/// A lyric line that's sung: a letter or digit left once its bracketed parts, "( … )" and "[ … ]", are taken out.
pub fn sung(line: &str) -> bool {
    let c: Vec<char> = line.chars().collect();
    let mut i = 0;
    while i < c.len() {
        let close = match c[i] { '(' => Some(')'), '[' => Some(']'), _ => None };
        if let Some(end) = close.and_then(|e| c[i + 1..].iter().position(|x| *x == e)) {
            i += end + 2;
            continue;
        }
        // (`\w` in the measure: letters and digits in any script, and "_")
        if c[i].is_alphanumeric() || c[i] == '_' {
            return true;
        }
        i += 1;
    }
    false
}

fn voiced(m: f32) -> bool {
    m.is_finite() && m > 0.0
}

fn median(x: &mut [f64]) -> f64 {
    x.sort_by(|a, b| a.total_cmp(b));
    let n = x.len();
    if n % 2 == 1 { x[n / 2] } else { (x[n / 2 - 1] + x[n / 2]) / 2.0 }
}

/// The measure, from the song's stored line (`midi`, 10 ms frames), its lyric lines (start s, text) as saved and
/// its bars (start frame, end frame, MIDI note) as saved. None with under 4 lyric lines, or no line or bar counted.
pub fn measure(midi: &[f32], lyrics: &[(f64, String)], bars: &[(i64, i64, i64)]) -> Option<Quality> {
    if lyrics.len() < 4 {
        return None;
    }
    let n = midi.len() as i64;
    let (mut empty, mut sung_lines, mut past_end) = (0usize, 0usize, 0usize);
    for (i, (t, text)) in lyrics.iter().enumerate() {
        if !sung(text) {
            continue;
        }
        let next = lyrics.get(i + 1).map_or(t + 6.0, |l| l.0);
        let a = (t.max(0.0) * FPS) as i64;
        let e = (next.min(t + 6.0) * FPS) as i64;
        if a >= n - 50 {
            // starts at or after the song's end: nothing can be under it
            sung_lines += 1;
            empty += 1;
            past_end += 1;
            continue;
        }
        let e = e.min(n);
        if e - a < 80 {
            continue;
        }
        sung_lines += 1;
        let v = midi[a as usize..e as usize].iter().filter(|m| voiced(**m)).count();
        if (v as f64) / ((e - a) as f64) < 0.08 {
            empty += 1;
        }
    }
    let (mut off, mut counted) = (0usize, 0usize);
    for &(s, e, note) in bars {
        let (s, e) = (s.clamp(0, n) as usize, e.clamp(0, n) as usize);
        if e <= s {
            continue;
        }
        let mut seg: Vec<f64> = midi[s..e].iter().filter(|m| voiced(**m)).map(|m| *m as f64).collect();
        if seg.len() < 3 {
            continue;
        }
        counted += 1;
        if (median(&mut seg) - note as f64).abs() > 1.5 {
            off += 1;
        }
    }
    if sung_lines == 0 || counted == 0 {
        return None;
    }
    let score = 100.0 * (1.0 - empty as f64 / sung_lines as f64) * (1.0 - off as f64 / counted as f64);
    Some(Quality { score: (score * 10.0).round() / 10.0, empty_lines: empty, sung_lines, bars_off: off, bars: counted, past_end, v: 1 })
}

/// Whether a song is marked "Learned with gaps": it has a score under the threshold and is ready (learned through; a song
/// still learning, or asked to learn again, never is).
pub fn partly_learned(quality: &serde_json::Value, ready: bool) -> bool {
    ready && quality["score"].as_f64().is_some_and(|s| s < PARTLY_LEARNED_BELOW)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A song of `secs` seconds, the singer on `note` throughout except where `gaps` (s) say.
    fn line(secs: f64, note: f32, gaps: &[(f64, f64)]) -> Vec<f32> {
        (0..(secs * FPS) as usize).map(|i| {
            let t = i as f64 / FPS;
            if gaps.iter().any(|g| t >= g.0 && t < g.1) { f32::NAN } else { note }
        }).collect()
    }

    fn lyrics(times: &[f64]) -> Vec<(f64, String)> {
        times.iter().enumerate().map(|(i, t)| (*t, format!("line number {i}"))).collect()
    }

    /// a bar every second, on `note`
    fn bars(secs: f64, note: i64) -> Vec<(i64, i64, i64)> {
        (0..secs as i64).map(|s| (s * 100 + 10, s * 100 + 60, note)).collect()
    }

    #[test]
    fn a_clean_song_scores_100() {
        let midi = line(60.0, 60.0, &[]);
        let q = measure(&midi, &lyrics(&[5.0, 10.0, 15.0, 20.0, 25.0, 30.0]), &bars(60.0, 60)).unwrap();
        assert_eq!(q.score, 100.0);
        assert_eq!((q.empty_lines, q.sung_lines, q.bars_off, q.past_end), (0, 6, 0, 0));
        assert!(!partly_learned(&serde_json::json!(q), true));
    }

    #[test]
    fn chorus_lines_with_no_line_under_them_are_empty() {
        // the chorus (20-41 s) not heard: its 4 lines of 8 are empty
        let midi = line(60.0, 60.0, &[(20.0, 41.0)]);
        let q = measure(&midi, &lyrics(&[5.0, 10.0, 15.0, 20.0, 25.0, 30.0, 35.0, 45.0]), &bars(60.0, 60)).unwrap();
        assert_eq!((q.empty_lines, q.sung_lines), (4, 8));
        // (the bars over the gap have no line: not counted)
        assert_eq!(q.bars_off, 0);
        assert!((q.score - 50.0).abs() < 1e-9);
        assert!(partly_learned(&serde_json::json!(q), true));
        assert!(!partly_learned(&serde_json::json!(q), false), "never while it's still learning");
    }

    #[test]
    fn a_line_past_the_songs_end_is_empty() {
        let midi = line(60.0, 60.0, &[]);
        let q = measure(&midi, &lyrics(&[5.0, 10.0, 15.0, 20.0, 59.6, 70.0, 80.0]), &bars(60.0, 60)).unwrap();
        assert_eq!((q.empty_lines, q.sung_lines, q.past_end), (3, 7, 3));
    }

    #[test]
    fn bracket_only_lines_are_not_sung() {
        assert!(!sung("(Instrumental)"));
        assert!(!sung("[Chorus] (ooh)"));
        assert!(!sung(""));
        assert!(!sung("♪"));
        assert!(sung("(ooh) baby"));
        assert!(sung("Je t'aime"));
        assert!(sung("君の名は"));
        assert!(sung("(unclosed"), "an unclosed bracket isn't a bracketed part");
        // a bracketed line over a gap isn't counted, so it isn't empty either
        let midi = line(60.0, 60.0, &[(20.0, 30.0)]);
        let mut l = lyrics(&[5.0, 10.0, 15.0, 20.0, 30.0]);
        l[3].1 = "(Instrumental)".into();
        let q = measure(&midi, &l, &bars(60.0, 60)).unwrap();
        assert_eq!((q.empty_lines, q.sung_lines), (0, 4));
    }

    #[test]
    fn a_bar_an_octave_from_its_line_is_off() {
        let midi = line(60.0, 60.0, &[]);
        let mut b = bars(60.0, 60);
        for x in b.iter_mut().take(15) {
            x.2 = 72;
        }
        b[20].2 = 61;      // a semitone: not off
        let q = measure(&midi, &lyrics(&[5.0, 10.0, 15.0, 20.0]), &b).unwrap();
        assert_eq!((q.bars_off, q.bars), (15, 60));
        assert!((q.score - 75.0).abs() < 1e-9);
    }

    #[test]
    fn too_few_lines_or_nothing_counted_has_no_score() {
        let midi = line(60.0, 60.0, &[]);
        assert!(measure(&midi, &lyrics(&[5.0, 10.0, 15.0]), &bars(60.0, 60)).is_none());
        assert!(measure(&midi, &lyrics(&[5.0, 10.0, 15.0, 20.0]), &[]).is_none());
        let brackets: Vec<(f64, String)> = [5.0, 10.0, 15.0, 20.0].iter().map(|t| (*t, "[Chorus]".to_string())).collect();
        assert!(measure(&midi, &brackets, &bars(60.0, 60)).is_none(), "no sung line");
        // lines under 0.8 s apart aren't counted (the last runs 6 s, so it is)
        let q = measure(&midi, &lyrics(&[5.0, 5.2, 5.4, 5.6]), &bars(60.0, 60)).unwrap();
        assert_eq!(q.sung_lines, 1);
    }
}
