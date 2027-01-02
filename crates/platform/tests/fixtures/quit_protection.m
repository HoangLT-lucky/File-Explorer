// Synthetic signing records only. No process handles or AppKit actions.
#import "../../native/graceful_quit.m"
#include <assert.h>

int main(void) {
    @autoreleasepool {
        NSString *identifier = @"dev.fileexplorer.fixture";
        NSString *team = @"TEST";
        NSMutableDictionary *info = [@{
            (__bridge NSString *)kSecCodeInfoIdentifier: identifier,
            (__bridge NSString *)kSecCodeInfoTeamIdentifier: team,
        } mutableCopy];
        NSString *platform = (__bridge NSString *)kSecCodeInfoPlatformIdentifier;
        NSString *rights = (__bridge NSString *)kSecCodeInfoEntitlementsDict;
        assert(ordinarySigningInfo(info, identifier, team));
        assert(!ordinarySigningInfo(nil, identifier, team));
        assert(!ordinarySigningInfo(info, @"different", team));
        assert(!ordinarySigningInfo(info, identifier, @"different"));
        info[platform] = @1;
        assert(!ordinarySigningInfo(info, identifier, team));
        info[platform] = @0;
        info[rights] = @"invalid";
        assert(!ordinarySigningInfo(info, identifier, team));
        info[rights] = @{@"com.apple.security.app-sandbox": @YES};
        assert(ordinarySigningInfo(info, identifier, team));
        for (NSString *key in @[@"com.apple.developer.endpoint-security.client",
                                @"com.apple.developer.driverkit",
                                @"com.apple.developer.networking.networkextension",
                                @"com.apple.developer.system-extension.install"]) {
            info[rights] = @{ key: @YES };
            assert(!ordinarySigningInfo(info, identifier, team));
        }
    }
    return 0;
}
