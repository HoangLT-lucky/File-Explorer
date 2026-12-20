#import <AppKit/AppKit.h>
#import <ImageIO/ImageIO.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <sys/stat.h>
#include <unistd.h>

static const size_t maxEncoded = 512 * 1024 * 1024;
static const size_t maxOutput = 12 * 1024 * 1024;

static BOOL allowedRaster(NSString *sourceType) {
    for (NSString *identifier in @[@"public.jpeg", @"public.png", @"org.webmproject.webp",
                                    @"public.tiff", @"com.microsoft.bmp", @"com.compuserve.gif",
                                    @"public.heic", @"public.heif", @"public.avif"]) {
        if ([sourceType isEqualToString:identifier]) return YES;
    }
    return NO;
}

static NSData *encodePixels(CGImageRef image, size_t w, size_t h, NSMutableArray *histogram) {
    CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    if (!space) return nil;
    CGContextRef ctx = CGBitmapContextCreate(NULL, w, h, 8, w * 4, space,
                                             (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
    CGColorSpaceRelease(space);
    if (!ctx) return nil;
    CGContextDrawImage(ctx, CGRectMake(0, 0, w, h), image);
    if (histogram) {
        const uint8_t *data = CGBitmapContextGetData(ctx);
        unsigned counts[4][256] = {0};
        for (size_t i = 0; i < w*h; i++, data += 4) {
            if (!data[3]) continue;
            unsigned r = data[0]*255/data[3], g = data[1]*255/data[3], b = data[2]*255/data[3];
            r = MIN(255,r); g = MIN(255,g); b = MIN(255,b);
            counts[0][r]++; counts[1][g]++; counts[2][b]++;
            counts[3][(2126*r+7152*g+722*b+5000)/10000]++;
        }
        for (int c = 0; c < 4; c++) {
            NSMutableArray *bins = [NSMutableArray array];
            for (int j = 0; j < 256; j++) [bins addObject:@(counts[c][j])];
            [histogram addObject:bins];
        }
    }
    CGImageRef converted = CGBitmapContextCreateImage(ctx);
    CGContextRelease(ctx);
    if (!converted) return nil;

    NSMutableData *png = [NSMutableData data];
    CGImageDestinationRef dest =
        CGImageDestinationCreateWithData((__bridge CFMutableDataRef)png, CFSTR("public.png"), 1, NULL);
    if (!dest) { CGImageRelease(converted); return nil; }
    CGImageDestinationAddImage(dest, converted, NULL);
    BOOL ok = CGImageDestinationFinalize(dest);
    CFRelease(dest);
    CGImageRelease(converted);
    return ok && png.length <= maxOutput ? png : nil;
}

static NSData *encode(CGImageRef image, size_t side) {
    size_t w = CGImageGetWidth(image), h = CGImageGetHeight(image);
    if (!w || !h || w > side || h > side) return nil;
    return encodePixels(image, w, h, nil);
}

static uint32_t unpack(const uint8_t *bytes, size_t width, BOOL little) {
    uint32_t value = 0;
    for (size_t i = 0; i < width; i++) value = (value << 8) | bytes[little ? width - 1 - i : i];
    return value;
}

// Classic TIFF-family RAW files store a JPEG in an IFD pair. Only the referenced
// JPEG goes to ImageIO. The sensor raster is never passed to a decoder.
static BOOL embeddedJPEG(const uint8_t *bytes, size_t length, size_t *start, size_t *size) {
    *start = *size = 0;
    if (length > 92 && !memcmp(bytes, "FUJIFILMCCD-RAW ", 16)) {
        *start = unpack(bytes + 84, 4, NO);
        *size = unpack(bytes + 88, 4, NO);
        return *start <= length && *size >= 3 && *size <= length - *start &&
               !memcmp(bytes + *start, "\xff\xd8\xff", 3);
    }
    // Canon CR3 embeds JPEG previews in ISO BMFF PRVW or media payloads.
    // Limit scanning even if the input spoofs a CRX brand. ImageIO must still
    // accept the selected stream and its dimensions before pixels are read.
    if (length >= 16 && !memcmp(bytes + 4, "ftypcrx ", 8)) {
        size_t end = MIN(length, 64U * 1024 * 1024);
        for (size_t i = 16; i + 3 < end; i++) {
            if (bytes[i] != 0xff || bytes[i+1] != 0xd8 || bytes[i+2] != 0xff) continue;
            size_t begin = i;
            i += 2;
            // Skip length-delimited JPEG segments, including any nested
            // EXIF thumbnail, before looking for the outer end marker.
            while (i + 1 < end) {
                if (bytes[i] != 0xff) { i++; continue; }
                uint8_t marker = bytes[i+1];
                if (marker == 0xd9) break;
                if (marker == 0xff) { i++; continue; }
                if (marker == 0 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
                if (i + 4 > end) { i = end; break; }
                size_t segment = unpack(bytes+i+2, 2, NO);
                if (segment < 2 || segment > end-i-2) break;
                i += 2 + segment;
            }
            if (i + 1 < end && bytes[i+1] == 0xd9 && i + 2 - begin > *size) {
                *start = begin;
                *size = i + 2 - begin;
            }
        }
        return *size > 0;
    }
    if (length < 8) return NO;
    BOOL little = !memcmp(bytes, "II", 2);
    if ((!little && memcmp(bytes, "MM", 2)) || unpack(bytes + 2, 2, little) != 42) return NO;
    uint32_t offsets[48] = {unpack(bytes + 4, 4, little)};
    size_t count = 1;
    for (size_t i = 0; i < count; i++) {
        size_t offset = offsets[i];
        if (!offset || offset > length || length - offset < 6) continue;
        uint32_t entries = unpack(bytes + offset, 2, little);
        if (entries > 512 || entries * 12 > length - offset - 6) continue;
        uint32_t jpegOffset = 0, jpegLength = 0, stripOffset = 0, stripLength = 0, photo = 0;
        for (size_t n = 0; n < entries; n++) {
            const uint8_t *entry = bytes + offset + 2 + n * 12;
            uint32_t tag = unpack(entry, 2, little), type = unpack(entry + 2, 2, little);
            uint32_t elements = unpack(entry + 4, 4, little);
            if ((type != 3 && type != 4 && type != 13) || !elements) continue;
            size_t width = type == 3 ? 2 : 4;
            uint32_t value = unpack(entry + 8, width, little);
            if (elements == 1 && tag == 273) stripOffset = value;
            if (elements == 1 && tag == 279) stripLength = value;
            if (elements == 1 && tag == 262) photo = value;
            if ((tag == 513 || tag == 514) && elements == 1) {
                if (tag == 513) jpegOffset = value;
                else jpegLength = value;
            } else if ((tag == 330 || tag == 34665) && width == 4) {
                if (elements == 1 && count < 48) offsets[count++] = value;
                else if (value <= length && elements <= (length - value) / 4) {
                    for (size_t j = 0; j < elements && count < 48; j++)
                        offsets[count++] = unpack(bytes + value + j * 4, 4, little);
                }
            }
        }
        // Some DNGs store a reduced RGB or YCbCr preview as a single JPEG strip.
        if ((photo == 2 || photo == 6) && stripLength > jpegLength &&
            stripOffset <= length && stripLength >= 3 && stripLength <= length-stripOffset &&
            !memcmp(bytes+stripOffset,"\xff\xd8\xff",3)) {
            jpegOffset = stripOffset;
            jpegLength = stripLength;
        }
        if (jpegOffset <= length && jpegLength > *size && jpegLength >= 3 &&
            jpegLength <= length - jpegOffset && !memcmp(bytes + jpegOffset, "\xff\xd8\xff", 3)) {
            *start = jpegOffset;
            *size = jpegLength;
        }
        if (count < 48) offsets[count++] = unpack(bytes + offset + 2 + entries * 12, 4, little);
    }
    return *size > 0;
}

static NSData *renderRaster(const uint8_t *bytes, size_t length, size_t side, BOOL rawOnly) {
    if (rawOnly) {
        size_t start, size;
        if (!embeddedJPEG(bytes, length, &start, &size)) return nil;
        bytes += start;
        length = size;
    }
    NSDictionary *options = @{(__bridge NSString *)kCGImageSourceShouldCache: @NO};
    CFDataRef input = CFDataCreateWithBytesNoCopy(NULL, bytes, length, kCFAllocatorNull);
    if (!input) return nil;
    CGImageSourceRef source = CGImageSourceCreateWithData(input, (__bridge CFDictionaryRef)options);
    CFRelease(input);
    if (!source) return nil;
    NSString *identifier = (__bridge NSString *)CGImageSourceGetType(source);
    NSData *result = nil;
    if (allowedRaster(identifier)) {
        NSDictionary *properties = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(source, 0, NULL));
        uint64_t w = [properties[(__bridge NSString *)kCGImagePropertyPixelWidth] unsignedLongLongValue];
        uint64_t h = [properties[(__bridge NSString *)kCGImagePropertyPixelHeight] unsignedLongLongValue];
        // ImageIO can subsample JPEG/HEIF. Other codecs may need a working raster.
        // Refuse oversized working rasters for codecs lacking a reliable reduced decode.
        BOOL reduced = [identifier isEqualToString:@"public.jpeg"] ||
                       [identifier isEqualToString:@"public.heif"] ||
                       [identifier isEqualToString:@"public.heic"];
        uint64_t pixelLimit = reduced ? 200000000 : 16000000;
        if (w && h && w <= 32000 && h <= 32000 && w * h <= pixelLimit) {
            NSMutableDictionary *settings = [options mutableCopy];
            settings[(__bridge NSString *)kCGImageSourceThumbnailMaxPixelSize] = @(side);
            settings[(__bridge NSString *)kCGImageSourceCreateThumbnailWithTransform] = @YES;
            settings[(__bridge NSString *)kCGImageSourceCreateThumbnailFromImageAlways] = @YES;
            if (reduced) {
                uint64_t ratio = MAX(w, h) / side;
                unsigned subsample = ratio >= 8 ? 8 : ratio >= 4 ? 4 : ratio >= 2 ? 2 : 1;
                if (subsample > 1)
                    settings[(__bridge NSString *)kCGImageSourceSubsampleFactor] = @(subsample);
            }
            CGImageRef thumb = CGImageSourceCreateThumbnailAtIndex(source, 0,
                (__bridge CFDictionaryRef)settings);
            if (thumb) {
                result = encode(thumb, side);
                CGImageRelease(thumb);
            }
        }
    }
    CFRelease(source);
    return result;
}

int explorer_thumbnail_raster_bytes(const uint8_t *bytes, size_t length, unsigned side) {
    @autoreleasepool {
        NSData *png = renderRaster(bytes, length, side, NO);
        return png && fwrite(png.bytes, 1, png.length, stdout) == png.length && !fflush(stdout) ? 0 : 1;
    }
}

#ifdef EXPLORER_SANDBOX_HELPER
#include "viewer.h"
#import <AVFoundation/AVFoundation.h>
#include <arpa/inet.h>

// macOS exports these public libarchive functions but omits the C headers in the SDK.
// Enable only 7-Zip, without external filter programs, extraction or path lookups.
struct archive;
struct archive_entry;
extern struct archive *archive_read_new(void);
extern int archive_read_support_format_7zip(struct archive *);
extern int archive_read_open_fd(struct archive *, int, size_t);
extern int archive_read_next_header(struct archive *, struct archive_entry **);
extern const char *archive_entry_pathname_utf8(struct archive_entry *);
extern int archive_read_free(struct archive *);
static int listSevenZip(void) {
    struct rlimit cpu = {4, 4};
    if (setrlimit(RLIMIT_CPU, &cpu) != 0) return 1;
    struct archive *a = archive_read_new();
    if (!a) return 1;
    int status = 1;
    if (!archive_read_support_format_7zip(a) && !archive_read_open_fd(a, STDIN_FILENO, 65536)) {
        for (int i = 0; i <= 256; i++) {
            struct archive_entry *entry = NULL;
            int code = archive_read_next_header(a, &entry);
            if (code == 1) { status = 0; break; }
            if (code || i == 256) break;
            const char *name = archive_entry_pathname_utf8(entry);
            if (!name || strnlen(name, 513) > 512 || fwrite(name, 1, strlen(name)+1, stdout) != strlen(name)+1) break;
        }
    }
    archive_read_free(a);
    return status;
}


static NSData *renderPDF(const void *bytes, size_t length, size_t side, unsigned number) {
    if (length < 5 || memcmp(bytes, "%PDF-", 5)) return nil;
    CGDataProviderRef provider = CGDataProviderCreateWithData(NULL, bytes, length, NULL);
    if (!provider) return nil;
    CGPDFDocumentRef pdf = CGPDFDocumentCreateWithProvider(provider);
    CGDataProviderRelease(provider);
    if (!pdf) return nil;
    size_t count = CGPDFDocumentGetNumberOfPages(pdf);
    CGPDFPageRef page = CGPDFDocumentIsUnlocked(pdf) && count <= 100000 && number <= count
        ? CGPDFDocumentGetPage(pdf, number ?: 1) : NULL;
    NSData *result = nil;
    if (page) {
        CGRect box = CGPDFPageGetBoxRect(page, kCGPDFCropBox);
        CGFloat w = box.size.width, h = box.size.height;
        int rotation = CGPDFPageGetRotationAngle(page);
        if (rotation % 180 != 0) { CGFloat old = w; w = h; h = old; }
        if (isfinite(w) && isfinite(h) && w > 0 && h > 0) {
            size_t width = MAX(1, floor(w * side / MAX(w, h)));
            size_t height = MAX(1, floor(h * side / MAX(w, h)));
            CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
            CGContextRef ctx = CGBitmapContextCreate(NULL, width, height, 8, width * 4, space,
                                                       (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
            CGColorSpaceRelease(space);
            if (ctx) {
                CGRect rect = CGRectMake(0, 0, width, height);
                CGContextSetRGBFillColor(ctx, 1, 1, 1, 1);
                CGContextFillRect(ctx, rect);
                CGContextConcatCTM(ctx, CGPDFPageGetDrawingTransform(page, kCGPDFCropBox, rect, 0, true));
                CGContextDrawPDFPage(ctx, page);
                CGImageRef image = CGBitmapContextCreateImage(ctx);
                if (image) { result = encode(image, side); CGImageRelease(image); }
                CGContextRelease(ctx);
            }
        }
    }
    if (result && number) {
        uint32_t pages = htonl((uint32_t)count);
        if (fwrite(&pages, sizeof pages, 1, stdout) != 1) result = nil;
    }
    CGPDFDocumentRelease(pdf);
    return result;
}

@interface ExplorerVideoSource : NSObject <AVAssetResourceLoaderDelegate>
@property (nonatomic) int64_t length;
@property (nonatomic) size_t supplied;
@property (nonatomic, copy) NSString *type;
@end

@implementation ExplorerVideoSource
- (BOOL)resourceLoader:(AVAssetResourceLoader *)loader
    shouldWaitForLoadingOfRequestedResource:(AVAssetResourceLoadingRequest *)request {
    (void)loader;
    if (![request.request.URL.scheme isEqualToString:@"explorer-video"] ||
        ![request.request.URL.host isEqualToString:@"input"] ||
        ![request.request.URL.path isEqualToString:@"/asset"]) return NO;
    AVAssetResourceLoadingContentInformationRequest *info = request.contentInformationRequest;
    if (info) {
        if (info.allowedContentTypes.count && ![info.allowedContentTypes containsObject:self.type])
            return NO;
        info.contentType = self.type;
        info.contentLength = self.length;
        info.byteRangeAccessSupported = YES;
    }
    AVAssetResourceLoadingDataRequest *data = request.dataRequest;
    if (data) {
        int64_t offset = MAX(data.requestedOffset, data.currentOffset);
        if (offset < 0 || offset > self.length) return NO;
        int64_t remaining = self.length - offset;
        if (!data.requestsAllDataToEndOfResource) {
            int64_t processed = offset - data.requestedOffset;
            if (processed < 0 || processed > data.requestedLength) return NO;
            remaining = MIN(remaining, data.requestedLength - processed);
        }
        if (remaining > 32 * 1024 * 1024 || self.supplied + remaining > 64 * 1024 * 1024)
            return NO;
        while (remaining > 0) {
            @autoreleasepool {
                NSMutableData *chunk = [NSMutableData dataWithLength:(NSUInteger)MIN(remaining, 262144)];
                ssize_t n = pread(STDIN_FILENO, chunk.mutableBytes, chunk.length, offset);
                if (n <= 0) return NO;
                chunk.length = (NSUInteger)n;
                [data respondWithData:chunk];
                offset += n;
                remaining -= n;
                self.supplied += n;
            }
        }
    }
    [request finishLoading];
    return YES;
}
@end

static NSData *renderVideo(const char *extension, int64_t length, size_t side) {
    ExplorerVideoSource *source = [ExplorerVideoSource new];
    source.length = length;
    source.type = [UTType typeWithFilenameExtension:[NSString stringWithUTF8String:extension]].identifier;
    if (!source.type) return nil;
    AVURLAsset *asset = [AVURLAsset URLAssetWithURL:[NSURL URLWithString:@"explorer-video://input/asset"]
                                          options:@{AVURLAssetPreferPreciseDurationAndTimingKey: @NO}];
    [asset.resourceLoader setDelegate:source queue:dispatch_queue_create("video-input", DISPATCH_QUEUE_SERIAL)];
    AVAssetImageGenerator *generator = [AVAssetImageGenerator assetImageGeneratorWithAsset:asset];
    generator.appliesPreferredTrackTransform = YES;
    generator.maximumSize = CGSizeMake(side, side);
    // Prefer a representative moment, then try the first frame for very short
    // clips. Both attempts share the existing three-second deadline and read cap.
    dispatch_time_t deadline = dispatch_time(DISPATCH_TIME_NOW, 3 * NSEC_PER_SEC);
    CMTime moments[] = { CMTimeMake(1, 2), kCMTimeZero };
    for (size_t i = 0; i < sizeof(moments) / sizeof(moments[0]); i++) {
        dispatch_semaphore_t finished = dispatch_semaphore_create(0);
        __block NSData *result = nil;
        [generator generateCGImageAsynchronouslyForTime:moments[i]
                                     completionHandler:^(CGImageRef image, CMTime actual, NSError *error) {
            (void)actual; (void)error;
            if (image) result = encode(image, side);
            dispatch_semaphore_signal(finished);
        }];
        if (dispatch_semaphore_wait(finished, deadline)) {
            [generator cancelAllCGImageGeneration];
            return nil;
        }
        if (result) return result;
    }
    return nil;
}
#endif

int explorer_thumbnail_macos(unsigned side, const char *extension, int mode) {
    struct rlimit cpu = {4, 4};
    if (setrlimit(RLIMIT_CPU, &cpu) != 0) return 1;
    @autoreleasepool {
        NSData *png = nil;
        if (mode == 2) {
            NSString *ext = [NSString stringWithUTF8String:extension];
            UTType *type = ext.length ? [UTType typeWithFilenameExtension:ext] : nil;
            NSImage *icon = [NSWorkspace.sharedWorkspace iconForContentType:type ?: UTTypeData];
            NSRect rect = NSMakeRect(0, 0, MIN(side, 128), MIN(side, 128));
            CGImageRef image = [icon CGImageForProposedRect:&rect context:nil hints:nil];
            if (image) png = encode(image, side);
        } else {
            struct stat info;
            if (fstat(STDIN_FILENO, &info) || !S_ISREG(info.st_mode) || info.st_size <= 0) return 1;
#ifdef EXPLORER_SANDBOX_HELPER
            if (mode == 5) {
                png = renderVideo(extension, info.st_size, side);
                return png && fwrite(png.bytes, 1, png.length, stdout) == png.length && !fflush(stdout) ? 0 : 1;
            }
#endif
            if ((uint64_t)info.st_size > (mode == 8 ? 2147483648ULL : maxEncoded)) return 1;
            size_t length = (size_t)info.st_size;
            void *bytes = mmap(NULL, length, PROT_READ, MAP_PRIVATE, STDIN_FILENO, 0);
            if (bytes == MAP_FAILED) return 1;
#ifdef EXPLORER_SANDBOX_HELPER
            if (mode == 8) png = viewer(bytes, length, extension);
            if (mode == 4 || mode == 6)
                png = renderPDF(bytes, length, side, mode == 6 ? (unsigned)strtoul(extension, NULL, 10) : 0);
#endif
            if (mode == 0 || mode == 1) png = renderRaster(bytes, length, side, mode == 1);
            munmap(bytes, length);
        }
        return png && fwrite(png.bytes, 1, png.length, stdout) == png.length && !fflush(stdout) ? 0 : 1;
    }
}

#ifdef EXPLORER_SANDBOX_HELPER
int main(int argc, char **argv) {
    if (argc != 4) return 1;
    unsigned side = (unsigned)strtoul(argv[1], NULL, 10);
    int mode = atoi(argv[2]);
    if (side == 1536 && (mode == 6 || mode == 8)) return explorer_thumbnail_macos(side, argv[3], mode);
    if (side == 1536 && mode == 7) return listSevenZip();
    if ((side != 128 && side != 256 && side != 512) || (mode != 4 && mode != 5)) return 1;
    return explorer_thumbnail_macos(side, argv[3], mode);
}
#endif
