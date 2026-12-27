# OH-Game desktop builds

[Download and install](../README.en.md#download-and-install) · [中文下载与安装](../README.md#下载与安装)

## Build locally

Run `npm ci` from the project root with Node.js 22.18 or later. All commands below write to `release/github/`. Users of the packaged game do not need build tools.

| Target | Command | Build requirements |
| --- | --- | --- |
| Single offline HTML file | `npm run build:portable` | Node.js and npm dependencies |
| Windows setup and Debian package | `npm run build:desktop` | macOS or Linux with Playwright Chromium, NSIS 3 (`makensis`) and `dpkg-deb` with GNU tar |
| macOS universal disk image | `npm run build:mac -- --test` | Mac with Xcode and a graphical session for the WebKit test |

For desktop installer builds, run `npx playwright install chromium --only-shell` once or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to a Chromium executable. Ensure the packaging tools are on your PATH.

[The portable build](portable.mjs) embeds the game, artwork, font and font license in one HTML document. Open it directly from disk with a current browser. Move or rename the file before you start playing if necessary. Changing the path later may change where a browser stores match history.

[The installer build](installers.mjs) opens the file in an offline Chromium context, decodes every portrait, starts a player match, casts a skill and opens spectator mode. It then builds both installers from that same file.

- **Windows.** [NSIS](windows.nsi) installs under the current user's local app data, creates Start and desktop shortcuts, and registers an uninstaller. No publisher signature is applied.
- **Debian and Ubuntu.** The architecture-independent package installs under `/usr/share/oh-game/`. The launcher uses `xdg-open` and the system's default HTML handler. If it opens a text editor, choose a web browser as the handler for HTML files.
- **macOS.** [The build script](macos/build.sh) compiles a Swift WebKit host for Apple Silicon and Intel, signs it ad hoc and verifies the DMG. The optional `--test` step exercises WebKit with a separate test profile before packaging. The distributed application has no Apple notarization.

## Test an installed release

[Windows and Ubuntu upgrade tests](https://github.com/winson-AI/OH-Game/actions/runs/52066147431) installed v1.3.2, then upgraded to v1.3.3 on the same runners. Both versions loaded from the installed path in offline Chrome. In each of the four match sizes we tested movement, joystick release, map taps, and both attack buttons. A separate duel confirmed damage to a unit and a tower.

**v1.3.2 → v1.3.3**. Each pair used the same device, default lineups, 1× director, Hard AI and Group tactics. A fight requires at least three heroes on screen from each side and hero damage in the last second. Values are single-run observations.

| 10v10 team fights | FPS | P95 (ms) | Frames over 50 ms / sampled frames |
| --- | ---: | ---: | ---: |
| Windows Server 2025 · SwiftShader | 10.7 → 21.8 | 100 → 50 | 154/154 → 40/309 |
| Ubuntu 26.04 · SwiftShader | 12.3 → 21.3 | 100 → 50 | 178/178 → 46/304 |
| HarmonyOS phone | 56.4 → 58.5 | 33 → 17 | 8/1432 → 2/1489 |
| Android 16 emulator | 59.5 → 60.0 | 17 → 17 | 0/611 → 0/616 |

Desktop measurements used 1280 × 720 windows and 45 seconds per build. The two hosted runners rendered in software. Frame times still exceeded 50 ms in many fights. These results do not predict gaming GPU performance. The [HarmonyOS phone](../docs/playtest/harmony-133-stats.jpg) ran 90 seconds per build at 2832 × 1316. The Android emulator used an Apple M4 Max GPU for one minute at 720 × 1600. On Apple Silicon, WebKit loaded v1.3.3 assets from the mounted universal DMG and recorded 60.0 FPS across 926 fight frames, with an 18 ms P95.

Run [Test installed desktop game](https://github.com/winson-AI/OH-Game/actions/workflows/desktop-install.yml) to repeat the check. Enter a baseline release such as 1.3.2 or leave it empty to use the latest. The workflow builds both installers from a shared offline file, checks hashes before and after installation, and verifies the shortcuts or launcher. The default browser association is outside this test.

With Google Chrome installed, run `npm run build:portable` followed by `node scripts/desktop-play.mjs --checkout`. See `test-results/checkout/` for screenshots and measurements. To check an installation, set `GAME_FILE` to its HTML path and `HTML_HASH` to the offline HTML checksum in the release manifest, then run `node scripts/desktop-play.mjs`.

All four match sizes use real-time keyboard, mouse and emulated multi-touch input. A separate duel uses 50 ms clock steps to reproduce target switching and measure damage. The 10v10 spectator test uses normal speed and the in-game combat counters. Check the reported renderer before comparing FPS across systems. Hosted runners may use software rendering.

## 桌面构建

在项目根目录使用 Node.js 22.18 或更新版本运行 `npm ci`，产物位于 `release/github/`。普通玩家可直接下载成品。

- `npm run build:portable` 把游戏、立绘、字体和字体许可写入单个 HTML 文件，双击即可离线运行。
- `npm run build:desktop` 在 macOS 或 Linux 上构建 Windows 和 Debian 安装包。需要 NSIS 3 的 `makensis`、`dpkg-deb` 和 GNU tar。首次运行前执行 `npx playwright install chromium --only-shell`，或将 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指向本机 Chromium 浏览器。脚本先离线测试立绘、参战、施法和观战，再打包。
- `npm run build:mac -- --test` 在安装了 Xcode 的 Mac 上运行 WebKit 测试，并生成支持 Apple Silicon 和 Intel 的 DMG。请在图形桌面会话中运行。省略 `-- --test` 可仅构建安装包。

## 安装后试玩

[Windows 与 Ubuntu 升级测试](https://github.com/winson-AI/OH-Game/actions/runs/52066147431)在各自的同一台机器上先安装 1.3.2，再升级到 1.3.3。两次都用离线 Chrome 打开实际安装的文件，检查四种人数模式的移动、松杆、地图防误触和攻击按钮。另开 1V1 验证单位与防御塔实际扣血。

**1.3.2 → 1.3.3**。各平台每版测试一局。双方使用默认阵容、困难 AI 和抱团战术，1× 自动导播。团战指双方各至少三名英雄同屏，且最近一秒内有英雄对敌方英雄造成伤害。

| 10V10 团战 | FPS | P95（毫秒） | >50 毫秒帧数 / 采样帧数 |
| --- | ---: | ---: | ---: |
| Windows Server 2025 · SwiftShader | 10.7 → 21.8 | 100 → 50 | 154/154 → 40/309 |
| Ubuntu 26.04 · SwiftShader | 12.3 → 21.3 | 100 → 50 | 178/178 → 46/304 |
| HarmonyOS 真机 | 56.4 → 58.5 | 33 → 17 | 8/1432 → 2/1489 |
| Android 16 模拟器 | 59.5 → 60.0 | 17 → 17 | 0/611 → 0/616 |

桌面使用 1280 × 720 窗口，每版观战 45 秒。两台云端机器均使用软件渲染，团战中仍有较多帧超过 50 毫秒，不能据此预测游戏显卡的表现。[鸿蒙真机](../docs/playtest/harmony-133-stats.jpg)横屏 2832 × 1316，每版观战 90 秒。安卓模拟器使用 Apple M4 Max 主机图形加速，720 × 1600，每版观战 1 分钟。Apple Silicon 上的 WebKit 从挂载的 1.3.3 通用 DMG 加载游戏，926 个团战帧平均 60.0 FPS，P95 为 18 毫秒。

可运行 [Test installed desktop game](https://github.com/winson-AI/OH-Game/actions/workflows/desktop-install.yml) 复测。填写对照版本号（如 1.3.2），留空时使用最新公开版本。流程使用同一份离线文件生成两个安装包，校验安装前后的文件摘要并检查快捷方式或启动项，不检查系统默认浏览器关联。

本机已安装 Google Chrome 时，依次运行 `npm run build:portable` 和 `node scripts/desktop-play.mjs --checkout`，截图和数据保存在 `test-results/checkout/`。验证已安装版本时，将 `GAME_FILE` 设为安装后的 HTML 路径，`HTML_HASH` 设为发行清单中的离线 HTML 校验值，再运行 `node scripts/desktop-play.mjs`。

四种人数模式均按正常时间测试键鼠和模拟多点触控。另开一局 1V1，每步推进 50 毫秒，检查切换目标和实际伤害。10V10 使用独立的常速观战局，读取游戏内团战统计。对比帧率时请同时查看渲染器信息，云端机器可能使用软件渲染。
