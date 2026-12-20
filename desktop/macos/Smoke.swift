import Cocoa
import WebKit

// Compiled only in the temporary test bundle. Launch twice with the same
// test bundle ID to check that WKWebView can restore a saved preference.
@main
@MainActor
struct Smoke {
    static func main() {
        let app = NSApplication.shared
        app.setActivationPolicy(.accessory)
        let window = GameWindow()
        window.orderBack(nil)
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) {
            print("Timed out waiting for WebKit")
            exit(1)
        }
        Task {
            do {
                try await check(window)
                exit(0)
            } catch {
                print(error as NSError)
                exit(1)
            }
        }
        app.run()
    }

    static func check(_ window: GameWindow) async throws {
        let game = window.game
        while game.isLoading || game.url == nil { try await Task.sleep(for: .milliseconds(100)) }
        let writing = CommandLine.arguments[1] == "write"
        _ = try await game.callAsyncJavaScript("""
            const $ = s => document.querySelector(s)
            if (!$('.start') || document.querySelectorAll('.card').length !== 10) throw Error('Hero selection')
            const fonts = await document.fonts.load('40px Brush', '云阙战纪')
            if (!fonts.length || !fonts.every(font => font.status === 'loaded')) throw Error('Font')
            const image = new Image()
            image.src = '/art/zhaoye.webp'
            await image.decode()
            if (!$('.logo img').naturalWidth || !image.naturalWidth) throw Error('Art')
            if (!writing && localStorage.getItem('yunq.sound') !== 'off') throw Error('Persistent settings')
            if (writing && localStorage.getItem('yunq.sound') !== 'off') $('.sound').click()
            if (localStorage.getItem('yunq.sound') !== 'off') throw Error('Sound toggle')
            if (!writing) {
                $('.sound').click()
                $('.mode').click()
                $('[data-size="10"]').click()
                $('[data-spectator="true"]').click()
                $('.confirm-mode').click()
            }
        """, arguments: ["writing": writing], in: nil, contentWorld: .page)
        let enter = NSEvent.keyEvent(with: .keyDown, location: .zero, modifierFlags: [],
                                     timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber,
                                     context: nil, characters: "\r", charactersIgnoringModifiers: "\r",
                                     isARepeat: false, keyCode: 36)!
        window.sendEvent(enter)
        try await Task.sleep(for: .milliseconds(250))
        window.setContentSize(NSSize(width: 980, height: 630))
        let result = try await game.callAsyncJavaScript("""
            const $ = s => document.querySelector(s)
            if (!$('.scene') || (writing ? !$('.combat') : !$('.spectator'))) throw Error('Keyboard launch')
            await new Promise(resolve => setTimeout(resolve, 600))
            const canvas = $('.scene')
            if (innerWidth !== 980 || !canvas.getContext('2d').getImageData(20, 20, 1, 1).data[3]) throw Error('Rendering')
            window.dispatchEvent(new KeyboardEvent('keydown', {code:'Escape'}))
            if (!$('dialog[open] .continue')) throw Error('Pause')
            $('.continue').click()
            if ($('dialog[open]')) throw Error('Resume')
            return document.title
        """, arguments: ["writing": writing], in: nil, contentWorld: .page)
        print("WKWebView smoke test passed", result ?? "")
    }
}
