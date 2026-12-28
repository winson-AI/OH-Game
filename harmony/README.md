# 云阙战纪 · HarmonyOS 1.3.4

**[下载 v1.3.4 鸿蒙社区版](https://github.com/winson-AI/OH-Game/releases/tag/v1.3.4)**　版本代码 `1000012`。模拟器使用[未签名 HAP](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-HarmonyOS-emulator.hap)，手机、平板和电脑真机使用 [DevEco 自签工程](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-HarmonyOS-DevEco.zip)。社区版包名为 `com.yunque.battle.community`，内置十位英雄的 3D 模型，可离线游玩。[社区版安装步骤](../README.md#鸿蒙社区版)包含模拟器命令和真机签名方法。

DevEco 模拟器会选用内置 WebAssembly 3D 渲染器。已在独立 PC 模拟器验证从 1.3.3 覆盖升级、三种视角切换和 10V10 观战。自签时保留空白的游戏服务标识即可离线试玩。

以下构建和安装命令适用于完整源码工程（`com.yunque.battle`）。启动时根据窗口显示照夜和烬羽的横版或竖版封面。点击「开始游戏」或按回车后初始化游戏服务。正式包需要通过华为登录与玩家资格验证。

使用 DevEco Studio 打开包含本文件和 `build-profile.json5` 的目录，运行 `entry` 模块。游戏脚本、样式、字体、十位英雄的原画和应用图标随包安装，无需连接本地 npm 服务。仅当调试版的 `app_id` 和 `client_id` 均为空时可离线启动。正式版须联网通过华为游戏登录和游戏资格校验。

## 应用市场发布

首次克隆后，在项目根目录运行 `npm ci` 和 `npm run harmony:sync`。脚本根据[构建模板](build-profile.example.json5)和[模块模板](module.example.json5)补齐缺失的配置，不会覆盖已有文件。调试时可保留空标识。接入华为游戏服务时，核对应用包名和证书，在本机 `entry/src/main/module.json5` 填写匹配的 `client_id` 与 `app_id`。此文件和签名配置均不纳入版本控制。

本机在仓库根目录执行 `npm run harmony:release:mac:check` 检查发布证书和 Profile。执行 `npm run harmony:release:mac` 同步资源、构建、从 macOS 钥匙串读取发布签名口令并验签。产物位于 `release/harmony/<版本>/appgallery/`。此流程保留 DevEco 的调试签名，构建时不改动本地 `build-profile.json5`。

其他已在 DevEco 的 Signing Configs 中选择正式签名的工程可执行 `npm run harmony:release:check` 和 `npm run harmony:release`。默认使用产品 `default` 和签名配置 `release`，可以追加 `-- --product 产品名 --signing 配置名`。两种构建方式均不自动上传。

## 安装

- **电脑模拟器**　在 DevEco Studio 的 Device Manager 选择 MateBook Pro 和 HarmonyOS 6.0.1（API 21）电脑镜像，启动后选择该设备运行 entry。完整 OH-Game 源码另有 `npm run harmony:pc`，适用于本机 Apple Silicon 上的 DevEco Studio 6.0。它使用独立的 YunQuePC 实例，首次需要已有的签名构建。更新游戏时先运行 `npm run harmony:device`，再执行 `npm run harmony:pc -- --install`。
- **手机模拟器**　在 DevEco Studio 的 Device Manager 启动 HarmonyOS 6.0.1 手机模拟器，选择该设备后点击 Run。已有未签名 HAP 时，也可以使用下面的命令，前提是 `hdc list targets` 只列出这一台模拟器。
- **手机或鸿蒙电脑真机**　选择对应的调试设备，在 File → Project Structure → Project → Signing Configs 勾选 Automatically generate signature，按提示登录华为开发者账号并配置调试签名，再运行 `entry`。本工程不含个人证书和密钥，本地构建的未签名 HAP 适用于模拟器。真机调试包受调试证书和设备范围限制。参见华为[调试说明](https://developer.huawei.com/consumer/cn/doc/app/agc-help-debug-overview-0000001955332054/)与[自动签名步骤](https://developer.huawei.com/consumer/cn/doc/doccenter-deveco-studio/ide-signing-auto)。
- **工程配置**　包名为 `com.yunque.battle`，入口为 `EntryAbility`。使用 HarmonyOS 6.0.1 SDK（API 21）和 Hvigor 6.21.2 构建，最低 API 配置为 12。设备类型为 phone、tablet、2in1，支持全屏、分屏和浮窗。2in1 按华为的[设备类型说明](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/module-configuration-file/)覆盖鸿蒙电脑。最低版本配置不代表所有版本和硬件均已测试。

```sh
hdc list targets
hdc install -r entry-default-unsigned.hap
hdc shell aa start -a EntryAbility -b com.yunque.battle
```

### 生成和安装真机调试包

使用完整源码时，在 OH-Game 根目录执行 `npm run harmony:check`，可检查所选签名配置、证书文件、已生成的签名包和 HDC 连接状态。显示「本地回环」时请核对是否为模拟器。即使 IDE 中已勾选自动签名，也需要登录并成功生成 Profile，才能构建真机包。

1. 在目标设备开启开发者模式和调试，连接电脑并允许调试。执行 `hdc list targets`，确认目标设备在线。
2. 在 DevEco Studio 打开此目录。在 **File → Project Structure → Project → Signing Configs** 为 `default` 产品配置签名。单台设备可登录后使用自动签名。若要同一包调试多台设备，先在开发者中心[注册调试设备](https://developer.huawei.com/consumer/cn/doc/App/agc-help-add-device-0000001946142249/)，为包名 `com.yunque.battle` 申请包含这些设备的调试 Profile，手动选择匹配的证书、密钥库和 Profile。
3. 使用独立工程时，在 DevEco 选择 debug 构建并运行 entry。使用完整源码时，可在 OH-Game 根目录执行 `npm run harmony:device`。此命令读取工程现有的本机配置，关闭增量构建，要求本次生成新的 `entry-default-signed.hap`，调用 SDK 的 [verify-app](https://developer.huawei.com/consumer/cn/doc/App/agc-help-cert-faq-0000002329508280/) 验签，并比对包内和本机配置的 Profile。缺少配置、旧包或未签名包都不会通过检查。设备是否获授权最终以真机安装为准。
4. 完整源码可直接用 `npm run harmony:install` 重新构建、验签、覆盖安装并启动。多台设备在线时，使用 `npm run harmony:install -- --target TARGET` 指定目标。若覆盖安装失败，脚本会停止，不会卸载旧包。
5. 也可从当前鸿蒙工程目录手动执行以下安装命令，将 `TARGET` 替换为第一步看到的目标标识。使用覆盖安装保留本机数据。若设备上已有不同签名的旧包，请先确认是否需要保留数据。

```sh
hdc -t TARGET install -r entry/build/default/outputs/default/entry-default-signed.hap
hdc -t TARGET shell aa start -a EntryAbility -b com.yunque.battle
```

保留 DevEco 生成的本机签名配置和密钥文件。请勿将带有签名信息的 `build-profile.json5`、证书、Profile、密钥库或密码提交到仓库或放入共享工程压缩包。

## 操作

在选人页点当前模式，切换 1V1、3V3、5V5、10V10。选择「亲自上场」或「全 AI 观战」。观战时可以分别设置红蓝双方的英雄、分路、AI 难度和战术。1V1 固定中路，10V10 每个位置两名英雄。

| 场景 | 手机、平板 | 电脑键鼠 |
| --- | --- | --- |
| 选人 | 点英雄卡片 | 左右方向键选择，Enter 开局 |
| 移动 | 轻推加大的左侧摇杆走位，松手即停。点战场或小地图不会移动英雄 | WASD、方向键、点地面或右键拖动改道 |
| 攻击 | 点「攻击」打射程内的敌方英雄、小兵或野怪 | J |
| 点塔 | 点「点塔」打射程内可攻击的敌塔或已解锁的水晶 | K |
| 追击 | 走位时可同时按攻击键或点塔键，两键都不自动追击 | 点击目标或按空格追击，远离战场时按空格推进 |
| 技能 | 点按自动瞄准，拖动定向，在取消区松手取消 | Q、E、R 或 T 预瞄，松开施放，右键或 Esc 取消 |
| 集合 | 松开摇杆，点集合再选地点 | 指向地点按 G 或小地图右键 |
| 回城、购买 | 点回城、金币栏 | F 回城，B 商店，主键盘或数字小键盘 1 至 6 快购 |
| 观战 | 头像跟随，拖动地图，点导播或倍速 | 点击头像，WASD 移动镜头，C 自动导播 |
| 数据 | 点「实时数据」或比分 | I 查看实时数据，Tab 查看战况和击杀记录 |
| 暂停 | 系统返回手势或右上角暂停 | Esc 暂停，窗口大小由系统控制 |

手机默认跟随系统旋转。点击选人页音量旁的旋转按钮，依次切到横屏、竖屏和跟随系统。局内可以打开暂停菜单切换，页面会保留对局和镜头。平板和电脑使用系统窗口方向。调整窗口或旋转时会取消预瞄、拖动与方向输入，松开旧按键不会施法。重新按键即可继续操作。确认分路或保存阵容后可用 Enter 直接开局。

切换到后台后会暂停正在进行的对局。回到前台后，点「继续」恢复。返回手势在对局中暂停、在弹窗内关闭面板、在结算时回到选人页。战绩、观战记录、备战与阵容存在应用内的本机存储里，与网页端和其他设备分开。卸载或清除应用数据会移除记录。对局进行中没有跨进程存档。

## 真机体验 3D 战场

鸿蒙和 Web、Android 共用 Three.js 与 WebGL 2 战场，默认以 3D 显示地形、河道、角色、建筑和飞行技能。3V3、5V5、10V10 采用[斜向三路地图](../docs/playtest/1.3.0/lanes.png)，1V1 保留单路桥面。打开暂停菜单可切换「3D 标准」「3D 近景」「2D 经典」，近景为 1.8 倍放大。四种人数、参战和观战均支持切换。切换后 10V10 性能统计重新采样。WebGL 2 不可用或渲染中断时自动切回 2D，暂停菜单里可以重试。

已有调试签名和在线设备时，可从完整源码执行以下命令。只生成包时省略 `-- --install`。

```sh
npm run harmony:experiment -- --install
```

实验脚本在临时目录中构建调试工程，用空游戏标识的模块模板进入离线模式。它通过符号链接引用本机签名配置，需有创建符号链接的权限。不会改变本机华为游戏登录配置。产物保存在 `release/3d/YunQue-3D-offline-debug.hap`，仅用于调试 Profile 授权的设备。指定安装时会覆盖更新同包名的 `com.yunque.battle`，不会卸载或清除存档。要恢复本机配置的登录版本，执行 `npm run harmony:install`。

## 10V10 团战性能

在 10V10 参战或观战时，按 Esc 或点暂停按钮选择画面设置。继续对局后生效，选择保存在本机，下局依然沿用。其他人数的对局不受影响。

- **自适应**　默认使用设备的动画回调频率。战场画布像素比最高 1.5，像素上限约 450 万。两秒的统计窗口内至少有四帧且至少 12% 的帧间隔超过 24 ms 时，切到轻量绘制。连续五个窗口都不超过 3% 后恢复。
- **省电 · 30 帧**　适合长时间观战。按每秒 30 帧的目标绘制，并持续使用轻量绘制。跳过绘制的回调仍会处理输入和对战，观战模拟保持每游戏秒 60 步，倍速和 AI 规则不变。与自适应相比，降低绘制频率后更容易感到镜头和技能动画不连贯。需要精确操作或更流畅的团战时，建议使用自适应。

轻量绘制将战场像素比限制在 1.15，像素上限约 260 万，省去水波、环境光点和全屏暗角。保留技能特效、血条、战争迷雾和小地图。3D 层标准视角限制在约 210 万像素，近景视角限制在约 310 万像素；轻量时均降至约 92 万像素，并简化模型细节和投影。文字操作面板独立于战场分辨率。

选择 10V10 全 AI 观战，把红蓝双方都设为「困难」「抱团」，保持自动导播。先按 1 倍速观察至少一分钟，再切到 4 倍速。可以在暂停菜单展开「10V10 性能统计」，或在结算页查看完整结果。参战模式下也可以使用此面板。

表格按画面设置和倍速分组，团战是全局的子集。双方各至少三名存活英雄在当前视野同屏，并且其中有英雄在最近一秒游戏时间内对敌方英雄造成了伤害，才计为团战。只计入实际绘制战场的动画回调。开局预热三秒，暂停、调整窗口、切换倍速或画面设置的跨界间隔不计入样本。FPS 是每秒平均绘制次数，P95 为第 95 百分位帧间隔，单位为毫秒。超过 50 毫秒的次数需结合总帧数解读。屏幕实际呈现帧率和功耗需使用设备性能工具另测。

## 开发和验证

这个版本使用 ArkTS Stage 应用承载 ArkWeb，游戏规则、AI、Three.js、Canvas 2D 和 Web Audio 复用现有 TypeScript 客户端。参照华为[本地资源加载与跨域方案](https://developer.huawei.com/consumer/cn/doc/HarmonyOS-Guides/web-cross-origin/)，应用将 `https://yunq.invalid/` 映射到离线资源。已验证的玩家使用各自的本地来源以区分偏好和战绩。仅回应打包清单列出的路径，拒绝其他页面跳转。模块已声明 `ohos.permission.INTERNET` 供原生华为游戏服务使用。

独立压缩包可直接在 DevEco Studio 构建。要修改游戏逻辑，请使用完整 OH-Game 源码，在仓库根目录执行以下命令。构建产物是 `harmony/entry/build/default/outputs/default/entry-default-unsigned.hap`，签名配置生效时另会生成签名包。

```sh
npm ci
npm run harmony:build
```

- 使用 Node.js 22.18 或更高版本。默认识别 macOS 上的 DevEco Studio，也可设置 `DEVECO_HOME` 指向包含 `sdk` 和 `tools` 的目录，或在 PATH 中提供 hvigorw 并设置 DEVECO_SDK_HOME。
- `npm run harmony:sync` 只更新内嵌游戏和资源清单，供后续在 IDE 内构建。生成的 `entry/src/main/resources/rawfile/game/` 和 `entry/src/main/ets/GameFiles.ets` 会被覆盖。在完整仓库中首次打开工程前需先生成这两项。
- `npm run test:harmony` 通过 Chromium 测试同一套离线资源，覆盖四种人数的参战与观战、键鼠、失焦、窗口缩放与返回事件。继续执行 `node scripts/check-harmony.mjs --benchmark` 可额外跑一场双困难、抱团的 10V10，从 1 倍速切到 4 倍速直至结算。可用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指定浏览器，用 `HARMONY_PLAYTEST_DIR` 指定截图目录。此测试不会访问外网，也不代替鸿蒙电脑真机测试。
- 手机验收可先保存一套 10V10 观战阵容，切入 4 倍速，点头像和实时数据，切到后台再恢复，等待水晶被推掉后检查记录。再用 5V5 参战验证摇杆和技能。电脑验收还需在目标机确认键盘焦点、窗口缩放、音频和长时间团战帧率。
