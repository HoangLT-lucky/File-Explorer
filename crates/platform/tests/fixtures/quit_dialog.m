// Standalone confirmation test. No process resolution or termination request.
#import "../../native/graceful_quit.m"

static NSButton *button(NSView *view, NSString *prefix) {
    if ([view isKindOfClass:NSButton.class] && [[(NSButton *)view title] hasPrefix:prefix])
        return (NSButton *)view;
    for (NSView *subview in view.subviews) {
        NSButton *match = button(subview, prefix);
        if (match) return match;
    }
    return nil;
}

int main(void) {
    @autoreleasepool {
        [NSApplication sharedApplication];
        [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
        [NSApp finishLaunching];
        [NSApp activate];
        for (int i = 0; i < 30 && !NSApp.active; ++i) {
            [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.1]];
        }
        if (!NSApp.active) {puts("Activation unavailable"); return 2;}
        __block int result = 3;
        NSTimer *timer = [NSTimer timerWithTimeInterval:0.4 repeats:NO block:^(__unused NSTimer *tick) {
            NSWindow *window = NSApp.modalWindow;
            NSButton *cancel = button(window.contentView, @"Cancel");
            NSButton *force = button(window.contentView, @"Force Quit");
            NSButton *check = button(window.contentView, @"I checked");
            if (!cancel || !force || !check || window.defaultButtonCell != cancel.cell ||
                force.enabled || check.state != NSControlStateValueOff) {
                printf("Buttons %d %d %d default %d enabled %d\n", cancel!=nil,force!=nil,check!=nil,window.defaultButtonCell==cancel.cell,force.enabled);
                [NSApp abortModal];
                return;
            }
            [check performClick:nil];
            if (force.enabled && check.state == NSControlStateValueOn) {
                [check performClick:nil];
                if (!force.enabled) result = 0;
            }
            [cancel performClick:nil];
        }];
        [NSRunLoop.mainRunLoop addTimer:timer forMode:NSModalPanelRunLoopMode];
        bool approved = explorer_confirm_force_quit("Disposable test dialog. No application will close.");
        [timer invalidate];
        if (approved) return 4;
        if (!result) puts("Cancel default, disabled initial state, acknowledgement on/off and cancellation verified");
        if (result) return result;
        __block bool safe = false;
        NSTimer *restart = [NSTimer timerWithTimeInterval:0.4 repeats:NO block:^(__unused NSTimer *tick) {
            NSWindow *window = NSApp.modalWindow;
            NSButton *cancel = button(window.contentView, @"Cancel");
            NSButton *open = button(window.contentView, @"Quit and Reopen");
            safe = cancel && open && window.defaultButtonCell == cancel.cell;
            if (cancel) [cancel performClick:nil];
            else [NSApp abortModal];
        }];
        [NSRunLoop.mainRunLoop addTimer:restart forMode:NSModalPanelRunLoopMode];
        approved = explorer_confirm_restart("Disposable restart prompt. No application will close.");
        [restart invalidate];
        if (approved || !safe) return 5;
        puts("Restart Cancel default and cancellation verified");
        return 0;
    }
}
