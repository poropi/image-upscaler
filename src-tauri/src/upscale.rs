use regex::Regex;
use once_cell::sync::Lazy;

static PROGRESS_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"(\d+(?:\.\d+)?)\s*%").unwrap());

/// Returns the percent value (0.0..=100.0) parsed from a single stderr line,
/// or None if no percentage token is present.
pub fn parse_progress(line: &str) -> Option<f32> {
    let caps = PROGRESS_RE.captures(line)?;
    let raw: f32 = caps.get(1)?.as_str().parse().ok()?;
    Some(raw.min(100.0).max(0.0))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_simple_percent() {
        assert_eq!(parse_progress("12.34%"), Some(12.34));
    }

    #[test]
    fn parses_integer_percent() {
        assert_eq!(parse_progress("7%"), Some(7.0));
    }

    #[test]
    fn parses_with_surrounding_text() {
        assert_eq!(parse_progress("  progress: 50.0% done"), Some(50.0));
    }

    #[test]
    fn returns_none_for_unrelated_line() {
        assert_eq!(parse_progress("loading model"), None);
    }

    #[test]
    fn returns_none_for_empty() {
        assert_eq!(parse_progress(""), None);
    }

    #[test]
    fn clamps_above_100_to_100() {
        // Defensive: some builds emit 100.01 at end
        assert_eq!(parse_progress("100.5%"), Some(100.0));
    }
}
