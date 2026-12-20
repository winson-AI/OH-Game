import { UIAbility } from '@kit.AbilityKit'
import { window } from '@kit.ArkUI'
import { hilog } from '@kit.PerformanceAnalysisKit'
import { gameMode, GameSession } from '../GameSession'
import { HuaweiGame } from '../HuaweiGame'

export default class EntryAbility extends UIAbility {
  private session?: GameSession
  private view: LocalStorage = new LocalStorage()
  private startFromCover = (): void => {
    if (!this.view.get<boolean>('gameWelcome')) return
    this.view.setOrCreate('gameWelcome', false)
    this.connect()
  }
  private retry = (): void => {
    this.session?.start()
  }

  private present = (site: string, message: string, retry: boolean): void => {
    this.view.setOrCreate('gameSite', site)
    this.view.setOrCreate('gameMessage', message)
    this.view.setOrCreate('gameRetry', retry)
  }

  private connect(): void {
    const metadata = this.context.currentHapModuleInfo.metadata
    const appId = metadata.find(item => item.name === 'app_id')?.value ?? ''
    const clientId = metadata.find(item => item.name === 'client_id')?.value ?? ''
    const mode = gameMode(this.context.applicationInfo.debug, appId, clientId)
    if (mode === 'offline') {
      this.present('https://yunq.invalid/', '', false)
      return
    }
    if (mode !== 'huawei') {
      this.present('', '尚未配置华为游戏服务，请联系开发者。', false)
      return
    }
    if (!canIUse('SystemCapability.Game.GameService.GamePlayer')) {
      this.present('', '当前设备不支持华为游戏服务。', false)
      return
    }
    this.session = new GameSession(new HuaweiGame(this.context), this.present)
    this.context.eventHub.on('gameRetry', this.retry)
    this.session.start()
  }

  onWindowStageCreate(stage: window.WindowStage): void {
    const view = new LocalStorage()
    this.view = view
    view.setOrCreate('gameWelcome', true)
    this.context.eventHub.on('gameStart', this.startFromCover)
    this.present('', '正在准备游戏', false)
    stage.loadContent('pages/Index', view).catch(() => {
      if (view === this.view) this.present('', '游戏服务启动失败，请重新打开游戏。', false)
      hilog.error(0x0000, 'YunQue', 'Game startup failed')
    })
    // Keep the system gestures and camera cutout outside the touch surface.
    stage.getMainWindow().then((main: window.Window) => {
      main.setWindowBackgroundColor('#06131D')
      return main.setWindowSystemBarProperties({
        statusBarColor: '#06131D',
        statusBarContentColor: '#FFFFFF',
        navigationBarColor: '#06131D',
        navigationBarContentColor: '#FFFFFF'
      })
    }).catch(() => {
      // Floating PC windows may use the system's own chrome.
    })
  }

  onWindowStageDestroy(): void {
    this.context.eventHub.off('gameStart', this.startFromCover)
    this.context.eventHub.off('gameRetry', this.retry)
    this.session?.dispose()
    this.session = undefined
    this.view = new LocalStorage()
  }
}
