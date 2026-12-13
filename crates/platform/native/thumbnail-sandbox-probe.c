#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <spawn.h>
#include <stdio.h>
#include <sys/socket.h>
#include <sys/wait.h>
#include <unistd.h>

extern char **environ;

int main(int argc, char **argv) {
    if (argc != 3) return 1;
    char input;
    int input_allowed = pread(STDIN_FILENO, &input, 1, 0) == 1 && input == 'T';
    int fd = open(argv[1], O_RDONLY);
    int read_denied = fd < 0 && (errno == EPERM || errno == EACCES);
    if (fd >= 0) close(fd);
    fd = open(argv[2], O_CREAT | O_WRONLY | O_EXCL, 0600);
    int write_denied = fd < 0 && (errno == EPERM || errno == EACCES);
    if (fd >= 0) close(fd);

    int sock = socket(AF_INET, SOCK_STREAM, 0);
    struct sockaddr_in addr = {0};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(49161);
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    int network_denied = sock < 0 && (errno == EPERM || errno == EACCES);
    if (sock >= 0) {
        network_denied = connect(sock, (struct sockaddr *)&addr, sizeof(addr)) < 0 &&
                         (errno == EPERM || errno == EACCES);
        close(sock);
    }

    pid_t pid;
    char *const child_args[] = {"/bin/cat", argv[1], NULL};
    int status = 0;
    int spawn = posix_spawn(&pid, child_args[0], NULL, NULL, child_args, environ);
    int child_denied = spawn == EPERM || spawn == EACCES;
    if (spawn == 0 && waitpid(pid, &status, 0) == pid)
        child_denied = WIFEXITED(status) && WEXITSTATUS(status) != 0;

    printf("{\"inheritedInput\":%d,\"outsideReadDenied\":%d,\"outsideWriteDenied\":%d,"
           "\"networkDenied\":%d,\"subprocessReadDenied\":%d}\n",
           input_allowed, read_denied, write_denied, network_denied, child_denied);
    return !(input_allowed && read_denied && write_denied && network_denied && child_denied);
}
