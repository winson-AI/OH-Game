# 云阙战纪 · OH-Game

[English](README.en.md) · **[▶ 在线试玩](https://winson-ai.github.io/OH-Game/)** · [3D 英雄图鉴](https://winson-ai.github.io/OH-Game/gallery.html) · **[下载 v1.3.3（Release）](https://github.com/winson-AI/OH-Game/releases/tag/v1.3.3)** · [安装说明](#下载与安装) · [▶ 播放宣传片](#宣传片) · [3D 战场](#3d-战场与分路) · [操作指南](#操作)

选一位英雄，带兵推塔、争夺河道首领、攻破敌方水晶。也可以为红蓝双方安排英雄和分路，让两支 AI 队伍交锋，跟随镜头看战局如何变化。1V1、3V3、5V5 和 10V10 均可离线游玩。默认开启 3D 战场，可在暂停菜单切换近景和经典 2D。

**v1.3.3 · 3D 团战优化**　战场只绘制镜头附近的地形。10V10 持续掉帧时，系统会简化远处和次要物件的模型与光照，保留跟随英雄的骨骼动画。暂停后展开「10V10 性能统计」，可单独查看交战时的帧率。

## [在线试玩《云阙战纪》](https://winson-ai.github.io/OH-Game/)

手机和电脑用浏览器打开即可，无需安装或登录。点击选人页的「5V5 人机」，可切换人数、亲自上场或全 AI 观战。

- **手机**　推荐横屏，左手拖动摇杆，右手点按或拖动技能。也支持竖屏。
- **电脑**　按 Enter 开局，WASD 移动，鼠标瞄准，Q、E、R 施法，Esc 暂停。

对局在本机运行。刷新或关闭页面会结束当前对局。战绩和设置保存在当前浏览器中。

<details>
<summary>用手机扫码试玩</summary>

<a href="https://winson-ai.github.io/OH-Game/"><img src="docs/play-online.png" width="185" height="185" alt="扫码打开云阙战纪网页版"></a>

</details>

## 宣传片

**点击播放 v1.3.0 的两分钟 3D 实战宣传片。** 00:08 查看新地图，00:58 看鸿蒙手机 5V5 摇杆操作，01:06 看手机 10V10 观战，01:40 看中路推进和水晶决战。

https://github.com/user-attachments/assets/54ed0dd8-565d-451a-9881-9c2801345de9

[下载 1080p 原片](https://github.com/winson-AI/OH-Game/releases/download/v1.3.0/OH-Game-1.3.0-3D-Trailer.mp4) · [章节与配乐](video/README.md) · [中文字幕](video/YunQue-Battle.zh-CN.srt) · [English subtitles](video/YunQue-Battle.en.srt)

## 下载与安装

通用版使用简体中文界面，无需游戏账号或本地服务器。3D 需要 WebGL 2，设备不支持时自动切换至 2D。想直接试玩，下载第一行的离线 HTML 即可。开发者可[从源码启动](#启动)。

从 1.3.2 升级后，松开摇杆的英雄不会再被敌方突进挤走。用「攻击」和「点塔」切换到有效目标会立即清除旧提示。缺少中文系统字体时，游戏使用内置字体。[查看安装与性能测试](desktop/README.md#安装后试玩)

| 平台 | 下载 v1.3.3 | 安装与启动 |
| --- | --- | --- |
| 通用浏览器版 | [单文件 HTML](https://github.com/winson-AI/OH-Game/releases/download/v1.3.3/OH-Game-1.3.3-offline.html) | 保存到本地，用支持打开本地 HTML 的现代浏览器打开。文件内含字体、立绘、十位英雄的 3D 模型和游戏逻辑。 |
| Web 静态站点 | [网站 ZIP](https://github.com/winson-AI/OH-Game/releases/download/v1.3.3/OH-Game-1.3.3-web.zip) | 解压后将 `index.html` 和其余文件一起部署到网站根目录或子目录，保留目录结构。离线游玩请选择上方单文件 HTML。 |
| Windows | [安装程序 EXE](https://github.com/winson-AI/OH-Game/releases/download/v1.3.3/OH-Game-1.3.3-windows-setup.exe) | 运行安装程序，从开始菜单或桌面的 **OH-Game** 打开。使用默认浏览器离线运行，可从系统应用列表卸载。 |
| macOS 13 及以上 | [通用 DMG](https://github.com/winson-AI/OH-Game/releases/download/v1.3.3/OH-Game-1.3.3-macOS-universal.dmg) | 支持 Apple Silicon 和 Intel。打开磁盘映像，将 **OH-Game.app** 拖到「应用程序」后启动。 |
| Debian / Ubuntu 桌面 | [通用 DEB](https://github.com/winson-AI/OH-Game/releases/download/v1.3.3/OH-Game-1.3.3-linux-all.deb) | 在下载目录运行 `sudo apt install ./OH-Game-1.3.3-linux-all.deb`，从应用菜单启动。通过 `xdg-open` 在默认浏览器离线运行。 |
| Android 9 及以上 | [签名 APK](https://github.com/winson-AI/OH-Game/releases/download/v1.3.3/OH-Game-1.3.3-android.apk) | 在手机或平板上打开 APK，按系统提示安装「云阙战纪」。请使用较新的 Android System WebView。 |
| 鸿蒙模拟器 | [未签名 HAP](https://github.com/winson-AI/OH-Game/releases/download/v1.3.3/OH-Game-1.3.3-HarmonyOS-emulator.hap) | 启动 DevEco 模拟器后，按下方步骤安装。此包仅供模拟器使用。 |
| 鸿蒙真机 | [DevEco 自签工程 ZIP](https://github.com/winson-AI/OH-Game/releases/download/v1.3.3/OH-Game-1.3.3-HarmonyOS-DevEco.zip) | 工程已预置游戏资源。解压后在 DevEco Studio 中为自己的设备签名并运行，无需 npm。 |

Windows 安装程序未使用发布者证书签名。macOS 应用采用本地临时签名，未经 Apple 公证。系统可能提示或阻止打开，此时可用单文件 HTML。浏览器版的存档随浏览器配置和文件位置而异，建议固定存放位置。各版本的本地战绩不会自动同步。

可用 [SHA256SUMS](https://github.com/winson-AI/OH-Game/releases/download/v1.3.3/SHA256SUMS) 核对下载文件。在下载目录用 PowerShell 的 `Get-FileHash -Algorithm SHA256 文件名`、macOS 的 `shasum -a 256 文件名` 或 Linux 的 `sha256sum 文件名`，将结果与同名文件的记录比对。

### 鸿蒙社区版

**模拟器**　确认 `hdc list targets` 只列出目标模拟器后，在 HAP 下载目录执行以下命令。连接多个设备时，在两条命令的 `hdc` 后加入 `-t 目标标识`。

```sh
hdc install -r OH-Game-1.3.3-HarmonyOS-emulator.hap
hdc shell aa start -a EntryAbility -b com.yunque.battle.community
```

**真机**　用 DevEco Studio 打开 ZIP 中的 `harmony/`，安装 HarmonyOS 6.0.1 SDK（API 21）。连接设备并允许调试，在 **File → Project Structure → Project → Signing Configs** 为 `default` 启用自动签名，登录自己的华为开发者账号。选择 `debug`、`entry` 和目标设备后点 Run。若包名冲突，在 `AppScope/app.json5` 改用自己可签名的唯一包名。保留空的 `app_id` 和 `client_id`，点「开始游戏」离线进入。

社区版与应用市场版使用不同包名和存档。[华为调试签名说明](https://developer.huawei.com/consumer/cn/doc/App/agc-help-releasefaq-0000001110342644/)列出了真机签名和设备范围限制。本次 Release 未提供任意鸿蒙真机通用的直装 HAP。

## 3D 战场与分路

Web、Android 和鸿蒙版共用一张「云海三境」地图。3V3、5V5、10V10 从左下蓝方和右上红方出发。选分路时，金色路线会标出要走的兵线。1V1 保留「云海古道」单路桥面。

| 分路 | 蓝方开局路线 |
| --- | --- |
| 上路 · 对抗路 | 沿左侧推进，清兵后从河道支援中路。 |
| 中路 | 沿对角线过桥，留意两边的草丛。 |
| 下路 · 发育路 | 沿下方向右推进，跟紧兵线拆塔。 |
| 打野 | 左侧野区拿蓝，下方拿红，再去河道争夺双龙。 |
| 辅助 | 保护下路队友，配合打野游走。 |

![5V5 分路选择和上路推进路线](docs/playtest/1.3.0/lanes.png)

触屏参战只用摇杆走位，松开后可点「集合」标记目标。电脑可用鼠标点击小地图自动寻路。观战时，拖动小地图可移动镜头。

![v1.3.3 鸿蒙手机横屏 10V10 河道团战](docs/playtest/harmony-133-10v10.jpg)

同一台鸿蒙手机上，双方使用困难 AI、抱团战术和 1× 自动导播，每版观战 90 秒。1.3.2 到 1.3.3 的团战均值从 56.4 提高到 58.5 FPS，P95 帧耗时从 33 降到 17 毫秒。这是单台设备各一局的结果。[查看游戏内统计](docs/playtest/harmony-133-stats.jpg) · [桌面测试条件与结果](desktop/README.md#安装后试玩)

进入任意人数的对战或观战。点击右上角暂停（键盘按 Esc），可在 **3D 标准、3D 近景、2D 经典** 之间切换，当前对局继续保留。标准视角便于观察战线，近景将画面放大到 1.8 倍。选择会保存在当前设备的本地存档中。

Three.js 负责镜头、模型和动画。支持硬件加速的浏览器使用 WebGL 2。系统识别到软件图形驱动时，10V10 可用内置 WebAssembly 模块绘制带深度遮挡的 3D 模型，地表和阴影会简化。浏览器禁止运行该模块时继续使用 WebGL。无法创建 WebGL 2 上下文时可用经典 2D。

v1.3.3 各平台都已内置十位原创英雄的 3D 骨骼模型，可离线参战或观战。每位英雄都有独特的发饰、服装和武器。[打开在线图鉴](https://winson-ai.github.io/OH-Game/gallery.html)，可拖动旋转、缩放，切换待机、行走和攻击动作。[查看模型源文件和建模参考](docs/models/README.md)。

[![十位英雄的实际 3D 模型](docs/models/lineup.png)](https://winson-ai.github.io/OH-Game/gallery.html?sheet)

**桌面端 main 分支**　10V10 自动降载时，近景和当前跟随的英雄保留完整模型，飞行技能、武器和技能特效继续绘制。软件渲染可简化标准视角下其他英雄的细小轮廓，沿用原始骨骼和服装配色。此更新可在[在线版](https://winson-ai.github.io/OH-Game/)或本地源码构建中使用。上方 v1.3.3 发行包保持原版。[测试条件与结果](desktop/README.md#安装后试玩)

## 启动

从源码开发需要 Node.js 22.18 或更新版本和 npm。游戏使用 TypeScript、Three.js、Canvas 2D、Web Audio 和 Vite。已有源码时，在项目目录执行最后两行即可。

```sh
git clone https://github.com/winson-AI/OH-Game.git
cd OH-Game
npm ci
npm run dev
```

打开终端显示的地址，默认是 [http://127.0.0.1:5173](http://127.0.0.1:5173)。已安装依赖时可直接执行 `npm start`。按 Ctrl+C 停止服务。

## 从源码构建鸿蒙手机和电脑版本

运行 `npm run harmony:public` 可在 `release/github/` 生成上述社区版 HAP 和独立 ZIP。下文是主工程的构建流程，使用 `com.yunque.battle`，应用市场正式版需要华为游戏登录。

在仓库根目录执行 `npm run harmony:build`，或运行 `npm run harmony:sync` 后用 DevEco Studio 打开 `harmony/`。用 `npm run harmony:check` 检查调试签名和 HDC 连接。配置目标设备的调试签名后，执行 `npm run harmony:device` 构建并验签，或直接用 `npm run harmony:install` 构建、验签、覆盖安装并启动。未签名 HAP 仅供模拟器使用。详见[安装、签名与操作说明](harmony/README.md)。

手机可在选人页右上角或暂停菜单切换横屏、竖屏和跟随系统。电脑支持窗口缩放，选人时可用左右方向键切换英雄，Enter 开局。四种人数都能参战或观战。10V10 对局中打开暂停菜单，可在「自适应」和「省电 · 30 帧」之间切换，偏好会在本机保留。

### 在本机 DevEco 运行鸿蒙电脑模拟器

在 Apple Silicon Mac 的项目根目录运行 `npm run harmony:pc`。已安装游戏时直接打开已有版本，保留阵容和对战记录。修改代码后按顺序运行以下命令，重新构建并覆盖安装。

```sh
npm run harmony:device
npm run harmony:pc -- --install
```

启动脚本面向 Apple Silicon 和 DevEco Studio 6.0，使用已安装的 HarmonyOS 6.0.1 API 21 电脑镜像 `pc_all_arm` 和 MateBook Pro 模板。首次启动需要先生成本机签名 HAP。实例保存在 `~/.Huawei/Emulator/YunQueLab/YunQuePC`，与 Device Manager 的已有实例分开。脚本只连接 `127.0.0.1:15321`，核对本机模拟器进程和 `2in1` 设备类型后再启动游戏。使用完可关闭模拟器窗口。

完整源码首次执行 `npm run harmony:sync` 时会从 [构建模板](harmony/build-profile.example.json5)和[模块模板](harmony/module.example.json5)生成所需配置，保留已有的本机签名与应用标识。调试包的两项标识都为空时可以离线试玩。分享工程请使用去除签名信息的独立工程包，勿分享本机 `harmony/build-profile.json5` 或调试凭据。

## 选择人数和观战方式

在选人页点击当前模式，例如「5V5 人机」，选择人数和参与方式，再点「确认选择」。也可以直接用选人页的「观战」和「参战」切换。返回选人页会保留本次选择。

| 模式 | 亲自上场 | 全 AI 观战 | 阵容 |
| --- | --- | --- | --- |
| 1V1 | 你对战一名电脑 | 2 名电脑 | 固定中路，每方一座塔 |
| 3V3 | 你和两名队友对战三名电脑 | 6 名电脑 | 上中下路各一人，中路清线后游走打野或支援 |
| 5V5 | 你和四名队友对战五名电脑 | 10 名电脑 | 上中下三路、打野、辅助 |
| 10V10 | 你和九名队友对战十名电脑 | 20 名电脑 | 上、中、下、打野、辅助各两人 |

三种团队战保留完整三路、每方九座塔、野区、召唤师技能、铭文和装备合成。原先推荐打野或辅助的英雄在 3V3 中分别推荐中路和下路，可以另选分路。10V10 的两名打野分别从上、下半区起步，两名辅助分头支援下路和上路。

### 全 AI 观战

切换到观战后，点选人页右上角的「自定义阵容」，或从「对战设置」选择「全 AI 观战」再点「自定义双方阵容」。也可以直接使用推荐阵容。

1. 为红蓝双方逐个选择英雄和分路。队内重复选择会互换，两队可使用同一英雄。10V10 每队使用全部十位英雄，可自定义谁打哪个位置。1V1 只需选择双方英雄。蓝方第一位同步到选人页，团队战沿用该英雄和分路的「备战」配置，其余英雄使用推荐配置。
2. 每队独立选 AI 难度和战术。简单、标准、困难影响决策频率、连招反应、瞄准和撤退时机，属性、收益和视野规则相同。
3. 点「保存阵容」后点「开始观战」。四种人数分别在本机保存一份自定义方案，刷新后切到对应观战模式会重新加载。可在编辑器中点「恢复推荐」再保存。在选人页改选英雄会调整本局蓝方首位。

| 战术 | AI 的主要决策 |
| --- | --- |
| 均衡 | 按分路发育，兼顾清兵、对线和推塔 |
| 推塔 | 跟随有优势的兵线，分路推进，安全时优先攻击建筑 |
| 追击（1V1） | 提前接近敌方英雄，主动寻找单挑机会 |
| 跟兵（1V1） | 跟随己方兵线，避免孤身深入敌阵 |
| 控野（团队战） | 中路协助争夺增益和河道首领，3V3 中路会尝试开局打野 |
| 抱团（团队战） | 前 14 秒先对线，随后增援交战的队友或集中护送一条兵线 |

1V1 双方拥有全图视野。为避免同英雄、同战术的观战对局陷入僵持，1V1 全 AI 对战中只有仍保有防御塔的一方能在拆塔后获得强化兵线。90 秒后新兵逐步提速，150 秒后复活时间逐步延长，最长 30 秒。亲自参战时维持原规则。

团队战 AI 仍依靠各自队伍的视野对战。观众可以查看双方英雄、草丛、野怪及其重生倒计时，无法操作英雄、购买装备或发出集合信号。

- 默认开启自动导播，镜头会跟随交战、争夺首领和推塔，水晶受到攻击时切到基地。点「自动导播」或按 C 可切换。
- 点底部任一头像或场上英雄可锁定跟随。拖动画面、点小地图或使用 WASD 和方向键可自由移动镜头。小地图金框表示当前视野范围。
- 可选 1×、2×、4× 速度。点顶端比分或按 Tab 可查看双方战况及当前跟随英雄的配置。Esc 打开暂停菜单，可退出观战。
- 对局结束显示蓝方或红方获胜。点「再看一局」沿用模式和选人。个人战绩与观战记录分别保存最近 30 场，观战不计入个人胜率。

### 实时战况与结算

点右上角「实时数据」或按 I，在比赛继续时切换数据。顶部比分下的金币是全队累计收入。每名英雄的经济栏按累计收入、剩余金币显示。1V1 的装备栏展示基础装备和升级数量，团队战区分已合成的成装和可用的散件，点图标可看效果。对英雄伤害、来自所有来源的承伤、对防御塔和水晶的推塔伤害都按实际生命损失统计，不含护盾吸收和溢出。

击杀播报显示双方阵营、英雄和首杀或多杀。上一次击杀后 8 秒内再次击杀且期间未阵亡会延续多杀。塔或小兵击杀计给附近的友方英雄，没有英雄获记时显示建筑或小兵。野怪造成的阵亡单独标注，不计入阵营击杀数。按 Tab 或在结算界面展开「击杀记录」和「经济、伤害与装备」可核对完整数据。

[双方阵容](docs/playtest/draft-5.jpg) · [实时经济](docs/playtest/economy-3.jpg) · [装备与击杀播报](docs/playtest/gear-5.jpg) · [手机实时数据](docs/playtest/live-mobile.jpg) · [结算数据](docs/playtest/final-draft-5.jpg)

[1V1 观战](docs/playtest/economy-1.jpg) · [10V10 阵容](docs/playtest/draft-10.jpg) · [10V10 观战](docs/playtest/damage-10.jpg) · [10V10 手机竖屏](docs/playtest/live-mobile-10.jpg)

[对战设置](docs/playtest/trio-setup.jpg) · [3V3 观战](docs/playtest/spectator-3.jpg) · [5V5 观战](docs/playtest/spectator-5.jpg) · [手机竖屏](docs/playtest/watch-mobile.jpg) · [观战结算](docs/playtest/watch-result-5.jpg)

## 第一局

1. 从十位英雄中选一位，包括近身突进、持续吸血的焰钧和远程控场、自带护盾的澜灯。点击技能图标查看效果和冷却时间。团队战中第四个图标是被动技能。打开「英雄攻略」可查看定位、推荐连招和对线技巧。
2. 点击模式选择器更改分路。选人时会自动推荐位置，选好分路后电脑补齐阵容。同队英雄互不重复，两队可以有同名英雄。
3. 点击「开始对战」，从左下角的蓝方基地出发。每 13 秒三路同时出兵。推摇杆前往兵线，电脑上也可用鼠标点击左上方小地图。等己方小兵进入敌塔射程，再按「点塔」。没有己方小兵在射程内时，建筑减伤 65%。
4. 双方各有 9 座塔。沿同一路依次拆掉外塔、二塔和高地塔，每拆一塔，该路后续兵线增强。突破任意一路高地后即可攻击水晶，摧毁水晶获胜。1V1 仍是单路单塔。
5. 残血时找安全位置按 F 引导回城，4 秒后回到出生点，在水晶附近逐渐恢复生命。移动、普攻、施法或受击会中断引导，护盾吸收全部伤害也会中断。阵亡后自动复活。
6. 补刀和击杀会增加收入。打开商店、战况或攻略时，对局暂停。双方电脑会按英雄选择出装，寻找兵线掩护，支援遇袭的防御塔，血量过低时撤退或回城。

### 战前配置

选人后点「备战」。每次带一个召唤师技能，每组铭文选一枚。保存后按英雄和分路自动加载。未设置时会按分路推荐召唤师技能，按英雄推荐铭文。按住 T 可预览，松开施放。无合适目标时伏魔不会消耗冷却。

| 召唤师技能 | 冷却 | 效果 |
| --- | --- | --- |
| 闪跃 | 32 秒 | 朝瞄准方向位移最多 210 距离，遇到石障停止 |
| 回春 | 38 秒 | 自身与 270 范围内的友方英雄回复各自最大生命的 20% |
| 伏魔 | 18 秒 | 对 330 范围内可见野怪造成 500 + 英雄等级 × 50 固定伤害 |
| 净心 | 34 秒 | 立即解除眩晕和减速，获得 15% 最大生命护盾，持续 3 秒 |

| 铭文 | 选项一 | 选项二 |
| --- | --- | --- |
| 赤印 | 砺锋，攻击 +8 | 焚星，技能伤害 +10% |
| 青印 | 苍柏，最大生命 +100 | 汲露，普攻非建筑吸血 +5% |
| 蓝印 | 逐风，移动速度 +5% | 星刻，技能冷却缩短 5% |

### 走位、战争迷雾与草丛

野区设有 16 处石障。用鼠标点击地面或小地图后会自动绕开石障，战场虚线和小地图同时显示规划路径。手动移动可取消寻路。走向墙面会沿边滑动，位移技能会在岩石前停下。石障影响移动，远程攻击和范围技能仍可越过石障。

团队战中，双方各自共享己方英雄、小兵、塔与水晶提供的视野。小地图上的空心方块代表受保护的防御塔，空心野怪图标代表未探明的营地。用鼠标点击未探明的营地可前往侦察，发现野怪后自动追击。战况面板中，每路三个方格依次表示外塔、二塔和高地塔。

进入 14 片草丛中的任意一片可隐蔽。敌方英雄进入同一片草丛或己方进入敌方建筑射程时，隐蔽失效。普攻或施法会显形 1.8 秒，敌人仍需有视野才能看到你。失去视野时自动攻击和技能瞄准会丢失目标，手动预判的范围技能仍可命中。

### 装备与技能

每次购买耗费 100 金币。商店会根据所选英雄与当前出装推荐下一件。团队战的三项主动技能在英雄 4 级和 7 级同时进阶，基础冷却分别缩短 8% 和 16%，再叠加装备效果。技能上方的菱形表示当前阶数。

| 按键 | 装备 | 每层效果 | 上限 |
| --- | --- | --- | --- |
| 1 | 锻星刃 | 攻击 +14 | 5 |
| 2 | 青玉甲 | 最大生命 +150 | 5 |
| 3 | 流光符 | 普攻速度 +12%，技能冷却 −6% | 5 |
| 4 | 逐云履 | 移动速度 +6% | 3 |
| 5 | 玄鳞盾 | 来自非建筑的普通攻击伤害 −7% | 4 |
| 6 | 饮霞佩 | 普攻非建筑目标时，按实际生命伤害的 6% 回复生命 | 4 |

团队战按 B 选择「装备合成」，可直接点材料购买。消耗两件不同的材料与 50 金币即可合成，每件成装限一件。合成保留材料属性和层数，已用材料不能重复消耗。局内按 Tab 可查看当前铭文与已合成的装备。

| 成装 | 材料 | 额外效果 |
| --- | --- | --- |
| 血曜镰 | 锻星刃 + 饮霞佩 | 对非建筑目标的普攻伤害 +12% |
| 浮光冠 | 锻星刃 + 流光符 | 技能伤害 +10% |
| 磐龙铠 | 青玉甲 + 玄鳞盾 | 承受的技能伤害降低 14% |
| 踏风铃 | 流光符 + 逐云履 | 移动速度 +5%，技能冷却缩短 5% |

1V1 可使用前三件基础装备和全部十位英雄。保留原有全图视野与回城，未启用召唤师技能、铭文、合成和野区。

### 分路与野区

上路单人牵制，中路清兵后支援，下路射手与辅助配合。打野从己方半区的红蓝营地开始，往河道推进。触屏用摇杆靠近野怪后点「攻击」，鼠标可点击野怪或小地图标记发起追击。将野怪拉出营地过远时，它会返回并恢复生命。红蓝营地均奖励 55 金、14 经验，并回复 12% 最大生命。个人增益持续 35 秒，阵亡时失效。

| 野怪 | 小地图 | 击杀奖励 | 重生 |
| --- | --- | --- | --- |
| 霜麒麟 | 上方蓝色圆点 | 蓝 BUFF，技能冷却缩短 15% | 25 秒 |
| 炎麒麟 | 下方红色圆点 | 红 BUFF，普攻非建筑目标增伤 15% 并减速 1 秒 | 25 秒 |
| 赤金龙 | 上河道金色菱形 | 100 金、25 经验、个人伤害提升 20% | 45 秒 |
| 玄渊龙王 | 下河道紫色菱形 | 120 金、35 经验、全队英雄伤害提升 12%，持续 40 秒，阵亡后保留 | 60 秒 |

野区首领玄渊龙王有 2900 生命。右键点击小地图上的紫色菱形发出集合信号，队友抵达并获得视野后会参与攻击。5V5 和 10V10 双方打野会侦察营地、利用草丛抓人，用伏魔收尾。团战优先攻击附近的残血或受控敌人，范围技能会尝试同时命中多人。推进时等待小兵进塔，优先攻击残血建筑，出现高地缺口时会沿优势兵线进攻水晶。

集合会召集最多两名附近的健康队友，持续 12 秒。再点倒计时可以取消。队友会根据自身血量、兵线和基地威胁调整行动。点击「战况」可查看双方击杀、阵亡与塔况，视野外的敌人血量和野怪计时会隐藏。

### 操作

**双指操作**　左手轻推摇杆，右手可同时点「攻击」「点塔」或瞄准技能。即使左手滑出摇杆边界，另一根手指点到地图也不会改变行进方向。将摇杆推回中心或松手即可停下。[在线试玩](https://winson-ai.github.io/OH-Game/)

| 操作 | 键盘和鼠标 | 触屏 |
| --- | --- | --- |
| 移动 | WASD、方向键、点击地面或按住右键拖动改道 | 只用左侧摇杆走位，松手即停。点战场或小地图不会移动英雄 |
| 攻击 | J | 按「攻击」，只打射程内的敌方英雄、小兵或野怪 |
| 点塔 | K | 按「点塔」，只打射程内可攻击的敌方防御塔或已解锁的敌方水晶 |
| 追击与推进 | 鼠标点击目标或按空格追击，远离战场时按空格沿分路或向野区推进 | 两个攻击键都不追击，用摇杆靠近目标 |
| 小地图 | 左键移动或攻击，右键集合 | 查看战况，标记集合点 |
| 集合 | 鼠标指向战场按 G | 松开摇杆，点集合再选地点 |
| 战况 | Tab | 点顶部分数 |
| 技能 | 鼠标指向目标，按住 Q、E、R 预览，松开释放，右键或 Esc 取消 | 点按自动瞄准，拖动图标调整目标，在取消区松手取消 |
| 召唤师技能 | T 施放战前选择的技能 | 点按或拖动召唤师技能图标 |
| 商店与合成 | B 打开或关闭，数字 1 至 6 快购 | 点击金币栏切换基础装备与合成 |
| 回城 | F，移动取消 | 点击回城 |
| 暂停 | Esc 或点击右上角暂停 | 点击右上角暂停 |

浏览器离开焦点时自动暂停。刷新或退出会结束未完成的对局。最近 30 场完成的战绩和音效偏好保存在当前浏览器的本地存储，切换域名或端口会使用独立存储。

## 构建和验证

桌面端和 Android 的产物同样写入 `release/github/`。运行 `npm run build:portable` 生成单文件 HTML，`npm run build:desktop` 生成 Windows 和 Linux 安装包，`npm run build:mac -- --test` 构建并测试 macOS 版。详见[桌面打包说明](desktop/README.md)和 [Android 构建与签名](android/README.md)。

- `npm run build` 进行 TypeScript 严格检查，并生成 `dist/`。
- `npm run build:pages` 生成使用相对路径的 `dist/`，可部署到站点子目录。[Pages 工作流](.github/workflows/pages.yml) 在 `main` 的游戏代码、静态资源或构建配置更新后自动测试并部署，也可在 GitHub Actions 手动运行。
- `node scripts/check-pages.mjs` 用 Chromium 打开线上游戏，验证四种人数的键鼠和模拟触屏参战、观战。可在命令末尾传入其他部署地址，如 `http://127.0.0.1:4189/OH-Game/`。浏览器安装方法见下方的 `test:browser`。
- `npm run preview` 在本地预览构建产物。
- `npm test` 运行战斗模拟测试，覆盖塔序、草丛、视野、回城、技能、装备、兵线、经济、复活与胜负。
- `npm run bench:10v10` 在 Node.js 中复测三场困难抱团的模拟耗时和固定场景下的画布调用次数。真机帧率需要在目标设备另测。
- `npm run test:browser` 重新构建并在端口 4173 临时启动预览，使用 Playwright 测试桌面和模拟触屏操作、完整对局与战绩，覆盖四种人数、全 AI 观战、自定义配置和观战记录隔离。首次运行可用 `npx playwright install chromium --only-shell` 安装测试浏览器，或用环境变量 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指向可用的 Chromium 可执行文件。

## 试玩与资源

浏览器测试在正常速度下验证备战、草丛、视野、回城、绕障、野怪、首领争夺和模拟触屏。合成测试会加速积累金币，完整对局测试使用加速的动画时钟，通过键盘和按钮操作，验证推塔、获胜、重新开局及战绩持久化。运行 `SAVE_PLAYTEST=1 npm run test:browser` 可刷新以下截图。

[焰钧](docs/playtest/yanjun.jpg) · [澜灯](docs/playtest/landeng.jpg) · [战前配置](docs/playtest/preparation.jpg) · [装备合成](docs/playtest/forge.jpg) · [野区分布](docs/playtest/jungle-map.jpg) · [绕障路线](docs/playtest/navigation.jpg)

电脑上可以试试这条开局路线。选焰钧上路，备战时改带伏魔，保留电脑打野。先点己方下半区的[炎麒麟](docs/playtest/red-buff.jpg)，靠普攻和裂火拿红。再向下河道的[玄渊龙王](docs/playtest/boss.jpg)发集合信号，队友赶到后用破阵、焚轮、裂火输出，留伏魔收尾。击杀后小地图下方会显示[团队增益与剩余时间](docs/playtest/boss-victory.jpg)。敌方也会赶来争夺，人数不足时宜先撤退。

[塔况与视野](docs/playtest/tower-status.jpg) · [草丛回城](docs/playtest/brush-recall.jpg) · [装备商店](docs/playtest/equipment.jpg) · [野区侦察](docs/playtest/scouting.jpg) · [竖屏操作](docs/playtest/mobile-recall.jpg) · [十人结算](docs/playtest/siege-result.jpg)

- [三路地图](src/game/map.ts)、[电脑分路和支援策略](src/game/strategy.ts)、[小地图和战况](src/tactics.ts)
- [英雄数据与技能说明](src/game/heroes.ts)、[被动与装备](src/game/progression.ts)、[共享视野](src/game/vision.ts) 和 [战斗模拟](src/game/engine.ts)
- [战场渲染](src/game/arena.ts)、[地形](src/game/terrain.ts)、[单位](src/game/units.ts) 和 [特效](src/game/effects.ts)
- [选人](src/main.ts)、[局内操作](src/battle.ts)、[观战与自动导播](src/spectator.ts) 和 [攻略与战绩](src/panels.ts)
- [召唤师技能](src/game/summoners.ts)、[装备合成与铭文](src/game/loadout.ts)、[自动寻路](src/game/navigation.ts) 与 [备战界面](src/preparation.ts)
- [内置 imagegen 生成的十张立绘](public/art/) 与 [生成提示词](docs/illustrations.md)
- [手绘 SVG 技能图标](src/skillIcons.ts) 与 [马善政毛笔楷书许可](public/ma-shan-zheng-license.txt)
