# OH-Game · YunQue Battle (云阙战纪)

[简体中文](README.md) · **[▶ Play online](https://winson-ai.github.io/OH-Game/)** · [3D heroes](https://winson-ai.github.io/OH-Game/gallery.html) · **[Download v1.3.4 (Release)](https://github.com/winson-AI/OH-Game/releases/tag/v1.3.4)** · [Installation](#download-and-install) · [▶ Watch the trailer](#trailer) · [3D map](#3d-battlefield-and-lanes) · [Controls](#controls)

Pick a hero, push a lane and break through to the enemy core. Or draft both teams, choose their tactics and follow the action as the AI plays. Play 1v1, 3v3, 5v5 or 10v10 offline. The game opens in 3D by default. Pause to zoom in or switch to classic 2D.

**v1.3.4 · Movement and team fights**  Reverse direction with a short pull even outside the stick. Hold attack while moving and press **I** for individual stats. The three-lane map now spans 5,000 units, with 16 irregular rock formations that match the paths heroes take. [Release notes and downloads](https://github.com/winson-AI/OH-Game/releases/tag/v1.3.4)

The **[Android 1.3.4 update](#download-and-install)** fixes overlapping match settings, duplicated combat buttons and missing toolbar controls on software renderers. If you installed the original 1.3.4 APK, download it again and install it over the existing game to keep your local records.

## [Play YunQue Battle in your browser](https://winson-ai.github.io/OH-Game/)

Open the game on your phone or computer. No installation or login is required. Select **5V5 人机** on the hero screen to change the team size, play against bots (**亲自上场**) or watch an AI match (**全 AI 观战**).

- **Phone** — Landscape gives you more room. Drag the left stick to move and tap or drag skills on the right. Portrait works too.
- **Desktop** — Press Enter to start, move with WASD, aim with the mouse, cast with Q, E and R, and pause with Esc.

Matches run locally. Reloading or closing the page ends the match. The current browser keeps your settings and match history.

<details>
<summary>Scan to play on your phone</summary>

<a href="https://winson-ai.github.io/OH-Game/"><img src="docs/play-online.png" width="185" height="185" alt="QR code to open YunQue Battle in your browser"></a>

</details>

## Trailer

**Watch two minutes of 3D gameplay from v1.3.0.** Jump to 00:08 for the new map, 00:58 for 5v5 on a HarmonyOS phone, 01:06 for 10v10 spectating on the same device and 01:40 for the final push.

https://github.com/user-attachments/assets/54ed0dd8-565d-451a-9881-9c2801345de9

[Download the 1080p MP4](https://github.com/winson-AI/OH-Game/releases/download/v1.3.0/OH-Game-1.3.0-3D-Trailer.mp4) · [Chapters and music](video/README.en.md) · [English subtitles](video/YunQue-Battle.en.srt) · [中文字幕](video/YunQue-Battle.zh-CN.srt)

## Download and install

Save the **offline HTML** and open it in your browser to play immediately. No game account, local server or Node.js installation is required. 3D uses WebGL 2 and falls back to 2D if unavailable. The interface is in Simplified Chinese. This guide pairs controls with their in-game labels. Developers can [build from source](#build-from-source).

To upgrade from 1.3.3, install the new package over your existing Windows, Linux or Android installation. The APK uses the same signing key. On macOS, copy the new app to Applications. [Installation and performance results](desktop/README.md#test-an-installed-release)

| Platform | Download v1.3.4 | How to start |
| --- | --- | --- |
| Portable browser edition | [Offline HTML](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-offline.html) | Save the single file and open it with a modern browser that supports local HTML files. It includes the game, fonts, artwork and all ten 3D hero models. |
| Web server | [Static site ZIP](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-web.zip) | Extract `index.html` and the other files to the site root or a subdirectory. Keep the folder structure intact. For offline play, choose the HTML above. |
| Windows | [Setup EXE](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-windows-setup.exe) | Run the installer. Open **OH-Game** from Start or the desktop. The game runs offline in your default browser. Uninstall it from the system's installed apps list. |
| macOS 13 or later | [Universal DMG](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-macOS-universal.dmg) | Open the disk image, drag **OH-Game.app** into **Applications**, then launch it. Includes Apple Silicon and Intel binaries. |
| Debian / Ubuntu desktop | [DEB for all architectures](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-linux-all.deb) | In the download directory, run `sudo apt install ./OH-Game-1.3.4-linux-all.deb`. Start **OH-Game** from the applications menu. It uses `xdg-open` to open the offline game in your default browser. |
| Android 9 or later | **[Download the updated signed APK](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-android.apk)** | Open the APK on your phone or tablet and follow the prompts to install or update **云阙战纪**. Use an up-to-date Android System WebView. [Android installation guide](android/README.md#install-on-android) |
| HarmonyOS emulator | [Unsigned HAP](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-HarmonyOS-emulator.hap) | Install on a DevEco emulator with the commands below. This package is for emulators only. |
| Physical HarmonyOS device | [DevEco project ZIP](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/OH-Game-1.3.4-HarmonyOS-DevEco.zip) | Extract the prebuilt project, sign for your own device in DevEco Studio and run the entry module. |

The Windows installer has no publisher signature. The macOS app is ad hoc signed and has no Apple notarization. If the OS blocks launch, use the portable HTML. Browser saves can depend on the browser profile and the file location, so keep the HTML in a consistent place. Saves are local to each installation.

To check a download, compare its SHA-256 digest with the matching entry in [SHA256SUMS](https://github.com/winson-AI/OH-Game/releases/download/v1.3.4/SHA256SUMS). Use `Get-FileHash -Algorithm SHA256 FILE` in PowerShell, `shasum -a 256 FILE` on macOS or `sha256sum FILE` on Linux. Replace `FILE` with the downloaded filename.

The Android update keeps the original filename, version and signing key. Its SHA-256 digest is `7239529f26d467058178ba7b7ae7368dc1c7f388437847d711887e00e9f29044`. The [repository checksum file](SHA256SUMS) lists all eight downloads.

### HarmonyOS community edition

**Emulator.** Start a phone or PC emulator. When `hdc list targets` shows only the intended emulator, run the following in the download directory. If several devices are connected, put `-t TARGET` after `hdc` in both commands.

```sh
hdc install -r OH-Game-1.3.4-HarmonyOS-emulator.hap
hdc shell aa start -a EntryAbility -b com.yunque.battle.community
```

The DevEco emulator uses the bundled WebAssembly 3D renderer to support virtual devices that expose WebGL but leave the terrain blank. Pause to switch between standard 3D, close-up and classic 2D. [v1.3.4 on the HarmonyOS PC emulator](docs/playtest/harmony-134-emulator.jpeg)

**Phone, tablet or PC.** Huawei restricts [debug installation to registered devices](https://developer.huawei.com/consumer/cn/doc/App/agc-help-releasefaq-0000001110342644/). This release includes a complete project for local signing.

1. Extract the ZIP and open its `harmony/` folder in DevEco Studio with the HarmonyOS 6.0.1 SDK (API 21).
2. Connect the device, allow debugging and select **File → Project Structure → Project → Signing Configs**. Enable automatic signing for **default** and sign in with your Huawei developer account.
3. If the bundle name is unavailable, choose a unique name you can sign in `AppScope/app.json5`. Leave `app_id` and `client_id` empty for offline debug play.
4. Choose **debug**, **entry** and the target device. Select **Run**, then tap **开始游戏** (Start game). Keep the signing files private.

The community edition has its own bundle ID and saves. The separate AppGallery build in the main project uses Huawei game login and player verification.

## Play your first match

1. Select a hero with a portrait or the left and right arrow keys. Click **游戏攻略** (Guide) for abilities and tactics. The default is **5V5 人机** (play against bots).
2. Select the mode button to change team size and role. Choose **亲自上场** (Play), then **确认选择** (Confirm). In team matches, **备战** (Loadout) lets you pick a summoner spell and one rune per color.
3. Select **开始对战** (Start match) or press **Enter**. You start on the blue side. Move to a lane and let your minions enter tower range before tapping **点塔**. Without allied minions nearby, structures reduce incoming damage by 65%.
4. Destroy the outer, inner and high-ground towers in one lane, in that order. Each tower you take strengthens allied minions in that lane. Break through any high-ground tower to expose the enemy core. Destroy it to win.
5. Retreat to safety and press **F** to recall. Moving, attacking, casting or taking a hit interrupts the four-second channel. Heal near your core, buy upgrades and return to the lane.

| Size | If you play | Formation |
| --- | --- | --- |
| 1v1 | You against one bot | One lane, one tower per side and full vision. All ten heroes are available. |
| 3v3 | Two AI allies | One hero per lane. Mid can roam after clearing a wave. |
| 5v5 | Four AI allies | Top, mid, bottom, jungle and support. |
| 10v10 | Nine AI allies | Two heroes per role. The junglers start in opposite halves of their jungle. |

Team matches have nine towers per side, fog of war, jungle objectives, rune sets, summoner spells and item crafting. Duels use the first three basic items and leave out those team systems.

## Controls

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD, arrows, click the ground, or hold and drag the right mouse button | Nudge the left stick to move. Release to stop. Tapping the battlefield or minimap never moves your hero. |
| Attack units | **J** | Tap **攻击** to hit enemy heroes, minions or monsters in range. |
| Attack structures | **K** | Tap **点塔** to hit an exposed enemy tower or core in range. |
| Chase or advance | Click a target or press **Space** to chase. Far from a fight, **Space** advances along your lane or into the jungle. | Neither attack button starts a chase. Use the stick to close the distance. |
| Aim and cast | Aim with the mouse. Hold **Q**, **E** or **R** to preview, release to cast. Right-click or **Esc** cancels. | Tap for automatic aim or drag a skill. Release in the cancel zone to abort. |
| Summoner spell | Hold **T** to aim, release to cast | Tap or drag the spell icon |
| Minimap | Left-click to move or attack. Right-click to rally. | Check positions or place a rally marker. |
| Rally allies | Point and press **G** | Release the stick, tap **集合**, then choose a location. |
| Shop and crafting | **B** for the shop, **1–6** to buy upgrades | Tap your gold, then choose basic items or **装备合成** |
| Recall | **F** | Tap **回城** |
| Hero stats | **I** | Tap **战绩** in play, or **实时数据** and a hero when watching |
| Scoreboard | **Tab** | Tap the score |
| Pause | **Esc** | Tap the pause button |

**[Individual hero stats](docs/playtest/hero-detail.jpg)** Press **I** while playing to see kills, deaths, assists, gold, damage and defenses in real time. Spectators can select a hero in the live stats list. Press **Tab** or tap the score to pause, then choose a hero or use the left and right arrows. New match records keep each hero’s final stats. Enemy economy, damage and defenses stay hidden outside team vision during play.

- Each teammate who damaged the victim or their shield, healed the killer or absorbed damage for the killer in the previous eight seconds earns one assist. The killer gets no assist. Expand **击杀记录** at the end of a match to see who assisted on each kill.
- Damage counts actual health lost, with separate totals for heroes and structures. Defense shows incoming damage, shield absorption, remaining shield and current damage reduction against basic attacks and skills. The percentages exclude structure attacks and fixed damage.

**Stick and attacks.** A short pull back reverses direction even after your thumb slides outside the pad. Hold **J** or **攻击** to keep picking visible opponents in range, with priority given to enemy heroes. Hold **K** or **点塔** to hit exposed structures only. The blue ring shows the shared cooldown. Early taps allow 180 ms to acquire a target. Neither button chases.

Pause and open **移动检测** to check hero separation, overlap, repeated reversals and detours. In 10v10 choose **自适应** (Adaptive) to exceed the 30 FPS power-saving cap. The minimum battle FPS uses complete seconds of continuous fights at 1×.

**Two-thumb play.** Steer with your left thumb and attack or aim a skill with your right. Even if your left thumb slides past the edge of the stick, a tap on the map with your other thumb won't change your direction. Center or release the stick to stop. [Try it in your browser](https://winson-ai.github.io/OH-Game/).

On supported phones, use the rotation button in hero selection or the pause menu. Resizing or rotating clears held directions and skill previews. Losing focus pauses a match. Reloading or closing the window ends an unfinished game.

## Watch an AI match

Choose **观战** (Watch) in the lobby. For a quick match use the suggested roster and select **开始观战** (Start watching). To compare two strategies, open **自定义阵容** (Custom lineups).

1. Pick heroes and roles for blue and red. Picking a teammate's hero swaps the two slots. Opponents can use the same hero. In 10v10 each side uses all ten heroes.
2. Set each side to **简单** (Easy), **标准** (Normal) or **困难** (Hard). Difficulty affects decision timing, targeting, combos and retreats. Both teams use the same stats, income and vision rules.
3. Pick a tactic, then **保存阵容** (Save) and **开始观战**. One custom lineup is saved locally per match size. To try the defaults again, choose **恢复推荐** and save.

| Tactic | What to watch for |
| --- | --- |
| **均衡** Balanced | Clears waves, defends towers and helps allies. |
| **推塔** Siege | Advances behind a strong wave and prioritizes exposed structures. |
| **控野** Jungle control | Contests buffs and river bosses in team matches. |
| **抱团** Group | Starts in lanes, then brings teammates together for fights and pushes. |
| **追击** Pursue | In duels, closes the distance and looks for fights. |
| **跟兵** Follow minions | In duels, stays with the wave to avoid overextending. |

Press **C** to toggle the automatic camera. Select a portrait or hero to follow it. Drag the battlefield, tap the minimap or use movement keys to move freely. Switch between **1×**, **2×** and **4×**. Spectators see both teams, but each AI team still plays with its own vision.

Press **I** or tap **实时数据** for live economy, equipment and damage without pausing. Income is cumulative. Gold on hand is shown separately. Damage reflects health lost, excluding shields and overkill. **Tab** opens the scoreboard and kill log. Play and spectator histories each retain the last 30 finished matches. Spectating does not affect your win rate.

For a repeatable 10v10 comparison, set both teams to Hard and Group, watch at 1× for a minute, then switch to 4×. In the pause menu compare **自适应** (Adaptive) with **省电 · 30 帧** (30 FPS target). The setting changes rendering frequency without changing the AI rules. The frame statistics describe game drawing callbacks. Check device power and heat separately.

[Team selection](docs/playtest/draft-5.jpg) · [10v10 live stats](docs/playtest/damage-10.jpg) · [Phone view](docs/playtest/live-mobile-10.jpg)

## Team strategy

### Vision and objectives

In 1.3.4 the duel map is 3,300 units long, up from 3,000. The three-lane map grew from 4,400 to 5,000 units. Attack ranges are unchanged. All [16 jungle rocks](docs/playtest/jungle-ridges.jpg) share their irregular outlines across 3D, 2D, the minimap and collision checks. Heroes pass one another or wait for space and spread out when waiting for minions outside a tower.

Mouse clicks on the ground or minimap plot a path around rocks. Steer manually to cancel a route. Projectiles can cross rocks. Allies share vision from heroes, minions, towers and the core. Brush hides you unless an enemy shares the patch or you enter an enemy structure's range. Attacking or casting reveals you for 1.8 seconds to enemies with vision.

A hollow camp icon means the camp has not been scouted. Steer there with the stick or click it with a mouse to investigate. A rally lasts 12 seconds and calls up to two nearby healthy allies. Tap the countdown to cancel it.

| Camp | Marker | Reward | Respawn |
| --- | --- | --- | --- |
| 霜麒麟 | Upper blue dot | 15% shorter skill cooldowns | 25 s |
| 炎麒麟 | Lower red dot | 15% more basic attack damage against units and a one-second slow | 25 s |
| 赤金龙 | Gold diamond in the upper river | 100 gold, 25 XP and 20% more personal damage | 45 s |
| 玄渊龙王 | Purple diamond in the lower river | 120 gold, 35 XP and 12% more damage for the team for 40 seconds, retained through death | 60 s |

Blue and red camps also grant 55 gold, 14 XP and a 12% max-health heal. Their buffs last 35 seconds and end on death. Try taking [red buff](docs/playtest/red-buff.jpg), then rally allies at the [lower river boss](docs/playtest/boss.jpg). Save your monster spell for the last hit.

### Spells, runes and equipment

Loadouts are saved by hero and role. Active skills improve together at levels 4 and 7 in team matches. Their base cooldowns drop by 8% and 16% respectively.

| Summoner spell | Cooldown | Effect |
| --- | --- | --- |
| 闪跃 · Blink | 32 s | Move up to 210 units, stopping at rocks. |
| 回春 · Heal | 38 s | Restore 20% of max health to yourself and allies within 270 units. |
| 伏魔 · Smite | 18 s | Deal 500 + 50 per level in true damage to a visible monster within 330 units. If there is no valid target, the spell stays ready. |
| 净心 · Cleanse | 34 s | Clear stuns and slows, then shield 15% of max health for three seconds. |

Choose one red rune for attack or skill damage, one green rune for health or life steal, and one blue rune for speed or cooldown reduction. Open [Loadout](docs/playtest/preparation.jpg) before the match to change them.

Each basic upgrade costs 100 gold. In team matches, open **B → 装备合成** to combine two different components for 50 more gold. The component stats stay active. Each component can be used once and each finished item can be made once.

| Key | Component | Per rank | Max ranks |
| --- | --- | --- | --- |
| 1 | 锻星刃 | +14 attack | 5 |
| 2 | 青玉甲 | +150 max health | 5 |
| 3 | 流光符 | +12% attack speed, −6% skill cooldown | 5 |
| 4 | 逐云履 | +6% movement speed | 3 |
| 5 | 玄鳞盾 | −7% basic attack damage taken from non-structures | 4 |
| 6 | 饮霞佩 | Heal for 6% of basic attack damage dealt to non-structures | 4 |

[Crafting](docs/playtest/forge.jpg) adds a bonus. **血曜镰** (1 + 6) adds 12% basic attack damage against non-structures. **浮光冠** (1 + 3) adds 10% skill damage. **磐龙铠** (2 + 5) reduces incoming skill damage by 14%. **踏风铃** (3 + 4) adds 5% movement speed and reduces cooldowns by 5%.

## 3D battlefield and lanes

Web, Android and HarmonyOS share the same arena. In 3v3, 5v5 and 10v10, blue starts at the bottom left and red at the top right. Select a lane to highlight its route in gold. Duels keep their single bridge.

| Role | Opening route from the blue base |
| --- | --- |
| 上路 · Top | Advance up the left edge. Clear the wave before rotating to mid. |
| 中路 · Mid | Cross the diagonal bridge and watch the brush on both sides. |
| 下路 · Bottom | Follow the bottom edge to the right. Let minions enter tower range first. |
| 打野 · Jungle | Find the blue buff on the left and the red buff below mid. Contest the river bosses. |
| 辅助 · Support | Protect the bottom laner and roam with the jungler. |

![Top lane highlighted in the 5v5 draft](docs/playtest/1.3.0/lanes.png)

Use the stick on a touchscreen or click the minimap with a mouse to move. Choose 集合 to rally allies. In spectator mode, drag on the minimap to pan.

![10v10 river fight on a HarmonyOS phone running v1.3.3](docs/playtest/harmony-133-10v10.jpg)

On the same HarmonyOS phone, average team-fight FPS went from 56.4 in 1.3.2 to 58.5 in 1.3.3. P95 frame time fell from 33 to 17 ms. Each version ran one 90-second spectator test at 1× with the automatic camera and both teams set to Hard and Group. [In-game counters](docs/playtest/harmony-133-stats.jpg) · [Desktop measurements](desktop/README.md#test-an-installed-release)

**Pre-release HarmonyOS phone test.** On one 2832 × 1316 phone, the offline debug build ran for 130 seconds in landscape with Hard AI, Group tactics, 1× automatic camera, standard 3D and adaptive quality. Team fights averaged 59.0 FPS. The lowest full second was 56 FPS, with all 24 complete fight seconds above 30 FPS. Each match size was checked for individual stats, actual damage, stick release and two-thumb input. [Frame counters](docs/playtest/harmony-main-fps.jpg) · [Hero stats](docs/playtest/harmony-main-hero.jpg) · [Movement checks](docs/playtest/harmony-main-movement.jpg)

Start any match as a player or spectator. Pause using the top-right button or Esc to switch between **3D 标准** (standard), **3D 近景** (1.8× close-up) and **2D 经典** (classic). The match continues from the same point. The game saves your selection locally.

Three.js drives the camera, models and animation. Hardware-accelerated browsers use WebGL 2. When the game detects a software graphics driver, all match sizes can rasterize 3D geometry with depth testing in a bundled WebAssembly module. This path simplifies the ground and shadows. WebGL remains available if the browser blocks the module. Classic 2D is available if a WebGL 2 context cannot be created.

Every v1.3.4 edition includes all ten rigged 3D hero models for offline matches and spectating. Each hero has a distinctive hairstyle, costume and weapon. [Open the online gallery](https://winson-ai.github.io/OH-Game/gallery.html) to rotate and zoom, or switch between idle, walk and attack. [Browse the models and reference art](docs/models/README.md).

[![All ten playable 3D heroes](docs/models/lineup.png)](https://winson-ai.github.io/OH-Game/gallery.html?sheet)

**Desktop rendering.** Close-ups and the tracked hero retain full meshes, weapons and spell geometry. Under load, the software renderer can simplify small details on other heroes while retaining their animation rigs and colors. [Installation and frame tests](desktop/README.md#test-an-installed-release)

## Build from source

Use **Node.js 22.18 or later**, npm and Git. The browser game uses TypeScript, Three.js, Canvas 2D, Web Audio and Vite. The browser workflow needs no mobile SDK.

```sh
git clone https://github.com/winson-AI/OH-Game.git
cd OH-Game
npm ci
npm run dev
```

Open the URL Vite prints, usually [http://127.0.0.1:5173](http://127.0.0.1:5173). Use `npm start` for later sessions and Ctrl+C to stop the server. To serve the production build, run `npm run build` and `npm run preview`. For hosting under a path such as `/OH-Game/`, use `npm run build:pages` to generate relative asset URLs. For a file you can double-click, run `npm run build:portable`.

| Command | Purpose |
| --- | --- |
| `npm test` | Test simulation rules, targeting, AI, movement, items and match results. |
| `npm run build:pages` | Build `dist/` for GitHub Pages. The [Pages workflow](.github/workflows/pages.yml) tests and deploys game, asset and build changes on `main`. You can also run it manually in Actions. |
| `node scripts/check-pages.mjs` | Test all four match sizes as player and spectator with desktop and touch controls in Chromium. The script opens the live site by default. Append a different URL to test another deployment. |
| `npm run test:browser` | Build and run Playwright on port 4173 with keyboard, pointer, touch, match and spectator tests. |
| `npm run test:contacts` | Check hero separation, rock collisions, direction reversals and walk cycles in 80 matches with mixed tactics and scripted player inputs. |
| `npm run bench:10v10` | Measure simulation cost and canvas draw calls in Node.js. |
| `npm run build:desktop` | Generate the offline file, Windows setup and Linux DEB. See [desktop prerequisites](desktop/README.md). |
| `npm run build:mac -- --test` | Test WebKit and package the universal macOS DMG using Xcode. |
| `npm run android:build` | Build and verify the signed APK after [Android SDK and signing setup](android/README.md). |
| `npm run harmony:public` | Stage a clean community project, package the DevEco ZIP, rebuild it and check the emulator HAP. Requires Git, DevEco Studio, zip and unzip. |
| `npm run test:harmony` | Exercise the packaged web client in Chromium. Native device testing is separate. |

Run `npx playwright install chromium --only-shell` once for browser tests, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an installed Chromium executable. Release artifacts go to `release/github/`. Keep local credentials, signing profiles and keystores outside version control.

### Source map

- **Simulation** — [engine](src/game/engine.ts), [map](src/game/map.ts), [navigation](src/game/navigation.ts), [vision](src/game/vision.ts) and [team strategy](src/game/strategy.ts).
- **Heroes** — [abilities](src/game/heroes.ts), [progression](src/game/progression.ts), [runes and crafting](src/game/loadout.ts) and [summoner spells](src/game/summoners.ts).
- **Interface** — [lobby](src/main.ts), [battle input](src/battle.ts), [camera](src/spectator.ts), [live data](src/liveStats.ts) and [renderer](src/game/arena.ts).
- **Assets** — [hero portraits](public/art/), [skill icons](src/skillIcons.ts) and [Ma Shan Zheng font license](public/ma-shan-zheng-license.txt).
