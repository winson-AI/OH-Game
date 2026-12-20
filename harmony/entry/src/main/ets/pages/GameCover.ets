import { publication, publicationNotice } from '../Publication'
import { KeyCode } from '@kit.InputKit'

@Component
export struct GameCover {
  onStart: () => void = () => {}
  @State private wide: boolean = true
  @State private tall: boolean = false
  @State private banner: boolean = false
  @State private fill: boolean = false
  private details: string = publicationNotice(publication)

  @Builder
  private artwork() {
    Image(this.tall ? $r('app.media.yunque_portrait') : $r('app.media.yunque_cover'))
      .objectFit(this.fill ? ImageFit.Cover : ImageFit.Contain)
      .alt($r('app.media.crest_foreground'))
      .accessibilityText('云阙战纪，照夜与烬羽决战云海')
      .width('100%')
      .height('100%')
      .onAreaChange((_from: Area, area: Area) => {
        const ratio = Number(area.width) / Number(area.height)
        // Use the entire pane when only the peripheral scenery is trimmed.
        this.fill = this.tall ? ratio >= 0.48 && ratio <= 0.68 : ratio >= 1.32 && ratio <= 1.92
      })
  }

  @Builder
  private playButton() {
    Button('开始游戏')
      .width('86%')
      .constraintSize({ maxWidth: 288 })
      .height(46)
      .fontSize(17)
      .fontWeight(FontWeight.Bold)
      .fontColor('#142538')
      .linearGradient({ angle: 90, colors: [['#DBAB62', 0], ['#FFE6AC', 0.5], ['#DBAB62', 1]] })
      .defaultFocus(true)
      .id('cover-start')
      .onVisibleAreaChange([0.5], (visible: boolean) => {
        if (!visible) return
        // The first window measurement may replace the original button.
        // Give the mounted layout keyboard focus without waiting for Tab.
        try {
          this.getUIContext().getFocusController().requestFocus('cover-start')
        } catch {
          // A window being resized or hidden can lose its focus target.
        }
      })
      .onClick(() => this.onStart())
  }

  @Builder
  private footer() {
    Row({ space: 22 }) {
      Image($r('app.media.crest_foreground')).width(68).height(68)
      Column({ space: 6 }) {
        Text('健康游戏忠告').fontSize(16).fontColor('#F9D69A').letterSpacing(3)
        Text('抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。\n适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。')
          .fontSize(14).lineHeight(21).fontColor('#D7E3EC')
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)
      Stack() { this.playButton() }.width('26%')
    }
    .width('100%').padding({ left: '5%', right: '5%', top: 18, bottom: 18 })
  }

  @Builder
  private entryPanel() {
    Scroll() {
      Column({ space: 12 }) {
        if (this.wide) {
          Image($r('app.media.crest_foreground')).width(64).height(64)
        }
        Text('健康游戏忠告')
          .fontColor('#F9D69A')
          .fontSize(17)
          .fontWeight(FontWeight.Medium)
          .letterSpacing(3)
        Text('抵制不良游戏，拒绝盗版游戏。\n注意自我保护，谨防受骗上当。\n适度游戏益脑，沉迷游戏伤身。\n合理安排时间，享受健康生活。')
          .fontSize(14)
          .lineHeight(21)
          .fontColor('#D7E3EC')
          .textAlign(TextAlign.Center)
        if (this.details.length > 0) {
          Text(this.details).fontSize(13).fontColor('#BCD0DE').lineHeight(19)
        }
        this.playButton()
      }
      .width('100%')
      .padding({ top: 16, bottom: 16, left: 12, right: 12 })
    }
    .width('100%')
    .height('100%')
    .scrollBar(BarState.Auto)
  }

  build() {
    Stack() {
      if (this.banner) {
        Column() {
          Stack() { this.artwork() }.width('100%').layoutWeight(1)
          this.footer()
        }
        .width('100%').height('100%')
      } else if (this.wide) {
        Row() {
          Stack() { this.artwork() }.height('100%').layoutWeight(1)
          Stack() { this.entryPanel() }.height('100%').width('27%')
            .constraintSize({ minWidth: 224, maxWidth: 384 })
        }
        .width('100%').height('100%')
      } else {
        Column() {
          Stack() { this.artwork() }.width('100%').layoutWeight(1)
          Stack() { this.entryPanel() }.width('100%').height(this.details.length > 0 ? '46%' : 218)
        }
        .width('100%').height('100%')
      }
    }
    .linearGradient({ angle: 135, colors: [['#091C2B', 0], ['#06131D', 0.55], ['#102537', 1]] })
    .width('100%').height('100%')
    .focusable(true)
    .onKeyEvent((event: KeyEvent) => {
      if (event.keyCode === KeyCode.KEYCODE_ENTER || event.keyCode === KeyCode.KEYCODE_NUMPAD_ENTER) {
        if (event.type === KeyType.Up) this.onStart()
        return true
      }
      return false
    })
    .onAreaChange((_oldArea: Area, area: Area) => {
      const w = Number(area.width)
      const h = Number(area.height)
      this.banner = w >= 860 && h >= 530 && w > h * 1.12 && w <= h * 1.68 && !this.details
      this.wide = w >= 480 && w > h * 1.23
      this.tall = !this.wide && h > w * 1.3
    })
  }
}
