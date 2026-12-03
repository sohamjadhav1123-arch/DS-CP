#include "smarter/PrescriptionRoutes.h"
#include "smarter/ApiRoutes.h"
#include "smarter/MedicineCatalogue.hpp"
#include "smarter/PrescriptionService.h"
#include "third_party/json.hpp"

#include <regex>

namespace smarter {

namespace {

std::string extractBearer(const httplib::Request& req) {
    if (!req.has_header("Authorization")) return "";
    std::string auth = req.get_header_value("Authorization");
    const std::string prefix = "Bearer ";
    if (auth.size() > prefix.size() && auth.compare(0, prefix.size(), prefix) == 0) {
        return auth.substr(prefix.size());
    }
    return "";
}

nlohmann::json medicineToJson(const PrescriptionMedicine& m) {
    return {
        {"position", m.position},
        {"medicineName", m.medicineName},
        {"dosage", m.dosage},
        {"frequency", m.frequency},
        {"duration", m.duration},
        {"instructions", m.instructions}
    };
}

nlohmann::json prescriptionToJson(const PrescriptionRecord& r) {
    nlohmann::json meds = nlohmann::json::array();
    for (const auto& m : r.medicines) {
        meds.push_back(medicineToJson(m));
    }
    return {
        {"prescriptionId", r.prescriptionId},
        {"visitId", r.visitId},
        {"hospitalId", r.hospitalId},
        {"patientId", r.patientId},
        {"patientName", r.patientName},
        {"doctorId", r.doctorId},
        {"doctorName", r.doctorName},
        {"version", r.version},
        {"status", r.status},
        {"diagnosis", r.diagnosis},
        {"signatureData", r.signatureData},
        {"signedAt", r.signedAt},
        {"finalizedAt", r.finalizedAt},
        {"createdAt", r.createdAt},
        {"updatedAt", r.updatedAt},
        {"previousPrescriptionId", r.previousPrescriptionId.has_value()
            ? nlohmann::json(*r.previousPrescriptionId)
            : nlohmann::json(nullptr)},
        {"revisionReason", r.revisionReason},
        {"cancelReason", r.cancelReason},
        {"medicines", meds}
    };
}

bool parseMedicinesArray(const nlohmann::json& arr, std::vector<PrescriptionMedicine>& outMeds, std::string& outErr) {
    if (!arr.is_array()) {
        outErr = "Field 'medicines' must be an array.";
        return false;
    }
    outMeds.clear();
    for (size_t i = 0; i < arr.size(); ++i) {
        const auto& item = arr[i];
        if (!item.is_object()) {
            outErr = "Each medicine entry must be a JSON object.";
            return false;
        }
        auto getStr = [&](const char* key) -> std::string {
            if (item.contains(key) && item[key].is_string()) {
                return item[key].get<std::string>();
            }
            return "";
        };
        PrescriptionMedicine m;
        m.position = static_cast<int>(i);
        m.medicineName = getStr("medicineName");
        m.dosage = getStr("dosage");
        m.frequency = getStr("frequency");
        m.duration = getStr("duration");
        m.instructions = getStr("instructions");
        outMeds.push_back(std::move(m));
    }
    return true;
}

} // anonymous namespace

bool PrescriptionRoutes::handleRequest(const httplib::Request& req,
                                       httplib::Response& res,
                                       SmartERSystem& system,
                                       std::mutex& systemMutex,
                                       const std::string& allowedOrigin) {
    std::smatch match;

    // 1. GET /api/v1/medicines
    if (req.method == "GET" && req.path == "/api/v1/medicines") {
        auto userOpt = system.getAuthService().authenticate(extractBearer(req));
        if (!userOpt.has_value()) {
            ApiRoutes::sendJson(res, 401, ApiRoutes::makeError("UNAUTHORIZED", "Authentication required."), allowedOrigin);
            return true;
        }
        nlohmann::json list = nlohmann::json::array();
        for (const auto& m : getMedicineCatalogue()) {
            list.push_back({{"name", m.name}, {"form", m.form}});
        }
        ApiRoutes::sendJson(res, 200, ApiRoutes::makeSuccess(list), allowedOrigin);
        return true;
    }

    // 2. GET /api/v1/hospitals/{h}/prescription-summary
    if (req.method == "GET" &&
        std::regex_match(req.path, match, std::regex(R"(/api/v1/hospitals/([^/]+)/prescription-summary)"))) {
        std::string hospId = match[1].str();
        auto userOpt = system.getAuthService().authenticate(extractBearer(req));
        if (!userOpt.has_value()) {
            ApiRoutes::sendJson(res, 401, ApiRoutes::makeError("UNAUTHORIZED", "Authentication required."), allowedOrigin);
            return true;
        }

        std::lock_guard<std::mutex> lock(systemMutex);
        if (!system.hasHospital(hospId)) {
            ApiRoutes::sendJson(res, 404, ApiRoutes::makeError("HOSPITAL_NOT_FOUND", "Hospital '" + hospId + "' was not found."), allowedOrigin);
            return true;
        }

        std::vector<PrescriptionSummaryItem> items;
        int errStatus = 500;
        std::string errCode, errMsg;
        if (!PrescriptionService::getSummaryForHospital(system.getDatabaseManager(), *userOpt, hospId, items, errStatus, errCode, errMsg)) {
            ApiRoutes::sendJson(res, errStatus, ApiRoutes::makeError(errCode, errMsg), allowedOrigin);
            return true;
        }

        nlohmann::json list = nlohmann::json::array();
        for (const auto& item : items) {
            list.push_back({
                {"visitId", item.visitId},
                {"displayState", item.displayState},
                {"canView", item.canView},
                {"canEdit", item.canEdit}
            });
        }
        ApiRoutes::sendJson(res, 200, ApiRoutes::makeSuccess(list), allowedOrigin);
        return true;
    }

    // 3. GET /api/v1/hospitals/{h}/visits/{v}/prescriptions
    if (req.method == "GET" &&
        std::regex_match(req.path, match, std::regex(R"(/api/v1/hospitals/([^/]+)/visits/([^/]+)/prescriptions)"))) {
        std::string hospId = match[1].str();
        std::string visitId = match[2].str();
        auto userOpt = system.getAuthService().authenticate(extractBearer(req));
        if (!userOpt.has_value()) {
            ApiRoutes::sendJson(res, 401, ApiRoutes::makeError("UNAUTHORIZED", "Authentication required."), allowedOrigin);
            return true;
        }

        std::lock_guard<std::mutex> lock(systemMutex);
        if (!system.hasHospital(hospId)) {
            ApiRoutes::sendJson(res, 404, ApiRoutes::makeError("HOSPITAL_NOT_FOUND", "Hospital '" + hospId + "' was not found."), allowedOrigin);
            return true;
        }

        std::vector<PrescriptionRecord> records;
        int errStatus = 500;
        std::string errCode, errMsg;
        if (!PrescriptionService::getPrescriptionsForVisit(system.getDatabaseManager(), *userOpt, hospId, visitId, records, errStatus, errCode, errMsg)) {
            ApiRoutes::sendJson(res, errStatus, ApiRoutes::makeError(errCode, errMsg), allowedOrigin);
            return true;
        }

        nlohmann::json list = nlohmann::json::array();
        for (const auto& rec : records) {
            list.push_back(prescriptionToJson(rec));
        }
        ApiRoutes::sendJson(res, 200, ApiRoutes::makeSuccess(list), allowedOrigin);
        return true;
    }

    // 4. POST /api/v1/hospitals/{h}/visits/{v}/prescriptions (create draft)
    if (req.method == "POST" &&
        std::regex_match(req.path, match, std::regex(R"(/api/v1/hospitals/([^/]+)/visits/([^/]+)/prescriptions)"))) {
        std::string hospId = match[1].str();
        std::string visitId = match[2].str();
        auto userOpt = system.getAuthService().authenticate(extractBearer(req));
        if (!userOpt.has_value()) {
            ApiRoutes::sendJson(res, 401, ApiRoutes::makeError("UNAUTHORIZED", "Authentication required."), allowedOrigin);
            return true;
        }

        nlohmann::json body = nlohmann::json::object();
        if (!req.body.empty()) {
            try {
                body = nlohmann::json::parse(req.body);
            } catch (...) {
                ApiRoutes::sendJson(res, 400, ApiRoutes::makeError("MALFORMED_JSON", "Request body must be valid JSON."), allowedOrigin);
                return true;
            }
        }

        std::string diagnosis;
        if (body.contains("diagnosis") && body["diagnosis"].is_string()) {
            diagnosis = body["diagnosis"].get<std::string>();
        }
        std::vector<PrescriptionMedicine> meds;
        if (body.contains("medicines")) {
            std::string parseErr;
            if (!parseMedicinesArray(body["medicines"], meds, parseErr)) {
                ApiRoutes::sendJson(res, 400, ApiRoutes::makeError("INVALID_TYPES", parseErr), allowedOrigin);
                return true;
            }
        }
        std::optional<std::string> sigOpt = std::nullopt;
        if (body.contains("signatureData")) {
            if (!body["signatureData"].is_string()) {
                ApiRoutes::sendJson(res, 400, ApiRoutes::makeError("INVALID_TYPES", "Field 'signatureData' must be a string."), allowedOrigin);
                return true;
            }
            sigOpt = body["signatureData"].get<std::string>();
        }

        std::lock_guard<std::mutex> lock(systemMutex);
        if (!system.hasHospital(hospId)) {
            ApiRoutes::sendJson(res, 404, ApiRoutes::makeError("HOSPITAL_NOT_FOUND", "Hospital '" + hospId + "' was not found."), allowedOrigin);
            return true;
        }

        PrescriptionRecord created;
        int errStatus = 500;
        std::string errCode, errMsg;
        if (!PrescriptionService::createDraft(system.getDatabaseManager(), *userOpt, hospId, visitId, diagnosis, meds, sigOpt, created, errStatus, errCode, errMsg)) {
            ApiRoutes::sendJson(res, errStatus, ApiRoutes::makeError(errCode, errMsg), allowedOrigin);
            return true;
        }

        ApiRoutes::sendJson(res, 201, ApiRoutes::makeSuccess(prescriptionToJson(created)), allowedOrigin);
        return true;
    }

    // 5. PATCH /api/v1/hospitals/{h}/prescriptions/{id} (edit draft only)
    if (req.method == "PATCH" &&
        std::regex_match(req.path, match, std::regex(R"(/api/v1/hospitals/([^/]+)/prescriptions/([^/]+))"))) {
        std::string hospId = match[1].str();
        std::string rxId = match[2].str();
        auto userOpt = system.getAuthService().authenticate(extractBearer(req));
        if (!userOpt.has_value()) {
            ApiRoutes::sendJson(res, 401, ApiRoutes::makeError("UNAUTHORIZED", "Authentication required."), allowedOrigin);
            return true;
        }

        nlohmann::json body;
        try {
            body = nlohmann::json::parse(req.body);
        } catch (...) {
            ApiRoutes::sendJson(res, 400, ApiRoutes::makeError("MALFORMED_JSON", "Request body must be valid JSON."), allowedOrigin);
            return true;
        }

        std::optional<std::string> diagOpt = std::nullopt;
        if (body.contains("diagnosis")) {
            if (!body["diagnosis"].is_string()) {
                ApiRoutes::sendJson(res, 400, ApiRoutes::makeError("INVALID_TYPES", "Field 'diagnosis' must be a string."), allowedOrigin);
                return true;
            }
            diagOpt = body["diagnosis"].get<std::string>();
        }
        std::optional<std::vector<PrescriptionMedicine>> medsOpt = std::nullopt;
        if (body.contains("medicines")) {
            std::vector<PrescriptionMedicine> meds;
            std::string parseErr;
            if (!parseMedicinesArray(body["medicines"], meds, parseErr)) {
                ApiRoutes::sendJson(res, 400, ApiRoutes::makeError("INVALID_TYPES", parseErr), allowedOrigin);
                return true;
            }
            medsOpt = std::move(meds);
        }
        std::optional<std::string> sigOpt = std::nullopt;
        if (body.contains("signatureData")) {
            if (!body["signatureData"].is_string()) {
                ApiRoutes::sendJson(res, 400, ApiRoutes::makeError("INVALID_TYPES", "Field 'signatureData' must be a string."), allowedOrigin);
                return true;
            }
            sigOpt = body["signatureData"].get<std::string>();
        }

        std::lock_guard<std::mutex> lock(systemMutex);
        if (!system.hasHospital(hospId)) {
            ApiRoutes::sendJson(res, 404, ApiRoutes::makeError("HOSPITAL_NOT_FOUND", "Hospital '" + hospId + "' was not found."), allowedOrigin);
            return true;
        }

        PrescriptionRecord updated;
        int errStatus = 500;
        std::string errCode, errMsg;
        if (!PrescriptionService::updateDraft(system.getDatabaseManager(), *userOpt, hospId, rxId, diagOpt, medsOpt, sigOpt, updated, errStatus, errCode, errMsg)) {
            ApiRoutes::sendJson(res, errStatus, ApiRoutes::makeError(errCode, errMsg), allowedOrigin);
            return true;
        }

        ApiRoutes::sendJson(res, 200, ApiRoutes::makeSuccess(prescriptionToJson(updated)), allowedOrigin);
        return true;
    }

    // 6. POST /api/v1/hospitals/{h}/prescriptions/{id}/finalize
    if (req.method == "POST" &&
        std::regex_match(req.path, match, std::regex(R"(/api/v1/hospitals/([^/]+)/prescriptions/([^/]+)/finalize)"))) {
        std::string hospId = match[1].str();
        std::string rxId = match[2].str();
        auto userOpt = system.getAuthService().authenticate(extractBearer(req));
        if (!userOpt.has_value()) {
            ApiRoutes::sendJson(res, 401, ApiRoutes::makeError("UNAUTHORIZED", "Authentication required."), allowedOrigin);
            return true;
        }

        std::lock_guard<std::mutex> lock(systemMutex);
        if (!system.hasHospital(hospId)) {
            ApiRoutes::sendJson(res, 404, ApiRoutes::makeError("HOSPITAL_NOT_FOUND", "Hospital '" + hospId + "' was not found."), allowedOrigin);
            return true;
        }

        PrescriptionRecord finalized;
        int errStatus = 500;
        std::string errCode, errMsg;
        if (!PrescriptionService::finalizePrescription(system.getDatabaseManager(), *userOpt, hospId, rxId, finalized, errStatus, errCode, errMsg)) {
            ApiRoutes::sendJson(res, errStatus, ApiRoutes::makeError(errCode, errMsg), allowedOrigin);
            return true;
        }

        ApiRoutes::sendJson(res, 200, ApiRoutes::makeSuccess(prescriptionToJson(finalized)), allowedOrigin);
        return true;
    }

    // 7. POST /api/v1/hospitals/{h}/prescriptions/{id}/revise
    if (req.method == "POST" &&
        std::regex_match(req.path, match, std::regex(R"(/api/v1/hospitals/([^/]+)/prescriptions/([^/]+)/revise)"))) {
        std::string hospId = match[1].str();
        std::string rxId = match[2].str();
        auto userOpt = system.getAuthService().authenticate(extractBearer(req));
        if (!userOpt.has_value()) {
            ApiRoutes::sendJson(res, 401, ApiRoutes::makeError("UNAUTHORIZED", "Authentication required."), allowedOrigin);
            return true;
        }

        nlohmann::json body;
        try {
            body = nlohmann::json::parse(req.body);
        } catch (...) {
            ApiRoutes::sendJson(res, 400, ApiRoutes::makeError("MALFORMED_JSON", "Request body must be valid JSON."), allowedOrigin);
            return true;
        }
        std::string reason = (body.contains("reason") && body["reason"].is_string()) ? body["reason"].get<std::string>() : "";

        std::lock_guard<std::mutex> lock(systemMutex);
        if (!system.hasHospital(hospId)) {
            ApiRoutes::sendJson(res, 404, ApiRoutes::makeError("HOSPITAL_NOT_FOUND", "Hospital '" + hospId + "' was not found."), allowedOrigin);
            return true;
        }

        PrescriptionRecord revisedDraft;
        int errStatus = 500;
        std::string errCode, errMsg;
        if (!PrescriptionService::revisePrescription(system.getDatabaseManager(), *userOpt, hospId, rxId, reason, revisedDraft, errStatus, errCode, errMsg)) {
            ApiRoutes::sendJson(res, errStatus, ApiRoutes::makeError(errCode, errMsg), allowedOrigin);
            return true;
        }

        ApiRoutes::sendJson(res, 201, ApiRoutes::makeSuccess(prescriptionToJson(revisedDraft)), allowedOrigin);
        return true;
    }

    // 8. POST /api/v1/hospitals/{h}/prescriptions/{id}/cancel
    if (req.method == "POST" &&
        std::regex_match(req.path, match, std::regex(R"(/api/v1/hospitals/([^/]+)/prescriptions/([^/]+)/cancel)"))) {
        std::string hospId = match[1].str();
        std::string rxId = match[2].str();
        auto userOpt = system.getAuthService().authenticate(extractBearer(req));
        if (!userOpt.has_value()) {
            ApiRoutes::sendJson(res, 401, ApiRoutes::makeError("UNAUTHORIZED", "Authentication required."), allowedOrigin);
            return true;
        }

        nlohmann::json body;
        try {
            body = nlohmann::json::parse(req.body);
        } catch (...) {
            ApiRoutes::sendJson(res, 400, ApiRoutes::makeError("MALFORMED_JSON", "Request body must be valid JSON."), allowedOrigin);
            return true;
        }
        std::string reason = (body.contains("reason") && body["reason"].is_string()) ? body["reason"].get<std::string>() : "";

        std::lock_guard<std::mutex> lock(systemMutex);
        if (!system.hasHospital(hospId)) {
            ApiRoutes::sendJson(res, 404, ApiRoutes::makeError("HOSPITAL_NOT_FOUND", "Hospital '" + hospId + "' was not found."), allowedOrigin);
            return true;
        }

        PrescriptionRecord cancelled;
        int errStatus = 500;
        std::string errCode, errMsg;
        if (!PrescriptionService::cancelPrescription(system.getDatabaseManager(), *userOpt, hospId, rxId, reason, cancelled, errStatus, errCode, errMsg)) {
            ApiRoutes::sendJson(res, errStatus, ApiRoutes::makeError(errCode, errMsg), allowedOrigin);
            return true;
        }

        ApiRoutes::sendJson(res, 200, ApiRoutes::makeSuccess(prescriptionToJson(cancelled)), allowedOrigin);
        return true;
    }

    return false;
}

} // namespace smarter
