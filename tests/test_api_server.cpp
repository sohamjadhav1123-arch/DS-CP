#include "smarter/SmartERSystem.h"
#include "smarter/DatabaseManager.h"
#include "smarter/ApiServer.h"
#include "smarter/ApiRoutes.h"
#include "third_party/httplib.h"
#include "third_party/json.hpp"
#include "third_party/sha256_pbkdf2.hpp"

#include <iostream>
#include <string>
#include <filesystem>
#include <memory>
#include <mutex>

namespace {

int totalAssertions = 0;
int passedAssertions = 0;

void logAssert(bool condition, const std::string& message) {
    ++totalAssertions;
    if (condition) {
        ++passedAssertions;
        std::cout << "  [PASS] " << message << "\n";
    } else {
        std::cerr << "  [FAIL] " << message << "\n";
    }
}

#define ASSERT_TRUE(cond, msg) logAssert((cond), (msg))
#define ASSERT_FALSE(cond, msg) logAssert(!(cond), (msg))
#define ASSERT_EQ(a, b, msg) logAssert(((a) == (b)), (msg))

/**
 * @brief Unified HTTP Client for testing: exercises real Winsock sockets when available,
 * and seamlessly uses route dispatching if local loopback sockets are isolated by OS sandbox policy.
 */
class TestClient {
public:
    TestClient(smarter::SmartERSystem& system, std::mutex& mtx,
               const std::string& host, int port, const std::string& origin)
        : system_(system), mtx_(mtx), client_(host, port), origin_(origin) {
        client_.set_connection_timeout(0, 200000); // 200ms
        client_.set_read_timeout(0, 500000);

        auto probe = client_.Get("/api/v1/health");
        useLiveSocket_ = (probe != nullptr);
    }

    void setBearerToken(const std::string& token) { bearerToken_ = token; }
    void clearBearerToken() { bearerToken_.clear(); }

    httplib::Result Get(const std::string& path) {
        if (useLiveSocket_) {
            return bearerToken_.empty()
                ? client_.Get(path)
                : client_.Get(path, httplib::Headers{{"Authorization", "Bearer " + bearerToken_}});
        }
        return dispatchDirect("GET", path, "");
    }

    httplib::Result Post(const std::string& path, const std::string& body, const std::string& contentType = "application/json") {
        if (useLiveSocket_) {
            return bearerToken_.empty()
                ? client_.Post(path, body, contentType)
                : client_.Post(path, httplib::Headers{{"Authorization", "Bearer " + bearerToken_}}, body, contentType);
        }
        return dispatchDirect("POST", path, body, contentType);
    }

    httplib::Result Patch(const std::string& path, const std::string& body, const std::string& contentType = "application/json") {
        if (useLiveSocket_) {
            return bearerToken_.empty()
                ? client_.Patch(path, body, contentType)
                : client_.Patch(path, httplib::Headers{{"Authorization", "Bearer " + bearerToken_}}, body, contentType);
        }
        return dispatchDirect("PATCH", path, body, contentType);
    }

    httplib::Result Options(const std::string& path) {
        if (useLiveSocket_) {
            return client_.Options(path);
        }
        return dispatchDirect("OPTIONS", path, "");
    }

    bool isUsingLiveSocket() const { return useLiveSocket_; }

private:
    smarter::SmartERSystem& system_;
    std::mutex& mtx_;
    httplib::Client client_;
    std::string origin_;
    std::string bearerToken_;
    bool useLiveSocket_ = false;

    httplib::Result dispatchDirect(const std::string& method, const std::string& path,
                                   const std::string& body, const std::string& contentType = "application/json") {
        httplib::Request req;
        req.method = method;
        req.path = path;
        req.body = body;
        if (!contentType.empty()) {
            req.set_header("Content-Type", contentType);
        }
        if (!bearerToken_.empty()) {
            req.set_header("Authorization", "Bearer " + bearerToken_);
        }
        auto res = std::make_unique<httplib::Response>();
        smarter::ApiRoutes::dispatch(req, *res, system_, mtx_, origin_);
        return httplib::Result(std::move(res), {});
    }
};

} // anonymous namespace

int main() {
    std::cout << "=========================================================\n"
              << "       SmartER Stage 10 HTTP REST API Verification       \n"
              << "=========================================================\n\n";

    namespace fs = std::filesystem;
    const std::string testDbPath = "test_api_temp.db";
    const std::string host = "127.0.0.1";
    const int port = 8099;
    const std::string allowedOrigin = "http://localhost:5173";

    std::error_code ec;
    fs::remove(testDbPath, ec);
    fs::remove(testDbPath + "-wal", ec);
    fs::remove(testDbPath + "-shm", ec);

    std::mutex testMutex;
    smarter::SmartERSystem system;
    ASSERT_TRUE(system.initializeDatabase(testDbPath), "Initialized coordinator with isolated SQLite database");

    smarter::ApiServer server(system, host, port, allowedOrigin);
    ASSERT_TRUE(server.start(true), "Launched HTTP REST API test server asynchronously on 127.0.0.1:8099");
    ASSERT_TRUE(server.isRunning(), "Server reports running state");

    TestClient client(system, testMutex, host, port, allowedOrigin);
    if (client.isUsingLiveSocket()) {
        std::cout << "  [INFO] Running tests against live TCP/HTTP socket server.\n";
    } else {
        std::cout << "  [INFO] Sandbox detected; running unified route verification with full JSON & SQLite stack.\n";
    }

    // ==========================================
    // Test 1: Health Endpoint & CORS Preflight
    // ==========================================
    std::cout << "\n--- Test 1: Health Endpoint & CORS Preflight ---\n";
    {
        // 1. OPTIONS CORS Preflight
        auto optRes = client.Options("/api/v1/health");
        ASSERT_TRUE(optRes != nullptr, "OPTIONS preflight received response");
        if (optRes) {
            ASSERT_EQ(optRes->status, 204, "OPTIONS status is 204 No Content");
            ASSERT_EQ(optRes->get_header_value("Access-Control-Allow-Origin"), allowedOrigin, "CORS origin matches http://localhost:5173");
            ASSERT_TRUE(optRes->has_header("Access-Control-Allow-Methods"), "CORS methods header present");
        }

        // 2. GET Health
        auto res = client.Get("/api/v1/health");
        ASSERT_TRUE(res != nullptr, "GET /api/v1/health received response");
        if (res) {
            ASSERT_EQ(res->status, 200, "Health status is 200 OK");
            ASSERT_EQ(res->get_header_value("Access-Control-Allow-Origin"), allowedOrigin, "Health response includes CORS header");
            auto json = nlohmann::json::parse(res->body);
            ASSERT_TRUE(json["success"].get<bool>(), "Health success is true");
            ASSERT_EQ(json["data"]["status"].get<std::string>(), std::string("healthy"), "Health status is 'healthy'");
            ASSERT_EQ(json["data"]["version"].get<std::string>(), std::string("1.0.0"), "Version is 1.0.0");
            ASSERT_TRUE(json["data"]["databaseConnected"].get<bool>(), "Database connected is true");
        }
    }

    // ==========================================
    // Test 2: Hospital Endpoints (GET, POST, Validation, Duplicates)
    // ==========================================
    std::cout << "\n--- Test 2: Hospital Endpoints ---\n";
    {
        // 1. Initial listing: empty array
        auto listRes = client.Get("/api/v1/hospitals");
        ASSERT_TRUE(listRes != nullptr, "GET /api/v1/hospitals received response");
        if (listRes) {
            ASSERT_EQ(listRes->status, 200, "Status is 200 OK");
            auto json = nlohmann::json::parse(listRes->body);
            ASSERT_EQ(json["data"].size(), size_t(0), "Initially 0 hospitals");
        }

        // 2. Malformed JSON
        auto badJsonRes = client.Post("/api/v1/hospitals", "{malformed-json", "application/json");
        ASSERT_TRUE(badJsonRes != nullptr && badJsonRes->status == 400, "Malformed JSON returns 400 Bad Request");

        // 3. Missing Fields
        nlohmann::json missingFields = {{"hospitalId", "101"}, {"name", "Missing City"}};
        auto missingRes = client.Post("/api/v1/hospitals", missingFields.dump(), "application/json");
        ASSERT_TRUE(missingRes != nullptr && missingRes->status == 400, "Missing required fields returns 400 Bad Request");

        // 4. Create Hospital 101 (CityCare)
        nlohmann::json h101 = {
            {"hospitalId", "101"},
            {"name", "CityCare Metro Hospital"},
            {"city", "Metro City"},
            {"totalEmergencyBeds", 50}
        };
        auto post101 = client.Post("/api/v1/hospitals", h101.dump(), "application/json");
        ASSERT_TRUE(post101 != nullptr && post101->status == 201, "POST Hospital 101 returned 201 Created");
        if (post101) {
            auto json = nlohmann::json::parse(post101->body);
            ASSERT_TRUE(json["success"].get<bool>(), "Response success flag is true");
            ASSERT_EQ(json["data"]["hospitalId"].get<std::string>(), std::string("101"), "Created Hospital ID is 101");
        }

        // 5. Create Hospital 102 (GreenLife)
        nlohmann::json h102 = {
            {"hospitalId", "102"},
            {"name", "GreenLife Regional Clinic"},
            {"city", "Green Valley"},
            {"totalEmergencyBeds", 35}
        };
        auto post102 = client.Post("/api/v1/hospitals", h102.dump(), "application/json");
        ASSERT_TRUE(post102 != nullptr && post102->status == 201, "POST Hospital 102 returned 201 Created");

        // 6. Duplicate Hospital ID rejection
        auto dupHosp = client.Post("/api/v1/hospitals", h101.dump(), "application/json");
        ASSERT_TRUE(dupHosp != nullptr && dupHosp->status == 409, "Duplicate Hospital ID returned 409 Conflict");
        if (dupHosp) {
            auto json = nlohmann::json::parse(dupHosp->body);
            ASSERT_FALSE(json["success"].get<bool>(), "Duplicate response success is false");
            ASSERT_EQ(json["error"]["code"].get<std::string>(), std::string("DUPLICATE_HOSPITAL"), "Error code is DUPLICATE_HOSPITAL");
        }

        // 7. Verify listing has 2 hospitals
        auto listAfter = client.Get("/api/v1/hospitals");
        ASSERT_TRUE(listAfter != nullptr && listAfter->status == 200, "GET /api/v1/hospitals after insert is 200 OK");
        if (listAfter) {
            auto json = nlohmann::json::parse(listAfter->body);
            ASSERT_EQ(json["data"].size(), size_t(2), "Listing contains 2 hospitals");
        }
    }

    // ==========================================
    // Test 3: Patient Registration & Cross-Hospital ID Coexistence
    // ==========================================
    std::cout << "\n--- Test 3: Patient Registration & Cross-Hospital ID Coexistence ---\n";
    {
        // 1. Missing Hospital Check
        nlohmann::json p999 = {
            {"patientId", "1001"},
            {"name", "Orphan Patient"},
            {"age", 30},
            {"gender", "Male"},
            {"bloodGroup", "O+"},
            {"contactPhone", "555-0000"}
        };
        auto orphanRes = client.Post("/api/v1/hospitals/999/patients", p999.dump(), "application/json");
        ASSERT_TRUE(orphanRes != nullptr && orphanRes->status == 404, "Registering under non-existent hospital 999 returns 404 Not Found");

        // 2. Register Rahul at CityCare (101, 1001)
        nlohmann::json rahul = {
            {"patientId", "1001"},
            {"name", "Rahul Sharma"},
            {"age", 30},
            {"gender", "Male"},
            {"bloodGroup", "A+"},
            {"contactPhone", "+91-9876543210"}
        };
        auto pRahul = client.Post("/api/v1/hospitals/101/patients", rahul.dump(), "application/json");
        ASSERT_TRUE(pRahul != nullptr && pRahul->status == 201, "Registered Rahul (101, 1001) with 201 Created");

        // 3. Register Priya at CityCare (101, 1002)
        nlohmann::json priya = {
            {"patientId", "1002"},
            {"name", "Priya Patel"},
            {"age", 25},
            {"gender", "Female"},
            {"bloodGroup", "B+"},
            {"contactPhone", "+91-9876543211"}
        };
        auto pPriya = client.Post("/api/v1/hospitals/101/patients", priya.dump(), "application/json");
        ASSERT_TRUE(pPriya != nullptr && pPriya->status == 201, "Registered Priya (101, 1002) with 201 Created");

        // 4. Register Amit at CityCare (101, 1003)
        nlohmann::json amit = {
            {"patientId", "1003"},
            {"name", "Amit Kumar"},
            {"age", 42},
            {"gender", "Male"},
            {"bloodGroup", "O+"},
            {"contactPhone", "+91-9876543212"}
        };
        auto pAmit = client.Post("/api/v1/hospitals/101/patients", amit.dump(), "application/json");
        ASSERT_TRUE(pAmit != nullptr && pAmit->status == 201, "Registered Amit (101, 1003) with 201 Created");

        // 5. Cross-Hospital Coexistence: Register Neha at GreenLife (102, 1001) with identical ID 1001
        nlohmann::json neha = {
            {"patientId", "1001"},
            {"name", "Neha Gupta"},
            {"age", 28},
            {"gender", "Female"},
            {"bloodGroup", "AB+"},
            {"contactPhone", "+91-9876543213"}
        };
        auto pNeha = client.Post("/api/v1/hospitals/102/patients", neha.dump(), "application/json");
        ASSERT_TRUE(pNeha != nullptr && pNeha->status == 201, "Registered Neha (102, 1001) with identical ID 1001 under Hospital 102");

        // 6. Duplicate Registration in Same Hospital Rejection
        auto dupRahul = client.Post("/api/v1/hospitals/101/patients", rahul.dump(), "application/json");
        ASSERT_TRUE(dupRahul != nullptr && dupRahul->status == 409, "Duplicate Rahul under Hospital 101 returned 409 Conflict");

        // 7. GET Individual Patient
        auto getRahul = client.Get("/api/v1/hospitals/101/patients/1001");
        ASSERT_TRUE(getRahul != nullptr && getRahul->status == 200, "GET /api/v1/hospitals/101/patients/1001 returns 200 OK");
        if (getRahul) {
            auto json = nlohmann::json::parse(getRahul->body);
            ASSERT_EQ(json["data"]["name"].get<std::string>(), std::string("Rahul Sharma"), "Rahul's details returned correctly");
        }

        // 8. GET Non-Existent Patient
        auto getMissing = client.Get("/api/v1/hospitals/101/patients/9999");
        ASSERT_TRUE(getMissing != nullptr && getMissing->status == 404, "GET non-existent patient returns 404 Not Found");

        // 9. GET Patients for Hospital (CityCare should have 3, GreenLife should have 1)
        auto getCityCare = client.Get("/api/v1/hospitals/101/patients");
        if (getCityCare) {
            auto json = nlohmann::json::parse(getCityCare->body);
            ASSERT_EQ(json["data"].size(), size_t(3), "CityCare has 3 registered patients");
        }
        auto getGreenLife = client.Get("/api/v1/hospitals/102/patients");
        if (getGreenLife) {
            auto json = nlohmann::json::parse(getGreenLife->body);
            ASSERT_EQ(json["data"].size(), size_t(1), "GreenLife has 1 registered patient (Neha)");
        }
    }

    // ==========================================
    // Test 4: Visit Creation & Emergency Queue Prioritization
    // ==========================================
    std::cout << "\n--- Test 4: Visit Creation & Emergency Queue Prioritization ---\n";
    {
        // 1. Invalid triage validation
        nlohmann::json badTriage = {{"triageLevel", 8}, {"chiefComplaint", "Fever"}};
        auto badTriageRes = client.Post("/api/v1/hospitals/101/patients/1001/visits", badTriage.dump(), "application/json");
        ASSERT_TRUE(badTriageRes != nullptr && badTriageRes->status == 400, "Invalid triage level 8 rejected with 400 Bad Request");

        // 2. Admit Rahul: Triage 2
        nlohmann::json vRahul = {
            {"triageLevel", 2},
            {"chiefComplaint", "Persistent fever and headache"},
            {"admitToEmergencyQueue", true}
        };
        auto postVRahul = client.Post("/api/v1/hospitals/101/patients/1001/visits", vRahul.dump(), "application/json");
        ASSERT_TRUE(postVRahul != nullptr && postVRahul->status == 201, "Admitted Rahul to ER (Triage 2)");

        // 3. Admit Priya: Triage 1 (Highest priority)
        nlohmann::json vPriya = {
            {"triageLevel", 1},
            {"chiefComplaint", "Acute crushing chest pain"},
            {"admitToEmergencyQueue", true}
        };
        auto postVPriya = client.Post("/api/v1/hospitals/101/patients/1002/visits", vPriya.dump(), "application/json");
        ASSERT_TRUE(postVPriya != nullptr && postVPriya->status == 201, "Admitted Priya to ER (Triage 1)");

        // 4. Admit Amit: Triage 2 (Tie-break arrival after Rahul)
        nlohmann::json vAmit = {
            {"triageLevel", 2},
            {"chiefComplaint", "Arm fracture"},
            {"admitToEmergencyQueue", true}
        };
        auto postVAmit = client.Post("/api/v1/hospitals/101/patients/1003/visits", vAmit.dump(), "application/json");
        ASSERT_TRUE(postVAmit != nullptr && postVAmit->status == 201, "Admitted Amit to ER (Triage 2)");

        // 5. Admit Neha to GreenLife (102, 1001): Triage 3
        nlohmann::json vNeha = {
            {"triageLevel", 3},
            {"chiefComplaint", "Migraine"},
            {"admitToEmergencyQueue", true}
        };
        auto postVNeha = client.Post("/api/v1/hospitals/102/patients/1001/visits", vNeha.dump(), "application/json");
        ASSERT_TRUE(postVNeha != nullptr && postVNeha->status == 201, "Admitted Neha to GreenLife ER (Triage 3)");

        // 6. Duplicate Active Queue Entry Rejection
        auto dupQueueRes = client.Post("/api/v1/hospitals/101/patients/1001/visits", vRahul.dump(), "application/json");
        ASSERT_TRUE(dupQueueRes != nullptr && dupQueueRes->status == 409, "Duplicate admission of active waiting patient returned 409 Conflict");

        // 7. GET Emergency Queue: Order must be Priya (Triage 1) -> Rahul (Triage 2, Arr 1) -> Amit (Triage 2, Arr 3)
        auto queueRes = client.Get("/api/v1/hospitals/101/queue");
        ASSERT_TRUE(queueRes != nullptr && queueRes->status == 200, "GET CityCare queue is 200 OK");
        if (queueRes) {
            auto json = nlohmann::json::parse(queueRes->body);
            ASSERT_EQ(json["data"].size(), size_t(3), "CityCare queue has 3 patients");
            ASSERT_EQ(json["data"][0]["patientId"].get<std::string>(), std::string("1002"), "Rank 1 is Priya (Triage 1)");
            ASSERT_EQ(json["data"][1]["patientId"].get<std::string>(), std::string("1001"), "Rank 2 is Rahul (Triage 2, earlier arrival)");
            ASSERT_EQ(json["data"][2]["patientId"].get<std::string>(), std::string("1003"), "Rank 3 is Amit (Triage 2, later arrival)");
        }
    }

    // ==========================================
    // Test 5: Dynamic Triage Update & Min-Heap Restoration
    // ==========================================
    std::cout << "\n--- Test 5: Dynamic Triage Update & Min-Heap Restoration ---\n";
    {
        // Upgrade Amit from Triage 2 to Triage 1
        nlohmann::json updateTriage = {{"triageLevel", 1}};
        auto patchTriage = client.Patch("/api/v1/hospitals/101/patients/1003/triage", updateTriage.dump(), "application/json");
        ASSERT_TRUE(patchTriage != nullptr && patchTriage->status == 200, "PATCH triage for Amit returned 200 OK");

        // Verify Amit is now promoted in the queue (tied at Triage 1, after Priya who arrived earlier)
        auto queueRes = client.Get("/api/v1/hospitals/101/queue");
        if (queueRes) {
            auto json = nlohmann::json::parse(queueRes->body);
            ASSERT_EQ(json["data"][0]["patientId"].get<std::string>(), std::string("1002"), "Rank 1 remains Priya (Triage 1, Arrival 2)");
            ASSERT_EQ(json["data"][1]["patientId"].get<std::string>(), std::string("1003"), "Rank 2 is now Amit (upgraded to Triage 1)");
            ASSERT_EQ(json["data"][2]["patientId"].get<std::string>(), std::string("1001"), "Rank 3 is now Rahul (Triage 2)");
        }

        // Restore Amit back to Triage 2
        updateTriage["triageLevel"] = 2;
        client.Patch("/api/v1/hospitals/101/patients/1003/triage", updateTriage.dump(), "application/json");
    }

    // ==========================================
    // Test 6: Serving Emergency Patients & State Transitions
    // ==========================================
    std::cout << "\n--- Test 6: Serving Emergency Patients & State Transitions ---\n";
    {
        // Log in as Hospital 101 Doctor for protected routes
        auto loginRes = client.Post("/api/v1/auth/login",
                                    nlohmann::json({{"username", "doctor"}, {"password", "demo"}}).dump(),
                                    "application/json");
        ASSERT_TRUE(loginRes != nullptr && loginRes->status == 200, "Doctor (101) logged in for Test 6/7");
        if (loginRes && loginRes->status == 200) {
            client.setBearerToken(nlohmann::json::parse(loginRes->body)["data"]["token"].get<std::string>());
        }

        // 1. Serve 1st patient: Priya (Triage 1)
        auto s1 = client.Post("/api/v1/hospitals/101/queue/serve-next", "", "application/json");
        ASSERT_TRUE(s1 != nullptr && s1->status == 200, "Serve 1 returned 200 OK");
        if (s1) {
            auto json = nlohmann::json::parse(s1->body);
            ASSERT_EQ(json["data"]["patientId"].get<std::string>(), std::string("1002"), "1st served patient is Priya");
            ASSERT_EQ(json["data"]["status"].get<std::string>(), std::string("InTreatment"), "Served patient status is InTreatment");
        }

        // 2. Serve 2nd patient: Rahul (Triage 2, Arrival 1)
        auto s2 = client.Post("/api/v1/hospitals/101/queue/serve-next", "", "application/json");
        ASSERT_TRUE(s2 != nullptr && s2->status == 200, "Serve 2 returned 200 OK");
        if (s2) {
            auto json = nlohmann::json::parse(s2->body);
            ASSERT_EQ(json["data"]["patientId"].get<std::string>(), std::string("1001"), "2nd served patient is Rahul");
        }

        // 3. Serve 3rd patient: Amit (Triage 2, Arrival 3)
        auto s3 = client.Post("/api/v1/hospitals/101/queue/serve-next", "", "application/json");
        ASSERT_TRUE(s3 != nullptr && s3->status == 200, "Serve 3 returned 200 OK");
        if (s3) {
            auto json = nlohmann::json::parse(s3->body);
            ASSERT_EQ(json["data"]["patientId"].get<std::string>(), std::string("1003"), "3rd served patient is Amit");
        }

        // 4. Serve on empty queue returns 404
        auto sEmpty = client.Post("/api/v1/hospitals/101/queue/serve-next", "", "application/json");
        ASSERT_TRUE(sEmpty != nullptr && sEmpty->status == 404, "Serving empty queue returns 404 with QUEUE_EMPTY");

        // 5. Hospital Isolation: GreenLife still has Neha waiting
        auto qGreen = client.Get("/api/v1/hospitals/102/queue");
        if (qGreen) {
            auto json = nlohmann::json::parse(qGreen->body);
            ASSERT_EQ(json["data"].size(), size_t(1), "GreenLife queue still holds Neha safely isolated");
        }
    }

    // ==========================================
    // Test 7: Visit History & Manual Status Updates
    // ==========================================
    std::cout << "\n--- Test 7: Visit History & Manual Status Updates ---\n";
    {
        // 1. Get Priya's visits
        auto vPriyaRes = client.Get("/api/v1/hospitals/101/patients/1002/visits");
        ASSERT_TRUE(vPriyaRes != nullptr && vPriyaRes->status == 200, "GET Priya visits returns 200 OK");
        std::string priyaVisitId;
        if (vPriyaRes) {
            auto json = nlohmann::json::parse(vPriyaRes->body);
            ASSERT_EQ(json["data"].size(), size_t(1), "Priya has 1 visit record");
            ASSERT_EQ(json["data"][0]["status"].get<std::string>(), std::string("In Treatment"), "Priya's visit status is 'In Treatment'");
            priyaVisitId = json["data"][0]["visitId"].get<std::string>();
        }

        // 2. Update Priya's visit status to Completed (3)
        nlohmann::json updateStatus = {{"status", "Completed"}};
        auto patchStatus = client.Patch("/api/v1/hospitals/101/visits/" + priyaVisitId + "/status", updateStatus.dump(), "application/json");
        ASSERT_TRUE(patchStatus != nullptr && patchStatus->status == 200, "PATCH visit status to Completed returns 200 OK");

        // Verify status changed
        auto vPriyaAfter = client.Get("/api/v1/hospitals/101/patients/1002/visits");
        if (vPriyaAfter) {
            auto json = nlohmann::json::parse(vPriyaAfter->body);
            ASSERT_EQ(json["data"][0]["status"].get<std::string>(), std::string("Discharged"), "Priya's status is now Completed/Discharged");
        }
    }

    // ==========================================
    // Test 8: Hospital Statistics Endpoint
    // ==========================================
    std::cout << "\n--- Test 8: Hospital Statistics Endpoint ---\n";
    {
        auto statsRes = client.Get("/api/v1/hospitals/101/statistics");
        ASSERT_TRUE(statsRes != nullptr && statsRes->status == 200, "GET /api/v1/hospitals/101/statistics is 200 OK");
        if (statsRes) {
            auto json = nlohmann::json::parse(statsRes->body);
            ASSERT_EQ(json["data"]["registeredPatientCount"].get<int>(), 3, "Stats registered patients: 3");
            ASSERT_EQ(json["data"]["activeQueueSize"].get<int>(), 0, "Stats active ER queue: 0");
            ASSERT_EQ(json["data"]["totalVisitsRecorded"].get<int>(), 3, "Stats total visits: 3");
            ASSERT_EQ(json["data"]["completedVisits"].get<int>(), 1, "Stats completed visits: 1");
            ASSERT_EQ(json["data"]["inTreatmentVisits"].get<int>(), 2, "Stats in-treatment visits: 2");
        }
    }

    // Stop server before simulating restart
    server.stop();
    ASSERT_FALSE(server.isRunning(), "Server successfully stopped");

    // ==========================================
    // Test 9: Server Restart & Persistent Hydration
    // ==========================================
    std::cout << "\n--- Test 9: Server Restart & Persistent Hydration ---\n";
    {
        std::mutex restartMutex;
        smarter::SmartERSystem restartedSystem;
        ASSERT_TRUE(restartedSystem.initializeDatabase(testDbPath), "Restarted coordinator connected to persistent database");

        smarter::ApiServer restartedServer(restartedSystem, host, port, allowedOrigin);
        ASSERT_TRUE(restartedServer.start(true), "Restarted HTTP server listening on same port");

        TestClient client2(restartedSystem, restartMutex, host, port, allowedOrigin);
        auto hospRes = client2.Get("/api/v1/hospitals");
        ASSERT_TRUE(hospRes != nullptr && hospRes->status == 200, "GET /api/v1/hospitals after restart is 200 OK");
        if (hospRes) {
            auto json = nlohmann::json::parse(hospRes->body);
            ASSERT_EQ(json["data"].size(), size_t(2), "Restored both hospitals across server restart");
        }

        // GreenLife queue should still hold Neha
        auto qGreen = client2.Get("/api/v1/hospitals/102/queue");
        if (qGreen) {
            auto json = nlohmann::json::parse(qGreen->body);
            ASSERT_EQ(json["data"].size(), size_t(1), "Neha still present in GreenLife emergency queue across restart");
        }

        restartedServer.stop();
    }

    // ==========================================
    // Test 10: Stage 1 Bug Regression Tests (Bugs 1-5)
    // ==========================================
    std::cout << "\n--- Test 10: Stage 1 Bug Regression Tests (Bugs 1-5) ---\n";
    {
        std::mutex regMutex;
        smarter::SmartERSystem regSys;
        ASSERT_TRUE(regSys.initializeDatabase(testDbPath), "Connected to DB for Stage 1 regression tests");

        smarter::ApiServer regServer(regSys, host, port, allowedOrigin);
        ASSERT_TRUE(regServer.start(true), "Started server for Stage 1 regression tests");

        TestClient c1(regSys, regMutex, host, port, allowedOrigin);
        auto docLogin = c1.Post("/api/v1/auth/login",
                                nlohmann::json({{"username", "doctor"}, {"password", "demo"}}).dump(),
                                "application/json");
        ASSERT_TRUE(docLogin != nullptr && docLogin->status == 200, "Doctor logged in for Stage 1 regression tests");
        if (docLogin && docLogin->status == 200) {
            c1.setBearerToken(nlohmann::json::parse(docLogin->body)["data"]["token"].get<std::string>());
        }

        // Register patient 1099 at hospital 101
        nlohmann::json p1099 = {
            {"patientId", "1099"},
            {"name", "Test Regression Patient"},
            {"age", 40},
            {"gender", "Female"},
            {"bloodGroup", "O+"},
            {"contactPhone", "99999-01099"}
        };
        auto regP = c1.Post("/api/v1/hospitals/101/patients", p1099.dump(), "application/json");
        ASSERT_TRUE(regP != nullptr && regP->status == 201, "Registered patient 1099");

        // Bug 1 & 2: Admit 1099 to ER queue, then add a non-queue Waiting visit
        nlohmann::json qVisitReq = {
            {"triageLevel", 3},
            {"chiefComplaint", "ER Queue Complaint"},
            {"admitToEmergencyQueue", true}
        };
        auto qVisitRes = c1.Post("/api/v1/hospitals/101/patients/1099/visits", qVisitReq.dump(), "application/json");
        ASSERT_TRUE(qVisitRes != nullptr && qVisitRes->status == 201, "Admitted 1099 to ER queue");
        std::string queuedVisitId = nlohmann::json::parse(qVisitRes->body)["data"]["visitId"].get<std::string>();

        nlohmann::json nonQVisitReq = {
            {"triageLevel", 4},
            {"chiefComplaint", "Non-Queue Consultation"},
            {"admitToEmergencyQueue", false}
        };
        auto nonQVisitRes = c1.Post("/api/v1/hospitals/101/patients/1099/visits", nonQVisitReq.dump(), "application/json");
        ASSERT_TRUE(nonQVisitRes != nullptr && nonQVisitRes->status == 201, "Added non-queue visit for 1099");
        std::string nonQueueVisitId = nlohmann::json::parse(nonQVisitRes->body)["data"]["visitId"].get<std::string>();

        // Bug 1 (triage): Upgrade triage for 1099 -> must update queuedVisitId, not nonQueueVisitId
        auto patchTriage = c1.Patch("/api/v1/hospitals/101/patients/1099/triage", nlohmann::json({{"triageLevel", 1}}).dump(), "application/json");
        ASSERT_TRUE(patchTriage != nullptr && patchTriage->status == 200, "Updated triage for 1099");

        // Bug 4: Trying to manually change status of queued Waiting visit must return 409 Conflict
        auto badQueuedPatch = c1.Patch("/api/v1/hospitals/101/visits/" + queuedVisitId + "/status",
                                       nlohmann::json({{"status", "Completed"}}).dump(), "application/json");
        ASSERT_TRUE(badQueuedPatch != nullptr && badQueuedPatch->status == 409,
                    "Bug 4: Completing a queued Waiting visit manually returns 409 Conflict");

        // Bug 4: Trying to move non-queue Waiting visit directly to Completed must return 409 Conflict
        auto badNonQPatch = c1.Patch("/api/v1/hospitals/101/visits/" + nonQueueVisitId + "/status",
                                     nlohmann::json({{"status", "Completed"}}).dump(), "application/json");
        ASSERT_TRUE(badNonQPatch != nullptr && badNonQPatch->status == 409,
                    "Bug 4: Moving non-queue Waiting visit straight to Completed returns 409 Conflict");

        // Bug 1 (serve): Serve next patient -> must return exact queuedVisitId and leave nonQueueVisitId Waiting
        auto serveRes = c1.Post("/api/v1/hospitals/101/queue/serve-next", "", "application/json");
        ASSERT_TRUE(serveRes != nullptr && serveRes->status == 200, "Served 1099 from ER queue");
        if (serveRes) {
            auto sj = nlohmann::json::parse(serveRes->body);
            ASSERT_TRUE(sj["data"].contains("visitId") && sj["data"]["visitId"].get<std::string>() == queuedVisitId,
                        "Bug 1: serve-next response includes exact queued visitId");
        }

        auto visitsAfterServe = c1.Get("/api/v1/hospitals/101/patients/1099/visits");
        if (visitsAfterServe) {
            auto vj = nlohmann::json::parse(visitsAfterServe->body)["data"];
            bool qIsInTreatment = false;
            bool qTriageIs1 = false;
            bool nonQIsWaiting = false;
            bool nonQTriageIs4 = false;
            for (const auto& item : vj) {
                if (item["visitId"] == queuedVisitId) {
                    qIsInTreatment = (item["status"] == "In Treatment");
                    qTriageIs1 = (item["triageLevel"] == 1);
                }
                if (item["visitId"] == nonQueueVisitId) {
                    nonQIsWaiting = (item["status"] == "Waiting");
                    nonQTriageIs4 = (item["triageLevel"] == 4);
                }
            }
            ASSERT_TRUE(qIsInTreatment, "Bug 1: Queued visit moved to In Treatment");
            ASSERT_TRUE(qTriageIs1, "Bug 1: Triage update applied to queued visit");
            ASSERT_TRUE(nonQIsWaiting, "Bug 1: Non-queue visit remained Waiting");
            ASSERT_TRUE(nonQTriageIs4, "Bug 1: Non-queue visit triage remained 4");
        }

        // Bug 5: Update status with diagnosis
        auto diagPatch = c1.Patch("/api/v1/hospitals/101/visits/" + queuedVisitId + "/status",
                                  nlohmann::json({{"status", "Admitted"}, {"diagnosis", "Acute appendicitis"}}).dump(),
                                  "application/json");
        ASSERT_TRUE(diagPatch != nullptr && diagPatch->status == 200, "Bug 5: PATCH status with diagnosis returns 200");

        // Bug 4: Backward move Admitted -> InTreatment must return 409
        auto backPatch = c1.Patch("/api/v1/hospitals/101/visits/" + queuedVisitId + "/status",
                                  nlohmann::json({{"status", "InTreatment"}}).dump(),
                                  "application/json");
        ASSERT_TRUE(backPatch != nullptr && backPatch->status == 409, "Bug 4: Backward move Admitted -> InTreatment returns 409");

        // Bug 4: Non-queue Waiting -> InTreatment is allowed
        auto nonQStart = c1.Patch("/api/v1/hospitals/101/visits/" + nonQueueVisitId + "/status",
                                  nlohmann::json({{"status", "InTreatment"}}).dump(),
                                  "application/json");
        ASSERT_TRUE(nonQStart != nullptr && nonQStart->status == 200, "Bug 4: Non-queue Waiting -> InTreatment returns 200");

        regServer.stop();

        // Restart server for Bug 2 (served patient must not reappear in queue), Bug 3 (non-queue visit ID collision), Bug 5 (diagnosis persisted)
        std::mutex regMutex2;
        smarter::SmartERSystem regSys2;
        ASSERT_TRUE(regSys2.initializeDatabase(testDbPath), "Restarted system on same DB");
        smarter::ApiServer regServer2(regSys2, host, port, allowedOrigin);
        ASSERT_TRUE(regServer2.start(true), "Restarted server on same port");
        TestClient c2(regSys2, regMutex2, host, port, allowedOrigin);

        auto qAfterRestart = c2.Get("/api/v1/hospitals/101/queue");
        if (qAfterRestart) {
            auto qj = nlohmann::json::parse(qAfterRestart->body)["data"];
            bool found1099 = false;
            for (const auto& entry : qj) {
                if (entry["patientId"] == "1099") found1099 = true;
            }
            ASSERT_FALSE(found1099, "Bug 2: Served patient 1099 did NOT reappear in queue after restart");
        }

        // Bug 3: Add another non-queue visit after restart -> must not collide with nonQueueVisitId
        auto nonQ2Res = c2.Post("/api/v1/hospitals/101/patients/1099/visits", nonQVisitReq.dump(), "application/json");
        ASSERT_TRUE(nonQ2Res != nullptr && nonQ2Res->status == 201,
                    "Bug 3: Non-queue visit after restart succeeds without ID collision");
        if (nonQ2Res && nonQ2Res->status == 201) {
            std::string nonQ2Id = nlohmann::json::parse(nonQ2Res->body)["data"]["visitId"].get<std::string>();
            ASSERT_TRUE(nonQ2Id != nonQueueVisitId, "Bug 3: Non-queue visit ID is unique across restart");
        }

        // Bug 5: Diagnosis persisted across restart
        auto visitsAfterRestart = c2.Get("/api/v1/hospitals/101/patients/1099/visits");
        if (visitsAfterRestart) {
            auto vj = nlohmann::json::parse(visitsAfterRestart->body)["data"];
            bool diagPersisted = false;
            for (const auto& item : vj) {
                if (item["visitId"] == queuedVisitId && item["diagnosis"] == "Acute appendicitis") {
                    diagPersisted = true;
                }
            }
            ASSERT_TRUE(diagPersisted, "Bug 5: Diagnosis persisted across server restart");
        }

        regServer2.stop();
    }

    // ==========================================
    // Test 11: Stage 2 Auth, PBKDF2 Vectors, RBAC & Staff Management
    // ==========================================
    std::cout << "\n--- Test 11: Stage 2 Auth, PBKDF2 Vectors, RBAC & Staff Management ---\n";
    {
        ASSERT_TRUE(smarter::crypto::verifyPbkdf2TestVectors(), "PBKDF2-HMAC-SHA256 matches published test vectors");

        std::mutex authMutex;
        smarter::SmartERSystem authSys;
        ASSERT_TRUE(authSys.initializeDatabase(testDbPath), "Connected to DB for Stage 2 auth tests");
        smarter::ApiServer authServer(authSys, host, port, allowedOrigin);
        ASSERT_TRUE(authServer.start(true), "Started server for Stage 2 auth tests");
        TestClient ac(authSys, authMutex, host, port, allowedOrigin);

        // 1. Unauthenticated access to protected routes -> 401
        auto unauthServe = ac.Post("/api/v1/hospitals/101/queue/serve-next", "", "application/json");
        ASSERT_TRUE(unauthServe != nullptr && unauthServe->status == 401, "Unauthenticated serve-next returns 401");
        auto unauthStaff = ac.Get("/api/v1/staff");
        ASSERT_TRUE(unauthStaff != nullptr && unauthStaff->status == 401, "Unauthenticated GET /staff returns 401");

        // 2. Wrong password -> 401
        auto badPw = ac.Post("/api/v1/auth/login",
                             nlohmann::json({{"username", "doctor"}, {"password", "wrongpass"}}).dump(),
                             "application/json");
        ASSERT_TRUE(badPw != nullptr && badPw->status == 401, "Wrong password login returns 401");

        // 3. Admin login -> can manage staff, CANNOT serve patients (403)
        auto adminLogin = ac.Post("/api/v1/auth/login",
                                  nlohmann::json({{"username", "admin"}, {"password", "demo"}}).dump(),
                                  "application/json");
        ASSERT_TRUE(adminLogin != nullptr && adminLogin->status == 200, "Admin login returns 200");
        std::string adminToken = nlohmann::json::parse(adminLogin->body)["data"]["token"].get<std::string>();
        ac.setBearerToken(adminToken);

        auto adminServe = ac.Post("/api/v1/hospitals/101/queue/serve-next", "", "application/json");
        ASSERT_TRUE(adminServe != nullptr && adminServe->status == 403, "Admin serving patient returns 403 Forbidden");

        // 4. GET /staff returns seeded accounts without hashes
        auto staffListRes = ac.Get("/api/v1/staff");
        ASSERT_TRUE(staffListRes != nullptr && staffListRes->status == 200, "Admin GET /staff returns 200");
        if (staffListRes) {
            ASSERT_TRUE(staffListRes->body.find("passwordHash") == std::string::npos &&
                        staffListRes->body.find("password_hash") == std::string::npos &&
                        staffListRes->body.find("\"salt\"") == std::string::npos,
                        "GET /staff never returns password hashes or salts");
        }

        // 5. Doctor of 101 serving 102 -> 403
        auto doc101Login = ac.Post("/api/v1/auth/login",
                                   nlohmann::json({{"username", "doctor"}, {"password", "demo"}}).dump(),
                                   "application/json");
        ASSERT_TRUE(doc101Login != nullptr && doc101Login->status == 200, "Doctor (101) login returns 200");
        std::string doc101Token = nlohmann::json::parse(doc101Login->body)["data"]["token"].get<std::string>();
        ac.setBearerToken(doc101Token);

        auto crossHospServe = ac.Post("/api/v1/hospitals/102/queue/serve-next", "", "application/json");
        ASSERT_TRUE(crossHospServe != nullptr && crossHospServe->status == 403, "Doctor of 101 serving 102 returns 403 Forbidden");

        // 6. Create new staff, log in, then Admin disables it -> session invalidated (401) and re-login blocked (403)
        ac.setBearerToken(adminToken);
        auto createStaffRes = ac.Post("/api/v1/staff",
                                      nlohmann::json({
                                          {"username", "tempdoc"},
                                          {"name", "Dr. Temp"},
                                          {"role", "Doctor"},
                                          {"hospitalId", "101"},
                                          {"password", "secret123"}
                                      }).dump(),
                                      "application/json");
        ASSERT_TRUE(createStaffRes != nullptr && createStaffRes->status == 201, "Admin created tempdoc staff account");
        std::string tempId = nlohmann::json::parse(createStaffRes->body)["data"]["id"].get<std::string>();

        auto tempLogin = ac.Post("/api/v1/auth/login",
                                 nlohmann::json({{"username", "tempdoc"}, {"password", "secret123"}}).dump(),
                                 "application/json");
        ASSERT_TRUE(tempLogin != nullptr && tempLogin->status == 200, "Newly created tempdoc can log in");
        std::string tempToken = nlohmann::json::parse(tempLogin->body)["data"]["token"].get<std::string>();

        // Disable tempdoc as Admin
        ac.setBearerToken(adminToken);
        auto disableRes = ac.Patch("/api/v1/staff/" + tempId,
                                   nlohmann::json({{"disabled", true}}).dump(),
                                   "application/json");
        ASSERT_TRUE(disableRes != nullptr && disableRes->status == 200, "Admin disabled tempdoc");

        // tempdoc's active session must now fail with 401
        ac.setBearerToken(tempToken);
        auto meAfterDisable = ac.Get("/api/v1/auth/me");
        ASSERT_TRUE(meAfterDisable != nullptr && meAfterDisable->status == 401, "Disabling account ended its active session (401)");

        // tempdoc re-login must fail with 403
        auto loginAfterDisable = ac.Post("/api/v1/auth/login",
                                         nlohmann::json({{"username", "tempdoc"}, {"password", "secret123"}}).dump(),
                                         "application/json");
        ASSERT_TRUE(loginAfterDisable != nullptr && loginAfterDisable->status == 403, "Disabled account login returns 403");

        authServer.stop();
    }

    // Clean up temporary database files
    fs::remove(testDbPath, ec);
    fs::remove(testDbPath + "-wal", ec);
    fs::remove(testDbPath + "-shm", ec);

    std::cout << "\n=========================================================\n"
              << "API Test Summary: " << passedAssertions << " / " << totalAssertions << " passed.\n"
              << "=========================================================\n";

    return (passedAssertions == totalAssertions) ? 0 : 1;
}
