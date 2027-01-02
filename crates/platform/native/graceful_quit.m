#import <AppKit/AppKit.h>
#import <Security/Security.h>
#include <sys/event.h>
#include <unistd.h>

// This object stays on the blocking worker. The modal confirmation alone runs on main.
@interface ExplorerQuitObservation : NSObject
@property(nonatomic, strong) NSRunningApplication *app;
@property(nonatomic) int queue;
@property(nonatomic) pid_t pid;
@end
@implementation ExplorerQuitObservation
- (void)dealloc {
    if (_queue >= 0) close(_queue);
}
@end

// Signing metadata can veto a verified Developer ID guest, never authorize one.
static bool ordinarySigningInfo(NSDictionary *info, NSString *identifier, NSString *team) {
    if (![identifier isEqual:info[(__bridge NSString *)kSecCodeInfoIdentifier]] ||
        ![team isEqual:info[(__bridge NSString *)kSecCodeInfoTeamIdentifier]]) return false;
    id platform = info[(__bridge NSString *)kSecCodeInfoPlatformIdentifier];
    if (platform && ![platform isEqual:@0]) return false;
    id rights = info[(__bridge NSString *)kSecCodeInfoEntitlementsDict];
    if (!rights) return true; // Signatures without entitlements omit this optional field.
    if (![rights isKindOfClass:NSDictionary.class]) return false;
    for (NSString *key in @[@"com.apple.developer.endpoint-security.client",
                            @"com.apple.developer.driverkit",
                            @"com.apple.developer.networking.networkextension",
                            @"com.apple.developer.system-extension.install"]) {
        if (rights[key]) return false;
    }
    return true;
}

static bool ordinaryGuest(SecCodeRef guest, NSString *identifier, NSString *team) {
    SecStaticCodeRef code = NULL;
    if (SecCodeCopyStaticCode(guest, kSecCSDefaultFlags, &code) != errSecSuccess) return false;
    CFDictionaryRef info = NULL;
    bool valid = SecCodeCopySigningInformation(code, kSecCSSigningInformation, &info) == errSecSuccess &&
                 ordinarySigningInfo((__bridge NSDictionary *)info, identifier, team);
    if (info) CFRelease(info);
    CFRelease(code);
    return valid;
}

static SecRequirementRef productRequirement(NSString *identifier, NSString *team) CF_RETURNS_RETAINED {
    // All requirement components come from the fixed native policy.
    NSString *rule = [NSString stringWithFormat:
        @"anchor apple generic and identifier \"%@\" and certificate 1[field.1.2.840.113635.100.6.2.6] exists "
         "and certificate leaf[field.1.2.840.113635.100.6.1.13] exists and certificate leaf[subject.OU] = \"%@\"",
         identifier, team];
    SecRequirementRef requirement = NULL;
    if (SecRequirementCreateWithString((__bridge CFStringRef)rule, kSecCSDefaultFlags,
                                       &requirement) != errSecSuccess) return NULL;
    return requirement;
}

static bool validGuest(pid_t pid, NSString *identifier, NSString *team) {
    SecRequirementRef requirement = productRequirement(identifier, team);
    if (!requirement) return false;
    NSDictionary *attributes = @{(__bridge NSString *)kSecGuestAttributePid: @(pid)};
    SecCodeRef guest = NULL;
    bool valid = SecCodeCopyGuestWithAttributes(NULL, (__bridge CFDictionaryRef)attributes,
                                                kSecCSDefaultFlags, &guest) == errSecSuccess &&
                 SecCodeCheckValidity(guest, kSecCSDefaultFlags, requirement) == errSecSuccess &&
                 ordinaryGuest(guest, identifier, team);
    if (guest) CFRelease(guest);
    CFRelease(requirement);
    return valid;
}

static ExplorerQuitObservation *observe(NSRunningApplication *app, pid_t pid) {
    ExplorerQuitObservation *target = [ExplorerQuitObservation new];
    target.queue = kqueue();
    if (target.queue < 0) return nil;
    struct kevent change;
    EV_SET(&change, pid, EVFILT_PROC, EV_ADD | EV_ONESHOT, NOTE_EXIT, 0, NULL);
    if (kevent(target.queue, &change, 1, NULL, 0, NULL) != 0) return nil;
    target.app = app;
    target.pid = pid;
    return target;
}

void *explorer_quit_observe(pid_t pid, const char *path, const char *identifier, const char *team) {
    @autoreleasepool {
        if (pid <= 1 || pid == getpid()) return NULL;
        NSRunningApplication *app = [NSRunningApplication runningApplicationWithProcessIdentifier:pid];
        NSString *bundleID = [NSString stringWithUTF8String:identifier];
        if (!app || app.terminated || app.processIdentifier != pid || !app.finishedLaunching ||
            app.activationPolicy != NSApplicationActivationPolicyRegular ||
            ![app.bundleIdentifier isEqual:bundleID] ||
            ![app.executableURL.path isEqual:[NSString stringWithUTF8String:path]] ||
            !validGuest(pid, bundleID, [NSString stringWithUTF8String:team])) return NULL;
        return (__bridge_retained void *)observe(app, pid);
    }
}

void explorer_quit_release(void *handle) {
    @autoreleasepool { (void)CFBridgingRelease(handle); }
}

bool explorer_quit_send(void *handle, bool (*check)(const void *), const void *context) {
    @autoreleasepool {
        ExplorerQuitObservation *target = (__bridge ExplorerQuitObservation *)handle;
        NSRunningApplication *app = target.app;
        if (target.pid <= 1 || target.pid == getpid() || app.terminated ||
            app.processIdentifier != target.pid || !app.finishedLaunching ||
            app.activationPolicy != NSApplicationActivationPolicyRegular) return false;
        // AppKit property reads may block. Check the original deadline and cancellation last.
        if (!check || !context || !check(context)) return false;
        return [app terminate];
    }
}

// Only a kernel exit event for the already registered instance proves exit.
int explorer_quit_wait(void *handle, unsigned seconds) {
    ExplorerQuitObservation *target = (__bridge ExplorerQuitObservation *)handle;
    struct kevent event;
    struct timespec timeout = { .tv_sec = seconds };
    int count = kevent(target.queue, NULL, 0, &event, 1, &timeout);
    if (count == 0) return 0;
    return count == 1 && !(event.flags & EV_ERROR) && event.filter == EVFILT_PROC &&
        event.ident == (uintptr_t)target.pid && (event.fflags & NOTE_EXIT) ? 1 : -1;
}

static bool confirmNormal(const char *description, bool restart) {
    if (![NSThread isMainThread] || !NSApp.active || NSApp.modalWindow) return false;
    NSAlert *alert = [NSAlert new];
    alert.alertStyle = NSAlertStyleWarning;
    alert.messageText = restart ? @"Restart application?" : @"Request a normal quit?";
    alert.informativeText = [NSString stringWithUTF8String:description];
    NSButton *cancel = [alert addButtonWithTitle:@"Cancel"];
    [alert addButtonWithTitle:restart ? @"Quit and Reopen" : @"Request Quit"];
    cancel.keyEquivalent = @"\r";
    alert.window.defaultButtonCell = cancel.cell;
    NSTimer *expiry = [NSTimer timerWithTimeInterval:15 repeats:NO block:^(__unused NSTimer *timer) {
        if (NSApp.modalWindow == alert.window) [NSApp abortModal];
    }];
    [NSRunLoop.mainRunLoop addTimer:expiry forMode:NSModalPanelRunLoopMode];
    NSModalResponse result = [alert runModal];
    [expiry invalidate];
    return result == NSAlertSecondButtonReturn;
}

bool explorer_confirm_quit(const char *description) { return confirmNormal(description, false); }
bool explorer_confirm_restart(const char *description) { return confirmNormal(description, true); }

// Final transport for a separately authorized, already observed application.
bool explorer_force_quit_send(void *handle, bool (*check)(const void *), const void *context) {
    @autoreleasepool {
        ExplorerQuitObservation *target = (__bridge ExplorerQuitObservation *)handle;
        NSRunningApplication *app = target.app;
        if (target.pid <= 1 || target.pid == getpid() || app.terminated ||
            app.processIdentifier != target.pid || !app.finishedLaunching ||
            app.activationPolicy != NSApplicationActivationPolicyRegular) return false;
        // AppKit property reads may block. Check the original deadline and cancellation last.
        if (!check || !context || !check(context)) return false;
        return [app forceTerminate];
    }
}

@interface ExplorerLossAcknowledgement : NSObject
@property(nonatomic, weak) NSButton *confirm;
@end
@implementation ExplorerLossAcknowledgement
- (void)changed:(NSButton *)sender {
    self.confirm.enabled = sender.state == NSControlStateValueOn;
}
@end

bool explorer_confirm_force_quit(const char *description) {
    if (![NSThread isMainThread] || !NSApp.active || NSApp.modalWindow) return false;
    NSAlert *alert = [NSAlert new];
    alert.alertStyle = NSAlertStyleCritical;
    alert.messageText = @"Force quit application?";
    alert.informativeText = [NSString stringWithUTF8String:description];
    NSButton *cancel = [alert addButtonWithTitle:@"Cancel"];
    NSButton *force = [alert addButtonWithTitle:@"Force Quit"];
    force.enabled = NO;
    force.hasDestructiveAction = YES;
    force.keyEquivalent = @"";
    cancel.keyEquivalent = @"\r";
    __attribute__((objc_precise_lifetime)) ExplorerLossAcknowledgement *binding = [ExplorerLossAcknowledgement new];
    binding.confirm = force;
    NSButton *check = [NSButton checkboxWithTitle:@"I checked for a save prompt and accept possible data loss."
        target:binding action:@selector(changed:)];
    check.state = NSControlStateValueOff;
    [check sizeToFit];
    alert.accessoryView = check;
    alert.window.defaultButtonCell = cancel.cell;
    NSTimer *expiry = [NSTimer timerWithTimeInterval:15 repeats:NO block:^(__unused NSTimer *timer) {
        if (NSApp.modalWindow == alert.window) [NSApp abortModal];
    }];
    [NSRunLoop.mainRunLoop addTimer:expiry forMode:NSModalPanelRunLoopMode];
    NSModalResponse result = [alert runModal];
    [expiry invalidate];
    return result == NSAlertSecondButtonReturn && force.enabled && check.state == NSControlStateValueOn;
}

#import "restart.h"
