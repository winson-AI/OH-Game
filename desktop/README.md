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

In the [v1.3.2 comparison](https://github.com/winson-AI/OH-Game/actions/runs/51946570214), Windows and Ubuntu passed the four match sizes. In the duel, J targeted a minion (221 → 132 HP) and K targeted the tower (1680 → 1649 HP). Both installed copies showed a stale no-target message after switching. The [tested fix](https://github.com/winson-AI/OH-Game/commit/e5350994bc39023d5abeb9ad3105a99e75845cf5) cleared it. The same issue was reproduced and fixed on an Android 16 emulator.

| 10v10 team fights | v1.3.2 → fixed FPS | P95 frame time (ms) | Sampled frames |
| --- | ---: | ---: | ---: |
| Windows Server 2025, SwiftShader | 7.7 → 9.8 | 150 → 117 | 125 → 150 |
| Ubuntu 26.04, SwiftShader | 7.1 → 9.0 | 167 → 133 | 119 → 138 |
| Android 16 emulator, host GPU | 58.2 → 59.2 | 17 → 17 | 596 → 601 |

These are single runs of the 1× AI director with both sides set to Hard and Group. The desktop tests ran for 45 seconds each at a 1280 × 720 viewport. Under sustained load, the 3D buffer dropped to 904 × 509. Every sampled desktop fight frame still exceeded 50 ms on software rendering. The emulator used a 720 × 1600 display and the host's Apple M4 Max GPU for one minute per build. These results do not predict physical phone or gaming PC performance.

Run [Test installed desktop game](https://github.com/winson-AI/OH-Game/actions/workflows/desktop-install.yml) on a revision whose `package.json` version has a published release. Each Windows or Ubuntu runner verifies the installer checksum, installs the package, resolves its shortcuts or launcher and checks the installed HTML against the released offline file. It opens that file in offline Chrome, then repeats the tests on a fresh build from the checkout. The default browser association is outside this test.

With Google Chrome installed, run `npm run build:portable` followed by `node scripts/desktop-play.mjs --checkout`. See `test-results/checkout/` for screenshots and measurements. To check an installation, set `GAME_FILE` to its HTML path and `HTML_HASH` to the offline HTML checksum in the release manifest, then run `node scripts/desktop-play.mjs`.

All four match sizes use real-time keyboard, mouse and emulated multi-touch input. A separate duel uses 50 ms clock steps to reproduce target switching and measure damage. The 10v10 spectator test uses normal speed and the in-game combat counters. Check the reported renderer before comparing FPS across systems. Hosted runners may use software rendering.

## 桌面构建

在项目根目录使用 Node.js 22.18 或更新版本运行 `npm ci`，产物位于 `release/github/`。普通玩家可直接下载成品。

- `npm run build:portable` 把游戏、立绘、字体和字体许可写入单个 HTML 文件，双击即可离线运行。
- `npm run build:desktop` 在 macOS 或 Linux 上构建 Windows 和 Debian 安装包。需要 NSIS 3 的 `makensis`、`dpkg-deb` 和 GNU tar。首次运行前执行 `npx playwright install chromium --only-shell`，或将 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指向本机 Chromium 浏览器。脚本先离线测试立绘、参战、施法和观战，再打包。
- `npm run build:mac -- --test` 在安装了 Xcode 的 Mac 上运行 WebKit 测试，并生成支持 Apple Silicon 和 Intel 的 DMG。请在图形桌面会话中运行。省略 `-- --test` 可仅构建安装包。

## 安装后试玩

[v1.3.2 安装对照测试](https://github.com/winson-AI/OH-Game/actions/runs/51946570214)覆盖 Windows 和 Ubuntu 的四种人数模式。1V1 中，按 J 锁定小兵，生命值从 221 降至 132。按 K 锁定防御塔，塔的生命值从 1680 降至 1649。原包切换目标后仍会显示上次未命中的提示。[修复版](https://github.com/winson-AI/OH-Game/commit/e5350994bc39023d5abeb9ad3105a99e75845cf5)会清除该提示。安卓 16 模拟器也复现并验证了修复。

| 10V10 团战 | 原版 → 修复版 FPS | P95 帧耗时（毫秒） | 采样帧数 |
| --- | ---: | ---: | ---: |
| Windows Server 2025，软件渲染 | 7.7 → 9.8 | 150 → 117 | 125 → 150 |
| Ubuntu 26.04，软件渲染 | 7.1 → 9.0 | 167 → 133 | 119 → 138 |
| 安卓 16 模拟器，主机 GPU 加速 | 58.2 → 59.2 | 17 → 17 | 596 → 601 |

每版各跑一局，双方使用困难、抱团策略，1× 自动导播。桌面窗口为 1280 × 720，每局观察 45 秒。持续掉帧时，修复版将 3D 画面降至 904 × 509。两台云端机器使用 SwiftShader，所有团战采样帧耗时仍超过 50 毫秒。安卓模拟器使用 720 × 1600 屏幕和 Apple M4 Max 主机图形加速，每局观察 1 分钟。这些结果无法预测真机或配备独立显卡的电脑帧率。

在 GitHub Actions 中运行 [Test installed desktop game](https://github.com/winson-AI/OH-Game/actions/workflows/desktop-install.yml)，所选提交的 `package.json` 版本需要有对应的公开发行包。Windows 和 Ubuntu 各自校验并安装发行包，读取快捷方式或启动项的目标，核对安装文件与离线 HTML 的校验值，再用离线 Chrome 试玩。随后在同一台机器上构建当前源码并重复测试。此流程未检查系统默认浏览器的文件关联。

本机已安装 Google Chrome 时，依次运行 `npm run build:portable` 和 `node scripts/desktop-play.mjs --checkout`，截图和数据保存在 `test-results/checkout/`。验证已安装版本时，将 `GAME_FILE` 设为安装后的 HTML 路径，`HTML_HASH` 设为发行清单中的离线 HTML 校验值，再运行 `node scripts/desktop-play.mjs`。

四种人数模式均按正常时间测试键鼠和模拟多点触控。另开一局 1V1，每步推进 50 毫秒，检查切换目标和实际伤害。10V10 使用独立的常速观战局，读取游戏内团战统计。对比帧率时请同时查看渲染器信息，云端机器可能使用软件渲染。
