import Cocoa
import WebKit

// Give the game a stable origin for localStorage, even if the app is moved.
// Only serve bundled web assets. No network listener or JS-to-native bridge.
final class GameAssets: NSObject, WKURLSchemeHandler {
    static let home = URL(string: "ohgame://local/index.html")!
    private let types = [
        "html": "text/html", "js": "text/javascript", "css": "text/css",
        "webp": "image/webp", "svg": "image/svg+xml", "woff2": "font/woff2",
        "glb": "model/gltf-binary"
    ]

    func webView(_ view: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.host == Self.home.host,
              url.path.range(of: #"^/([a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-]+\.[a-z0-9]+$"#,
                             options: .regularExpression) != nil,
              let type = types[url.pathExtension],
              let file = Bundle.main.resourceURL?.appendingPathComponent("Game" + url.path),
              let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        // WebKit otherwise reports status 0 for this local scheme and fetch()
        // treats even a successfully loaded hero model as a failed response.
        let contentType = type.hasPrefix("text/") ? type + "; charset=utf-8" : type
        guard let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                             headerFields: ["Content-Type": contentType,
                                                            "Content-Length": String(data.count)]) else {
            task.didFailWithError(URLError(.badServerResponse))
            return
        }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ view: WKWebView, stop task: WKURLSchemeTask) {
        // Each request finishes synchronously in the start callback.
    }
}

final class GameWindow: NSWindow, WKNavigationDelegate {
    let game: WKWebView

    init() {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(GameAssets(), forURLScheme: GameAssets.home.scheme!)
        config.websiteDataStore = .default()
        config.preferences.isElementFullscreenEnabled = true
        game = WKWebView(frame: .zero, configuration: config)
        let bounds = NSScreen.main?.visibleFrame.size ?? NSSize(width: 1280, height: 800)
        let size = NSSize(width: min(1366, bounds.width * 0.94), height: min(820, bounds.height * 0.9))
        super.init(contentRect: NSRect(origin: .zero, size: size),
                   styleMask: [.titled, .closable, .miniaturizable, .resizable],
                   backing: .buffered, defer: false)
        title = "云阙战纪 · OH-Game"
        contentMinSize = NSSize(width: 720, height: 420)
        collectionBehavior = [.fullScreenPrimary]
        isReleasedWhenClosed = false
        contentView = game
        game.navigationDelegate = self
        if !setFrameUsingName("OH-Game") { center() }
        setFrameAutosaveName("OH-Game")
        makeFirstResponder(game)
        game.load(URLRequest(url: GameAssets.home))
    }

    func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url == GameAssets.home ? .allow : .cancel)
    }
}
