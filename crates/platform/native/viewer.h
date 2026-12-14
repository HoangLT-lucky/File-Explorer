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
    // Prioritize capture fields ahead of vendor tags and large arrays.
    NSDictionary *exif = properties[@"{Exif}"];
    NSArray *capture = @[@"LensMake", @"LensModel", @"ExposureTime", @"FNumber",
        @"ISOSpeedRatings", @"FocalLength", @"DateTimeOriginal", @"ExposureBiasValue",
        @"ExposureProgram", @"OffsetTimeOriginal"];
    for (NSString *key in capture) addField(fields, @"EXIF", key, exif[key]);
    for (NSString *key in @[@"Latitude", @"LatitudeRef", @"Longitude", @"LongitudeRef", @"Altitude", @"AltitudeRef"])
        addField(fields, @"EXIF", [@"GPS" stringByAppendingString:key], properties[@"{GPS}"][key]);
    for (NSString *group in @[@"EXIF", @"IPTC"]) {
        NSDictionary *dict = properties[[group isEqual:@"EXIF"] ? @"{Exif}" : @"{IPTC}"];
        NSUInteger limit = fields.count + 22;
        for (NSString *key in [dict.allKeys sortedArrayUsingSelector:@selector(compare:)]) {
            if (fields.count >= limit) break;
            if (![group isEqual:@"EXIF"] || ![capture containsObject:key]) addField(fields, group, key, dict[key]);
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

#import <CoreImage/CoreImage.h>
#import <CoreImage/CIRAWFilter.h>

// Request sensor pixels only for the viewed region. Core Image coordinates
// start at the bottom left. The viewer's tile coordinates start at top left.
static CGImageRef sensorRegion(const uint8_t *bytes, size_t length, NSString *hint,
                               unsigned w, unsigned h, unsigned x, unsigned y, unsigned sample) {
    NSData *data = [NSData dataWithBytesNoCopy:(void *)bytes length:length freeWhenDone:NO];
    CIRAWFilter *filter = [CIRAWFilter filterWithImageData:data identifierHint:hint];
    if (!filter || !filter.nativeSize.width) return NULL;
    filter.orientation = kCGImagePropertyOrientationUp;
    filter.scaleFactor = sample ? 1.0/sample : MIN(1.0, 1536.0/MAX(w,h));
    CIImage *image = filter.outputImage;
    CGRect extent = image.extent;
    if (!image || CGRectIsEmpty(extent) || CGRectIsInfinite(extent)) return NULL;
    CGFloat scale = filter.scaleFactor;
    image = [image imageByApplyingTransform:CGAffineTransformMakeTranslation(-extent.origin.x,-extent.origin.y)];
    image = [image imageByApplyingTransform:CGAffineTransformMakeScale(w*scale/extent.size.width,h*scale/extent.size.height)];
    CGRect rect = CGRectMake(0,0,floor(w*scale),floor(h*scale));
    if (sample) {
        unsigned width = MIN(1024,(w-x*1024*sample+sample-1)/sample);
        unsigned height = MIN(1024,(h-y*1024*sample+sample-1)/sample);
        rect = CGRectMake(x*1024,ceil(h*scale)-y*1024-height,width,height);
    }
    CIContext *context = [CIContext contextWithOptions:@{kCIContextUseSoftwareRenderer:@YES,
                                                         kCIContextCacheIntermediates:@NO}];
    return [context createCGImage:image fromRect:rect];
}

static NSString *rawIdentifier(const char *args) {
    const char *ext = strrchr(args, '-');
    if (!ext || !ext[1]) return nil;
    NSString *name = [NSString stringWithUTF8String:ext+1];
    // UTType registration can be unavailable in a confined helper.
    NSDictionary *known = @{@"arw":@"com.sony.arw-raw-image", @"raf":@"com.fuji.raw-image",
        @"cr2":@"com.canon.cr2-raw-image", @"cr3":@"com.canon.cr3-raw-image",
        @"nef":@"com.nikon.raw-image", @"dng":@"com.adobe.raw-image"};
    UTType *type = [UTType typeWithFilenameExtension:name];
    return [type conformsToType:UTTypeRAWImage] ? type.identifier : known[name];
}

static NSData *viewer(const uint8_t *bytes, size_t length, const char *args) {
    unsigned mode, x, y, sample;
    if (sscanf(args, "%u-%u-%u-%u", &mode, &x, &y, &sample) != 4 ||
        mode > 4 || (mode >= 3 && (sample || x || y)) || x >= 128 || y >= 128 || sample > 64 || (sample & (sample-1))) return nil;
    BOOL raw = mode == 1 || mode == 2 || mode == 4;
    BOOL metadata = mode >= 3;
    NSMutableDictionary *options = [@{(__bridge NSString *)kCGImageSourceShouldCache:@NO} mutableCopy];
    NSString *hint = raw && (!sample || mode == 2) ? rawIdentifier(args) : nil;
    NSDictionary *container = nil;
    CGImageSourceRef source = NULL;
    // Embedded JPEGs often have no EXIF. Read the container's properties
    // without requesting any sensor pixels, then retain only its metadata.
    if (raw && (hint || mode == 2 || mode == 4)) {
        NSMutableDictionary *settings = [options mutableCopy];
        if (hint) settings[(__bridge NSString *)kCGImageSourceTypeIdentifierHint] = hint;
        NSData *data = [NSData dataWithBytesNoCopy:(void *)bytes length:length freeWhenDone:NO];
        source = CGImageSourceCreateWithData((__bridge CFDataRef)data, (__bridge CFDictionaryRef)settings);
        NSString *kind = source ? (__bridge NSString *)CGImageSourceGetType(source) : nil;
        BOOL recognized = kind && ([kind isEqual:hint] || [[UTType typeWithIdentifier:kind] conformsToType:UTTypeRAWImage]);
        if (recognized || (mode != 2 && [kind isEqual:@"public.tiff"]))
            container = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(source, 0, NULL));
        if (source && (mode == 1 || ![container[@"PixelWidth"] unsignedLongLongValue] ||
                      ![container[@"PixelHeight"] unsignedLongLongValue])) {
            CFRelease(source);
            source = NULL;
        }
        if (!source && mode == 2) return nil;
    }
    if (!source) {
        if (raw) {
            size_t start, size;
            if (!embeddedJPEG(bytes, length, &start, &size)) return nil;
            bytes += start;
            length = size;
        }
        NSData *data = [NSData dataWithBytesNoCopy:(void *)bytes length:length freeWhenDone:NO];
        source = CGImageSourceCreateWithData((__bridge CFDataRef)data, (__bridge CFDictionaryRef)options);
        if (!source) return nil;
        if (!allowedRaster((__bridge NSString *)CGImageSourceGetType(source))) {
            CFRelease(source);
            return nil;
        }
    }
    NSString *type = (__bridge NSString *)CGImageSourceGetType(source);
    NSDictionary *props = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(source, 0, NULL));
    uint64_t w = [props[@"PixelWidth"] unsignedLongLongValue], h = [props[@"PixelHeight"] unsignedLongLongValue];
    if (!w || !h || w > 131072 || h > 131072 || w*h > 200000000 ||
        x*1024*sample >= w || y*1024*sample >= h) { CFRelease(source); return nil; }

    if (metadata) {
        NSDictionary *info = @{@"width":@(w), @"height":@(h), @"raw":@(raw),
            @"orientation":props[@"Orientation"] ?: @1, @"profile":@"",
            @"fields":fieldsForImage(source, props), @"histogram":@[]};
        CFRelease(source);
        NSData *json = [NSJSONSerialization dataWithJSONObject:info options:0 error:nil];
        return json.length < 65536 ? json : nil;
    }

    // Keep pixels in storage order. The presentation applies EXIF to the entire tile grid once.
    unsigned ratio = sample ?: (unsigned)(MAX(w,h)/1536);
    if ([type isEqual:@"public.jpeg"] || [type isEqual:@"public.heic"] || [type isEqual:@"public.heif"]) {
        if (ratio >= 2) options[(__bridge NSString *)kCGImageSourceSubsampleFactor] =
            @(ratio >= 8 ? 8 : ratio >= 4 ? 4 : 2);
    }
    CGImageRef image = NULL;
    if (mode == 2) {
        image = sensorRegion(bytes, length, hint ?: type, (unsigned)w, (unsigned)h, x, y, sample);
    } else if (!sample) {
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
        if (mode == 2 && !sample && MAX(width,height) > 1536) {
            size_t longest = MAX(width,height);
            width = MAX(1, width * 1536 / longest);
            height = MAX(1, height * 1536 / longest);
        }
        if (width <= 1536 && height <= 1536) png = encodePixels(image, width, height, bins);
        if (png && !sample) {
            NSString *profile = props[@"ProfileName"];
            if (!profile.length || profile.length > 256) profile = @"Unknown or unsupported · sRGB output";
            NSDictionary *info = @{@"width":@(w), @"height":@(h), @"raw":(raw ? @YES : @NO),
                @"orientation":props[@"Orientation"] ?: container[@"Orientation"] ?: @1, @"profile":profile,
                @"fields":fieldsForImage(source, container[@"{Exif}"] ? container : props), @"histogram":bins};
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
