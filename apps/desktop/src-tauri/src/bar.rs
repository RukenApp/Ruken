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
pub use mac::{height, lay, look, page};
#[cfg(not(target_os = "macos"))]
pub use painted::{height, lay, look, page};

/// The bar of a Mac: see-through, and Ruken's page is told how much of its top the buttons need.
#[cfg(target_os = "macos")]
mod mac {
    use objc2::rc::Retained;
    use objc2::runtime::NSObjectProtocol;
    use objc2::{define_class, msg_send, MainThreadMarker, MainThreadOnly};
    use objc2_app_kit::{NSAutoresizingMaskOptions, NSEvent, NSView, NSWindow, NSWindowStyleMask};
    use objc2_foundation::{ns_string, NSPoint, NSRect, NSSize, NSUserDefaults};
    use std::cell::{Cell, OnceCell};
    use tauri::{TitleBarStyle, Webview, WebviewWindow};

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
        height: f64,
        /// Whether Ruken's own page stands in the window.
        own: Cell<bool>,
        /// What the page was told last.
        told: Cell<f64>,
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
        BAR.with(|bar| bar.set(Bar { handle, height, own: Cell::new(true), told: Cell::new(0.0) }).ok());
        look(window);
    }

    /// A page begins. One of somebody else's knows nothing of the bar, so it stands under it, and the bar is Ruken's green.
    pub fn page(window: &WebviewWindow, own: bool) {
        BAR.with(|bar| {
            let Some(bar) = bar.get() else { return };
            if bar.own.replace(own) != own {
                let _ = window.set_title_bar_style(if own { TitleBarStyle::Overlay } else { TitleBarStyle::Transparent });
                keep_keys(window);
            }
            tell(window, bar);
        });
    }

    /// Full screen has no bar. Tells the page when that changed. In the main thread.
    pub fn look(window: &WebviewWindow) {
        BAR.with(|bar| {
            if let Some(bar) = bar.get().filter(|bar| bar.told.get() != covers(window, bar)) {
                tell(window, bar);
                keep_keys(window);
            }
        });
    }

    /// A change of the window's look takes the keys from the page, until someone presses it. This gives them back.
    fn keep_keys(window: &WebviewWindow) {
        let page: &Webview = window.as_ref();
        let _ = page.set_focus();
    }

    /// How much it covers now.
    fn covers(window: &WebviewWindow, bar: &Bar) -> f64 {
        if bar.own.get() && !window.is_fullscreen().unwrap_or(false) { bar.height } else { 0.0 }
    }

    fn tell(window: &WebviewWindow, bar: &Bar) {
        let covered = covers(window, bar);
        bar.told.set(covered);
        bar.handle.setHidden(covered == 0.0);
        if bar.own.get() {
            let _ = window.eval(super::room(covered));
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
    use tauri::WebviewWindow;

    pub fn height() -> f64 {
        0.0
    }
    pub fn page(_: &WebviewWindow, _own: bool) {}
    pub fn look(_: &WebviewWindow) {}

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
