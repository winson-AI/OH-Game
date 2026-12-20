// Game Service Kit stays native. Only an opaque site identifier reaches ArkWeb.
export interface GameServices {
  init(): Promise<void>
  listen(changed: () => void): void
  unlisten(): void
  login(switching: boolean): Promise<string>
  verify(): Promise<void>
}

export function gameMode(debug: boolean, appId: string, clientId: string): string {
  if (debug && !appId && !clientId) return 'offline'
  return /^[1-9][0-9]*$/.test(appId) && /^[1-9][0-9]*$/.test(clientId) ? 'huawei' : 'unconfigured'
}

function loginMessage(code: number): string {
  switch (code) {
    case 1002000002: return '连接游戏服务失败，请检查网络后重试。'
    case 1002000003: return '请先在系统设置中登录华为账号。'
    case 1002000004: return '完成华为账号实名认证后才能进入游戏。'
    case 1002000005: return '当前华为账号所在地区暂不支持此游戏服务。'
    case 1002000006: return '当前不在可游戏时段，请稍后再来。'
    case 1002000007: return '游戏服务所在地区与账号不匹配，请联系开发者。'
    case 1002000008: return '此账号暂时无法使用游戏服务。'
    case 1002000009: return '当前账号不支持此游戏，请重新选择华为账号。'
    case 1002000011: return '使用游戏服务前，请阅读并确认华为游戏服务隐私声明。'
    case 1002000014:
    case 1002000017: return '游戏服务配置未通过验证，请检查游戏登记和签名。'
    case 1002000015: return '游戏账号已变更，请重新登录。'
    case 1002000016:
    case 1002000020: return '登录已取消。'
    case 1002000021: return '操作频繁，请稍后重试。'
    default: return '暂时无法完成华为游戏登录，请稍后重试。'
  }
}

export type Present = (site: string, message: string, retry: boolean) => void

export class GameSession {
  private service: GameServices
  private present: Present
  private active: boolean = true
  private busy: boolean = false
  private ready: boolean = false
  private initialized: boolean = false
  private listening: boolean = false
  private switching: boolean = false
  private restricted: boolean = false
  private generation: number = 0

  constructor(service: GameServices, present: Present) {
    this.service = service
    this.present = present
  }

  private changed = (): void => {
    if (!this.active) return
    this.ready = false
    this.restricted = false
    this.generation++
    this.switching = true
    this.present('', '正在切换游戏账号', false)
    // Coalesce notifications during an in-flight native login dialog.
    if (!this.busy) this.start()
  }

  async start(): Promise<void> {
    if (!this.active || this.busy || this.ready || this.restricted) return
    this.busy = true
    const current = this.generation
    try {
      if (!this.initialized) {
        this.present('', '正在连接华为游戏服务', false)
        await this.service.init()
        if (current !== this.generation) return
        this.initialized = true
      }
      if (!this.listening) {
        this.service.listen(this.changed)
        this.listening = true
      }
      if (current !== this.generation) return
      this.present('', '正在登录华为游戏账号', false)
      const site = await this.service.login(this.switching)
      if (current !== this.generation) return
      if (!site) {
        // A silent retry would select the same unsupported account again.
        this.switching = true
        this.present('', '请选择华为账号登录。', true)
        return
      }
      this.present('', '正在验证游戏资格', false)
      await this.service.verify()
      if (current !== this.generation) return
      this.ready = true
      this.switching = false
      this.present(site, '', false)
    } catch (error) {
      if (current !== this.generation) return
      const code = (error as LoginFailure)?.code
      // The privacy prompt belongs to init(). Wait for the player to retry
      // and keep the account listener registered while consent is pending.
      if (code === 1002000011) this.initialized = false
      if (code === 1002000009 || code === 1002000015) this.switching = true
      this.restricted = code === 1002000006 || code === 1002000008
      this.present('', loginMessage(code), !this.restricted)
    } finally {
      this.busy = false
      if (this.active && current !== this.generation) await this.start()
    }
  }

  dispose(): void {
    if (!this.active) return
    this.active = false
    this.generation++
    this.present('', '', false)
    if (this.listening) this.service.unlisten()
  }
}

interface LoginFailure {
  code: number
}
