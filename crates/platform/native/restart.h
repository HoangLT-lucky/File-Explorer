// Included by graceful_quit.m to reuse its fixed Developer ID policy.
// Snapshot only a code identity. No authorization or launch URL comes from IPC.
static NSData *codeIdentity(SecStaticCodeRef code, NSString *identifier, NSString *team) {
    CFDictionaryRef raw = NULL;
    if (SecCodeCopySigningInformation(code, kSecCSSigningInformation, &raw) != errSecSuccess) return nil;
    NSDictionary *info = CFBridgingRelease(raw);
    NSData *value = info[(__bridge NSString *)kSecCodeInfoUnique];
    if (!ordinarySigningInfo(info, identifier, team) || ![value isKindOfClass:NSData.class] ||
        value.length == 0 || value.length > 64) return nil;
    return value;
}

static bool expectedInstance(NSString *identifier, pid_t pid) {
    NSArray<NSRunningApplication *> *apps =
        [NSRunningApplication runningApplicationsWithBundleIdentifier:identifier];
    if (!apps) return false;
    if (pid == 0) return apps.count == 0;
    return pid > 1 && apps.count == 1 && apps.firstObject.processIdentifier == pid &&
        !apps.firstObject.terminated;
}

// pid == 0 is the post-exit check. Recreate the code object on every pass.
size_t explorer_restart_check(const char *bundle, const char *product, const char *publisher,
                              pid_t pid, uint8_t *output, size_t capacity) {
    @autoreleasepool {
        NSString *identifier = [NSString stringWithUTF8String:product];
        NSString *team = [NSString stringWithUTF8String:publisher];
        NSURL *url = [NSURL fileURLWithPath:[NSString stringWithUTF8String:bundle] isDirectory:YES];
        if (!expectedInstance(identifier, pid)) return 0;
        SecStaticCodeRef disk = NULL;
        if (SecStaticCodeCreateWithPath((__bridge CFURLRef)url, kSecCSDefaultFlags, &disk)
            != errSecSuccess) return 0;
        SecRequirementRef rule = productRequirement(identifier, team);
        bool valid = rule && SecStaticCodeCheckValidity(disk, kSecCSStrictValidate |
            kSecCSCheckAllArchitectures, rule) == errSecSuccess;
        NSData *hash = valid ? codeIdentity(disk, identifier, team) : nil;
        CFRelease(disk);
        if (rule) CFRelease(rule);
        if (!hash || hash.length > capacity) return 0;
        if (pid != 0) {
            NSDictionary *attributes = @{(__bridge NSString *)kSecGuestAttributePid: @(pid)};
            SecCodeRef guest = NULL;
            SecStaticCodeRef running = NULL;
            bool same = SecCodeCopyGuestWithAttributes(NULL, (__bridge CFDictionaryRef)attributes,
                kSecCSDefaultFlags, &guest) == errSecSuccess &&
                SecCodeCheckValidity(guest, kSecCSDefaultFlags, NULL) == errSecSuccess &&
                SecCodeCopyStaticCode(guest, kSecCSDefaultFlags, &running) == errSecSuccess &&
                [hash isEqual:codeIdentity(running, identifier, team)];
            if (running) CFRelease(running);
            if (guest) CFRelease(guest);
            if (!same) return 0;
        }
        if (!expectedInstance(identifier, pid)) return 0;
        [hash getBytes:output length:hash.length];
        return hash.length;
    }
}

// Worker only. A late callback can record a result but never issue another launch.
// -2 blocked, -1 launch error, 0 uncertain, positive PID requires independent verification.
int explorer_restart_open(const char *bundle, const char *product,
                          bool (*check)(const void *), const void *context) {
    @autoreleasepool {
        NSString *identifier = [NSString stringWithUTF8String:product];
        if (NSThread.isMainThread || !expectedInstance(identifier, 0)) return -2;
        NSURL *url = [NSURL fileURLWithPath:[NSString stringWithUTF8String:bundle] isDirectory:YES];
        NSWorkspaceOpenConfiguration *config = [NSWorkspaceOpenConfiguration configuration];
        config.createsNewApplicationInstance = NO;
        config.allowsRunningApplicationSubstitution = NO;
        config.promptsUserIfNeeded = NO;
        config.addsToRecentItems = NO;
        dispatch_semaphore_t done = dispatch_semaphore_create(0);
        __block NSRunningApplication *launched = nil;
        __block bool failed = false;
        NSWorkspace *workspace = NSWorkspace.sharedWorkspace;
        // Check cancellation and expiry again after the workspace lookup. Never capture context.
        if (!check || !check(context)) return -2;
        const NSTimeInterval deadline = NSProcessInfo.processInfo.systemUptime + 5;
        [workspace openApplicationAtURL:url configuration:config
            completionHandler:^(NSRunningApplication *app, NSError *error) {
                failed = error != nil;
                launched = app;
                dispatch_semaphore_signal(done);
            }];
        if (dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, 5 * NSEC_PER_SEC))) return 0;
        if (failed) return -1;
        if (!launched || launched.processIdentifier <= 1) return 0;
        // Workspace can return a process before it has finished launching.
        // Observe that same object, never dispatch a second launch.
        while (!launched.finishedLaunching && !launched.terminated &&
               NSProcessInfo.processInfo.systemUptime < deadline) {
            [NSThread sleepForTimeInterval:0.05];
        }
        if (launched.terminated || !launched.finishedLaunching ||
            ![launched.bundleIdentifier isEqual:identifier] ||
            ![launched.bundleURL.URLByResolvingSymlinksInPath.path isEqual:url.URLByResolvingSymlinksInPath.path])
            return 0;
        return launched.processIdentifier;
    }
}
