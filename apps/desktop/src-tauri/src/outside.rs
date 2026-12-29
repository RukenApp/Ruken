//! Hands something to the person's computer: an address, a folder or its Wi-Fi settings.
use std::ffi::OsStr;
use std::process::{Command, Stdio};

/// Runs a program and leaves it be. Nothing passes through a shell.
fn start<I: AsRef<OsStr>>(program: &str, with: &[I]) -> bool {
    let mut command = Command::new(program);
    command.args(with).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
    let Ok(mut child) = command.spawn() else { return false };
    // Waits for it elsewhere, so that no finished program is left behind.
    std::thread::spawn(move || child.wait());
    true
}

/// Opens an address that `may_open_outside` let through, or a folder.
pub fn open(what: impl AsRef<OsStr>) -> bool {
    let what = what.as_ref();
    #[cfg(target_os = "macos")]
    return start("open", &[what]);
    #[cfg(target_os = "windows")]
    return if std::path::Path::new(what).is_dir() { start("explorer", &[what]) } else { start("rundll32", &[OsStr::new("url.dll,FileProtocolHandler"), what]) };
    #[cfg(target_os = "linux")]
    return start("xdg-open", &[what]);
}

/// The program and words that open the computer's network settings.
fn wifi() -> &'static [(&'static str, &'static [&'static str])] {
    #[cfg(target_os = "macos")]
    return &[("open", &["x-apple.systempreferences:com.apple.wifi-settings-extension"])];
    #[cfg(target_os = "windows")]
    return &[("rundll32", &["url.dll,FileProtocolHandler", "ms-settings:network-status"])];
    #[cfg(target_os = "linux")]
    return &[("gnome-control-center", &["wifi"]), ("systemsettings", &["kcm_networkmanagement"]), ("nm-connection-editor", &[])];
}

pub fn open_wifi() -> bool {
    wifi().iter().any(|(program, with)| start(program, with))
}

/// Whether this computer has settings we can open. Many Linux computers don't, and then the button isn't shown.
pub fn has_wifi() -> bool {
    if !cfg!(target_os = "linux") {
        return true;
    }
    let path = std::env::var_os("PATH").unwrap_or_default();
    wifi().iter().any(|(program, _)| std::env::split_paths(&path).any(|folder| folder.join(program).is_file()))
}
