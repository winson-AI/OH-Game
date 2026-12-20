import { common } from '@kit.AbilityKit'
import { gamePlayer } from '@kit.GameServiceKit'
import { cryptoFramework } from '@kit.CryptoArchitectureKit'
import { util } from '@kit.ArkTS'
import { GameServices } from './GameSession'

// Separate offline saves from each verified player's localStorage. The raw
// platform identifier is never written to logs, storage or a WebView bridge.
function localSite(playerId: string): string {
  try {
    const md = cryptoFramework.createMd('SHA256')
    md.updateSync({ data: new util.TextEncoder().encodeInto('com.yunque.battle/' + playerId) })
    let label = ''
    md.digestSync().data.forEach((b: number) => {
      label += b.toString(16).padStart(2, '0')
    })
    return 'https://p-' + label.substring(0, 48) + '.yunq.invalid/'
  } catch {
    throw new Error('Player storage unavailable')
  }
}

export class HuaweiGame implements GameServices {
  private context: common.UIAbilityContext
  private listener?: (result: gamePlayer.PlayerChangedResult) => void

  constructor(context: common.UIAbilityContext) {
    this.context = context
  }

  init(): Promise<void> {
    return gamePlayer.init(this.context)
  }

  listen(changed: () => void): void {
    this.listener = (result: gamePlayer.PlayerChangedResult): void => {
      if (result.event === gamePlayer.PlayerChangedEvent.SWITCH_GAME_ACCOUNT) changed()
    }
    gamePlayer.on('playerChanged', this.listener)
  }

  unlisten(): void {
    if (this.listener) {
      gamePlayer.off('playerChanged', this.listener)
      this.listener = undefined
    }
  }

  async login(switching: boolean): Promise<string> {
    const request: gamePlayer.UnionLoginParam = { showLoginDialog: switching, thirdAccountInfos: [] }
    try {
      const result = await gamePlayer.unionLogin(this.context, request)
      if (result.accountName !== 'hw_account' || !result.localPlayer?.gamePlayerId) return ''
      return localSite(result.localPlayer.gamePlayerId)
    } catch (error) {
      // Only the error code is needed by the session. Do not propagate identifiers.
      throw new ServiceError((error as ServiceError).code)
    }
  }

  async verify(): Promise<void> {
    try {
      await gamePlayer.verifyLocalPlayer(this.context, { thirdOpenId: '' })
    } catch (error) {
      throw new ServiceError((error as ServiceError).code)
    }
  }
}

class ServiceError extends Error {
  code: number
  constructor(code: number) {
    super('Game service unavailable')
    this.code = code
  }
}
