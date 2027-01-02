#include <libproc.h>
#include <string.h>
#include <sys/stat.h>

// Keep the SDK's vnode layout and the directory portion of a path in this shim.
// Return the number of bytes copied, zero for non-regular files, -1 on failure.
int explorer_regular_file(int pid, int fd, char *name, size_t capacity, int64_t *size) {
    struct vnode_fdinfowithpath file = {0};
    if (proc_pidfdinfo(pid, fd, PROC_PIDFDVNODEPATHINFO, &file, sizeof(file)) != sizeof(file))
        return -1;
    if (!S_ISREG(file.pvip.vip_vi.vi_stat.vst_mode)) return 0;
    const char *path = file.pvip.vip_path;
    if (!memchr(path, 0, sizeof(file.pvip.vip_path))) return -1;
    const char *slash = strrchr(path, '/');
    if (!slash || !slash[1]) return -1;
    size_t length = strlen(slash + 1);
    if (length > capacity) return -1;
    memcpy(name, slash + 1, length);
    *size = file.pvip.vip_vi.vi_stat.vst_size;
    return (int)length;
}
