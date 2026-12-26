# 云阙战纪 · 3D 英雄图鉴

[旋转查看单个英雄](https://winson-ai.github.io/OH-Game/gallery.html) · [全员一览](https://winson-ai.github.io/OH-Game/gallery.html?sheet) · [下载各英雄 GLB](../../src/assets/models/)

![游戏使用的十位 3D 英雄](lineup.png)

图鉴和对局使用同一批自包含 GLB。每位英雄配有两个蒙皮网格，分别处理布料与金属，使用顶点着色，无需下载外部贴图。头发、衣摆、披风和武器随骨骼运动。单人武器与服装的细节以战场俯视角为主，采用风格化造型。

## 本地预览与重建

项目已包含模型。安装依赖后运行 `npm run dev`，在终端给出的地址后加 `gallery.html`。拖动可旋转，滚轮或双指缩放，左右方向键切换英雄。网址参数 `?id=6` 直达雷朔，`?sheet` 显示全员。运行 `npm run build:pages` 会同时构建游戏和图鉴。

[建模脚本](../../scripts/heroes/)使用项目已有的 Three.js 在本地生成网格。`heads.mjs` 负责头饰与面部，`costumes.mjs` 和 `weapons.mjs` 负责衣甲与兵器，`motions.mjs` 定义动作。`npm run build:heroes` 会重建并覆盖 [hero-0.glb 到 hero-9.glb](../../src/assets/models/)，常规游戏构建直接读取已有文件。`npm test` 检查离线资源、尺寸、蒙皮和动作变化。

## 参考图与编号

| ID | 英雄 | 全身建模参考 | 关键轮廓与道具 |
| --- | --- | --- | --- |
| 0 | 照夜 | [正面 T 姿](concepts/zhaoye-front.png) | 银发高束、深蓝与青色长袍、金玉肩甲、直剑 |
| 1 | 烬羽 | [正面 T 姿](concepts/jinyu-front.png) | 赤发高马尾、红黑金甲、凤凰弓 |
| 2 | 凝霜 | [正面 T 姿](concepts/ningshuang-front.png) | 蓝黑长发、冰晶肩甲、寒霜星芒 |
| 3 | 磐岳 | [正面 T 姿](concepts/panyue-front.png) | 壮硕胡须、铜甲狮肩、战锤 |
| 4 | 幽兰 | [正面 T 姿](concepts/youlan-front.png) | 紫色高马尾、黑紫轻甲、双弯刃 |
| 5 | 沐歌 | [正面 T 姿](concepts/muge-front.png) | 墨发高束、绿白丝衣、金叶肩甲与铜铃 |
| 6 | 雷朔 | [正面 T 姿](concepts/leishuo-front.png) | 蓝黑高髻、靛蓝鳞甲、龙首长枪 |
| 7 | 弦月 | [正面 T 姿](concepts/xianyue-front.png) | 银粉长发、月饰、粉白丝衣与月刃 |
| 8 | 焰钧 | [正面 T 姿](concepts/yanjun-front.png) | 褐红短发、酒红披风、兽面金肩与巨斧 |
| 9 | 澜灯 | [正面 T 姿](concepts/landeng-front.png) | 银白发髻、玉梳、宽袖白青衣与六角宫灯 |

参考图由项目内原立绘通过内置 imagegen 生成。使用的提示词组为：逐张指定原立绘作为参考，保留角色面容、发型、主服装、配色和饰物；补全原半身像未展示的下装；绘制一位成年约 7–7.5 头身人物，正面全身、双臂平伸、双手空置、双脚完整；浅灰棚拍背景、均匀光照、清晰的布料与盔甲材质分区；避免玩偶比例、武器、法效、场景、文字、水印及多人物。每张图再加入上表对应的英雄特征。下装、背面和武器结构是根据半身原画补充的设计。

## 模型规格与运行方式

- 建模代码以厘米为单位，导出为米，Y 轴向上、正 Z 朝前，脚底对齐地面。每个文件约 413–506 KiB，约 1.15 万至 1.39 万个三角面。
- 三段动画为 `idle`、`walk`、`attack`。游戏根据攻击窗口调节动作速度，双方使用同一英雄时分别维护动作状态。
- 四种人数均支持骨骼模型。加载中或加载失败时使用简化人物。10V10 进入省电或自适应轻量模式时，只有玩家或镜头跟随的英雄保留完整模型。切回 2D 时取消尚未完成的模型下载。
- Web 版按需请求带内容哈希的 GLB，Android 与鸿蒙从安装包读取，单文件 HTML 将所有 GLB 内嵌。图鉴只随开发服务器和 Pages 构建提供。
