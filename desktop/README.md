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

## 桌面构建

在项目根目录使用 Node.js 22.18 或更新版本运行 `npm ci`，产物位于 `release/github/`。普通玩家可直接下载成品。

- `npm run build:portable` 把游戏、立绘、字体和字体许可写入单个 HTML 文件，双击即可离线运行。
- `npm run build:desktop` 在 macOS 或 Linux 上构建 Windows 和 Debian 安装包。需要 NSIS 3 的 `makensis`、`dpkg-deb` 和 GNU tar。首次运行前执行 `npx playwright install chromium --only-shell`，或将 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指向本机 Chromium 浏览器。脚本先离线测试立绘、参战、施法和观战，再打包。
- `npm run build:mac -- --test` 在安装了 Xcode 的 Mac 上运行 WebKit 测试，并生成支持 Apple Silicon 和 Intel 的 DMG。请在图形桌面会话中运行。省略 `-- --test` 可仅构建安装包。
