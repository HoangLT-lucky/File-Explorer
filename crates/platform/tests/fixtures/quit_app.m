// This temporary application never opens files. Exit independently if the probe fails.
#import <AppKit/AppKit.h>
#include <unistd.h>
@interface DeclineQuit : NSObject <NSApplicationDelegate>
@property(nonatomic) NSInteger requests;
@end
@implementation DeclineQuit
- (NSApplicationTerminateReply)applicationShouldTerminate:(__unused NSApplication *)sender {
    self.requests++;
    // The fixture, not the caller, ends this test after the observation window.
    [NSTimer scheduledTimerWithTimeInterval:6 repeats:NO block:^(__unused NSTimer *timer) {
        exit(self.requests == 1 ? 0 : 3);
    }];
    return NSTerminateCancel;
}
@end

int main(int argc, __unused const char **argv) {
    @autoreleasepool {
        [NSApplication sharedApplication];
        [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
        __attribute__((objc_precise_lifetime)) DeclineQuit *delegate = [DeclineQuit new];
        if (argc == 2 && strcmp(argv[1],"decline") == 0) NSApp.delegate = delegate;
        if (argc == 2 && strcmp(argv[1],"stall") == 0) {
            [NSTimer scheduledTimerWithTimeInterval:1 repeats:NO block:^(__unused NSTimer *timer) {
                // Block the disposable main loop and self-exit if the probe fails.
                sleep(18);
                exit(4);
            }];
        }
        [NSTimer scheduledTimerWithTimeInterval:12 repeats:NO block:^(__unused NSTimer *t) {
            exit(2);
        }];
        [NSApp run];
    }
    return 0;
}
