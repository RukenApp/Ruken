import SwiftUI
import WebKit

/// Ruken's pages run behind the clock and battery, and keep clear of them with `--window-top` (src/lib/ui/tokens.css). A page
/// that isn't ours, as the age check, knows nothing of the clock, so all of it stays under it. TopBar.java is the twin.
final class TopBar: ObservableObject {
    static let shared = TopBar()

    /// The page now up runs behind the clock.
    @Published var isClear = true

    /// A new web view tells its first page that the clock has no height, and puts that right a moment later, so the page would
    /// jump. This says the height from the start. It is let go when the phone is turned, as sideways an iPhone hides the clock,
    /// and by then the web view knows.
    static func firstPage(origin: String, top: CGFloat) -> WKUserScript {
        WKUserScript(source: """
            if (location.origin === '\(origin)' && innerHeight > innerWidth) {
              const style = document.documentElement.style;
              style.setProperty('--window-top', '\(Int(top.rounded(.up)))px');
              matchMedia('(orientation: landscape)').addEventListener('change', () => style.removeProperty('--window-top'), { once: true });
            }
            """, injectionTime: .atDocumentStart, forMainFrameOnly: true)
    }

    /// The clock's height, or 0 while the app's window has no size yet.
    static func windowTop() -> CGFloat {
        let windows = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows)
        return windows.map(\.safeAreaInsets.top).max() ?? 0
    }
}
