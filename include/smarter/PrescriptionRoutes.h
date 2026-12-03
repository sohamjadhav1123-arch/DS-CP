#pragma once

#include "smarter/SmartERSystem.h"
#include "third_party/httplib.h"

#include <mutex>
#include <string>

namespace smarter {

class PrescriptionRoutes {
public:
    static bool handleRequest(const httplib::Request& req,
                              httplib::Response& res,
                              SmartERSystem& system,
                              std::mutex& systemMutex,
                              const std::string& allowedOrigin);
};

} // namespace smarter
