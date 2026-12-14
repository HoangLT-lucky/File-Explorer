// macOS synthetic fixture for the isolated decoder benchmark. No user files.
#import <ImageIO/ImageIO.h>
#import <Foundation/Foundation.h>
int main(int argc, const char **argv) {
    if (argc != 5) return 1;
    @autoreleasepool {
        unsigned width = atoi(argv[1]), height = atoi(argv[2]);
        if (!width || !height || width > 64000 || height > 12000 || (uint64_t)width*height > 110000000) return 1;
        CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        CGContextRef ctx = CGBitmapContextCreate(NULL,width,height,8,width*4,space,(CGBitmapInfo)kCGImageAlphaNoneSkipLast);
        CGColorSpaceRelease(space);
        if (!ctx) return 1;
        unsigned char *p = CGBitmapContextGetData(ctx);
        for (unsigned y = 0; y < height; y++)
            for (unsigned x = 0; x < width; x++, p+=4) {
                p[0] = (x/32+y/32)%2 ? 230 : 20;
                p[1] = 255*x/width;
                p[2] = 255*y/height;
            }
        CGImageRef image = CGBitmapContextCreateImage(ctx);
        CGContextRelease(ctx);
        NSMutableData *data = [NSMutableData data];
        CGImageDestinationRef out = CGImageDestinationCreateWithData((__bridge CFMutableDataRef)data,
            !strcmp(argv[3],"tif") ? CFSTR("public.tiff") : CFSTR("public.jpeg"),1,NULL);
        CGMutableImageMetadataRef metadata = CGImageMetadataCreateMutable();
        CGImageMetadataSetValueWithPath(metadata,NULL,CFSTR("xmp:Rating"),CFSTR("4"));
        NSDictionary *props = @{(__bridge NSString *)kCGImageDestinationMetadata:(__bridge id)metadata,@"{TIFF}":@{@"Model":@"Fixture"}, @"{Exif}":@{@"FNumber":@4,@"LensModel":@"Fixture lens", @"ISOSpeedRatings":@[@200], @"ExposureTime":@0.004, @"FocalLength":@35, @"DateTimeOriginal":@"2026:06:15 12:30:00"},
            @"{GPS}":@{@"Latitude":@12.5,@"LatitudeRef":@"N",@"Longitude":@40.25,@"LongitudeRef":@"E"},
            @"{IPTC}":@{@"Keywords":@[@"mountain"]}};
        CGImageDestinationAddImage(out,image,(__bridge CFDictionaryRef)props);
        CFRelease(metadata);
        if (!CGImageDestinationFinalize(out)) return 1;
        CFRelease(out);
        CGImageRelease(image);
        return [data writeToFile:@(argv[4]) options:NSDataWritingWithoutOverwriting error:nil] ? 0 : 1;
    }
}
