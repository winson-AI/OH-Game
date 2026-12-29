# Android · 云阙战纪

[English](#install-on-android) · [中文](#安装安卓版)

## Install on Android

Download the [updated v1.3.4 signed APK](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-android.apk) on an Android 9 or newer device with an up-to-date Android System WebView. Open the file in Downloads, follow the Android installer prompts, then launch **云阙战纪**. If your device restricts APK installation, follow your device administrator’s policy.

If you installed the first 1.3.4 build, download the APK again and install it over the existing game. Both builds have the same filename, version code and signing key. Check the updated APK against [SHA256SUMS](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/SHA256SUMS). Its SHA-256 digest is `7239529f26d467058178ba7b7ae7368dc1c7f388437847d711887e00e9f29044`.

The APK (version code `1000012`) includes the game, artwork, font and all ten 3D hero models. It requests no Android permissions and needs no account or network connection. The game interface is in Chinese. On phones, use the rotation icon beside the sound control or the pause menu to change orientation. Android Back pauses a match, closes a menu or sends the lobby to the background. Finished matches and saved lineups stay in local app storage.

A build signed with a different key cannot update the installed app. Uninstalling deletes local data.

Nudge the larger left stick to move and release it to stop. Tapping the battlefield or minimap never moves your hero. Tap **攻击** for enemy heroes, minions or monsters, or **点塔** for an exposed tower or core. Both buttons work while steering and only hit targets in range. To rally teammates, release the stick, tap **集合**, then tap a location.

Android shares the 3D battlefield with the browser and HarmonyOS versions. Use Pause to select standard, close-up or classic 2D. The game switches to 2D when WebGL 2 is unavailable.

### Build a signed APK

On macOS or Linux, install Node.js 22.18+, npm, JDK 17, Android SDK Platform 36 and Android SDK Build Tools 36.0.0. Set `ANDROID_HOME` to your SDK directory. Ensure `javac`, `jar` and `keytool` are on your PATH. Run from the repository root.

```sh
npm ci
npm run android:build -- --init-key
```

Use `--init-key` **only once for your own distribution**. It creates a new signing identity under `~/.config/oh-game/android-release/` and refuses to replace an existing directory. Keep a private backup of the keystore and its password file outside the repository. Never publish either file. For subsequent builds, run `npm run android:build`. For a new release, increment `versionCode` and match `versionName` to the root package version in [AndroidManifest.xml](AndroidManifest.xml).

The [build script](build.mjs) compiles the web client into a temporary directory, reuses the native Back and rotation events, packages the game in a WebView host, signs the APK, then checks its signature and alignment. The universal APK is written to `release/github/`. To test with Android SDK Platform Tools, replace `SERIAL` with a target from `adb devices` and use the filename of your build.

```sh
adb -s SERIAL install -r release/github/OH-Game-1.3.4-android.apk
adb -s SERIAL shell am start -n com.yunque.battle/.MainActivity
```

For an offline smoke test, start a 5v5 match in airplane mode, steer and cast a skill. Press Back, rotate the display and resume. Then try a 10v10 spectator match at 4× speed and open the live stats panel.

### Check for duplicated controls on Android

The updated APK includes the [WebView fix](https://github.com/winson-AI/OH-Game/commit/5b09277b6ff6889774e864141a2505c02527e69b) for duplicated buttons and missing toolbar controls on SwiftShader. The Android host checks the graphics driver at startup and uses software compositing only for recognized software drivers. Hardware GPUs keep their usual rendering path. To build this version from source, use that commit or a later revision of `main`. The original `v1.3.4` source tag predates the fix.

For a regression check, use a 720 × 1600 portrait emulator at 280 dpi. Check the settings dialog, enter a player match and run the command below after moving, attacking and targeting a tower. Repeat with both SwiftShader and host graphics. The [check](check-hud.mjs) reads one raw display frame from standard input and fails if the combat buttons repeat near the top or the pause icon is missing. It saves no image.

```sh
adb -s SERIAL exec-out screencap | node android/check-hud.mjs
```

## 安装安卓版

在装有近期 Android System WebView 的 Android 9 或更高版本设备上，下载 [v1.3.4 修复版签名 APK](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-android.apk)。点开下载文件，按系统提示安装后启动「云阙战纪」。受管理的设备请遵循管理员的安装策略。

如果已安装首版 1.3.4，请重新下载 APK，直接覆盖安装。两版使用相同的文件名、版本代码和签名。可用 [SHA256SUMS](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/SHA256SUMS) 核对文件，修复版 APK 的 SHA-256 为 `7239529f26d467058178ba7b7ae7368dc1c7f388437847d711887e00e9f29044`。

安装包（版本代码 `1000012`）内含游戏、立绘、字体及十位英雄的 3D 模型，不申请 Android 权限，可离线免登录游玩。手机可点击音量旁的旋转按钮或使用暂停菜单切换方向。系统返回键可暂停对局、关闭菜单或将选人页切到后台。战绩和阵容保存在本机。升级时请使用同一签名的新版 APK 覆盖安装，卸载会删除本机数据。

轻推加大的左侧摇杆即可移动，松手即停。点战场或小地图不会移动英雄。走位时可同时点「攻击」打敌方英雄、小兵或野怪，或点「点塔」打敌塔或已解锁的水晶。两个按钮都只打射程内的目标，不会自动追击。召集队友时，先松开摇杆，再点「集合」并选择地点。

安卓版与 Web、鸿蒙共用 3D 战场。可从暂停菜单切换标准、近景和经典 2D 视角。设备无法运行 WebGL 2 时自动切回 2D。

### 本地构建

在 macOS 或 Linux 上准备 Node.js 22.18 以上版本、npm、JDK 17、Android SDK Platform 36 和 Build Tools 36.0.0，设置 `ANDROID_HOME`，确保命令行能运行 `javac`、`jar`、`keytool`。在仓库根目录执行 `npm ci`。首次独立发行执行 `npm run android:build -- --init-key`，后续执行 `npm run android:build`。签名并验签后的通用 APK 位于 `release/github/`。

首次构建生成的签名文件和口令保存在 `~/.config/oh-game/android-release/`。请在仓库外妥善备份并保密。重新生成的签名无法覆盖已安装的原版。更新版本时同步修改根目录包版本和 [AndroidManifest.xml](AndroidManifest.xml) 的 `versionName`，并递增 `versionCode`。上方英文构建说明附有指定调试设备安装及启动命令。

### 复测安卓画面重复

新版 APK 已包含 [WebView 显示修复](https://github.com/winson-AI/OH-Game/commit/5b09277b6ff6889774e864141a2505c02527e69b)，解决 SwiftShader 下的按钮重复和顶部控件缺失问题。安卓版启动时检查图形驱动，仅在识别出软件渲染器时启用软件合成。使用硬件 GPU 时保留原有渲染路径。原 `v1.3.4` 标签早于此次修复，从源码构建时请使用该修复提交或后续的 `main` 版本。

使用 720 × 1600、280 dpi 的竖屏模拟器，分别选择 SwiftShader 和宿主机图形加速。先检查对战设置，再进入人机对战，分别在推杆、攻击和点塔后运行上方的检查命令。[检查脚本](check-hud.mjs)从标准输入读取一帧原始画面，检测到顶部重复显示战斗按钮或暂停图标缺失时会报错，不保存截图。
