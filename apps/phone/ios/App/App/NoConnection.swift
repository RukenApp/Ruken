import Capacitor
import WebKit

/// Shows the No connection screen, which is kept inside the app (www/offline.html), when a page can't be fetched at all. A
/// page that answers "not found" is still the site's own. It stands in front of Capacitor's own handler and hands it the rest.
final class NoConnection: InFront, WKNavigationDelegate {
    private static let screen = "capacitor://localhost/offline.html"

    /// The last one the app opened. No page may open this screen itself, as an iPhone trusts it with the native parts.
    private static var opened: URL?

    private let next: WKNavigationDelegate & NSObject
    private let links: Links

    /// How many pages in a row have failed. From the second on the screen says "Still no connection".
    private var lost = 0

    init(before next: WKNavigationDelegate & NSObject, links: Links) {
        self.next = next
        self.links = links
        super.init(of: next)
    }

    static func isOurs(_ url: URL) -> Bool {
        url == opened
    }

    /// Opens a page, in place of this screen when it is up, so that going back never leads to it. The address is a whole one
    /// from `URL`, which leaves no quote or backslash in it.
    static func open(_ url: URL, in web: WKWebView) {
        if isScreen(web.backForwardList.currentItem?.url) {
            web.evaluateJavaScript("location.replace(\"\(url.absoluteString)\")")
        } else {
            web.load(URLRequest(url: url))
        }
    }

    static func isScreen(_ url: URL?) -> Bool {
        url?.absoluteString.hasPrefix(screen) ?? false
    }

    func webView(_ web: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        next.webView?(web, didFailProvisionalNavigation: navigation, withError: error)
        let error = error as NSError
        // A page left for another, or one we opened elsewhere, didn't fail.
        guard error.domain == NSURLErrorDomain, error.code != NSURLErrorCancelled,
              let address = error.userInfo[NSURLErrorFailingURLErrorKey] as? URL,
              let to = address.absoluteString.addingPercentEncoding(withAllowedCharacters: .alphanumerics),
              // The count makes each address a new one, as the screen hears nothing when it's opened at the one it has.
              let url = URL(string: Self.screen + "#" + (lost > 0 ? "still=\(lost)&" : "") + "to=" + to) else { return }
        lost += 1
        Self.opened = url
        Self.open(url, in: web)
    }

    /// A page of ours keeps clear of the clock itself. One that isn't, as the age check, starts under it.
    func webView(_ web: WKWebView, didCommit navigation: WKNavigation!) {
        next.webView?(web, didCommit: navigation)
        web.scrollView.contentInsetAdjustmentBehavior = Self.isScreen(web.url) || links.isOwn(web.url) ? .never : .always
    }

    func webView(_ web: WKWebView, didFinish navigation: WKNavigation!) {
        next.webView?(web, didFinish: navigation)
        if !Self.isScreen(web.url) { lost = 0 }
    }
}
