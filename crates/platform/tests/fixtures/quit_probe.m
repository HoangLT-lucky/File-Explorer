// Compile only for the disposable AppKit test. No production policy override.
#import "../../native/graceful_quit.m"
#include <libproc.h>
#include <sys/resource.h>

static bool counters(pid_t pid, uint64_t values[6]) {
    struct rusage_info_v4 io = {0};
    struct proc_taskallinfo info = {0};
    if (proc_pid_rusage(pid, RUSAGE_INFO_V4, (rusage_info_t *)&io) ||
        proc_pidinfo(pid, PROC_PIDTASKALLINFO, 0, &info, sizeof(info)) != sizeof(info)) return false;
    values[0] = io.ri_logical_writes;
    values[1] = io.ri_diskio_byteswritten;
    values[2] = info.ptinfo.pti_syscalls_mach;
    values[3] = info.ptinfo.pti_syscalls_unix;
    values[4] = info.ptinfo.pti_messages_received;
    values[5] = io.ri_proc_start_abstime;
    printf("Mach %d, Unix %d, messages %d\n", info.ptinfo.pti_syscalls_mach, info.ptinfo.pti_syscalls_unix, info.ptinfo.pti_messages_received);
    return values[5] && info.ptinfo.pti_syscalls_mach > 0 && info.ptinfo.pti_syscalls_unix > 0;
}

// This fixture has a unique temporary bundle. The second child exits on its own timer.
static bool testConsent(const void *context) { return *(const bool *)context; }
static int reopenFixture(NSURL *image, NSString *identifier, int oldPID) {
    NSURL *bundle = image.URLByResolvingSymlinksInPath.URLByDeletingLastPathComponent.URLByDeletingLastPathComponent.URLByDeletingLastPathComponent;
    if (![identifier isEqual:@"dev.fileexplorer.DisposableQuitFixture"] ||
        ![bundle.lastPathComponent isEqual:@"Disposable.app"] ||
        ![bundle.URLByDeletingLastPathComponent.lastPathComponent hasPrefix:@"explorer-quit-"]) return 20;
    for (int i = 0; i < 30 && !expectedInstance(identifier, 0); ++i)
        [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
    __block int pid = -3;
    dispatch_group_t group = dispatch_group_create();
    dispatch_group_async(group, dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
        const char *url = bundle.fileSystemRepresentation;
        const char *product = identifier.UTF8String;
        uint8_t code[64];
        if (explorer_restart_check(url, product, "UNTRUSTED", 0, code, sizeof(code))) return;
        bool approved = false;
        if (explorer_restart_open(url, product, testConsent, &approved) != -2) return;
        approved = true;
        pid = explorer_restart_open(url, product, testConsent, &approved);
    });
    while (dispatch_group_wait(group, DISPATCH_TIME_NOW))
        [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
    if (pid <= 1 || pid == oldPID) { printf("Unexpected launch result %d\n",pid); return 21; }
    NSRunningApplication *app = [NSRunningApplication runningApplicationWithProcessIdentifier:pid];
    for (int i = 0; i < 60 && !app.finishedLaunching; ++i)
        [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
    if (!app.finishedLaunching || ![app.bundleIdentifier isEqual:identifier] ||
        ![app.executableURL.URLByResolvingSymlinksInPath.path isEqual:image.URLByResolvingSymlinksInPath.path]) return 22;
    puts("Restart transport verified a different PID and the expected disposable executable");
    for (int i = 0; i < 300 && !app.terminated; ++i)
        [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
    if (!app.terminated) return 23;
    puts("Reopened fixture exited independently");
    return 0;
}

static int exercise(const char *path, bool decline, bool stall, bool restart) {
    @autoreleasepool {
        NSURL *image = [NSURL fileURLWithPath:[NSString stringWithUTF8String:path]];
        NSString *identifier = @"dev.fileexplorer.DisposableQuitFixture";
        NSTask *child = [NSTask new];
        child.executableURL = image;
        if (stall) child.arguments = @[@"stall"];
        if (decline) child.arguments = @[@"decline"];
        if (![child launchAndReturnError:nil]) return 2;
        pid_t pid = child.processIdentifier;
        NSRunningApplication *app = nil;
        for (int i = 0; i < 100; i++) {
            [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
            app = [NSRunningApplication runningApplicationWithProcessIdentifier:pid];
            if (app.finishedLaunching) break;
        }
        if (!child.running || !app.finishedLaunching || app.processIdentifier != pid ||
            ![app.bundleIdentifier isEqual:identifier] ||
            ![app.executableURL.URLByResolvingSymlinksInPath.path isEqual:image.URLByResolvingSymlinksInPath.path]) return 3;
        if (explorer_quit_observe(pid, path, identifier.UTF8String, "UNTRUSTED")) return 4;
        puts("Ad-hoc fixture rejected by signature policy");
        // Exercise only transport and exit verification on the exact child we created.
        ExplorerQuitObservation *target = observe(app, pid);
        if (!target || !child.running) return 5;
        void *handle = (__bridge void *)target;
        if (explorer_quit_wait(handle, 0) != 0) return 6;
        // Reject missing or revoked consent on the real retained child. No prompt or signal.
        bool allowed = false;
        if (explorer_quit_send(handle, NULL, NULL) ||
            explorer_quit_send(handle, testConsent, &allowed) ||
            explorer_force_quit_send(handle, NULL, NULL) ||
            explorer_force_quit_send(handle, testConsent, &allowed) ||
            explorer_quit_wait(handle, 0) != 0 || !child.running) return 17;
        puts("Missing and revoked dispatch consent rejected");
        allowed = true;
        // A stuck main loop can still run background tasks. Freeze only our
        // new disposable NSTask to model a process making no progress at all.
        if (stall && ![child suspend]) return 14;
        double elapsed;
        int outcome;
        @try {
            uint64_t before[6], after[6];
            if (stall) {
                [NSThread sleepForTimeInterval:0.1];
                if (!counters(pid,before)) return 10;
            }
            NSTimeInterval start = NSProcessInfo.processInfo.systemUptime;
            if (!explorer_quit_send(handle, testConsent, &allowed)) return 7;
            if (stall) {
                uint64_t dispatched[6];
                if (!counters(pid,dispatched) || dispatched[4] < before[4]) return 15;
                before[4] = dispatched[4];
                if (memcmp(before,dispatched,sizeof(before)) != 0) return 16;
            }
            outcome = explorer_quit_wait(handle, 5);
            elapsed = NSProcessInfo.processInfo.systemUptime - start;
            if (stall) {
                if (outcome != 0 || !child.running || elapsed < 4.9 || !counters(pid,after) ||
                    memcmp(before,after,sizeof(before)) != 0) return 11;
                // The opt-in transport probe accepts only this exact disposable child.
                if (!child.running || child.processIdentifier != pid || app.processIdentifier != pid ||
                    ![app.bundleIdentifier isEqual:identifier] || ![app.executableURL.URLByResolvingSymlinksInPath.path isEqual:image.URLByResolvingSymlinksInPath.path]) return 12;
                NSTimeInterval forceStart = NSProcessInfo.processInfo.systemUptime;
                if (!explorer_force_quit_send(handle, testConsent, &allowed) || explorer_quit_wait(handle,5) != 1) return 13;
                [child waitUntilExit];
                printf("Stalled disposable child exit verified in %.3f ms after %.3f ms normal wait\n",
                    (NSProcessInfo.processInfo.systemUptime - forceStart) * 1000,elapsed * 1000);
                return 0;
            }
        } @finally {
            if (stall && child.running) [child resume];
        }
        if (decline) {
            if (outcome != 0 || !child.running || elapsed < 4.9) return 8;
            printf("Declining child still running after %.3f ms, waiting for its own timer\n", elapsed * 1000);
        } else if (outcome != 1) return 8;
        [child waitUntilExit];
        if (child.terminationStatus != 0) return 9;
        if (restart) return reopenFixture(image,identifier,pid);
        if (decline) puts("Exactly one quit received by declining child");
        else printf("Disposable app exit verified in %.3f ms\n", elapsed * 1000);
    }
    return 0;
}

int main(int argc, const char **argv) {
    if (argc == 3 && strcmp(argv[2],"--stall-fixture") == 0) return exercise(argv[1],false,true,false);
    if (argc == 3 && strcmp(argv[2],"--restart-fixture") == 0) return exercise(argv[1],false,false,true);
    if (argc != 2) return 1;
    int first = exercise(argv[1], false, false, false);
    return first ? first : exercise(argv[1], true, false, false);
}
