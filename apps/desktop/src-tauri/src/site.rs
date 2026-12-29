//! Where an address may open: in Ruken's window, or in the person's own browser.
use std::time::{Duration, Instant};
use tauri::Url;

const RUKEN: &str = "https://ruken.io";

/// Pages of others that Ruken sends someone to and gets them back from, with their sign-in. In another browser they would come back signed out.
pub const THERE_AND_BACK: [&str; 2] = ["didit.me", "github.com"];

/// Whether a page of theirs is one Ruken sends someone to. A maker's link to their own GitHub, through /out/ or not, is a page like any
/// other. Where the sign-in leads after that is GitHub's to say.
fn begins(url: &Url) -> bool {
    let github = url.host_str().is_some_and(|host| host == "github.com" || host.ends_with(".github.com"));
    let path: Vec<_> = url.path_segments().into_iter().flatten().collect();
    !github || matches!(path[..], ["login" | "sessions", ..] | ["apps", _, "installations", ..] | ["settings", "installations", ..] | ["organizations", _, "settings", "installations", ..])
}

/// What the person's own computer may be asked to open.
const OUTSIDE: [&str; 5] = ["https", "http", "mailto", "sms", "tel"];

/// How long a page that stands is not trusted after another was sent for. It ends by itself, as a file to download leaves the page
/// standing too. Longer than `watch::PATIENCE`, so the connection is checked once.
const LEAVING: Duration = Duration::from_secs(8);

/// Longer than any address of Ruken's.
const LONGEST: usize = 2_000;

#[derive(Debug, PartialEq)]
pub enum Place {
    /// Ruken's own page.
    Ruken,
    /// A page the app carries, such as No connection.
    App,
    /// Somebody else's page that leads back here.
    ThereAndBack,
    /// Anything else. It never stays in Ruken's window.
    Elsewhere,
}

#[derive(Clone)]
pub struct Site {
    home: Url,
}

impl Site {
    /// ruken.io. Only a debug build can be pointed at another site, for the app's own tests.
    pub fn new() -> Self {
        let test = if cfg!(debug_assertions) { std::env::var("RUKEN_APP_SITE").ok() } else { None };
        let address = test.unwrap_or_else(|| RUKEN.into());
        Self::at(&address)
    }

    /// The app opens on the feed. The website's front page is for people who don't have Ruken yet (owner, 2026-12-29).
    fn at(address: &str) -> Self {
        Self { home: Url::parse(address).and_then(|site| site.join("/feed")).expect("the site's address") }
    }

    pub fn home(&self) -> Url {
        self.home.clone()
    }

    /// The name and port to knock on when a page doesn't come.
    pub fn door(&self) -> (String, u16) {
        (self.home.host_str().unwrap_or_default().into(), self.home.port_or_known_default().unwrap_or(443))
    }

    pub fn place(&self, url: &Url) -> Place {
        if url.origin() == self.home.origin() {
            return Place::Ruken;
        }
        // Windows serves the app's own pages from a made-up http name.
        if matches!(url.scheme(), "tauri" | "about") || (url.scheme() == "http" && url.host_str() == Some("tauri.localhost")) {
            return Place::App;
        }
        let host = url.host_str().unwrap_or_default();
        let known = THERE_AND_BACK.iter().any(|name| host == *name || host.strip_suffix(name).is_some_and(|rest| rest.ends_with('.')));
        if url.scheme() == "https" && known { Place::ThereAndBack } else { Place::Elsewhere }
    }

    /// The page a `ruken://` link names. It can only ever be a page of Ruken's. Write links as the page's own address with `ruken` for
    /// `https`: `ruken://ruken.io/@fern`. In `ruken://@fern` the computer takes the @ for a sign-in and drops it.
    pub fn linked(&self, link: &str) -> Option<Url> {
        if link.len() > LONGEST {
            return None;
        }
        let (scheme, rest) = link.split_once(':')?;
        if !scheme.eq_ignore_ascii_case("ruken") {
            return None;
        }
        let mut path = rest.trim_start_matches(['/', '\\']);
        if let Some(after) = path.strip_prefix("ruken.io").filter(|after| after.is_empty() || after.starts_with('/')) {
            path = after.trim_start_matches(['/', '\\']);
        }
        let url = Url::parse(&format!("{}/{path}", self.home.origin().ascii_serialization())).ok()?;
        let url = if url.path() == "/" { self.home() } else { url };
        (self.place(&url) == Place::Ruken).then_some(url)
    }
}

/// Where the window has been, and where it goes when it can't stay.
pub struct Trail {
    home: Url,
    /// The last page of Ruken's that really stood in the window.
    last: Url,
    /// A page a link asked for that hasn't come yet.
    wanted: Option<Url>,
    /// How often the window has left Ruken since a page of Ruken's stood in it.
    left: u32,
    /// The window is on a way that leads back, from its first page until a page of Ruken's.
    through: bool,
    /// When a page of Ruken's was sent for that hasn't begun yet.
    sent: Option<Instant>,
}

impl Trail {
    pub fn new(home: Url) -> Self {
        Self { last: home.clone(), home, wanted: None, left: 0, through: false, sent: None }
    }

    pub fn want(&mut self, url: Url) {
        self.wanted = Some(url);
    }

    pub fn stands(&mut self, url: Url) {
        // While a link's page is on its way, the page before still stands, and says nothing of the link.
        if url != self.last || self.wanted.as_ref() == Some(&url) {
            self.wanted = None;
        }
        self.last = url;
        self.left = 0;
    }

    /// A page of Ruken's is sent for. If it can't be fetched, a Mac keeps the page before it and says nothing.
    pub fn send(&mut self, now: Instant) {
        self.sent = Some(now);
    }

    /// Whether the page that stands may only be there because the next one didn't come.
    pub fn leaving(&self, now: Instant) -> bool {
        self.sent.is_some_and(|sent| now.duration_since(sent) < LEAVING)
    }

    /// A page begins in the window: whether it may stay.
    pub fn may_stay(&mut self, place: &Place, url: &Url) -> bool {
        self.sent = None;
        match place {
            Place::Ruken => self.through = false,
            Place::ThereAndBack => self.through |= begins(url),
            Place::App => {}
            Place::Elsewhere => return false,
        }
        *place != Place::ThereAndBack || self.through
    }

    pub fn through(&self) -> bool {
        self.through
    }

    /// The window is at another site: whether that opens in the person's own browser, and where the window goes instead. Only the first
    /// opens. A page that sends the window away again each time it comes back would otherwise open one after another without end.
    pub fn left(&mut self) -> (bool, Url) {
        self.wanted = None;
        self.left = self.left.saturating_add(1);
        if self.left == 1 { (true, self.last.clone()) } else { (false, self.home.clone()) }
    }

    /// The page to come back to once there is a connection.
    pub fn next(&self) -> Url {
        self.wanted.as_ref().unwrap_or(&self.last).clone()
    }
}

/// An address the person's own browser, mail or messages app may be given.
pub fn may_open_outside(address: &str) -> Option<Url> {
    let url = Url::parse(address).ok()?;
    // Nobody's name or password goes along in an address.
    let plain = url.username().is_empty() && url.password().is_none();
    (OUTSIDE.contains(&url.scheme()) && plain).then_some(url)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn site() -> Site {
        Site::at(RUKEN)
    }
    fn place(address: &str) -> Place {
        site().place(&Url::parse(address).unwrap())
    }
    fn linked(link: &str) -> Option<String> {
        site().linked(link).map(Into::into)
    }

    #[test]
    fn only_rukens_own_address_is_ruken() {
        assert_eq!(place("https://ruken.io/feed"), Place::Ruken);
        for other in ["http://ruken.io/", "https://ruken.io.example/", "https://notruken.io/", "https://ruken.io:8443/", "https://ruken.io@example.org/", "https://games.ruken.io/"] {
            assert_eq!(place(other), Place::Elsewhere, "{other}");
        }
    }

    #[test]
    fn the_age_check_and_github_stay_and_lookalikes_do_not() {
        assert_eq!(place("https://verification.didit.me/session/1"), Place::ThereAndBack);
        assert_eq!(place("https://github.com/apps/ruken/installations/new"), Place::ThereAndBack);
        for other in ["https://notdidit.me/", "https://didit.me.example/", "http://verification.didit.me/", "https://gist.github.com.example/"] {
            assert_eq!(place(other), Place::Elsewhere, "{other}");
        }
    }

    #[test]
    fn the_apps_own_pages_are_known_on_every_system() {
        assert_eq!(place("tauri://localhost/offline.html"), Place::App);
        assert_eq!(place("http://tauri.localhost/offline.html"), Place::App);
        assert_eq!(place("about:blank"), Place::App);
    }

    #[test]
    fn a_link_opens_the_page_it_names() {
        assert_eq!(linked("ruken://g/moss-runner").as_deref(), Some("https://ruken.io/g/moss-runner"));
        assert_eq!(linked("ruken:///@fern?tab=games#top").as_deref(), Some("https://ruken.io/@fern?tab=games#top"));
        assert_eq!(linked("ruken://ruken.io/inbox").as_deref(), Some("https://ruken.io/inbox"));
        assert_eq!(linked("RUKEN://feed").as_deref(), Some("https://ruken.io/feed"));
        assert_eq!(linked("ruken://").as_deref(), Some("https://ruken.io/feed"), "never the front page");
        assert_eq!(linked("ruken://ruken.io/").as_deref(), Some("https://ruken.io/feed"));
    }

    #[test]
    fn a_makers_page_keeps_its_at_when_the_computer_reads_the_link() {
        let read = Url::parse("ruken://ruken.io/@fern").unwrap();
        assert_eq!(linked(read.as_str()).as_deref(), Some("https://ruken.io/@fern"));
    }

    #[test]
    fn a_link_never_leaves_ruken() {
        for link in ["ruken://https://example.org/", "ruken:////example.org", "ruken:\\\\example.org", "ruken://@example.org/", "ruken://ruken.io@example.org/", "ruken://.example.org/", "ruken://:80/"] {
            let url = site().linked(link);
            assert!(url.is_none_or(|url| url.host_str() == Some("ruken.io") && url.port().is_none()), "{link}");
        }
        assert_eq!(linked("https://example.org/"), None);
        assert_eq!(linked("feed"), None);
        assert_eq!(linked(&format!("ruken://{}", "a".repeat(LONGEST))), None);
    }

    #[test]
    fn a_page_that_sends_the_window_away_again_opens_once() {
        let url = |path: &str| Url::parse(RUKEN).unwrap().join(path).unwrap();
        let mut trail = Trail::new(url("/"));
        trail.want(url("/out/x"));
        assert_eq!(trail.left(), (true, url("/")), "a link that only leads away isn't come back to");
        assert_eq!(trail.left(), (false, url("/")));
        trail.stands(url("/@fern"));
        assert_eq!(trail.left(), (true, url("/@fern")));
        assert_eq!(trail.left(), (false, url("/")));
    }

    #[test]
    fn github_stays_only_on_the_way_through_it() {
        let mut trail = Trail::new(Url::parse(RUKEN).unwrap());
        let mut stays = |address: &str| trail.may_stay(&place(address), &Url::parse(address).unwrap());
        for away in ["https://github.com/fern", "https://github.com/fern/moss-runner", "https://github.com/", "https://github.com/apps/ruken", "https://gist.github.com/fern"] {
            assert!(!stays(away), "{away}");
        }
        let begins = ["https://github.com/login/oauth/authorize?client_id=x", "https://github.com/login?return_to=x", "https://github.com/apps/ruken/installations/new", "https://github.com/settings/installations/7", "https://github.com/organizations/fern/settings/installations/7"];
        for begin in begins {
            assert!(stays(begin), "{begin}");
            assert!(stays("https://github.com/account_verifications"), "where GitHub leads from {begin}");
            assert!(stays("https://ruken.io/make/github/back"));
            assert!(!stays("https://github.com/fern"), "after {begin}");
        }
        assert!(stays("https://verification.didit.me/session/1"));
        assert!(!stays("https://example.org/"));
    }

    #[test]
    fn a_page_that_was_told_to_make_way_is_doubted_for_a_while() {
        let (home, start) = (Url::parse(RUKEN).unwrap(), Instant::now());
        let at = |seconds| start + Duration::from_secs(seconds);
        let mut trail = Trail::new(home.clone());
        assert!(!trail.leaving(at(0)));
        trail.send(at(0));
        assert!(trail.leaving(at(7)));
        assert!(!trail.leaving(at(8)));
        trail.send(at(10));
        trail.may_stay(&Place::Ruken, &home);
        assert!(!trail.leaving(at(11)), "the next page came");
    }

    #[test]
    fn a_link_that_did_not_come_is_the_page_to_try_again() {
        let url = |path: &str| Url::parse(RUKEN).unwrap().join(path).unwrap();
        let mut trail = Trail::new(url("/"));
        trail.want(url("/g/moss-runner"));
        assert_eq!(trail.next(), url("/g/moss-runner"));
        trail.stands(url("/g/moss-runner"));
        trail.stands(url("/feed"));
        assert_eq!(trail.next(), url("/feed"));
        trail.want(url("/g/slow"));
        trail.stands(url("/feed"));
        assert_eq!(trail.next(), url("/g/slow"), "the page before still stands");
        trail.stands(url("/sign-in"));
        assert_eq!(trail.next(), url("/sign-in"), "a link that led to another page has come");
    }

    #[test]
    fn only_web_mail_and_text_addresses_go_outside() {
        for fine in ["https://example.org/a?b=c", "http://example.org/", "mailto:?body=hi", "sms:?&body=hi", "tel:988"] {
            assert!(may_open_outside(fine).is_some(), "{fine}");
        }
        for bad in ["file:///etc/passwd", "javascript:alert(1)", "ruken://feed", "ms-settings:network", "-a Calculator", "", "https://me:secret@example.org/"] {
            assert!(may_open_outside(bad).is_none(), "{bad}");
        }
    }
}
