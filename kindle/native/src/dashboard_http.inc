// curl reads its configuration from a private socket. Nothing sensitive goes
// through the shell, process arguments, a temporary file or curl's defaults.
std::string dashboardOrigin;

std::string httpsOrigin(const std::string& url) {
  if (url.compare(0, 8, "https://") != 0) return {};
  const size_t slash = url.find('/', 8);
  if (slash == std::string::npos || slash == 8) return {};
  const std::string host = url.substr(8, slash - 8);
  if (host.find_first_not_of("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-:") != std::string::npos)
    return {};
  if (url.find_first_of("\r\n\t #\\\"") != std::string::npos) return {};
  return url.substr(0, slash);
}

bool validDeviceToken(const char* token) {
  return token && *token && strspn(token, "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._~+/=-") == strlen(token);
}

struct DashboardRequest {
  FILE* stream = nullptr;
  pid_t pid = -1;

  DashboardRequest() = default;
  DashboardRequest(const DashboardRequest&) = delete;
  DashboardRequest& operator=(const DashboardRequest&) = delete;
  ~DashboardRequest() { finish(); }

  bool finish() {
    if (stream) { fclose(stream); stream = nullptr; }
    if (pid < 0) return false;
    int status;
    pid_t result;
    do { result = waitpid(pid, &status, 0); } while (result < 0 && errno == EINTR);
    pid = -1;
    return result > 0 && WIFEXITED(status) && WEXITSTATUS(status) == 0;
  }

  bool start(const std::string& url, const char* readToken, const char* deviceToken,
             int seconds, long limit, const char* body = nullptr) {
    if (dashboardOrigin.empty() || httpsOrigin(url) != dashboardOrigin ||
        (!readToken && !deviceToken) || (readToken && !validDeviceToken(readToken)) ||
        (deviceToken && !validDeviceToken(deviceToken))) return false;
    std::string config = "url = \"" + url + "\"\n";
    config += "connect-timeout = " + std::to_string(seconds >= 55 ? 20 : 5) + "\n";
    config += "max-time = " + std::to_string(seconds) + "\n";
    config += "max-filesize = " + std::to_string(limit) + "\n";
    if (readToken) config += std::string("header = \"X-Dashboard-Read-Token: ") + readToken + "\"\n";
    if (deviceToken) config += std::string("header = \"X-Dashboard-Toggle-Token: ") + deviceToken + "\"\n";
    if (body) {
      config += "header = \"Content-Type: application/json\"\ndata-raw = \"";
      for (const char* p = body; *p; ++p) {
        if (*p == '\r' || *p == '\n') return false;
        if (*p == '"' || *p == '\\') config += '\\';
        config += *p;
      }
      config += "\"\n";
    }

    int pair[2];
    if (socketpair(AF_UNIX, SOCK_STREAM, 0, pair) != 0) return false;
    posix_spawn_file_actions_t actions;
    bool initialized = posix_spawn_file_actions_init(&actions) == 0;
    // A redirect is a failed transfer, including redirects to another HTTPS host.
    const char* args[] = {"curl", "-q", "-fsSN", "--globoff", "--proto", "=https",
                          "--location", "--max-redirs", "0", "--config", "-", nullptr};
    bool launched = initialized && pair[0] > STDERR_FILENO && pair[1] > STDERR_FILENO &&
      fcntl(pair[0], F_SETFD, FD_CLOEXEC) == 0 && fcntl(pair[1], F_SETFD, FD_CLOEXEC) == 0 &&
      posix_spawn_file_actions_adddup2(&actions, pair[1], STDIN_FILENO) == 0 &&
      posix_spawn_file_actions_adddup2(&actions, pair[1], STDOUT_FILENO) == 0 &&
      posix_spawn_file_actions_addopen(&actions, STDERR_FILENO, "/dev/null", O_WRONLY, 0) == 0 &&
      posix_spawnp(&pid, "curl", &actions, nullptr, const_cast<char**>(args), environ) == 0;
    if (initialized) posix_spawn_file_actions_destroy(&actions);
    close(pair[1]);
    if (!launched) { pid = -1; close(pair[0]); return false; }
    size_t sent = 0;
    while (sent < config.size()) {
      ssize_t n = write(pair[0], config.data() + sent, config.size() - sent);
      if (n < 0 && errno == EINTR) continue;
      if (n <= 0) break;
      sent += n;
    }
    shutdown(pair[0], SHUT_WR);
    stream = fdopen(pair[0], "r");
    if (!stream) close(pair[0]);
    return stream && sent == config.size();
  }

  bool read(std::string& payload, size_t limit) {
    char buffer[4096];
    size_t count;
    while ((count = fread(buffer, 1, sizeof(buffer), stream))) {
      if (payload.size() + count > limit) return false;
      payload.append(buffer, count);
    }
    return !ferror(stream) && finish();
  }
};
