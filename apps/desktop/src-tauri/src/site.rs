//! Where an address may open: in Ruken's window, or in the person's own browser.
use tauri::Url;

const RUKEN: &str = "https://ruken.io";

/// Pages of others that Ruken sends someone to and gets them back from, with their sign-in. In another browser they would come back signed out.
const THERE_AND_BACK: [&str; 2] = ["didit.me", "github.com"];

/// What the person's own computer may be asked to open.
const OUTSIDE: [&str; 4] = ["https", "http", "mailto", "sms"];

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
        Self { home: Url::parse(&address).expect("the site's address") }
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
        (self.place(&url) == Place::Ruken).then_some(url)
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
        Site { home: Url::parse(RUKEN).unwrap() }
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
        assert_eq!(linked("ruken://").as_deref(), Some("https://ruken.io/"));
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
    fn only_web_mail_and_text_addresses_go_outside() {
        for fine in ["https://example.org/a?b=c", "http://example.org/", "mailto:?body=hi", "sms:?&body=hi"] {
            assert!(may_open_outside(fine).is_some(), "{fine}");
        }
        for bad in ["file:///etc/passwd", "javascript:alert(1)", "ruken://feed", "ms-settings:network", "-a Calculator", "", "https://me:secret@example.org/"] {
            assert!(may_open_outside(bad).is_none(), "{bad}");
        }
    }
}
