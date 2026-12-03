#include "smarter/SmartERSystem.h"
#include "smarter/DatabaseManager.h"
#include "smarter/ApiServer.h"
#include "smarter/ApiRoutes.h"
#include "third_party/httplib.h"
#include "third_party/json.hpp"

#include <filesystem>
#include <iostream>
#include <memory>
#include <mutex>
#include <string>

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

class RxTestClient {
public:
    RxTestClient(smarter::SmartERSystem& system, std::mutex& mtx,
                 const std::string& host, int port, const std::string& origin)
        : system_(system), mtx_(mtx), client_(host, port), origin_(origin) {
        client_.set_connection_timeout(0, 200000);
        client_.set_read_timeout(0, 500000);
        auto probe = client_.Get("/api/v1/health");
        useLiveSocket_ = (probe != nullptr);
    }

    httplib::Result request(const std::string& method,
                            const std::string& path,
                            const std::string& body = "",
                            const std::string& token = "") {
        if (useLiveSocket_) {
            httplib::Headers hdrs;
            if (!token.empty()) hdrs.emplace("Authorization", "Bearer " + token);
            if (method == "GET") return client_.Get(path, hdrs);
            if (method == "POST") return client_.Post(path, hdrs, body, "application/json");
            if (method == "PATCH") return client_.Patch(path, hdrs, body, "application/json");
            if (method == "DELETE") return client_.Delete(path, hdrs);
        }
        httplib::Request req;
        req.method = method;
        req.path = path;
        req.body = body;
        if (!body.empty()) req.set_header("Content-Type", "application/json");
        if (!token.empty()) req.set_header("Authorization", "Bearer " + token);
        auto res = std::make_unique<httplib::Response>();
        smarter::ApiRoutes::dispatch(req, *res, system_, mtx_, origin_);
        return httplib::Result(std::move(res), {});
    }

    std::string login(const std::string& username, const std::string& password = "demo") {
        auto res = request("POST", "/api/v1/auth/login",
                           nlohmann::json({{"username", username}, {"password", password}}).dump());
        if (res && res->status == 200) {
            return nlohmann::json::parse(res->body)["data"]["token"].get<std::string>();
        }
        return "";
    }

private:
    smarter::SmartERSystem& system_;
    std::mutex& mtx_;
    httplib::Client client_;
    std::string origin_;
    bool useLiveSocket_ = false;
};

const std::string VALID_PNG_SIG =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

} // namespace

int main() {
    namespace fs = std::filesystem;
    const std::string testDbPath = "test_prescriptions_temp.db";
    std::error_code ec;
    fs::remove(testDbPath, ec);
    fs::remove(testDbPath + "-wal", ec);
    fs::remove(testDbPath + "-shm", ec);

    const std::string host = "127.0.0.1";
    const int port = 8098;
    const std::string origin = "http://localhost:5173";

    std::cout << "=========================================================\n"
              << "       SmartER Stage 3 Prescription API Tests            \n"
              << "=========================================================\n";

    // Test 503 when database is unavailable
    {
        std::mutex memMtx;
        smarter::SmartERSystem memSys; // no DB
        memSys.registerHospital("101", "MemHospital", "City", 10);
        RxTestClient mc(memSys, memMtx, host, port, origin);
        std::string docTok = mc.login("doctor");
        auto r503 = mc.request("GET", "/api/v1/hospitals/101/prescription-summary", "", docTok);
        ASSERT_TRUE(r503 != nullptr && r503->status == 503, "Database unavailable returns 503");
    }

    std::mutex sysMutex;
    smarter::SmartERSystem sys;
    ASSERT_TRUE(sys.initializeDatabase(testDbPath), "Initialized prescription test database");

    smarter::ApiServer server(sys, host, port, origin);
    ASSERT_TRUE(server.start(true), "Started prescription test server");
    RxTestClient c(sys, sysMutex, host, port, origin);

    std::string adminTok = c.login("admin");
    std::string doc1Tok = c.login("doctor");
    std::string doc2Tok = c.login("doctor2");
    std::string nurse1Tok = c.login("nurse");
    std::string nurse2Tok = c.login("nurse2");
    std::string rec1Tok = c.login("reception");

    ASSERT_FALSE(adminTok.empty(), "Admin logged in");
    ASSERT_FALSE(doc1Tok.empty(), "Doctor 1 (101) logged in");
    ASSERT_FALSE(doc2Tok.empty(), "Doctor 2 (102) logged in");
    ASSERT_FALSE(nurse1Tok.empty(), "Nurse 1 (101) logged in");
    ASSERT_FALSE(nurse2Tok.empty(), "Nurse 2 (102) logged in");
    ASSERT_FALSE(rec1Tok.empty(), "Receptionist 1 (101) logged in");

    // Create a second doctor in Hospital 101 to test non-serving doctor
    auto cDoc1b = c.request("POST", "/api/v1/staff",
        nlohmann::json({{"username", "doc1b"}, {"name", "Dr. Second"}, {"role", "Doctor"}, {"hospitalId", "101"}, {"password", "demo"}}).dump(),
        adminTok);
    ASSERT_TRUE(cDoc1b != nullptr && cDoc1b->status == 201, "Created second doctor doc1b in Hospital 101");
    std::string doc1bTok = c.login("doc1b");
    ASSERT_FALSE(doc1bTok.empty(), "doc1b logged in");

    // Setup hospitals, patients, and visits
    c.request("POST", "/api/v1/hospitals", nlohmann::json({{"hospitalId", "101"}, {"name", "CityCare"}, {"city", "Metro"}, {"totalEmergencyBeds", 20}}).dump());
    c.request("POST", "/api/v1/hospitals", nlohmann::json({{"hospitalId", "102"}, {"name", "GreenLife"}, {"city", "Suburbs"}, {"totalEmergencyBeds", 15}}).dump());
    c.request("POST", "/api/v1/hospitals/101/patients", nlohmann::json({{"patientId", "1001"}, {"name", "Rahul Sharma"}, {"age", 28}, {"gender", "Male"}, {"bloodGroup", "B+"}, {"contactPhone", "999"}}).dump());
    c.request("POST", "/api/v1/hospitals/102/patients", nlohmann::json({{"patientId", "2001"}, {"name", "Neha Gupta"}, {"age", 31}, {"gender", "Female"}, {"bloodGroup", "AB+"}, {"contactPhone", "888"}}).dump());

    // Admit Rahul (101, 1001) twice across two visits
    c.request("POST", "/api/v1/hospitals/101/patients/1001/visits",
              nlohmann::json({{"triageLevel", 2}, {"chiefComplaint", "Chest pain"}, {"admitToEmergencyQueue", true}}).dump());
    auto serveV1 = c.request("POST", "/api/v1/hospitals/101/queue/serve-next", "", doc1Tok);
    ASSERT_TRUE(serveV1 != nullptr && serveV1->status == 200, "Doctor 1 served Rahul visit 1");
    std::string visit1Id = nlohmann::json::parse(serveV1->body)["data"]["visitId"].get<std::string>();

    // Admit Rahul again for a second visit
    c.request("POST", "/api/v1/hospitals/101/patients/1001/visits",
              nlohmann::json({{"triageLevel", 3}, {"chiefComplaint", "Follow-up fever"}, {"admitToEmergencyQueue", true}}).dump());
    auto serveV2 = c.request("POST", "/api/v1/hospitals/101/queue/serve-next", "", doc1Tok);
    ASSERT_TRUE(serveV2 != nullptr && serveV2->status == 200, "Doctor 1 served Rahul visit 2");
    std::string visit2Id = nlohmann::json::parse(serveV2->body)["data"]["visitId"].get<std::string>();
    ASSERT_TRUE(visit1Id != visit2Id, "Two visits of one patient have distinct visit IDs");

    // 1. Medicines catalogue requires login
    ASSERT_EQ(c.request("GET", "/api/v1/medicines")->status, 401, "GET /medicines without login returns 401");
    auto medRes = c.request("GET", "/api/v1/medicines", "", nurse1Tok);
    ASSERT_TRUE(medRes != nullptr && medRes->status == 200 && nlohmann::json::parse(medRes->body)["data"].size() >= 20,
                "GET /medicines returns catalogue when logged in");

    // 2. Role checks on creating draft
    nlohmann::json draftPayload = {
        {"diagnosis", "Suspected angina"},
        {"patientId", "SPOOFED"},
        {"doctorId", "SPOOFED"},
        {"medicines", nlohmann::json::array({
            {{"medicineName", "Aspirin"}, {"dosage", "75mg"}, {"frequency", "Once daily"}, {"duration", "7 days"}, {"instructions", "After food"}}
        })}
    };
    ASSERT_EQ(c.request("POST", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", draftPayload.dump(), adminTok)->status, 403, "Admin cannot create draft (403)");
    ASSERT_EQ(c.request("POST", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", draftPayload.dump(), nurse1Tok)->status, 403, "Nurse cannot create draft (403)");
    ASSERT_EQ(c.request("POST", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", draftPayload.dump(), rec1Tok)->status, 403, "Receptionist cannot create draft (403)");
    ASSERT_EQ(c.request("POST", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", draftPayload.dump(), doc2Tok)->status, 403, "Cross-hospital doctor cannot create draft (403)");
    ASSERT_EQ(c.request("POST", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", draftPayload.dump(), doc1bTok)->status, 403, "Second doctor in same hospital who did not serve visit cannot create draft (403)");

    // Serving doctor creates draft (server ignores spoofed patientId/doctorId)
    auto createDraftRes = c.request("POST", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", draftPayload.dump(), doc1Tok);
    ASSERT_TRUE(createDraftRes != nullptr && createDraftRes->status == 201, "Serving doctor created draft (201)");
    auto rx1Json = nlohmann::json::parse(createDraftRes->body)["data"];
    std::string rx1Id = rx1Json["prescriptionId"].get<std::string>();
    ASSERT_EQ(rx1Json["patientId"].get<std::string>(), std::string("1001"), "Server took patientId from DB, ignoring spoofed value");
    ASSERT_EQ(rx1Json["doctorId"].get<std::string>(), std::string("usr-doctor"), "Server took doctorId from session");
    ASSERT_EQ(rx1Json["status"].get<std::string>(), std::string("DRAFT"), "Created prescription is DRAFT");

    // 3. Drafts hidden from nurses and non-serving doctor
    auto nurseGetDraft = c.request("GET", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", "", nurse1Tok);
    ASSERT_TRUE(nurseGetDraft != nullptr && nurseGetDraft->status == 200 && nlohmann::json::parse(nurseGetDraft->body)["data"].empty(),
                "Draft is hidden from nurse");
    auto doc1bGetDraft = c.request("GET", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", "", doc1bTok);
    ASSERT_TRUE(doc1bGetDraft != nullptr && doc1bGetDraft->status == 200 && nlohmann::json::parse(doc1bGetDraft->body)["data"].empty(),
                "Draft is hidden from second doctor who did not serve visit");
    ASSERT_EQ(c.request("GET", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", "", adminTok)->status, 403, "Admin gets 403 on visit prescriptions");
    ASSERT_EQ(c.request("GET", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", "", rec1Tok)->status, 403, "Receptionist gets 403 on visit prescriptions");
    ASSERT_EQ(c.request("GET", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", "", nurse2Tok)->status, 403, "Cross-hospital nurse gets 403");

    // 4. Finalise without signature fails (400), then add signature & finalise
    ASSERT_EQ(c.request("POST", "/api/v1/hospitals/101/prescriptions/" + rx1Id + "/finalize", "", doc1Tok)->status, 400,
              "Finalising without signature returns 400");
    ASSERT_EQ(c.request("PATCH", "/api/v1/hospitals/101/prescriptions/" + rx1Id,
                        nlohmann::json({{"signatureData", VALID_PNG_SIG}}).dump(), doc1bTok)->status, 403,
              "Non-serving doctor cannot edit draft (403)");
    ASSERT_EQ(c.request("PATCH", "/api/v1/hospitals/101/prescriptions/" + rx1Id,
                        nlohmann::json({{"signatureData", VALID_PNG_SIG}}).dump(), doc1Tok)->status, 200,
              "Serving doctor added signature to draft");

    auto finRes = c.request("POST", "/api/v1/hospitals/101/prescriptions/" + rx1Id + "/finalize", "", doc1Tok);
    ASSERT_TRUE(finRes != nullptr && finRes->status == 200, "Finalised prescription (200)");
    ASSERT_EQ(nlohmann::json::parse(finRes->body)["data"]["status"].get<std::string>(), std::string("FINALIZED"), "Status is FINALIZED");

    // Finalising leaves visit status In Treatment
    auto vCheck = c.request("GET", "/api/v1/hospitals/101/patients/1001/visits", "", doc1Tok);
    bool v1StillInTreatment = false;
    auto vCheckJson = nlohmann::json::parse(vCheck->body);
    for (const auto& item : vCheckJson["data"]) {
        if (item["visitId"] == visit1Id && item["status"] == "In Treatment") v1StillInTreatment = true;
    }
    ASSERT_TRUE(v1StillInTreatment, "Finalising leaves visit status In Treatment");

    // Nurse can now view finalised prescription; editing finalised returns 409
    auto nurseGetFin = c.request("GET", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", "", nurse1Tok);
    ASSERT_EQ(nlohmann::json::parse(nurseGetFin->body)["data"].size(), size_t(1), "Nurse sees finalised prescription");
    ASSERT_EQ(c.request("PATCH", "/api/v1/hospitals/101/prescriptions/" + rx1Id,
                        nlohmann::json({{"diagnosis", "Changed"}}).dump(), doc1Tok)->status, 409,
              "Editing finalised prescription returns 409");

    // 5. Revision: requires reason, creates v2 DRAFT without signature, v1 stays FINALIZED until v2 finalised
    ASSERT_EQ(c.request("POST", "/api/v1/hospitals/101/prescriptions/" + rx1Id + "/revise",
                        nlohmann::json({{"reason", ""}}).dump(), doc1Tok)->status, 400,
              "Revise without reason returns 400");
    auto revRes = c.request("POST", "/api/v1/hospitals/101/prescriptions/" + rx1Id + "/revise",
                            nlohmann::json({{"reason", "Updated dosage"}}).dump(), doc1Tok);
    ASSERT_TRUE(revRes != nullptr && revRes->status == 201, "Created revision draft (201)");
    auto revJson = nlohmann::json::parse(revRes->body)["data"];
    std::string rx2Id = revJson["prescriptionId"].get<std::string>();
    ASSERT_EQ(revJson["version"].get<int>(), 2, "Revision is version 2");
    ASSERT_EQ(revJson["signatureData"].get<std::string>(), std::string(""), "Revision draft has NO signature");

    // While v2 is draft, nurse still sees ONLY v1 FINALIZED
    auto nurseDuringRev = c.request("GET", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", "", nurse1Tok);
    auto nurseArr = nlohmann::json::parse(nurseDuringRev->body)["data"];
    ASSERT_TRUE(nurseArr.size() == 1 && nurseArr[0]["prescriptionId"] == rx1Id,
                "While revision is draft, nurse still sees v1 FINALIZED");

    // Sign and finalise v2 -> v1 becomes REVISED, v2 becomes FINALIZED
    c.request("PATCH", "/api/v1/hospitals/101/prescriptions/" + rx2Id,
              nlohmann::json({{"signatureData", VALID_PNG_SIG}}).dump(), doc1Tok);
    ASSERT_EQ(c.request("POST", "/api/v1/hospitals/101/prescriptions/" + rx2Id + "/finalize", "", doc1Tok)->status, 200,
              "Finalised revision v2");

    // Summary shows REVISED for visit1, NOT_PRESCRIBED for visit2, no clinical content
    auto sumRes = c.request("GET", "/api/v1/hospitals/101/prescription-summary", "", nurse1Tok);
    ASSERT_TRUE(sumRes != nullptr && sumRes->status == 200, "GET prescription-summary returns 200");
    ASSERT_TRUE(sumRes->body.find("Suspected angina") == std::string::npos, "Summary contains NO clinical content");
    bool v1Revised = false, v2NotPrescribed = false;
    auto sumJson = nlohmann::json::parse(sumRes->body);
    for (const auto& sItem : sumJson["data"]) {
        if (sItem["visitId"] == visit1Id && sItem["displayState"] == "REVISED") v1Revised = true;
        if (sItem["visitId"] == visit2Id && sItem["displayState"] == "NOT_PRESCRIBED") v2NotPrescribed = true;
    }
    ASSERT_TRUE(v1Revised, "Summary shows REVISED for visit 1");
    ASSERT_TRUE(v2NotPrescribed, "Summary shows NOT_PRESCRIBED for visit 2");

    // 6. Cancellation & re-creation on visit 2
    auto v2Draft = c.request("POST", "/api/v1/hospitals/101/visits/" + visit2Id + "/prescriptions",
                             nlohmann::json({{"diagnosis", "Viral fever"}, {"medicines", nlohmann::json::array({{{"medicineName", "Paracetamol"}, {"dosage", "500mg"}, {"frequency", "Twice daily"}, {"duration", "3 days"}, {"instructions", "After food"}}})}, {"signatureData", VALID_PNG_SIG}}).dump(),
                             doc1Tok);
    std::string v2RxId = nlohmann::json::parse(v2Draft->body)["data"]["prescriptionId"].get<std::string>();
    c.request("POST", "/api/v1/hospitals/101/prescriptions/" + v2RxId + "/finalize", "", doc1Tok);
    ASSERT_EQ(c.request("POST", "/api/v1/hospitals/101/prescriptions/" + v2RxId + "/cancel",
                        nlohmann::json({{"reason", ""}}).dump(), doc1Tok)->status, 400,
              "Cancel without reason returns 400");
    ASSERT_EQ(c.request("POST", "/api/v1/hospitals/101/prescriptions/" + v2RxId + "/cancel",
                        nlohmann::json({{"reason", "Entered on wrong visit"}}).dump(), doc1Tok)->status, 200,
              "Cancelled finalised prescription on visit 2");
    auto v2AfterCancel = c.request("POST", "/api/v1/hospitals/101/visits/" + visit2Id + "/prescriptions",
                                   nlohmann::json({{"diagnosis", "Bacterial fever"}}).dump(), doc1Tok);
    ASSERT_TRUE(v2AfterCancel != nullptr && v2AfterCancel->status == 201,
                "New prescription can be created after cancellation");

    // 7. Patient deletion blocked with 409 when prescriptions exist
    auto delBlocked = c.request("DELETE", "/api/v1/hospitals/101/patients/1001", "", rec1Tok);
    ASSERT_TRUE(delBlocked != nullptr && delBlocked->status == 409,
                "Deleting patient with prescriptions is blocked with 409");
    ASSERT_TRUE(sys.hasPatient("101", "1001"), "Patient 1001 remains in memory structures after 409");

    server.stop();

    // 8. Persistence after restart
    {
        std::mutex rMtx;
        smarter::SmartERSystem rSys;
        ASSERT_TRUE(rSys.initializeDatabase(testDbPath), "Restarted system on same DB");
        smarter::ApiServer rServer(rSys, host, port, origin);
        ASSERT_TRUE(rServer.start(true), "Restarted server");
        RxTestClient rc(rSys, rMtx, host, port, origin);
        std::string rDocTok = rc.login("doctor");
        auto rxAfterRestart = rc.request("GET", "/api/v1/hospitals/101/visits/" + visit1Id + "/prescriptions", "", rDocTok);
        ASSERT_TRUE(rxAfterRestart != nullptr && rxAfterRestart->status == 200 &&
                    nlohmann::json::parse(rxAfterRestart->body)["data"].size() == 2,
                    "Both prescription versions survived server restart");
        rServer.stop();
    }

    fs::remove(testDbPath, ec);
    fs::remove(testDbPath + "-wal", ec);
    fs::remove(testDbPath + "-shm", ec);

    std::cout << "\n=========================================================\n"
              << "Prescription Test Summary: " << passedAssertions << " / " << totalAssertions << " passed.\n"
              << "=========================================================\n";

    return (passedAssertions == totalAssertions) ? 0 : 1;
}
