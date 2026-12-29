//! What the app hears from the page in its window, and when it shows No connection.
//!
//! The app asks the page; the page can never call the app. So a game, which runs in a frame of its own on another address, has nothing
//! to call either (spec, "Games never touch the native parts"). Tauri can't tell a frame from its page on Linux, which is why nothing is
//! ever opened to pages from the web.
use serde::Deserialize;
use std::time::{Duration, Instant};

/// How long a page may take before the app checks the connection.
const PATIENCE: Duration = Duration::from_secs(5);
/// More than this at once is a fault, not news.
const MOST: usize = 5;

#[derive(Debug, Default, Deserialize, PartialEq)]
#[serde(default)]
pub struct Page {
    pub address: String,
    /// Whether Ruken's own page stands there, not the browser's own words about an error.
    pub ruken: bool,
    pub asks: Vec<Ask>,
}

#[derive(Clone, Debug, Deserialize, PartialEq)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Ask {
    /// A notice from the computer itself.
    Notify { title: String, body: String },
    /// An address for the person's own browser.
    Open { address: String },
    /// Full screen, or back from it.
    Full,
    /// The computer's Wi-Fi settings. Only the app's own page asks for them.
    Wifi,
}

/// Reads the page's answer. What isn't one, such as another site's page, says nothing.
pub fn read(answer: &str) -> Page {
    let mut page: Page = serde_json::from_str(answer).unwrap_or_default();
    page.asks.truncate(MOST);
    page
}

/// A notice's words, on one line and not too long.
pub fn short(words: &str, most: usize) -> String {
    words.split(|c: char| c.is_whitespace() || c.is_control()).filter(|word| !word.is_empty()).collect::<Vec<_>>().join(" ").chars().take(most).collect()
}

/// Counts how long the window has had no page to show.
#[derive(Default)]
pub struct Patience {
    since: Option<Instant>,
}

impl Patience {
    /// Whether it's time to check the connection. `fine` is a page that is there, whoever's it is.
    pub fn over(&mut self, fine: bool, now: Instant) -> bool {
        if fine {
            self.since = None;
            return false;
        }
        now.duration_since(*self.since.get_or_insert(now)) >= PATIENCE
    }

    pub fn again(&mut self) {
        self.since = None;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_what_the_page_says() {
        let page = read(r#"{"address":"https://ruken.io/feed","ruken":true,"asks":[{"kind":"notify","title":"A","body":"B"},{"kind":"open","address":"https://x.com/"},{"kind":"wifi"}]}"#);
        assert!(page.ruken);
        assert_eq!(page.asks, [Ask::Notify { title: "A".into(), body: "B".into() }, Ask::Open { address: "https://x.com/".into() }, Ask::Wifi]);
    }

    #[test]
    fn anything_else_says_nothing() {
        for answer in ["", "null", "7", "\"hi\"", r#"{"asks":[{"kind":"run","command":"ls"}]}"#, r#"{"ruken":"yes"}"#] {
            assert_eq!(read(answer), Page::default(), "{answer}");
        }
    }

    #[test]
    fn a_page_that_asks_too_much_is_cut_short() {
        let many = vec![r#"{"kind":"wifi"}"#; 50].join(",");
        assert_eq!(read(&format!(r#"{{"asks":[{many}]}}"#)).asks.len(), MOST);
    }

    #[test]
    fn a_notice_is_one_short_line() {
        assert_eq!(short("  Moss\nRunner\u{7} is out ", 80), "Moss Runner is out");
        assert_eq!(short("ééééé", 3), "ééé");
    }

    #[test]
    fn a_page_gets_its_time_and_a_good_one_starts_it_over() {
        let start = Instant::now();
        let at = |seconds| start + Duration::from_secs(seconds);
        let mut patience = Patience::default();
        assert!(!patience.over(false, at(0)));
        assert!(!patience.over(false, at(4)));
        assert!(patience.over(false, at(5)));
        assert!(!patience.over(true, at(6)));
        assert!(!patience.over(false, at(7)));
        assert!(patience.over(false, at(12)));
        patience.again();
        assert!(!patience.over(false, at(13)));
    }
}
