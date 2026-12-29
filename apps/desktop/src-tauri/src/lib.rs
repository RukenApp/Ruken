//! Ruken's computer app: ruken.io in a window of its own, with what a browser tab can't do (docs/superpowers/specs/
//! 2026-12-25-slice-11-texts-help-apps-design.md, 12b). Every screen is the website's, but for No connection.
mod bar;
mod outside;
mod site;
mod watch;

use site::{may_open_outside, Place, Site, Trail, THERE_AND_BACK};
use std::fs::File;
use std::io::ErrorKind;
use std::net::{TcpStream, ToSocketAddrs};
use std::path::{Path, PathBuf};
use std::hash::{BuildHasher, Hasher, RandomState};
use std::sync::{mpsc, Mutex, MutexGuard};
use std::time::{Duration, Instant};
use tauri::webview::{DownloadEvent, NewWindowResponse, PageLoadEvent, WebviewWindowBuilder};
use tauri::window::Color;
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WindowEvent};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_window_state::StateFlags;
use watch::{Ask, Patience};

const WINDOW: &str = "main";
const TICK: Duration = Duration::from_millis(500);
/// How long a busy page may take to answer. After that it is asked again, and what it wanted by then is lost.
const BUSY: Duration = Duration::from_secs(20);
/// `--felt`, so the window is Ruken's green before its first page comes.
const FELT: Color = Color(0x11, 0x2f, 0x2c, 0xff);

/// Where the window has been, shared by the page's events and the watch.
struct Way(Mutex<Trail>);

impl Way {
    fn now(&self) -> MutexGuard<'_, Trail> {
        self.0.lock().unwrap_or_else(|broken| broken.into_inner())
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
    let mut trail = Trail::new(site.home());
    trail.want(first.clone());
    app.manage(Way(Mutex::new(trail)));
    app.manage(Files::default());
    // There is only one Ruken at a time, so nothing here is still on its way.
    if let Some(files) = waiting_room(app).map(|room| left_over(&room)).filter(|files| !files.is_empty()) {
        let app = app.clone();
        std::thread::spawn(move || files.iter().for_each(|file| bring(&app, file, false)));
    }

    let key = secret();
    let window = open_window(app, &site, first, &key)?;
    let (at, view) = (site.clone(), window.clone());
    app.deep_link().on_open_url(move |event| {
        if let Some(url) = linked(event.urls(), &at) {
            view.state::<Way>().now().want(url.clone());
            let _ = view.navigate(url);
            to_front(view.app_handle());
        }
    });
    std::thread::spawn(move || watch_page(window, site, key));
    Ok(())
}

/// A word that only this run knows. The page's script signs its answers with it, so another site's page can't answer in Ruken's name.
fn secret() -> String {
    // The standard library seeds each of these from the computer's own random numbers.
    (0..4).map(|_| format!("{:016x}", RandomState::new().build_hasher().finish())).collect()
}

fn open_window(app: &AppHandle, site: &Site, first: Url, key: &str) -> tauri::Result<WebviewWindow> {
    let about = serde_json::json!({
        "key": key,
        "thereAndBack": THERE_AND_BACK,
        "site": site.home().origin().ascii_serialization(),
        "version": app.package_info().version.to_string(),
        "system": match std::env::consts::OS { "macos" => "mac", other => other },
        "hasWifi": outside::has_wifi(),
        "bar": bar::height(),
    });
    let (at, going, way) = (site.clone(), site.clone(), app.clone());
    let window = bar::dress(WebviewWindowBuilder::new(app, WINDOW, WebviewUrl::External(first)))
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
        // Every way to another page comes through here first: a link, a press of Load again, and what the app sends the window to. A file
        // and a frame of Ruken's do too, and cost one look at the connection.
        .on_navigation(move |url| {
            if going.place(url) == Place::Ruken {
                way.state::<Way>().now().send(url, Instant::now());
            }
            // Only a page that stays: a frame's address comes here too, and a game's may change while it fills the screen.
            !(going.place(url) == Place::ThereAndBack && way.get_webview_window(WINDOW).is_some_and(|window| bar::hold(&window, url)))
        })
        // A page has begun in the window itself. A frame's page never comes through here, so a game or a stream isn't stopped.
        .on_page_load(move |window, page| {
            let place = at.place(page.url());
            if page.event() != PageLoadEvent::Started {
                // It may have had no root yet when it began.
                return bar::page(&window, matches!(place, Place::Ruken | Place::App));
            }
            if window.state::<Way>().now().may_stay(&place, page.url()) {
                bar::page(&window, matches!(place, Place::Ruken | Place::App));
            } else {
                let (open, back) = window.state::<Way>().now().left();
                if open {
                    open_outside(page.url().as_str());
                }
                let _ = window.navigate(back);
            }
        })
        .on_download(|webview, event| downloaded(webview.app_handle(), event))
        .build()?;
    bar::lay(&window);
    let view = window.clone();
    window.on_window_event(move |event| {
        if matches!(event, WindowEvent::Resized(_)) {
            bar::look(&view);
        }
    });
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

/// The files on their way, each with the address it comes from. A Mac doesn't say which file is done, only its address.
#[derive(Default)]
struct Files(Mutex<Vec<(Url, PathBuf)>>);

/// The folder that files on their way are in, and the one that keeps them when Downloads can't. On Windows both stand in the same folder of the app's, where
/// `downloads` and `Downloads` would be one.
const WAITING: &str = "waiting";
const KEPT: &str = "Downloads";
/// How the folder of a file that came whole begins its name.
const WHOLE: &str = "whole-";

/// Where files wait until they are whole. A Mac asks the person before an app may use Downloads, and the app stands still until they
/// answer if that happens in its window's own thread.
fn waiting_room(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_cache_dir().ok().map(|cache| cache.join(WAITING))
}

/// A folder of its own for one file, so that two of one name don't meet.
fn own_folder(room: &Path) -> Option<PathBuf> {
    std::fs::create_dir_all(room).ok()?;
    (1..1_000).map(|at| room.join(at.to_string())).find(|folder| std::fs::create_dir(folder).is_ok())
}

/// A file goes to Downloads under a name that is free, and that folder opens when it's there.
fn downloaded(app: &AppHandle, event: DownloadEvent<'_>) -> bool {
    let files = app.state::<Files>();
    let mut files = files.0.lock().unwrap_or_else(|broken| broken.into_inner());
    match event {
        DownloadEvent::Requested { url, destination } => {
            let Some(folder) = waiting_room(app).and_then(|room| own_folder(&room)) else { return false };
            *destination = folder.join(plain_name(destination));
            files.push((url, destination.clone()));
        }
        DownloadEvent::Finished { url, path, success } => {
            // The path may be spelled another way than it was given.
            let known = files.iter().position(|(_, file)| path.as_ref() == Some(file)).or_else(|| files.iter().position(|(from, _)| *from == url));
            let Some(at) = known else { return true };
            let (_, file) = files.remove(at);
            let app = app.clone();
            std::thread::spawn(move || {
                if success {
                    bring(&app, &whole(file), true);
                } else {
                    let _ = std::fs::remove_dir_all(file.parent().expect("its own folder"));
                }
            });
        }
        _ => {}
    }
    true
}

/// Marks a file that came whole, by its folder's name. One that no folder will have, or that waits for an answer about Downloads when
/// Ruken ends, is then still there at the next start.
fn whole(file: PathBuf) -> PathBuf {
    let folder = file.parent().expect("its own folder");
    let name = file.file_name().expect("a name");
    // A folder never takes the place of one with a file in it.
    let marked = (1..1_000).map(|at| folder.with_file_name(format!("{WHOLE}{at}"))).find(|to| !to.exists() && std::fs::rename(folder, to).is_ok());
    marked.map_or(file.clone(), |to| to.join(name))
}

/// The whole files that an earlier run left. What it didn't finish goes.
fn left_over(room: &Path) -> Vec<PathBuf> {
    let inside = |folder: &Path| std::fs::read_dir(folder).into_iter().flatten().flatten().map(|one| one.path()).collect::<Vec<_>>();
    let (kept, rest): (Vec<_>, Vec<_>) =
        inside(room).into_iter().partition(|folder| folder.file_name().is_some_and(|name| name.to_string_lossy().starts_with(WHOLE)));
    for folder in rest {
        let _ = std::fs::remove_dir_all(folder);
    }
    // Ruken never saves a hidden file. A Mac leaves one of its own in a folder that was looked at.
    let hidden = |file: &Path| file.file_name().is_some_and(|name| name.to_string_lossy().starts_with('.'));
    kept.iter()
        .flat_map(|folder| {
            let files: Vec<_> = inside(folder).into_iter().filter(|file| !hidden(file)).collect();
            if files.is_empty() {
                let _ = std::fs::remove_dir_all(folder);
            }
            files
        })
        .collect()
}

/// The name a file is saved under. Without a dot before it: a hidden file isn't seen, and some of those are run.
fn plain_name(path: &Path) -> PathBuf {
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    let name = name.trim_start_matches(['.', ' ']);
    if name.is_empty() { "ruken".into() } else { name.into() }
}

/// Moves a whole file to Downloads and opens that folder. When Ruken may not use Downloads, a folder of the app's own keeps it.
/// `now` is a file that has just come. One from an earlier run opens nothing where it can't be moved, or it would at each start.
fn bring(app: &AppHandle, file: &Path, now: bool) {
    let kept = || app.path().app_local_data_dir().ok().map(|data| data.join(KEPT)).filter(|kept| std::fs::create_dir_all(kept).is_ok());
    let there = downloads(app).filter(|folder| save(file, folder)).or_else(|| kept().filter(|folder| save(file, folder)));
    // Neither would have it, so it opens where it is, and is tried again at the next start.
    if let Some(folder) = there.as_deref().or(file.parent().filter(|_| now)) {
        outside::open(folder);
    }
    // Only an empty one goes, now or at the next start.
    let _ = std::fs::remove_dir(file.parent().expect("its own folder"));
}

/// Moves a file into a folder and never over another, also one that comes at the same moment.
fn save(file: &Path, folder: &Path) -> bool {
    let name = plain_name(file);
    // A second name for the same file, whole from the start, and only where that name is free.
    if first_free(folder, &name, |to| std::fs::hard_link(file, to)).is_some() {
        let _ = std::fs::remove_file(file);
        return true;
    }
    // Another disk, or one that can't do that.
    let Some(to) = claim(folder, &name) else { return false };
    if std::fs::copy(file, &to).is_ok() {
        let _ = std::fs::remove_file(file);
        return true;
    }
    let _ = std::fs::remove_file(to);
    false
}

/// Makes an empty file under the first name that is free.
fn claim(folder: &Path, name: &Path) -> Option<PathBuf> {
    first_free(folder, name, |to| File::create_new(to).map(drop))
}

/// Makes something under the first name that is free. Making it is also the look, so nobody can come between.
fn first_free(folder: &Path, name: &Path, make: impl Fn(&Path) -> std::io::Result<()>) -> Option<PathBuf> {
    let stem = name.file_stem().unwrap_or_default().to_string_lossy();
    let end = name.extension().map(|end| format!(".{}", end.to_string_lossy())).unwrap_or_default();
    for at in 1..10_000 {
        let path = if at == 1 { folder.join(name) } else { folder.join(format!("{stem} ({at}){end}")) };
        match make(&path) {
            Ok(()) => return Some(path),
            Err(error) if error.kind() == ErrorKind::AlreadyExists => {}
            // Windows says this of a folder with that name.
            Err(_) if path.exists() => {}
            Err(_) => return None,
        }
    }
    None
}

/// Asks the page what it wants, twice a second, and shows No connection when there is no page and no way to Ruken.
fn watch_page(window: WebviewWindow, site: Site, key: String) {
    let mut patience = Patience::default();
    loop {
        std::thread::sleep(TICK);
        if window.app_handle().get_webview_window(WINDOW).is_none() {
            return;
        }
        // The last change of size can come before full screen is quite over.
        #[cfg(target_os = "macos")]
        {
            let view = window.clone();
            let _ = window.run_on_main_thread(move || bar::look(&view));
        }
        // A game that is loading can hold its page for a while. That page is there, so it is left alone.
        let Some(said) = ask_page(&window) else { continue };
        let page = watch::read(&said, &key);
        let place = page.as_ref().and_then(|page| Url::parse(&page.address).ok()).map(|url| (site.place(&url), url));
        if let (Some(page), Some((place, url))) = (&page, &place) {
            if page.ruken && *place == Place::Ruken {
                window.state::<Way>().now().stands(url.clone());
            }
            for ask in &page.asks {
                answer(&window, place, ask);
            }
        }
        // A page that was told to make way and still stands may have nothing coming in its place, so it doesn't count as fine.
        // Another site's page answers nothing, so the window says whether it is one Ruken sent them to.
        let at = window.url().ok().map(|url| site.place(&url));
        let leaving = window.state::<Way>().now().leaving(Instant::now());
        let there = at == Some(Place::ThereAndBack) && window.state::<Way>().now().through();
        let fine = there || page.is_some_and(|page| (page.ruken && !leaving) || matches!(place, Some((Place::App, _))));
        if patience.over(fine, Instant::now()) {
            patience.again();
            let next = window.state::<Way>().now().next();
            if !reaches(&site) {
                let _ = window.navigate(offline_page(&next));
            } else if matches!(at, Some(Place::Elsewhere | Place::ThereAndBack)) {
                // It was sent back at once, and something stopped that. Any sooner and a slow page would start over each time.
                let _ = window.navigate(next);
            }
        }
    }
}

/// What the page's script answers, or nothing when the page is too busy to.
fn ask_page(window: &WebviewWindow) -> Option<String> {
    let (tell, hear) = mpsc::channel();
    let asked = window.eval_with_callback("window.__rukenTake ? window.__rukenTake() : null", move |answer| {
        let _ = tell.send(answer);
    });
    if asked.is_err() {
        return Some(String::new());
    }
    match hear.recv_timeout(BUSY) {
        Ok(answer) => Some(answer),
        Err(mpsc::RecvTimeoutError::Timeout) => None,
        Err(mpsc::RecvTimeoutError::Disconnected) => Some(String::new()),
    }
}

fn answer(window: &WebviewWindow, place: &Place, ask: &Ask) {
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
        Ask::Wifi if *place == Place::App => {
            outside::open_wifi();
        }
        Ask::Wifi => {}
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

    /// An empty folder for one test.
    fn room(name: &str) -> PathBuf {
        let room = std::env::temp_dir().join(format!("ruken-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&room);
        std::fs::create_dir_all(&room).unwrap();
        room
    }
    fn read(path: PathBuf) -> String {
        std::fs::read_to_string(path).unwrap()
    }

    #[test]
    fn a_download_never_takes_the_place_of_a_file() {
        let room = room("claim");
        for taken in ["june.csv", "june (2).csv", "notes"] {
            std::fs::write(room.join(taken), "theirs").unwrap();
        }
        std::fs::create_dir(room.join("folder")).unwrap();
        for (name, saved) in [("may.csv", "may.csv"), ("june.csv", "june (3).csv"), ("notes", "notes (2)"), ("folder", "folder (2)")] {
            assert_eq!(claim(&room, Path::new(name)), Some(room.join(saved)));
        }
        assert_eq!(read(room.join("june.csv")), "theirs");
        assert_eq!(claim(&room.join("nowhere"), Path::new("a")), None);
        std::fs::remove_dir_all(room).unwrap();
    }

    #[test]
    fn files_that_come_at_the_same_moment_are_all_kept() {
        let room = room("moment");
        let to = room.join("to");
        std::fs::create_dir(&to).unwrap();
        // Others make files of the same name all the while, as another program would after a look.
        std::thread::scope(|all| {
            for at in 0..40 {
                let (room, to) = (&room, &to);
                all.spawn(move || {
                    if at % 2 == 0 {
                        let file = own_folder(room).unwrap().join("june.csv");
                        std::fs::write(&file, at.to_string()).unwrap();
                        assert!(save(&file, to));
                    } else {
                        let path = claim(to, Path::new("june.csv")).unwrap();
                        std::fs::write(path, at.to_string()).unwrap();
                    }
                });
            }
        });
        let mut kept: Vec<usize> = std::fs::read_dir(&to).unwrap().map(|file| read(file.unwrap().path()).parse().unwrap()).collect();
        kept.sort();
        assert_eq!(kept, (0..40).collect::<Vec<_>>());
        std::fs::remove_dir_all(room).unwrap();
    }

    #[test]
    fn a_file_that_cannot_be_saved_stays_and_leaves_nothing_behind() {
        let room = room("stays");
        let file = own_folder(&room).unwrap().join("june.csv");
        std::fs::write(&file, "a,b").unwrap();
        assert!(!save(&file, &room.join("nowhere")));
        assert_eq!(read(file.clone()), "a,b");
        assert!(!save(&room.join("nowhere/missing"), &room));
        assert!(!room.join("missing").exists(), "the empty file goes again");
        std::fs::remove_dir_all(room).unwrap();
    }

    #[test]
    fn a_whole_file_is_still_there_at_the_next_start() {
        let room = room("left");
        let file = |name: &str| {
            let file = own_folder(&room).unwrap().join(name);
            std::fs::write(&file, name).unwrap();
            file
        };
        let (first, _half) = (whole(file("june.csv")), file("half.csv"));
        let second = whole(file("june.csv"));
        std::fs::write(second.with_file_name(".DS_Store"), "").unwrap();
        std::fs::create_dir(room.join("whole-9")).unwrap();
        assert_ne!(first, second);
        let mut left = left_over(&room);
        left.sort();
        assert_eq!(left, [first, second]);
        assert!(left.into_iter().all(|file| read(file) == "june.csv"));
        assert_eq!(std::fs::read_dir(&room).unwrap().count(), 2, "what didn't come whole is gone");
        assert_eq!(left_over(&room.join("nowhere")), Vec::<PathBuf>::new());
        std::fs::remove_dir_all(room).unwrap();
    }

    #[test]
    fn what_is_kept_is_not_what_is_emptied() {
        assert!(!WAITING.eq_ignore_ascii_case(KEPT));
    }

    #[test]
    fn a_file_is_never_hidden() {
        for (given, saved) in [("/d/.zshenv", "zshenv"), ("/d/...profile", "profile"), ("/d/. .a", "a"), ("/d/june.csv", "june.csv"), ("/d/...", "ruken"), ("/", "ruken")] {
            assert_eq!(plain_name(Path::new(given)), Path::new(saved), "{given}");
        }
    }

    #[test]
    fn the_offline_page_keeps_the_whole_address() {
        let last = Url::parse("https://ruken.io/search?q=a&b=c#x").unwrap();
        let kept = offline_page(&last).query_pairs().find(|(key, _)| key == "last").unwrap().1.into_owned();
        assert_eq!(kept, last.as_str());
    }
}
