import SwiftUI
import Capacitor

@main
struct CapacitorApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    @ObservedObject private var topBar = TopBar.shared

    var body: some Scene {
        WindowGroup {
            // Ruken's pages run behind the clock, and a page that isn't ours starts under it (TopBar). They stay clear of the camera and the home bar, with
            // Ruken's green behind those, as on Android.
            // The keyboard is left to the web view, which moves the page itself.
            CapacitorView()
                .ignoresSafeArea(.container, edges: topBar.isClear ? .top : [])
                .ignoresSafeArea(.keyboard)
                .background(Color("Felt").ignoresSafeArea())
                .onOpenURL { url in
                    SceneDelegateProxy.shared.handle(openURL: url)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    SceneDelegateProxy.shared.handle(userActivity: activity)
                }
        }
    }
}
