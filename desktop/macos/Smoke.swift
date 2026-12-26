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
            // Custom scheme requests are absent from WebKit's resource timing entries.
            // Clone the game's responses before the model loader consumes their bodies.
            const models = [], fetchAsset = window.fetch
            window.fetch = (...args) => {
                const request = fetchAsset(...args)
                if (String(args[0]).endsWith('.glb')) models.push(request.then(r => r.clone(), () => null))
                return request
            }
            document.addEventListener('smoke-models', event => {
                window.fetch = fetchAsset
                event.detail.push(...models)
            }, {once:true})
            // The 3D arena renders underneath a transparent controls canvas.
            // Observe a nonempty GPU draw in the test window before starting.
            const proto = WebGL2RenderingContext.prototype
            for (const name of ['drawElementsInstanced', 'drawArraysInstanced']) {
                const draw = proto[name]
                proto[name] = function(...args) {
                    const result = draw.apply(this, args)
                    if (args.at(-1) > 0 && this.canvas.matches('canvas.arena-3d')) {
                        this.canvas.dataset.drawn = 'true'
                        proto[name] = draw
                    }
                    return result
                }
            }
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
            const field = $('canvas.arena-3d')
            if ($('.scene').dataset.engine !== '3d' || field?.dataset.drawn !== 'true') throw Error('3D rendering')
            if (innerWidth !== 980 || field.clientWidth !== 980 || field.clientHeight !== 630) throw Error('Arena size')
            const models = []
            document.dispatchEvent(new CustomEvent('smoke-models', {detail:models}))
            if (!models.length) throw Error('No hero model requests')
            for (const model of await Promise.all(models)) {
                if (model?.status !== 200 || model.headers.get('Content-Type') !== 'model/gltf-binary')
                    throw Error('Hero model response: ' + model?.url + ' ' + model?.status)
                const header = new Uint8Array(await model.arrayBuffer(), 0, 4)
                if (String.fromCharCode(...header) !== 'glTF') throw Error('Invalid GLB: ' + model.url)
            }
            if (writing) {
                for (const [key, hint] of [['J','敌人或野怪'], ['K','敌塔或水晶']]) {
                    if (!$('.combat button[aria-keyshortcuts="' + key + '"]')) throw Error('Missing button ' + key)
                    window.dispatchEvent(new KeyboardEvent('keydown', {code:'Key' + key}))
                    if (!$('#status').textContent.includes(hint)) throw Error('Attack target ' + key)
                }
            }
            window.dispatchEvent(new KeyboardEvent('keydown', {code:'Escape'}))
            if (!$('dialog[open] .continue')) throw Error('Pause')
            $('.continue').click()
            if ($('dialog[open]')) throw Error('Resume')
            return document.title + ' · ' + models.length + ' hero models'
        """, arguments: ["writing": writing], in: nil, contentWorld: .page)
        print("WKWebView smoke test passed", result ?? "")
    }
}
