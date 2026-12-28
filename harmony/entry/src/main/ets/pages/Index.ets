import { common } from '@kit.AbilityKit'
import { webview } from '@kit.ArkWeb'
import { hilog } from '@kit.PerformanceAnalysisKit'
import { window } from '@kit.ArkUI'
import { deviceInfo } from '@kit.BasicServicesKit'
import { serveAsset } from '../GameAssets'
import { GameCover } from './GameCover'

// Only this method is visible to the packaged page. Keep access restricted
// to three orientation preferences on this ability's own phone window.
class PhoneScreen {
  private main: window.Window
  private web: webview.WebviewController

  constructor(main: window.Window, web: webview.WebviewController) {
    this.main = main
    this.web = web
  }

  rotate(mode: string): void {
    let preference = window.Orientation.AUTO_ROTATION_RESTRICTED
    if (mode === 'landscape') preference = window.Orientation.LANDSCAPE
    else if (mode === 'portrait') preference = window.Orientation.PORTRAIT
    else if (mode !== 'system') return
    this.main.setPreferredOrientation(preference)
      .then(() => this.report(mode))
      .catch(() => this.report('unavailable'))
  }

  private report(mode: string): void {
    this.web.runJavaScript(`window.dispatchEvent(new CustomEvent('yunq-orientation',{detail:'${mode}'}))`)
      .catch(() => {})
  }
}

@Entry({ useSharedStorage: true })
@Component
struct Index {
  @LocalStorageProp('gameWelcome') private welcome: boolean = true
  @LocalStorageProp('gameSite') @Watch('siteChanged') private site: string = ''
  @LocalStorageProp('gameMessage') private message: string = ''
  @LocalStorageProp('gameRetry') private retry: boolean = false
  private controller: webview.WebviewController = new webview.WebviewController()
  @State private failed: boolean = false
  @State private loading: boolean = true

  private siteChanged(): void {
    this.failed = false
    this.loading = true
    if (!this.site) this.controller = new webview.WebviewController()
  }

  onPageShow(): void {
    if (!this.site || this.loading || this.failed) return
    try {
      this.controller.requestFocus()
    } catch {
      // During a renderer restart checkGame will restore focus after loading.
    }
  }

  onPageHide(): void {
    if (this.site && !this.loading && !this.failed) {
      this.controller.runJavaScript("window.dispatchEvent(new Event('blur'))").catch(() => {})
    }
  }

  onBackPress(): boolean {
    if (!this.site || this.loading || this.failed) return false
    // dispatchEvent returns false when a panel or a running match consumed Back.
    this.controller.runJavaScript("window.dispatchEvent(new Event('yunq-back',{cancelable:true}))")
      .then((unhandled: string) => {
        if (unhandled === 'true') {
          const context = this.getUIContext().getHostContext() as common.UIAbilityContext
          context.moveAbilityToBackground().catch(() => {})
        }
      })
      .catch(() => { this.failed = true })
    return true
  }

  private checkGame(): void {
    const source = this.controller
    // The DevEco emulator can expose WebGL 2 without presenting its layer.
    // Select the bundled 3D rasterizer before the player can enter a match.
    const renderHint = deviceInfo.productModel.toLowerCase() === 'emulator'
      ? "document.documentElement.dataset.yunqRenderer='software';" : ''
    source.runJavaScript(renderHint + "!!document.querySelector('#app > *')")
      .then((ready: string) => {
        if (source !== this.controller) return
        this.loading = false
        this.failed = ready !== 'true'
        if (!this.failed) this.controller.requestFocus()
      })
      .catch(() => { if (source === this.controller) this.failed = true })
  }

  @Builder
  private arena() {
    Stack() {
      Web({ src: this.site + 'index.html', controller: this.controller })
        .width('100%')
        .height('100%')
        .backgroundColor('#06131D')
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .cacheMode(CacheMode.None)
        .fileAccess(false)
        .zoomAccess(false)
        .multiWindowAccess(false)
        .defaultFocus(true)
        .onControllerAttached(() => {
          if (deviceInfo.deviceType === 'phone') {
            const context = this.getUIContext().getHostContext() as common.UIAbilityContext
            const screen = new PhoneScreen(context.windowStage.getMainWindowSync(), this.controller)
            this.controller.registerJavaScriptProxy(screen, 'yunqScreen', ['rotate'])
          }
        })
        .onLoadIntercept(event => event.data.getRequestUrl() !== this.site + 'index.html')
        .onInterceptRequest(event => serveAsset(event.request.getRequestUrl(), this.site))
        .onPageEnd(() => this.checkGame())
        .onErrorReceive(event => {
          if (event.request.isMainFrame()) {
            hilog.error(0x0000, 'YunQue', 'Local page failed')
            this.failed = true
          }
        })
        .onRenderExited(() => { this.failed = true })

      if (this.loading || this.failed) {
        Column({ space: 18 }) {
          Image($r('app.media.crest_foreground')).width(96).height(96)
          Text('云阙战纪').fontSize(28).fontColor('#F6D699')
          if (this.failed) {
            Text('游戏资源加载失败').fontColor('#DFE9F1')
            Button('重新加载')
              .backgroundColor('#F6D699')
              .fontColor('#132438')
              .onClick(() => {
                this.loading = true
                this.failed = false
                this.controller.loadUrl(this.site + 'index.html')
              })
          } else {
            LoadingProgress().width(28).height(28).color('#F6D699')
          }
        }
        .justifyContent(FlexAlign.Center)
        .width('100%')
        .height('100%')
        .backgroundColor('#06131D')
      }
    }
    .width('100%')
    .height('100%')
  }

  build() {
    Stack() {
      if (this.welcome) {
        GameCover({ onStart: () => {
          const context = this.getUIContext().getHostContext() as common.UIAbilityContext
          context.eventHub.emit('gameStart')
        } })
      } else if (this.site.length > 0) {
        this.arena()
      } else {
        Column({ space: 16 }) {
          Image($r('app.media.crest_foreground')).width(86).height(86)
          Text('云阙战纪').fontSize(28).fontColor('#F6D699')
          Text(this.message).fontSize(16).fontColor('#E0ECF1').textAlign(TextAlign.Center)
          if (this.retry) {
            Button('重新登录').backgroundColor('#F6D699').fontColor('#132438')
              .onClick(() => {
                const context = this.getUIContext().getHostContext() as common.UIAbilityContext
                context.eventHub.emit('gameRetry')
              })
          } else if (this.message.startsWith('正在')) {
            LoadingProgress().width(28).height(28).color('#F6D699')
          }
        }
        .padding(20)
        .width('100%')
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#06131D')
  }
}
