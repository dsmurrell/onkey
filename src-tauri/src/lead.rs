//! The singer's line follows the lead where it took another voice: under a syllable bar, the pitch line sitting a
//! clear interval away from the bar's note (an octave, a harmony) while the separated singing also holds a voice
//! at that note. Two voices at once (a chorus doubled an octave up, a backing voice a third above): the line took
//! the louder, the bar (GAME's note for the syllable) the lead's. The line is kept, slides and wobble and all,
//! only moved to the voice the bar names; where the singing holds no voice near the bar, it stays as it was (it
//! may be the singer, and the bar wrong).
use crate::syllables::SyllableBar;

/// How far the line's median under a bar may be from the bar's note and still count as following it (semitones).
pub const AGREES: f32 = 2.5;
/// How near the bar's note another voice must be to be the one the bar names (semitones).
pub const WITHIN: f32 = 1.5;
/// How likely CREPE must find that voice to believe it's there (its peak probability).
pub const HEARD: f32 = 0.1;
/// The share of the bar's sung frames that must hold that voice for the line to move to it.
pub const MOST: f32 = 0.5;

/// Moves the line (`midi`, song frames) under each bar it left for another voice to the voice the bar names.
/// `near(f0, wanted)`: for the song frames from `f0`, one per entry of `wanted`, the pitch and probability of the
/// voice nearest `wanted` in the separated singing ((NaN, 0) where it has none, or the singing doesn't reach).
/// The number of bars whose line moved.
pub fn follow_bars(midi: &mut [f32], bars: &[SyllableBar],
                   mut near: impl FnMut(usize, &[f32]) -> Vec<(f32, f32)>) -> usize {
    let n = midi.len();
    let mut moved = 0;
    for (s, e, note, _) in bars {
        let (s, e) = ((*s).max(0) as usize, ((*e).max(0) as usize).min(n));
        if e < s + 5 {
            continue;
        }
        let sung: Vec<usize> = (s..e).filter(|&f| midi[f].is_finite() && midi[f] > 0.0).collect();
        if (sung.len() as f32) < 0.5 * (e - s) as f32 {
            continue;
        }
        let mut under: Vec<f32> = sung.iter().map(|&f| midi[f]).collect();
        if (crate::dsp::median(&mut under) - *note as f32).abs() < AGREES {
            continue;
        }
        let found = near(s, &vec![*note as f32; e - s]);
        let lead: Vec<(usize, f32)> = sung.iter()
            .filter_map(|&f| found.get(f - s).filter(|(m, p)| m.is_finite() && *p >= HEARD && (m - *note as f32).abs() <= WITHIN).map(|(m, _)| (f, *m)))
            .collect();
        if (lead.len() as f32) < MOST * sung.len() as f32 {
            continue;
        }
        for (f, m) in &lead {
            midi[*f] = *m;
        }
        // (frames with no voice near the bar, among ones that do: brought to their neighbours, as `track` smooths)
        let smooth = crate::dsp::nan_median_filter(&midi[s..e], 5);
        for &f in &sung {
            if (midi[f] - *note as f32).abs() > WITHIN && smooth[f - s].is_finite() {
                midi[f] = smooth[f - s];
            }
        }
        moved += 1;
    }
    moved
}

#[cfg(test)]
mod tests {
    use super::*;

    fn bar(s: i64, e: i64, note: i32) -> SyllableBar {
        (s, e, note, "la".to_string())
    }

    #[test]
    fn a_line_an_octave_above_its_bar_moves_to_the_voice_the_bar_names_and_keeps_its_wobble() {
        // the line took a voice an octave up (72), the singing also holds one at the bar's 60, wobbling
        let mut midi = vec![72.0f32; 100];
        let lead = |f0: usize, w: &[f32]| (0..w.len()).map(|j| (60.0 + 0.2 * (((f0 + j) % 4) as f32 - 1.5), 0.4)).collect();
        assert_eq!(follow_bars(&mut midi, &[bar(20, 60, 60)], lead), 1);
        assert!(midi[20..60].iter().all(|m| (m - 60.0).abs() < 0.5));
        assert!(midi[20..60].iter().any(|m| (m - 60.0).abs() > 0.1), "the singer's wobble is kept");
        assert!(midi[..20].iter().chain(&midi[60..]).all(|m| *m == 72.0), "nothing outside the bar moves");
    }

    #[test]
    fn a_line_stays_where_the_singing_holds_no_voice_near_its_bar() {
        let mut midi = vec![72.0f32; 100];
        let none = |_: usize, w: &[f32]| vec![(f32::NAN, 0.0); w.len()];
        assert_eq!(follow_bars(&mut midi, &[bar(20, 60, 60)], none), 0);
        // a voice there, but too faint to believe
        let faint = |_: usize, w: &[f32]| vec![(60.0, 0.05); w.len()];
        assert_eq!(follow_bars(&mut midi, &[bar(20, 60, 60)], faint), 0);
        assert!(midi.iter().all(|m| *m == 72.0));
    }

    #[test]
    fn a_line_on_its_bar_or_near_it_is_left_alone() {
        let mut midi = vec![61.0f32; 100];
        let asked = std::cell::Cell::new(false);
        let lead = |_: usize, w: &[f32]| { asked.set(true); vec![(60.0, 0.9); w.len()] };
        assert_eq!(follow_bars(&mut midi, &[bar(20, 60, 60)], lead), 0);
        assert!(!asked.get(), "the singing isn't even looked at");
        assert!(midi.iter().all(|m| *m == 61.0));
    }

    #[test]
    fn silence_under_a_bar_stays_silent() {
        // the line sung for half the bar only: the silent half isn't filled in
        let mut midi = vec![f32::NAN; 100];
        midi[20..45].iter_mut().for_each(|m| *m = 72.0);
        let lead = |_: usize, w: &[f32]| vec![(60.0, 0.5); w.len()];
        assert_eq!(follow_bars(&mut midi, &[bar(20, 60, 60)], lead), 1);
        assert!(midi[20..45].iter().all(|m| (m - 60.0).abs() < 0.01));
        assert!(midi[45..60].iter().all(|m| m.is_nan()));
    }
}
