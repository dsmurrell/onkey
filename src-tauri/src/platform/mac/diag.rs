//! What a tester's report needs beyond the shared logs: a panic's cause in the log (macOS's own crash reports and Console
//! cover the rest of what Windows' diag.rs logs).

/// How the last session ended, if it wasn't a quit (read before this session's first log line).
pub fn starting() -> Option<String> {
    install_crash_logging();
    None
}

/// A panic's message and place into the log before the thread goes, as on Linux and Windows. (Opened from the
/// Finder, OnKey's stderr goes nowhere: a panic on the engine's thread left the window waiting with nothing in
/// the log or in a problem report to say why. macOS's crash reports cover a crash, not a thread that stopped.)
fn install_crash_logging() {
    let before = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        // (written straight to the file, not through engine::log: a panic inside that, its lock held, would wait
        // on the lock here for ever)
        let line = format!("{} {}", crate::store::now_iso(), panic_line(info.payload(),
            info.location().map(|l| format!("{}:{}:{}", l.file(), l.line(), l.column())), std::thread::current().name()));
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(std::env::temp_dir().join("onkey.log")) {
            use std::io::Write;
            let _ = writeln!(f, "{line}");
        }
        crate::records::log_line(&line);
        before(info);
    }));
}

fn panic_line(payload: &(dyn std::any::Any + Send), at: Option<String>, thread: Option<&str>) -> String {
    let msg = payload.downcast_ref::<&str>().map(|s| s.to_string()).or_else(|| payload.downcast_ref::<String>().cloned())
        .unwrap_or_else(|| "(no message)".into());
    format!("panic in thread '{}' at {}: {msg}", thread.unwrap_or("unnamed"), at.unwrap_or_else(|| "?".into()))
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_panics_log_line_names_the_thread_the_place_and_the_message() {
        let p: Box<dyn std::any::Any + Send> = Box::new(String::from("index out of bounds"));
        assert_eq!(super::panic_line(&*p, Some("src/engine.rs:10:5".into()), Some("onkey-engine")),
                   "panic in thread 'onkey-engine' at src/engine.rs:10:5: index out of bounds");
        let p: Box<dyn std::any::Any + Send> = Box::new(3u8);
        assert_eq!(super::panic_line(&*p, None, None), "panic in thread 'unnamed' at ?: (no message)");
    }
}

/// Launched: what's worth logging about this computer once (nothing more here).
pub fn started(_previous: Option<String>) {}

/// Files a report adds from the logs it gathered (`logs`: that text): (name, contents, what it is).
pub fn report_files(_logs: &str) -> Vec<(String, String, String)> {
    Vec::new()
}

/// What a report's about.json says of this OS beyond the shared facts.
pub fn report_about(_about: &mut serde_json::Value) {}

/// (Each song's learning times aren't logged per stage here.)
pub const LEARN_TIMES: bool = false;
