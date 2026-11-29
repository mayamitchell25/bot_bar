// Extracts a frame from the Tahoe Day video wallpaper at full size in its native colour space (Rec.709).
// The last frame (~120s) is the still macOS shows. swiftc -O -o /tmp/frame scripts/wallpaper-frame.swift; /tmp/frame <mov> <out.jpg> 120
import AVFoundation
import AppKit
import UniformTypeIdentifiers
let url = URL(fileURLWithPath: CommandLine.arguments[1]), out = URL(fileURLWithPath: CommandLine.arguments[2])
let asset = AVURLAsset(url: url)
let sem = DispatchSemaphore(value: 0)
Task {
  let track = try! await asset.loadTracks(withMediaType: .video).first!
  let size = try! await track.load(.naturalSize), fmts = try! await track.load(.formatDescriptions)
  if let f = fmts.first, let ext = CMFormatDescriptionGetExtensions(f) as? [String: Any] {
    print("size", size, "primaries", ext["CVImageBufferColorPrimaries"] ?? "-", "transfer", ext["CVImageBufferTransferFunction"] ?? "-")
  }
  let gen = AVAssetImageGenerator(asset: asset)
  gen.appliesPreferredTrackTransform = true
  gen.requestedTimeToleranceBefore = .zero; gen.requestedTimeToleranceAfter = .zero
  let (img, _) = try! await gen.image(at: CMTime(seconds: Double(CommandLine.arguments[3]) ?? 0, preferredTimescale: 600))
  print("cg colorspace", img.colorSpace?.name ?? "nil" as CFString, img.width, img.height)
  let dest = CGImageDestinationCreateWithURL(out as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, img, [kCGImageDestinationLossyCompressionQuality: 0.9] as CFDictionary)
  CGImageDestinationFinalize(dest)
  sem.signal()
}
sem.wait()
