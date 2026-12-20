import Cocoa

@main
@MainActor
final class App: NSObject, NSApplicationDelegate {
    private var window: GameWindow?

    static func main() {
        let app = NSApplication.shared
        let delegate = App()
        app.setActivationPolicy(.regular)
        app.delegate = delegate
        withExtendedLifetime(delegate) { app.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let menu = NSMenu()
        let app = NSMenu(title: "OH-Game")
        menu.addItem(withTitle: app.title, action: nil, keyEquivalent: "").submenu = app
        app.addItem(withTitle: "About OH-Game", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: "Hide OH-Game", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: "Quit OH-Game", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

        let windows = NSMenu(title: "Window")
        menu.addItem(withTitle: windows.title, action: nil, keyEquivalent: "").submenu = windows
        windows.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        windows.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windows.addItem(withTitle: "Enter Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)),
                        keyEquivalent: "f").keyEquivalentModifierMask = [.control, .command]
        NSApp.mainMenu = menu
        NSApp.windowsMenu = windows

        let window = GameWindow()
        self.window = window
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}
