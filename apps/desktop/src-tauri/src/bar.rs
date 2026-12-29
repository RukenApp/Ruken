//! The bar at the window's top, with the system's own buttons on it (owner, 2026-12-29: "Can we make the native header bar transparent
//! for the apps"). On a Mac Ruken's page runs under it. Windows and Linux can't show a page under their own buttons, so there it takes
//! Ruken's green, where the system lets an app say so.
use tauri::webview::WebviewWindowBuilder;
use tauri::{AppHandle, Theme, Wry};

/// How the window begins.
pub fn dress<'a>(window: WebviewWindowBuilder<'a, Wry, AppHandle>) -> WebviewWindowBuilder<'a, Wry, AppHandle> {
    // Ruken is dark, whatever the computer is.
    let window = window.theme(Some(Theme::Dark));
    #[cfg(target_os = "macos")]
    let window = window.title_bar_style(tauri::TitleBarStyle::Overlay).hidden_title(true);
    window
}

#[cfg(target_os = "macos")]
pub use mac::{height, hold, lay, look, page};
#[cfg(not(target_os = "macos"))]
pub use painted::{height, hold, lay, look, page};

/// The bar of a Mac: see-through, and Ruken's page is told how much of its top the buttons need.
#[cfg(target_os = "macos")]
mod mac {
    use objc2::rc::Retained;
    use objc2::runtime::NSObjectProtocol;
    use objc2::{define_class, msg_send, MainThreadMarker, MainThreadOnly};
    use objc2_app_kit::{NSApplication, NSAutoresizingMaskOptions, NSEvent, NSView, NSWindow, NSWindowOrderingMode, NSWindowStyleMask};
    use objc2_foundation::{ns_string, NSPoint, NSRect, NSSize, NSUserDefaults};
    use std::cell::{Cell, OnceCell, RefCell};
    use std::time::{Duration, Instant};
    use tauri::{Url, Webview, WebviewWindow};

    /// How long a page may take to leave a screen it fills.
    const LEAVING: Duration = Duration::from_secs(5);
    /// How long a view may be nowhere before it is brought back. WebKit hands it back by itself in less.
    const LOST: Duration = Duration::from_secs(3);

    define_class!(
        /// What a person holds to move the window. It lies over the page, which would take the press otherwise, and under the three buttons.
        // SAFETY: NSView asks nothing of its subclasses, and this one has no `Drop`.
        #[unsafe(super(NSView))]
        #[thread_kind = MainThreadOnly]
        #[name = "RukenBarHandle"]
        struct Handle;

        // SAFETY: nothing to uphold.
        unsafe impl NSObjectProtocol for Handle {}

        impl Handle {
            #[unsafe(method(mouseDown:))]
            fn mouse_down(&self, event: &NSEvent) {
                let Some(window) = self.window() else { return };
                if event.clickCount() != 2 {
                    return window.performWindowDragWithEvent(event);
                }
                // What a double click does is the person's own setting.
                let does = NSUserDefaults::standardUserDefaults().stringForKey(ns_string!("AppleActionOnDoubleClick")).map(|does| does.to_string());
                match does.as_deref() {
                    Some("None") => {}
                    Some("Minimize") => window.performMiniaturize(None),
                    _ => window.performZoom(None),
                }
            }

            /// A window behind another can be moved at once.
            #[unsafe(method(acceptsFirstMouse:))]
            fn first_mouse(&self, _event: Option<&NSEvent>) -> bool {
                true
            }
        }
    );

    struct Bar {
        handle: Retained<Handle>,
        /// The page's own view, under the handle.
        page: Retained<NSView>,
        height: f64,
        /// Whether Ruken's own page stands in the window.
        own: Cell<bool>,
        /// How much the bar covered when the page was last fitted to it.
        covered: Cell<f64>,
        /// Where the window goes once its page no longer fills the screen.
        held: RefCell<Option<(Url, Instant)>>,
        /// Since when the page's view has been nowhere to be seen.
        lost: Cell<Option<Instant>>,
    }

    thread_local! {
        /// Only the main thread has it.
        static BAR: OnceCell<Bar> = const { OnceCell::new() };
    }

    /// How much of the page's top the bar covers. Not the same on every macOS.
    pub fn height() -> f64 {
        let Some(main) = MainThreadMarker::new() else { return 0.0 };
        let page = NSRect::new(NSPoint::ZERO, NSSize::new(100.0, 100.0));
        NSWindow::frameRectForContentRect_styleMask(page, NSWindowStyleMask::Titled, main).size.height - page.size.height
    }

    /// Lays the handle over the page. Called once, in the main thread, when the window is there.
    pub fn lay(window: &WebviewWindow) {
        let (Some(main), Ok(pointer)) = (MainThreadMarker::new(), window.ns_window()) else { return };
        // SAFETY: the pointer is this window's own NSWindow, which lives as long as `window`, and this is the main thread.
        let Some(mac) = (unsafe { pointer.cast::<NSWindow>().as_ref() }) else { return };
        let Some(view) = mac.contentView() else { return };
        let Some(page) = view.subviews().firstObject() else { return };
        let size = view.frame().size;
        let height = height();
        let (top, below) = if view.isFlipped() {
            (0.0, NSAutoresizingMaskOptions::ViewMaxYMargin)
        } else {
            (size.height - height, NSAutoresizingMaskOptions::ViewMinYMargin)
        };
        let frame = NSRect::new(NSPoint::new(0.0, top), NSSize::new(size.width, height));
        // SAFETY: `initWithFrame:` is NSView's own way to begin.
        let handle: Retained<Handle> = unsafe { msg_send![Handle::alloc(main), initWithFrame: frame] };
        handle.setAutoresizingMask(NSAutoresizingMaskOptions::ViewWidthSizable | below);
        view.addSubview(&handle);
        BAR.with(|bar| bar.set(Bar { handle, page, height, own: Cell::new(true), covered: Cell::new(0.0), held: RefCell::new(None), lost: Cell::new(None) }).ok());
        look(window);
    }

    /// A page begins.
    pub fn page(window: &WebviewWindow, own: bool) {
        BAR.with(|bar| {
            let Some(bar) = bar.get() else { return };
            bar.own.set(own);
            fit(window, bar, covers(window, bar));
        });
    }

    /// Full screen has no bar. Fits the page to it when that changed. In the main thread.
    pub fn look(window: &WebviewWindow) {
        BAR.with(|bar| {
            let Some(bar) = bar.get() else { return };
            bring_back(window, bar);
            go_on(window, bar);
            let covered = covers(window, bar);
            if covered == bar.covered.get() {
                // Its view may only just be back from filling the screen.
                return place(bar);
            }
            fit(window, bar, covered);
            // Leaving full screen takes the keys from the page, until someone presses it.
            give_keys(window, bar);
        });
    }

    /// Whether a way to another site has to wait. While a page fills the screen itself, WebKit has its view in a window of its own, and one
    /// that goes to another site from there never gives it back: Ruken's window stays empty. So the page leaves the screen first.
    pub fn hold(window: &WebviewWindow, to: &Url) -> bool {
        BAR.with(|bar| {
            let Some(bar) = bar.get().filter(|bar| !home(bar)) else { return false };
            let mut held = bar.held.borrow_mut();
            // It didn't leave in time, so `go_on` sends it all the same.
            if held.as_ref().is_some_and(|(url, since)| url == to && since.elapsed() >= LEAVING) {
                *held = None;
                return false;
            }
            *held = Some((to.clone(), Instant::now()));
            let _ = window.eval("document.exitFullscreen?.()?.catch(() => {})");
            true
        })
    }

    /// Sends the window where it was going when `hold` stopped it.
    fn go_on(window: &WebviewWindow, bar: &Bar) {
        let next = bar.held.borrow().clone();
        let Some((url, since)) = next else { return };
        if home(bar) {
            bar.held.replace(None);
        } else if since.elapsed() < LEAVING {
            return;
        }
        let _ = window.navigate(url);
    }

    /// Whether the page's view is in Ruken's own window.
    fn home(bar: &Bar) -> bool {
        // SAFETY: both are live views, asked in the main thread.
        unsafe { bar.page.superview() == bar.handle.superview() }
    }

    /// Takes back a view that WebKit left in a window that is gone.
    fn bring_back(window: &WebviewWindow, bar: &Bar) {
        // Nothing shows of an app that is hidden, and it is all still there.
        let hidden = MainThreadMarker::new().is_none_or(|main| NSApplication::sharedApplication(main).isHidden());
        if home(bar) || hidden || bar.page.window().is_some_and(|window| window.isVisible()) {
            return bar.lost.set(None);
        }
        let since = bar.lost.get().unwrap_or_else(Instant::now);
        bar.lost.set(Some(since));
        // SAFETY: a live view, asked in the main thread.
        if let Some(whole) = unsafe { bar.handle.superview() }.filter(|_| since.elapsed() >= LOST) {
            whole.addSubview_positioned_relativeTo(&bar.page, NSWindowOrderingMode::Below, Some(&bar.handle));
            bar.page.setAutoresizingMask(NSAutoresizingMaskOptions::ViewWidthSizable | NSAutoresizingMaskOptions::ViewHeightSizable);
            bar.lost.set(None);
            give_keys(window, bar);
        }
    }

    /// Gives the page the keys. Only in Ruken's own window: wry ends the app when the view is in none.
    fn give_keys(window: &WebviewWindow, bar: &Bar) {
        if home(bar) && bar.page.window().is_some() {
            let page: &Webview = window.as_ref();
            let _ = page.set_focus();
        }
    }

    fn covers(window: &WebviewWindow, bar: &Bar) -> f64 {
        if window.is_fullscreen().unwrap_or(false) { 0.0 } else { bar.height }
    }

    /// Ruken's page runs under the bar and is told so. One of somebody else's knows nothing of it, so it begins below, and what shows
    /// through the bar is the window's own green. The window itself stays as it is: a change of its style changes its size too.
    fn fit(window: &WebviewWindow, bar: &Bar, covered: f64) {
        bar.covered.set(covered);
        bar.handle.setHidden(covered == 0.0);
        if bar.own.get() {
            let _ = window.eval(super::room(covered));
        }
        place(bar);
    }

    fn place(bar: &Bar) {
        // SAFETY: a live view, asked in the main thread.
        let Some(whole) = unsafe { bar.handle.superview() }.filter(|_| home(bar)) else { return };
        let NSSize { width, height } = whole.frame().size;
        let below = if bar.own.get() { 0.0 } else { bar.covered.get() };
        let frame = NSRect::new(NSPoint::new(0.0, if whole.isFlipped() { below } else { 0.0 }), NSSize::new(width, height - below));
        if bar.page.frame() != frame {
            bar.page.setFrame(frame);
        }
    }
}

/// Tells the page how much of its top the bar covers. The website keeps its own buttons clear of it (`--window-top`, tokens.css). Each page
/// begins with the bar's height (page.js), so this is for full screen and back.
#[cfg(any(target_os = "macos", test))]
fn room(height: f64) -> String {
    format!("document.documentElement?.style.setProperty('--window-top', '{}px')", height.max(0.0))
}

#[cfg(not(target_os = "macos"))]
mod painted {
    use tauri::{Url, WebviewWindow};

    pub fn height() -> f64 {
        0.0
    }
    pub fn page(_: &WebviewWindow, _own: bool) {}
    pub fn look(_: &WebviewWindow) {}
    pub fn hold(_: &WebviewWindow, _: &Url) -> bool {
        false
    }

    /// Windows 11 lets an app colour its bar. Windows 10 says no, and keeps the dark one.
    #[cfg(windows)]
    pub fn lay(window: &WebviewWindow) {
        #[link(name = "dwmapi")]
        extern "system" {
            fn DwmSetWindowAttribute(window: *mut std::ffi::c_void, what: u32, value: *const std::ffi::c_void, size: u32) -> i32;
        }
        const CAPTION: u32 = 35;
        const WORDS: u32 = 36;
        let Ok(handle) = window.hwnd() else { return };
        let tauri::window::Color(red, green, blue, _) = crate::FELT;
        let felt = u32::from(red) | u32::from(green) << 8 | u32::from(blue) << 16;
        for (what, colour) in [(CAPTION, felt), (WORDS, 0x00ff_ffff)] {
            // SAFETY: the handle is this window's own, and the value is a COLORREF of the size given.
            unsafe { DwmSetWindowAttribute(handle.0, what, (&raw const colour).cast(), size_of::<u32>() as u32) };
        }
    }

    /// Where GTK draws the bar itself, as on GNOME. Elsewhere the desktop draws it, and is only told that Ruken is dark.
    #[cfg(target_os = "linux")]
    pub fn lay(_: &WebviewWindow) {
        use gtk::prelude::CssProviderExt;
        let look = gtk::CssProvider::new();
        let _ = look.load_from_data(b".titlebar { background: #112f2c; color: #fff; border: none; box-shadow: none; }");
        if let Some(screen) = gtk::gdk::Screen::default() {
            gtk::StyleContext::add_provider_for_screen(&screen, &look, gtk::STYLE_PROVIDER_PRIORITY_APPLICATION);
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_page_is_told_in_its_own_measure() {
        assert_eq!(super::room(28.0), "document.documentElement?.style.setProperty('--window-top', '28px')");
        assert!(super::room(-1.0).ends_with("'0px')"));
    }
}
