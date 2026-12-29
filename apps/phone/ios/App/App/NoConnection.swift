import Capacitor
import WebKit

/// Shows the No connection screen, which is kept inside the app (www/offline.html), when a page can't be fetched at all. A
/// page that answers "not found" is still the site's own. It stands in front of Capacitor's own handler and hands it the rest.
final class NoConnection: NSObject, WKNavigationDelegate {
    private static let screen = "capacitor://localhost/offline.html"

    private let next: WKNavigationDelegate & NSObject

    /// No page has come since the last one that failed, so the next failure says "Still no connection".
    private var lost = false

    init(before next: WKNavigationDelegate & NSObject) {
        self.next = next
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
              let url = URL(string: Self.screen + "#" + (lost ? "still&" : "") + "to=" + to) else { return }
        lost = true
        web.load(URLRequest(url: url))
    }

    func webView(_ web: WKWebView, didFinish navigation: WKNavigation!) {
        next.webView?(web, didFinish: navigation)
        if !Self.isScreen(web.url) { lost = false }
    }

    override func responds(to selector: Selector!) -> Bool {
        super.responds(to: selector) || next.responds(to: selector)
    }

    override func forwardingTarget(for selector: Selector!) -> Any? {
        next.responds(to: selector) ? next : super.forwardingTarget(for: selector)
    }
}
