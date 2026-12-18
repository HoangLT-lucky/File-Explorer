#import <AppKit/AppKit.h>
#import <Quartz/Quartz.h>

// One native preview at a time. Release the item when the window closes.
@interface ExplorerQuickLook : NSObject <NSWindowDelegate>
@property(nonatomic, strong) NSWindow *window;
@property(nonatomic, strong) QLPreviewView *view;
@end
@implementation ExplorerQuickLook
- (void)windowWillClose:(NSNotification *)notification {
    if (notification.object != self.window) return;
    [self.view close];
    self.view = nil;
    self.window = nil;
}
@end

bool explorer_has_quick_look(void) {
    return NSClassFromString(@"QLPreviewView") != nil;
}

bool explorer_quick_look(const char *path) {
    if (![NSThread isMainThread] || !explorer_has_quick_look()) return false;
    static ExplorerQuickLook *controller;
    if (!controller) controller = [ExplorerQuickLook new];
    NSURL *url = [NSURL fileURLWithFileSystemRepresentation:path isDirectory:NO relativeToURL:nil];
    if (!url) return false;
    if (!controller.window) {
        NSRect frame = NSMakeRect(0, 0, 760, 520);
        QLPreviewView *view = [[QLPreviewView alloc] initWithFrame:frame style:QLPreviewViewStyleNormal];
        if (!view) return false;
        NSWindow *window = [[NSWindow alloc] initWithContentRect:frame
            styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskResizable
            backing:NSBackingStoreBuffered defer:NO];
        window.releasedWhenClosed = NO;
        window.delegate = controller;
        window.contentView = view;
        [window center];
        controller.window = window;
        controller.view = view;
    }
    controller.window.title = url.lastPathComponent;
    controller.view.previewItem = url;
    [controller.window makeKeyAndOrderFront:nil];
    return true;
}

bool explorer_confirm_open(const char *description, bool destructive) {
    if (![NSThread isMainThread]) return false;
    NSAlert *alert = [NSAlert new];
    alert.messageText = destructive ? @"Confirm permanent changes" : @"Open outside File Explorer?";
    alert.informativeText = [NSString stringWithUTF8String:description];
    [alert addButtonWithTitle:@"Cancel"];
    [alert addButtonWithTitle:(destructive ? @"Continue" : @"Open")];
    return [alert runModal] == NSAlertSecondButtonReturn;
}

void explorer_watch_mounts(void (*changed)(void)) {
    // Process lifetime registration. No paths or window references in the callbacks.
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        NSNotificationCenter *center = NSWorkspace.sharedWorkspace.notificationCenter;
        for (NSString *name in @[NSWorkspaceDidMountNotification, NSWorkspaceDidUnmountNotification,
                                 NSWorkspaceDidRenameVolumeNotification]) {
            [center addObserverForName:name object:nil queue:nil usingBlock:^(__unused NSNotification *note) {
                changed();
            }];
        }
    });
}
