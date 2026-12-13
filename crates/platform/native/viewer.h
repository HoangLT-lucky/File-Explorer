// Included only by the signed, descriptor-only helper.
static void addField(NSMutableArray *fields, NSString *group, NSString *key, id value) {
    if (fields.count >= 72 || !key.length || key.length > 96 || !value) return;
    if ([value isKindOfClass:NSArray.class]) {
        for (id item in value) {
            if (fields.count >= 72) break;
            if ([item isKindOfClass:NSString.class] || [item isKindOfClass:NSNumber.class])
                addField(fields, group, key, item);
        }
    } else if ([value isKindOfClass:NSString.class] || [value isKindOfClass:NSNumber.class]) {
        NSString *text = [value description];
        if (text.length && text.length <= 256) [fields addObject:@[group, key, text]];
    }
}

static NSArray *fieldsForImage(CGImageSourceRef source, NSDictionary *properties) {
    NSMutableArray *fields = [NSMutableArray array];
    NSDictionary *tiff = properties[@"{TIFF}"];
    for (NSString *key in @[@"Make", @"Model", @"Software", @"DateTime", @"Artist", @"Copyright"])
        addField(fields, @"EXIF", key, tiff[key]);
    for (NSString *group in @[@"EXIF", @"IPTC"]) {
        NSDictionary *dict = properties[[group isEqual:@"EXIF"] ? @"{Exif}" : @"{IPTC}"];
        NSUInteger limit = fields.count + 22;
        for (NSString *key in [dict.allKeys sortedArrayUsingSelector:@selector(compare:)]) {
            if (fields.count >= limit) break;
            addField(fields, group, key, dict[key]);
        }
    }
    CGImageMetadataRef metadata = CGImageSourceCopyMetadataAtIndex(source, 0, NULL);
    if (metadata) {
        CGImageMetadataEnumerateTagsUsingBlock(metadata, NULL,
            (__bridge CFDictionaryRef)@{(__bridge NSString *)kCGImageMetadataEnumerateRecursively:@YES},
            ^bool(CFStringRef path, CGImageMetadataTagRef tag) {
                NSString *name = (__bridge NSString *)path;
                if (![name hasPrefix:@"iio:"] && ![name hasPrefix:@"exif:"] && ![name hasPrefix:@"tiff:"])
                    addField(fields, @"XMP", name, CFBridgingRelease(CGImageMetadataTagCopyValue(tag)));
                return fields.count < 72;
            });
        CFRelease(metadata);
    }
    return fields;
}

// ImageIO may expand the entire TIFF when cropping. Sample only requested rows
// for classic chunky, uncompressed RGB strips. Other layouts stay with ImageIO.
typedef struct { const uint8_t *values; unsigned count, size; } StripTag;
static unsigned item(StripTag tag, unsigned i, BOOL little) {
    return i < tag.count ? unpack(tag.values + (size_t)i*tag.size, tag.size, little) : 0;
}
static CGImageRef stripImage(const uint8_t *bytes, size_t length, CGImageRef full,
                             unsigned x, unsigned y, unsigned sample) {
    BOOL little = !memcmp(bytes, "II", 2);
    if (length < 8 || unpack(bytes+2,2,little) != 42) return NULL;
    size_t offset = unpack(bytes+4,4,little);
    if (offset > length-2) return NULL;
    unsigned count = unpack(bytes+offset,2,little);
    if (count > 512 || count*12 > length-offset-2) return NULL;
    StripTag tags[340] = {0};
    for (unsigned i=0; i<count; i++) {
        const uint8_t *entry = bytes + offset + 2 + i*12;
        unsigned tag = unpack(entry,2,little), type = unpack(entry+2,2,little);
        if (tag >= 340 || (type != 3 && type != 4)) continue;
        unsigned n = unpack(entry+4,4,little), size = type == 3 ? 2 : 4;
        const uint8_t *values = entry+8;
        if (n > 4/size) {
            size_t at = unpack(values,4,little);
            if (at > length || n > (length-at)/size) return NULL;
            values = bytes+at;
        }
        tags[tag] = (StripTag){values,n,size};
    }
    unsigned w = item(tags[256],0,little), h = item(tags[257],0,little);
    unsigned bits = item(tags[258],0,little), rows = item(tags[278],0,little) ?: h;
    CGColorSpaceRef space = CGImageGetColorSpace(full);
    if (w != CGImageGetWidth(full) || h != CGImageGetHeight(full) ||
        !space || CGColorSpaceGetModel(space) != kCGColorSpaceModelRGB ||
        item(tags[259],0,little) != 1 || item(tags[262],0,little) != 2 ||
        item(tags[277],0,little) != 3 || item(tags[284],0,little) > 1 ||
        item(tags[266],0,little) > 1 || item(tags[317],0,little) > 1 ||
        (bits != 8 && bits != 16)) return NULL;
    for (unsigned c=0; c<3; c++)
        if (item(tags[258],c,little) != bits || item(tags[339],c,little) > 1) return NULL;
    x *= 1024*sample; y *= 1024*sample;
    if (x >= w || y >= h) return NULL;
    unsigned width = MIN(1024,(w-x+sample-1)/sample), height = MIN(1024,(h-y+sample-1)/sample);
    unsigned stride = bits/8;
    NSMutableData *pixels = [NSMutableData dataWithLength:width*height*3];
    uint8_t *dst = pixels.mutableBytes;
    for (unsigned i=0; i<height; i++) {
        unsigned row = y + i*sample, strip = row/rows;
        size_t start = item(tags[273],strip,little), size = item(tags[279],strip,little);
        size_t line = (size_t)w*3*stride;
        if (start > length || size > length-start || row%rows >= size/line) return NULL;
        const uint8_t *src = bytes+start+(row%rows)*line+(little && bits==16);
        for (unsigned j=0; j<width; j++) {
            size_t column = (x+j*sample)*3*stride;
            for (unsigned c=0;c<3;c++) *dst++ = src[column+c*stride];
        }
    }
    CGDataProviderRef provider = CGDataProviderCreateWithCFData((__bridge CFDataRef)pixels);
    if (!provider) return NULL;
    CGImageRef result = CGImageCreate(width,height,8,24,width*3,space,0,provider,NULL,false,kCGRenderingIntentDefault);
    CGDataProviderRelease(provider);
    return result;
}

static NSData *viewer(const uint8_t *bytes, size_t length, const char *args) {
    unsigned raw, x, y, sample;
    if (sscanf(args, "%u-%u-%u-%u", &raw, &x, &y, &sample) != 4 ||
        raw > 1 || x >= 128 || y >= 128 || sample > 64 || (sample & (sample-1))) return nil;
    if (raw) {
        size_t start, size;
        if (!embeddedJPEG(bytes, length, &start, &size)) return nil;
        bytes += start;
        length = size;
    }
    CFDataRef input = CFDataCreateWithBytesNoCopy(NULL, bytes, length, kCFAllocatorNull);
    if (!input) return nil;
    NSMutableDictionary *options = [@{(__bridge NSString *)kCGImageSourceShouldCache:@NO} mutableCopy];
    CGImageSourceRef source = CGImageSourceCreateWithData(input, (__bridge CFDictionaryRef)options);
    CFRelease(input);
    if (!source) return nil;
    NSString *type = (__bridge NSString *)CGImageSourceGetType(source);
    if (!allowedRaster(type)) { CFRelease(source); return nil; }
    NSDictionary *props = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(source, 0, NULL));
    uint64_t w = [props[@"PixelWidth"] unsignedLongLongValue], h = [props[@"PixelHeight"] unsignedLongLongValue];
    if (!w || !h || w > 131072 || h > 131072 || w*h > 200000000 ||
        x*1024*sample >= w || y*1024*sample >= h) { CFRelease(source); return nil; }

    // Keep pixels in storage order. The presentation applies EXIF to the entire tile grid once.
    unsigned ratio = sample ?: (unsigned)(MAX(w,h)/1536);
    if ([type isEqual:@"public.jpeg"] || [type isEqual:@"public.heic"] || [type isEqual:@"public.heif"]) {
        if (ratio >= 2) options[(__bridge NSString *)kCGImageSourceSubsampleFactor] =
            @(ratio >= 8 ? 8 : ratio >= 4 ? 4 : 2);
    }
    CGImageRef image = NULL;
    if (!sample) {
        options[(__bridge NSString *)kCGImageSourceThumbnailMaxPixelSize] = @(MIN(MAX(w,h),1536));
        options[(__bridge NSString *)kCGImageSourceCreateThumbnailFromImageAlways] = @YES;
        image = CGImageSourceCreateThumbnailAtIndex(source, 0, (__bridge CFDictionaryRef)options);
    } else {
        CGImageRef full = CGImageSourceCreateImageAtIndex(source, 0, (__bridge CFDictionaryRef)options);
        if (full) {
            CGFloat sx = (CGFloat)CGImageGetWidth(full)/w, sy = (CGFloat)CGImageGetHeight(full)/h;
            unsigned span = sample*1024;
            CGRect rect = CGRectMake(x*span*sx, y*span*sy,
                MIN(span,w-x*span)*sx, MIN(span,h-y*span)*sy);
            if ([type isEqual:@"public.tiff"] && w == CGImageGetWidth(full) && h == CGImageGetHeight(full))
                image = stripImage(bytes, length, full, x, y, sample);
            if (!image) image = CGImageCreateWithImageInRect(full, rect);
            CGImageRelease(full);
        }
    }
    NSData *png = nil;
    if (image) {
        NSMutableArray *bins = sample ? nil : [NSMutableArray array];
        size_t width = sample ? MIN(1024, (w - x*1024*sample + sample-1)/sample) : CGImageGetWidth(image);
        size_t height = sample ? MIN(1024, (h - y*1024*sample + sample-1)/sample) : CGImageGetHeight(image);
        if (width <= 1536 && height <= 1536) png = encodePixels(image, width, height, bins);
        if (png && !sample) {
            NSString *profile = props[@"ProfileName"];
            if (!profile.length || profile.length > 256) profile = @"Unknown or unsupported · sRGB output";
            NSDictionary *info = @{@"width":@(w), @"height":@(h), @"raw":(raw ? @YES : @NO),
                @"orientation":props[@"Orientation"] ?: @1, @"profile":profile,
                @"fields":fieldsForImage(source, props), @"histogram":bins};
            NSData *header = [NSJSONSerialization dataWithJSONObject:info options:0 error:nil];
            if (header.length >= 65536) {
                NSMutableDictionary *brief = [info mutableCopy];
                brief[@"fields"] = @[];
                header = [NSJSONSerialization dataWithJSONObject:brief options:0 error:nil];
            }
            if (!header || fwrite(header.bytes,1,header.length,stdout) != header.length || fputc('\n', stdout) == EOF) png = nil;
        }
        CGImageRelease(image);
    }
    CFRelease(source);
    return png;
}
