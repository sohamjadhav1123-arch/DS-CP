#pragma once

#include <chrono>
#include <mutex>
#include <optional>
#include <string>
#include <vector>

namespace smarter {

class DatabaseManager;

struct StaffRecord {
    std::string staffId;
    std::string username;
    std::string name;
    std::string role;
    std::optional<std::string> hospitalId;
    std::string passwordHash;
    std::string salt;
    bool disabled = false;
};

struct StaffPublicInfo {
    std::string id;
    std::string username;
    std::string name;
    std::string role;
    std::optional<std::string> hospitalId;
    bool disabled = false;
};

struct AuthUser {
    std::string id;
    std::string username;
    std::string name;
    std::string role;
    std::optional<std::string> hospitalId;
};

class AuthService {
public:
    static constexpr uint32_t PBKDF2_ITERATIONS = 10000;
    static constexpr int SESSION_TTL_HOURS = 8;

    AuthService() = default;

    void initialize(DatabaseManager* dbManager);
    void seedDemoAccounts();

    bool login(const std::string& username,
               const std::string& password,
               std::string& outToken,
               AuthUser& outUser,
               int& outHttpStatus,
               std::string& outErrorCode,
               std::string& outErrorMsg);

    bool logout(const std::string& token);

    std::optional<AuthUser> authenticate(const std::string& token);

    std::vector<StaffPublicInfo> listStaff();

    bool createStaff(const std::string& username,
                     const std::string& name,
                     const std::string& role,
                     const std::optional<std::string>& hospitalId,
                     const std::string& password,
                     StaffPublicInfo& outCreated,
                     int& outHttpStatus,
                     std::string& outErrorCode,
                     std::string& outErrorMsg);

    bool setStaffDisabled(const std::string& staffId,
                          bool disabled,
                          StaffPublicInfo& outUpdated,
                          int& outHttpStatus,
                          std::string& outErrorCode,
                          std::string& outErrorMsg);

private:
    struct AuthSession {
        std::string token;
        std::string staffId;
        std::chrono::steady_clock::time_point expiresAt;
    };

    static std::string generateRandomHex(size_t numBytes);
    static std::string normalizeUsername(const std::string& raw);
    static bool isValidRole(const std::string& role);

    std::optional<StaffRecord> findByUsername(const std::string& username);
    std::optional<StaffRecord> findById(const std::string& staffId);
    void invalidateSessionsForStaff(const std::string& staffId);

    DatabaseManager* dbManager_ = nullptr;
    std::vector<StaffRecord> memoryStaff_;
    std::vector<AuthSession> sessions_;
    std::mutex mutex_;
};

} // namespace smarter
