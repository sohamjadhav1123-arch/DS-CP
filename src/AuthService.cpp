#include "smarter/AuthService.h"
#include "smarter/DatabaseManager.h"
#include "third_party/sha256_pbkdf2.hpp"

#include <algorithm>
#include <cctype>
#include <chrono>
#include <random>

namespace smarter {

void AuthService::initialize(DatabaseManager* dbManager) {
    std::lock_guard<std::mutex> lock(mutex_);
    dbManager_ = dbManager;
    sessions_.clear();
}

std::string AuthService::generateRandomHex(size_t numBytes) {
    std::random_device rd;
    std::vector<uint8_t> bytes(numBytes);
    for (size_t i = 0; i < numBytes; ++i) {
        bytes[i] = static_cast<uint8_t>(rd() & 0xffu);
    }
    return crypto::toHex(bytes.data(), bytes.size());
}

std::string AuthService::normalizeUsername(const std::string& raw) {
    size_t start = 0;
    while (start < raw.size() && std::isspace(static_cast<unsigned char>(raw[start]))) ++start;
    size_t end = raw.size();
    while (end > start && std::isspace(static_cast<unsigned char>(raw[end - 1]))) --end;

    std::string out = raw.substr(start, end - start);
    std::transform(out.begin(), out.end(), out.begin(), [](unsigned char c) {
        return static_cast<char>(std::tolower(c));
    });
    return out;
}

bool AuthService::isValidRole(const std::string& role) {
    return role == "Admin" || role == "Doctor" || role == "Triage Nurse" || role == "Receptionist";
}

void AuthService::seedDemoAccounts() {
    std::lock_guard<std::mutex> lock(mutex_);

    struct DemoSeed {
        std::string staffId;
        std::string username;
        std::string name;
        std::string role;
        std::optional<std::string> hospitalId;
    };

    const std::vector<DemoSeed> seeds = {
        {"usr-admin", "admin", "Dr. Aarav Mehta", "Admin", std::nullopt},
        {"usr-nurse", "nurse", "Ananya Nair", "Triage Nurse", std::string("101")},
        {"usr-nurse2", "nurse2", "Kavya Deshmukh", "Triage Nurse", std::string("102")},
        {"usr-doctor", "doctor", "Dr. Vikram Rao", "Doctor", std::string("101")},
        {"usr-doctor2", "doctor2", "Dr. Neha Kapoor", "Doctor", std::string("102")},
        {"usr-reception", "reception", "Riya Kulkarni", "Receptionist", std::string("101")},
        {"usr-reception2", "reception2", "Pooja Shinde", "Receptionist", std::string("102")}
    };

    for (const auto& s : seeds) {
        if (findByUsername(s.username).has_value()) {
            continue;
        }
        std::string salt = generateRandomHex(16);
        std::string hash = crypto::pbkdf2HmacSha256Hex("demo", salt, PBKDF2_ITERATIONS, 32);

        StaffRecord rec{
            s.staffId,
            s.username,
            s.name,
            s.role,
            s.hospitalId,
            hash,
            salt,
            false
        };

        if (dbManager_ && dbManager_->isOpen()) {
            dbManager_->insertStaffIfMissing(rec);
        } else {
            memoryStaff_.push_back(rec);
        }
    }
}

std::optional<StaffRecord> AuthService::findByUsername(const std::string& username) {
    if (dbManager_ && dbManager_->isOpen()) {
        return dbManager_->findStaffByUsername(username);
    }
    for (const auto& s : memoryStaff_) {
        if (s.username == username) return s;
    }
    return std::nullopt;
}

std::optional<StaffRecord> AuthService::findById(const std::string& staffId) {
    if (dbManager_ && dbManager_->isOpen()) {
        return dbManager_->findStaffById(staffId);
    }
    for (const auto& s : memoryStaff_) {
        if (s.staffId == staffId) return s;
    }
    return std::nullopt;
}

void AuthService::invalidateSessionsForStaff(const std::string& staffId) {
    sessions_.erase(
        std::remove_if(sessions_.begin(), sessions_.end(), [&](const AuthSession& sess) {
            return sess.staffId == staffId;
        }),
        sessions_.end()
    );
}

bool AuthService::login(const std::string& username,
                        const std::string& password,
                        std::string& outToken,
                        AuthUser& outUser,
                        int& outHttpStatus,
                        std::string& outErrorCode,
                        std::string& outErrorMsg) {
    std::lock_guard<std::mutex> lock(mutex_);

    std::string normUser = normalizeUsername(username);
    if (normUser.empty() || password.empty()) {
        outHttpStatus = 400;
        outErrorCode = "MISSING_CREDENTIALS";
        outErrorMsg = "Username and password are required.";
        return false;
    }

    auto staffOpt = findByUsername(normUser);
    if (!staffOpt.has_value()) {
        outHttpStatus = 401;
        outErrorCode = "INVALID_CREDENTIALS";
        outErrorMsg = "Invalid username or password.";
        return false;
    }

    if (staffOpt->disabled) {
        outHttpStatus = 403;
        outErrorCode = "ACCOUNT_DISABLED";
        outErrorMsg = "This staff account has been disabled by an administrator.";
        return false;
    }

    std::string candidateHash = crypto::pbkdf2HmacSha256Hex(password, staffOpt->salt, PBKDF2_ITERATIONS, 32);
    if (!crypto::constantTimeEquals(candidateHash, staffOpt->passwordHash)) {
        outHttpStatus = 401;
        outErrorCode = "INVALID_CREDENTIALS";
        outErrorMsg = "Invalid username or password.";
        return false;
    }

    outToken = generateRandomHex(32);
    auto expiry = std::chrono::steady_clock::now() + std::chrono::hours(SESSION_TTL_HOURS);
    sessions_.push_back({outToken, staffOpt->staffId, expiry});

    outUser = AuthUser{
        staffOpt->staffId,
        staffOpt->username,
        staffOpt->name,
        staffOpt->role,
        staffOpt->hospitalId
    };
    return true;
}

bool AuthService::logout(const std::string& token) {
    std::lock_guard<std::mutex> lock(mutex_);
    auto it = std::remove_if(sessions_.begin(), sessions_.end(), [&](const AuthSession& s) {
        return s.token == token;
    });
    bool removed = (it != sessions_.end());
    sessions_.erase(it, sessions_.end());
    return removed;
}

std::optional<AuthUser> AuthService::authenticate(const std::string& token) {
    if (token.empty()) return std::nullopt;
    std::lock_guard<std::mutex> lock(mutex_);

    auto now = std::chrono::steady_clock::now();
    // Prune expired sessions
    sessions_.erase(
        std::remove_if(sessions_.begin(), sessions_.end(), [&](const AuthSession& s) {
            return s.expiresAt <= now;
        }),
        sessions_.end()
    );

    for (const auto& s : sessions_) {
        if (s.token == token) {
            auto staffOpt = findById(s.staffId);
            if (!staffOpt.has_value() || staffOpt->disabled) {
                return std::nullopt;
            }
            return AuthUser{
                staffOpt->staffId,
                staffOpt->username,
                staffOpt->name,
                staffOpt->role,
                staffOpt->hospitalId
            };
        }
    }
    return std::nullopt;
}

std::vector<StaffPublicInfo> AuthService::listStaff() {
    std::lock_guard<std::mutex> lock(mutex_);
    std::vector<StaffRecord> records = (dbManager_ && dbManager_->isOpen())
        ? dbManager_->loadAllStaff()
        : memoryStaff_;

    std::vector<StaffPublicInfo> out;
    out.reserve(records.size());
    for (const auto& r : records) {
        out.push_back({r.staffId, r.username, r.name, r.role, r.hospitalId, r.disabled});
    }
    return out;
}

bool AuthService::createStaff(const std::string& username,
                              const std::string& name,
                              const std::string& role,
                              const std::optional<std::string>& hospitalId,
                              const std::string& password,
                              StaffPublicInfo& outCreated,
                              int& outHttpStatus,
                              std::string& outErrorCode,
                              std::string& outErrorMsg) {
    std::lock_guard<std::mutex> lock(mutex_);

    std::string normUser = normalizeUsername(username);
    if (normUser.empty() || name.empty()) {
        outHttpStatus = 400;
        outErrorCode = "MISSING_FIELDS";
        outErrorMsg = "Username and full name are required.";
        return false;
    }

    if (!isValidRole(role)) {
        outHttpStatus = 400;
        outErrorCode = "INVALID_ROLE";
        outErrorMsg = "Role must be Admin, Doctor, Triage Nurse, or Receptionist.";
        return false;
    }

    std::optional<std::string> scopedHospital = (role == "Admin")
        ? std::nullopt
        : (hospitalId.has_value() && !hospitalId->empty() ? hospitalId : std::optional<std::string>("101"));

    if (findByUsername(normUser).has_value()) {
        outHttpStatus = 409;
        outErrorCode = "DUPLICATE_USERNAME";
        outErrorMsg = "Username '" + normUser + "' already exists.";
        return false;
    }

    std::string effectivePassword = password.empty() ? "demo" : password;
    std::string salt = generateRandomHex(16);
    std::string hash = crypto::pbkdf2HmacSha256Hex(effectivePassword, salt, PBKDF2_ITERATIONS, 32);
    std::string staffId = "usr-" + generateRandomHex(6);

    StaffRecord rec{
        staffId,
        normUser,
        name,
        role,
        scopedHospital,
        hash,
        salt,
        false
    };

    if (dbManager_ && dbManager_->isOpen()) {
        if (!dbManager_->createStaff(rec)) {
            outHttpStatus = 500;
            outErrorCode = "STAFF_CREATE_FAILED";
            outErrorMsg = "Failed to persist staff account.";
            return false;
        }
    } else {
        memoryStaff_.push_back(rec);
    }

    outCreated = {rec.staffId, rec.username, rec.name, rec.role, rec.hospitalId, rec.disabled};
    return true;
}

bool AuthService::setStaffDisabled(const std::string& staffId,
                                   bool disabled,
                                   StaffPublicInfo& outUpdated,
                                   int& outHttpStatus,
                                   std::string& outErrorCode,
                                   std::string& outErrorMsg) {
    std::lock_guard<std::mutex> lock(mutex_);

    auto staffOpt = findById(staffId);
    if (!staffOpt.has_value()) {
        outHttpStatus = 404;
        outErrorCode = "STAFF_NOT_FOUND";
        outErrorMsg = "Staff account '" + staffId + "' was not found.";
        return false;
    }

    if (dbManager_ && dbManager_->isOpen()) {
        if (!dbManager_->setStaffDisabled(staffId, disabled)) {
            outHttpStatus = 500;
            outErrorCode = "STAFF_UPDATE_FAILED";
            outErrorMsg = "Failed to update staff account status.";
            return false;
        }
    } else {
        for (auto& s : memoryStaff_) {
            if (s.staffId == staffId) {
                s.disabled = disabled;
                break;
            }
        }
    }

    if (disabled) {
        invalidateSessionsForStaff(staffId);
    }

    outUpdated = {
        staffOpt->staffId,
        staffOpt->username,
        staffOpt->name,
        staffOpt->role,
        staffOpt->hospitalId,
        disabled
    };
    return true;
}

} // namespace smarter
