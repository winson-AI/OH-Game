# 云阙战纪 · 华为游戏账号注销通知

本目录是可单独部署的 Node.js 接收端。运行时只使用 Node.js 标准库。仓库中的代码和测试不会向华为写入回调地址。

## 处理范围

华为[单机游戏登录指南](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/gameservice-single-access/)在 APP ID 映射的第 4 步允许暂缓填写地址。正式上架前还需核对开发者中心当前显示的接入要求。

云阙战纪当前只用华为账号登录。游戏偏好与战绩存放在设备本地，应用通过 `gamePlayerId` 派生本地存储来源。服务端没有开发者自有账号、绑定表或远程存档。华为注销通知携带 `teamPlayerId`。本服务不会将这两个标识视为同一个值，也不会尝试远程清空设备。

对通过验签且适用于本游戏的通知，当前实现确认服务端无待清理记录并返回成功。重投结果相同。不存储请求、玩家标识或签名，不向客户端回显上述内容。若今后增加账号绑定、云存档或其他玩家数据，应先接入与业务存储相连的幂等清理流程，确认删除完成或已可靠入队后再响应成功。

## 启动

使用项目支持的 Node.js 22.18 或更高版本。在开发者中心「应用管理 → 云阙战纪 → 开放能力配置 → 游戏服务」查找[游戏公钥](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/gameservice-key)，由运营方放在仓库外的只读文件中。支持 X.509 SubjectPublicKeyInfo 的 PEM、DER、Base64 表示。请勿提供游戏私钥、登录凭据、应用签名证书或 `.p12`。

| 环境变量 | 用途 |
| --- | --- |
| `HUAWEI_GAME_APP_ID` | 必填，开发者中心该游戏的数字 APP ID |
| `HUAWEI_GAME_PUBLIC_KEY_FILE` | 必填，华为游戏 RSA 公钥文件的本地路径 |
| `PORT` | 默认 8787，只监听 127.0.0.1 |
| `HUAWEI_GAME_DEDICATED_KEY` | 默认关闭。只有运营方已确认该公钥与本回调路径专属于这个 APP 时，才可设为 `true` 以接收未携带 `appIds` 的已验签事件 |

在项目根目录的环境中提供真实配置后运行第一行。第二行在另一个终端测试错误分支，预期返回 `{"result":98}`。

```sh
npm run harmony:callback
curl -sS -H 'Content-Type: application/json' --data '{}' http://127.0.0.1:8787/huawei/game/unbind
```

服务在启动时读取公钥和 APP ID。配置缺失或公钥无效时拒绝启动。更换公钥或应用标识后需重启。

本机已在工程外配置游戏公钥和 APP ID。使用下方命令读取本机配置。公网部署时请在目标环境独立配置，并重新核对游戏、公钥来源和域名。不要将开发者中心的私钥放入服务。

```sh
node --env-file="$HOME/.ohos/yunque-callback/callback.env" server/huawei-callback/index.mjs
```

2026-12-20 使用开发者中心的本游戏公钥与工程 APP ID 启动回环服务。空 JSON 返回 98，合成的无效签名返回 1。未使用华为真实玩家信息，尚未收到华为签发的真实注销通知。公钥校验与本地合成签名测试不能替代生产联调。

## 部署及登记

1. 使用运营方控制的公网域名和有效的商用 HTTPS 证书。在同机 TLS 反向代理上转发精确路径 `/huawei/game/unbind`，保留 POST、JSON 原文和响应体，禁用请求正文记录、请求镜像、缓存和自动重定向。仅向公网开放 TLS 入口。进程使用非特权账号运行。
2. 华为[配置回调地址](https://developer.huawei.com/consumer/cn/doc/harmonyOS-guides/gameservice-address/)要求在游戏服务中登记完整的 HTTPS URL。联调前先由外网验证域名、证书链和错误响应。在官方通知可用时验证正确签名、篡改、重复投递和真实 APP 范围，再保存完整 URL 并检查后台结果。不要填写本机回环地址、临时隧道或只返回固定成功的静态页。
3. 官方[解绑账号通知协议](https://developer.huawei.com/consumer/cn/doc/HarmonyOS-references/gameservice-unbindplayer-notification/)要求超过 50 TPS，最大响应时间不足 1 秒。华为可能更换出口 IP，不能用固定 IP 过滤代替验签。服务端将请求正文限制为 16 KiB，正文接收和验签预算共 750 ms，超时返回 `result=2`。线上还要测量 TLS 和反向代理在内的端到端耗时。

## 协议及验证

仅接受 `POST /huawei/game/unbind` 和 UTF-8 JSON。按华为文档的 Java 示例处理字段顺序、列表和编码，保留 `appIds` 顺序，以逗号拼接，再用表单规则编码参数值。解码 `sign` 后按 RSA-PSS 和 SHA-256 验证。新增未知字段一律拒绝，以免漏验。通过验签后再核对应用范围。

官方将 `appIds` 标为可选。默认要求列表包含本游戏的 APP ID。省略列表时，只有上述专属公钥模式可以确定目标应用。显式空列表和不含目标 APP 的列表都返回业务错误。请求结果按协议以 JSON 返回，成功为 0，验签失败为 1，业务错误为 3，格式有误为 98。失败通知可能被再次投递。

在项目根目录执行以下独立测试。测试在回环临时端口运行，生成短期 RSA 密钥，仅将测试公钥写入测试临时目录并在结束时清除。测试不访问生产账号，不读取真实配置。

```sh
node --experimental-strip-types --test test/huawei-callback.test.ts
```

本机验证覆盖缺失配置、非法公钥、UTF-8 和特殊字符编码、签名错误、跨应用、重投、缺失列表、方法、路径、格式、超时与超长请求。一次本机 8 并发 HTTP 测试重投 1,000 次同一条合成事件，全部成功，P95 为 2.10 ms，最大 16.27 ms。该测试未覆盖公网 TLS 和华为真实通知。
