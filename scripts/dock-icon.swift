// Renders an app (or the full Trash, with "TRASHFULL") the way the Dock draws it: 1024px, Display P3,
// default light icon style. swiftc -O -o /tmp/dock-icon scripts/dock-icon.swift; /tmp/dock-icon <app> <out.png>
import AppKit
// usage: icon <path-to-app-or-file> <out.png> [size]
let args = CommandLine.arguments
let path = args[1], out = args[2], size = args.count > 3 ? Int(args[3])! : 1024
let img = path == "TRASHFULL" ? NSImage(named: NSImage.trashFullName)! : NSWorkspace.shared.icon(forFile: path)
img.size = NSSize(width: size, height: size)
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
let p3 = rep.retagging(with: .displayP3)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: p3)
NSAppearance(named: .aqua)!.performAsCurrentDrawingAppearance { img.draw(in: NSRect(x: 0, y: 0, width: size, height: size), from: .zero, operation: .copy, fraction: 1) }
NSGraphicsContext.restoreGraphicsState()
try! p3.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
