// Sign only the app assembled in the isolated project by release-app.mjs.
// Run from that private build directory. No password in argv, env or files.
import Foundation
import Security

func require(_ condition: Bool, _ message: String) {
  if !condition {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
  }
}
let home = FileManager.default.homeDirectoryForCurrentUser.path
let dir = home + "/.ohos/yunque-release"
let alias = "yunque-release"
let studio = "/Applications/DevEco-Studio.app/Contents"
let tool = studio + "/sdk/default/openharmony/toolchains/lib/hap-sign-tool.jar"
let base = "harmony/build/outputs/default/harmony-default-"
let input = base + "unsigned.app", output = base + "signed.app"
let files = FileManager.default
require(files.fileExists(atPath: input) && !files.fileExists(atPath: output), "发布构建目录状态异常。")
let query: [String: Any] = [
  kSecClass as String: kSecClassGenericPassword,
  kSecAttrAccount as String: alias,
  kSecAttrService as String: "com.yunque.battle.release",
  kSecReturnData as String: true,
  kSecMatchLimit as String: kSecMatchLimitOne
]
var result: CFTypeRef?
let status = SecItemCopyMatching(query as CFDictionary, &result)
guard status == errSecSuccess, let data = result as? Data,
      let password = String(data: data, encoding: .utf8), !password.isEmpty else {
  require(false, "无法读取本机发布签名钥匙串项目。")
  exit(1)
}
let args = [
  "-jar", tool, "sign-app", "-mode", "localSign",
  "-keyAlias", alias, "-keyPwd", password,
  "-keystoreFile", dir + "/" + alias + ".p12", "-keystorePwd", password,
  "-appCertFile", dir + "/YunQueRelease.cer",
  "-profileFile", dir + "/YunQueGalleryRelease.p7b",
  "-inFile", input, "-outFile", output, "-signAlg", "SHA256withECDSA",
  "-signCode", "0"
]
// The APP is a distribution archive. The SDK's executable code signing
// option applies to installable modules and is disabled for the outer APP.
let launch = args.map { arg in
  "\"" + arg.replacingOccurrences(of: "\\", with: "\\\\")
    .replacingOccurrences(of: "\"", with: "\\\"") + "\""
}.joined(separator: "\n") + "\n"
let process = Process(), feed = Pipe()
process.executableURL = URL(fileURLWithPath: studio + "/jbr/Contents/Home/bin/java")
process.arguments = ["@/dev/stdin"]
process.standardInput = feed
process.standardOutput = FileHandle.nullDevice
process.standardError = FileHandle.nullDevice
process.environment = ["HOME": home, "PATH": "/usr/bin:/bin", "LANG": "en_US.UTF-8"]
try process.run()
feed.fileHandleForWriting.write(Data(launch.utf8))
feed.fileHandleForWriting.closeFile()
process.waitUntilExit()
require(process.terminationStatus == 0 && files.fileExists(atPath: output), "DevEco SDK 签名失败。")
