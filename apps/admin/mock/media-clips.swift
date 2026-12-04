// Draws the showcase's short media clips with AVFoundation, so they can be
// rebuilt on any Mac without third-party tools or licensed footage:
//   swift apps/admin/mock/media-clips.swift video <out.mp4> <width> <height> <seconds> <fps> <bitrate>
//   swift apps/admin/mock/media-clips.swift audio <out.m4a> <bitrate>
// The committed copies: public/media/sunrise.mp4 is `video … 480 270 4 24 120000`,
// public/media/chime.m4a is `audio … 32000`; the schema gallery's inline Lightbox
// clips are `video … 128 72 2 8 12000` and `audio … 16000`, base64-encoded.
// The video is a sunrise over two ridges (H.264 Baseline, no sound track);
// the audio is a three-note chime (C5, E5, G5; AAC mono).
import AVFoundation
import CoreGraphics
import Foundation

let args = CommandLine.arguments
let out = URL(fileURLWithPath: args[2])
try? FileManager.default.removeItem(at: out)

func finish(_ writer: AVAssetWriter) {
  let done = DispatchSemaphore(value: 0)
  writer.finishWriting { done.signal() }
  done.wait()
  if writer.status != .completed { fatalError("\(String(describing: writer.error))") }
}

func mix(_ a: UInt32, _ b: UInt32, _ t: CGFloat) -> CGColor {
  func ch(_ v: UInt32, _ s: UInt32) -> CGFloat { CGFloat((v >> s) & 0xFF) / 255 }
  return CGColor(red: ch(a, 16) + (ch(b, 16) - ch(a, 16)) * t, green: ch(a, 8) + (ch(b, 8) - ch(a, 8)) * t, blue: ch(a, 0) + (ch(b, 0) - ch(a, 0)) * t, alpha: 1)
}

func ridge(_ ctx: CGContext, _ points: [(CGFloat, CGFloat)], _ w: CGFloat, _ h: CGFloat, _ color: CGColor) {
  ctx.setFillColor(color)
  ctx.move(to: .zero)
  for (x, y) in points { ctx.addLine(to: CGPoint(x: w * x, y: h * y)) }
  ctx.addLine(to: CGPoint(x: w, y: 0))
  ctx.closePath()
  ctx.fillPath()
}

func video() throws {
  let width = Int(args[3])!, height = Int(args[4])!
  let seconds = Double(args[5])!, fps = Int32(args[6])!, bitrate = Int(args[7])!
  let writer = try AVAssetWriter(outputURL: out, fileType: .mp4)
  writer.shouldOptimizeForNetworkUse = true
  let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: width,
    AVVideoHeightKey: height,
    AVVideoCompressionPropertiesKey: [
      AVVideoAverageBitRateKey: bitrate,
      AVVideoProfileLevelKey: AVVideoProfileLevelH264BaselineAutoLevel,
      AVVideoMaxKeyFrameIntervalKey: Int(fps) * 2,
    ],
  ])
  let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB,
    kCVPixelBufferWidthKey as String: width,
    kCVPixelBufferHeightKey as String: height,
  ])
  writer.add(input)
  writer.startWriting()
  writer.startSession(atSourceTime: .zero)
  let total = Int(seconds * Double(fps))
  let w = CGFloat(width), h = CGFloat(height)
  for frame in 0..<total {
    while !input.isReadyForMoreMediaData { usleep(1000) }
    var buffer: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &buffer)
    let pixels = buffer!
    CVPixelBufferLockBaseAddress(pixels, [])
    let ctx = CGContext(data: CVPixelBufferGetBaseAddress(pixels), width: width, height: height, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(pixels), space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue)!
    let t = CGFloat(frame) / CGFloat(max(total - 1, 1))
    // The sky warms from dusk blue to dawn; CoreGraphics' origin is bottom-left.
    let sky = CGGradient(colorsSpace: nil, colors: [mix(0x2B3350, 0xE9D8C4, t), mix(0x46687D, 0xF6EFE6, t)] as CFArray, locations: [0, 1])!
    ctx.drawLinearGradient(sky, start: CGPoint(x: 0, y: h), end: CGPoint(x: 0, y: h * 0.3), options: [.drawsAfterEndLocation])
    let r = h * 0.12, sunY = h * (0.3 + 0.42 * t)
    ctx.setFillColor(mix(0xF6C38B, 0xFBF1EC, t))
    ctx.fillEllipse(in: CGRect(x: w * 0.72 - r, y: sunY - r, width: r * 2, height: r * 2))
    ridge(ctx, [(0, 0.42), (0.3, 0.58), (0.55, 0.36), (0.8, 0.5), (1, 0.4)], w, h, mix(0x454F73, 0xD9B48F, t))
    ridge(ctx, [(0, 0.24), (0.4, 0.38), (0.7, 0.22), (1, 0.3)], w, h, mix(0x262D45, 0xA86E47, t))
    CVPixelBufferUnlockBaseAddress(pixels, [])
    adaptor.append(pixels, withPresentationTime: CMTime(value: CMTimeValue(frame), timescale: fps))
  }
  input.markAsFinished()
  finish(writer)
}

func audio() throws {
  let bitrate = Int(args[3])!
  let rate = 22050.0, length = 2.0
  let notes: [(Double, Double)] = [(523.25, 0), (659.25, 0.35), (783.99, 0.7)]
  let writer = try AVAssetWriter(outputURL: out, fileType: .m4a)
  let input = AVAssetWriterInput(mediaType: .audio, outputSettings: [
    AVFormatIDKey: kAudioFormatMPEG4AAC,
    AVSampleRateKey: rate,
    AVNumberOfChannelsKey: 1,
    AVEncoderBitRateKey: bitrate,
  ])
  writer.add(input)
  writer.startWriting()
  writer.startSession(atSourceTime: .zero)
  let count = Int(rate * length)
  var samples = [Int16](repeating: 0, count: count)
  for n in 0..<count {
    let t = Double(n) / rate
    var value = 0.0
    for (freq, start) in notes where t >= start {
      let age = t - start
      value += sin(2 * .pi * freq * age) * exp(-age * 3.2) * min(1, age * 200)
    }
    samples[n] = Int16(max(-1, min(1, value * 0.3)) * 32767)
  }
  var format = AudioStreamBasicDescription(mSampleRate: rate, mFormatID: kAudioFormatLinearPCM, mFormatFlags: kLinearPCMFormatFlagIsSignedInteger | kLinearPCMFormatFlagIsPacked, mBytesPerPacket: 2, mFramesPerPacket: 1, mBytesPerFrame: 2, mChannelsPerFrame: 1, mBitsPerChannel: 16, mReserved: 0)
  var description: CMAudioFormatDescription?
  CMAudioFormatDescriptionCreate(allocator: nil, asbd: &format, layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil, extensions: nil, formatDescriptionOut: &description)
  var offset = 0
  while offset < count {
    while !input.isReadyForMoreMediaData { usleep(1000) }
    let frames = min(4096, count - offset)
    var block: CMBlockBuffer?
    CMBlockBufferCreateWithMemoryBlock(allocator: nil, memoryBlock: nil, blockLength: frames * 2, blockAllocator: nil, customBlockSource: nil, offsetToData: 0, dataLength: frames * 2, flags: kCMBlockBufferAssureMemoryNowFlag, blockBufferOut: &block)
    samples[offset..<offset + frames].withUnsafeBytes { bytes in
      _ = CMBlockBufferReplaceDataBytes(with: bytes.baseAddress!, blockBuffer: block!, offsetIntoDestination: 0, dataLength: frames * 2)
    }
    var sample: CMSampleBuffer?
    CMAudioSampleBufferCreateReadyWithPacketDescriptions(allocator: nil, dataBuffer: block!, formatDescription: description!, sampleCount: frames, presentationTimeStamp: CMTime(value: CMTimeValue(offset), timescale: CMTimeScale(rate)), packetDescriptions: nil, sampleBufferOut: &sample)
    input.append(sample!)
    offset += frames
  }
  input.markAsFinished()
  finish(writer)
}

switch args[1] {
case "video": try video()
case "audio": try audio()
default: fatalError("usage: media-clips.swift video|audio <out> ...")
}
