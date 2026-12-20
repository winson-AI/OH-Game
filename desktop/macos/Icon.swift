import Cocoa

// Compose the two existing game icon layers at macOS iconset sizes.
let media = URL(fileURLWithPath: "harmony/AppScope/resources/base/media")
let output = URL(fileURLWithPath: CommandLine.arguments[1])
let layers = ["background", "foreground"].map {
    NSImage(contentsOf: media.appendingPathComponent("crest_\($0).png"))!
}
for points in [16, 32, 128, 256, 512] {
    for scale in 1...2 {
        let pixels = points * scale
        let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels,
                                      bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true,
                                      isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0,
                                      bitsPerPixel: 0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)!
        NSGraphicsContext.current?.imageInterpolation = .high
        let side = CGFloat(pixels)
        let rect = NSRect(x: 0, y: 0, width: side, height: side).insetBy(dx: side / 10, dy: side / 10)
        NSBezierPath(roundedRect: rect, xRadius: side * 0.18, yRadius: side * 0.18).addClip()
        for layer in layers { layer.draw(in: rect) }
        NSGraphicsContext.restoreGraphicsState()
        let suffix = scale == 1 ? "" : "@2x"
        let file = output.appendingPathComponent("icon_\(points)x\(points)\(suffix).png")
        try bitmap.representation(using: .png, properties: [:])!.write(to: file)
    }
}
