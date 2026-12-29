//! Ruken's computer app: ruken.io in a window of its own, with what a browser tab can't do (docs/superpowers/specs/
//! 2026-12-25-slice-11-texts-help-apps-design.md, 12b). Every screen is the website's, but for No connection.
mod outside;
mod site;
mod watch;

use site::{may_open_outside, Place, Site};
use std::net::{TcpStream, ToSocketAddrs};
use std::path::{Path, PathBuf};
use std::sync::{mpsc, Mutex};
use std::time::{Duration, Instant};
use tauri::webview::{DownloadEvent, NewWindowResponse, PageLoadEvent, WebviewWindowBuilder};
use tauri::window::Color;
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindow};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_window_state::StateFlags;
use watch::{Ask, Page, Patience};

const WINDOW: &str = "main";
const TICK: Duration = Duration::from_millis(500);
/// `--felt`, so the window is Ruken's green before its first page comes.
const FELT: Color = Color(0x11, 0x2f, 0x2c, 0xff);

/// The last page of Ruken's that stood in the window, to go back to.
struct Last(Mutex<Url>);

impl Last {
    fn get(&self) -> Url {
        self.0.lock().unwrap_or_else(|broken| broken.into_inner()).clone()
    }
    fn set(&self, url: Url) {
        *self.0.lock().unwrap_or_else(|broken| broken.into_inner()) = url;
    }
}

pub fn run() {
    tauri::Builder::default()
        // First of all, so a second Ruken ends before it does anything. Its link opens in the first one.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| to_front(app)))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_window_state::Builder::new().with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED).build())
        .setup(|app| {
            start(app.handle())?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Ruken could not start");
}

fn to_front(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(WINDOW) {
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn start(app: &AppHandle) -> tauri::Result<()> {
    let site = Site::new();

    let linked = |links: Vec<Url>, site: &Site| links.iter().find_map(|link| site.linked(link.as_str()));
    let first = app.deep_link().get_current().ok().flatten().and_then(|links| linked(links, &site)).unwrap_or_else(|| site.home());
    app.manage(Last(Mutex::new(first.clone())));

    let window = open_window(app, &site, first)?;
    let (at, view) = (site.clone(), window.clone());
    app.deep_link().on_open_url(move |event| {
        if let Some(url) = linked(event.urls(), &at) {
            let _ = view.navigate(url);
            to_front(view.app_handle());
        }
    });
    std::thread::spawn(move || watch_page(window, site));
    Ok(())
}

fn open_window(app: &AppHandle, site: &Site, first: Url) -> tauri::Result<WebviewWindow> {
    let about = serde_json::json!({
        "site": site.home().origin().ascii_serialization(),
        "version": app.package_info().version.to_string(),
        "system": match std::env::consts::OS { "macos" => "mac", other => other },
        "hasWifi": outside::has_wifi(),
    });
    let at = site.clone();
    let window = WebviewWindowBuilder::new(app, WINDOW, WebviewUrl::External(first))
        .title("Ruken")
        .inner_size(1280.0, 800.0)
        // The smallest layout Ruken is drawn for.
        .min_inner_size(360.0, 640.0)
        .center()
        .background_color(FELT)
        .initialization_script(include_str!("page.js").replace("__APP__", &about.to_string()))
        // Another tab or window is the browser's to show.
        .on_new_window(|url, _| {
            open_outside(url.as_str());
            NewWindowResponse::Deny
        })
        // A page has begun in the window itself. A frame's page never comes through here, so a game or a stream isn't stopped.
        .on_page_load(move |window, page| {
            if page.event() == PageLoadEvent::Started && at.place(page.url()) == Place::Elsewhere {
                open_outside(page.url().as_str());
                let _ = window.navigate(window.state::<Last>().get());
            }
        })
        .on_download(|webview, event| downloaded(webview.app_handle(), event))
        .build()?;
    #[cfg(target_os = "macos")]
    {
        app.set_menu(menu(app)?)?;
        app.on_menu_event(|app, event| pressed(app, event.id().as_ref()));
    }
    Ok(window)
}

fn open_outside(address: &str) {
    if let Some(url) = may_open_outside(address) {
        outside::open(url.as_str());
    }
}

/// A Mac's own menu, without which Copy and Paste have no keys, and the two a browser adds. Elsewhere there is no menu: page.js has the keys.
#[cfg(target_os = "macos")]
fn menu(app: &AppHandle) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::{Menu, MenuItemBuilder, SubmenuBuilder};
        let item = |id: &str, words: &str, keys: &str| MenuItemBuilder::with_id(id, words).accelerator(keys).build(app);
    let menu = Menu::default(app)?;
    menu.append(&SubmenuBuilder::new(app, "Go").item(&item("back", "Back", "Cmd+[")?).item(&item("reload", "Load again", "Cmd+R")?).build()?)?;
    Ok(menu)
}

#[cfg(target_os = "macos")]
fn pressed(app: &AppHandle, key: &str) {
    let Some(window) = app.get_webview_window(WINDOW) else { return };
    let _ = match key {
        "back" => window.eval("history.back()"),
        "reload" => window.reload(),
        _ => Ok(()),
    };
}

/// The person's Downloads. A Linux computer that names no such folder gets one.
fn downloads(app: &AppHandle) -> Option<PathBuf> {
    let folder = app.path().download_dir().or_else(|_| app.path().home_dir().map(|home| home.join("Downloads"))).ok()?;
    std::fs::create_dir_all(&folder).ok()?;
    Some(folder)
}

/// A file goes to Downloads under a name that is free, and that folder opens when it's there.
fn downloaded(app: &AppHandle, event: DownloadEvent<'_>) -> bool {
    let Some(folder) = downloads(app) else { return false };
    match event {
        DownloadEvent::Requested { destination, .. } => {
            let name = destination.file_name().map(PathBuf::from).unwrap_or_else(|| "ruken".into());
            *destination = free_name(&folder, &name, |path| path.exists());
        }
        DownloadEvent::Finished { success: true, .. } => {
            outside::open(folder);
        }
        _ => {}
    }
    true
}

fn free_name(folder: &Path, name: &Path, taken: impl Fn(&Path) -> bool) -> PathBuf {
    let stem = name.file_stem().unwrap_or_default().to_string_lossy();
    let end = name.extension().map(|end| format!(".{}", end.to_string_lossy())).unwrap_or_default();
    (1..)
        .map(|at| if at == 1 { folder.join(name) } else { folder.join(format!("{stem} ({at}){end}")) })
        .find(|path| !taken(path))
        .expect("a free name")
}

/// Asks the page what it wants, twice a second, and shows No connection when there is no page and no way to Ruken.
fn watch_page(window: WebviewWindow, site: Site) {
    let mut patience = Patience::default();
    loop {
        std::thread::sleep(TICK);
        if window.app_handle().get_webview_window(WINDOW).is_none() {
            return;
        }
        let page = ask_page(&window);
        let place = Url::parse(&page.address).ok().map(|url| (site.place(&url), url));
        if let (true, Some((Place::Ruken, url))) = (page.ruken, &place) {
            window.state::<Last>().set(url.clone());
        }
        for ask in &page.asks {
            answer(&window, ask);
        }
        // Another site's page answers nothing, so the window says whether it is one Ruken sent them to.
        let there = window.url().is_ok_and(|url| site.place(&url) == Place::ThereAndBack);
        let fine = page.ruken || there || matches!(&place, Some((Place::App, url)) if url.scheme() != "about");
        if patience.over(fine, Instant::now()) {
            patience.again();
            if !reaches(&site) {
                let _ = window.navigate(offline_page(&window.state::<Last>().get()));
            }
        }
    }
}

fn ask_page(window: &WebviewWindow) -> Page {
    let (tell, hear) = mpsc::channel();
    let asked = window.eval_with_callback("window.__rukenTake ? window.__rukenTake() : null", move |answer| {
        let _ = tell.send(answer);
    });
    if asked.is_err() {
        return Page::default();
    }
    watch::read(&hear.recv_timeout(Duration::from_secs(2)).unwrap_or_default())
}

fn answer(window: &WebviewWindow, ask: &Ask) {
    match ask {
        Ask::Notify { title, body } => {
            let title = watch::short(title, 80);
            if !title.is_empty() && !window.is_focused().unwrap_or(false) {
                let _ = window.app_handle().notification().builder().title(title).body(watch::short(body, 200)).show();
            }
        }
        Ask::Full => {
            let _ = window.is_fullscreen().and_then(|full| window.set_fullscreen(!full));
        }
        Ask::Open { address } => open_outside(address),
        Ask::Wifi => {
            outside::open_wifi();
        }
    }
}

/// Whether anything answers at Ruken's address.
fn reaches(site: &Site) -> bool {
    let Ok(doors) = site.door().to_socket_addrs() else { return false };
    doors.take(4).any(|door| TcpStream::connect_timeout(&door, Duration::from_secs(3)).is_ok())
}

/// The app's own No connection page, which goes back to `last` when it can.
fn offline_page(last: &Url) -> Url {
    let base = if cfg!(windows) { "http://tauri.localhost/offline.html" } else { "tauri://localhost/offline.html" };
    let mut url = Url::parse(base).expect("the app's own page");
    url.query_pairs_mut().append_pair("last", last.as_str());
    url
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_download_never_takes_the_place_of_a_file() {
        let folder = Path::new("/d");
        let taken = |path: &Path| ["/d/june.csv", "/d/june (2).csv", "/d/notes"].iter().any(|name| path == Path::new(name));
        assert_eq!(free_name(folder, Path::new("may.csv"), taken), Path::new("/d/may.csv"));
        assert_eq!(free_name(folder, Path::new("june.csv"), taken), Path::new("/d/june (3).csv"));
        assert_eq!(free_name(folder, Path::new("notes"), taken), Path::new("/d/notes (2)"));
    }

    #[test]
    fn the_offline_page_keeps_the_whole_address() {
        let last = Url::parse("https://ruken.io/search?q=a&b=c#x").unwrap();
        let kept = offline_page(&last).query_pairs().find(|(key, _)| key == "last").unwrap().1.into_owned();
        assert_eq!(kept, last.as_str());
    }
}
