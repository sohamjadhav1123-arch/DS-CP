#include "smarter/PrescriptionService.h"
#include "smarter/DatabaseManager.h"
#include "third_party/sha256_pbkdf2.hpp"

#include <chrono>
#include <ctime>
#include <iomanip>
#include <random>
#include <sstream>

namespace smarter {

namespace {

std::string trimCopy(const std::string& s) {
    size_t start = 0;
    while (start < s.size() && (s[start] == ' ' || s[start] == '\t' || s[start] == '\r' || s[start] == '\n')) {
        ++start;
    }
    size_t end = s.size();
    while (end > start && (s[end - 1] == ' ' || s[end - 1] == '\t' || s[end - 1] == '\r' || s[end - 1] == '\n')) {
        --end;
    }
    return s.substr(start, end - start);
}

std::string generatePrescriptionId() {
    std::random_device rd;
    std::vector<uint8_t> bytes(8);
    for (size_t i = 0; i < bytes.size(); ++i) {
        bytes[i] = static_cast<uint8_t>(rd() & 0xffu);
    }
    return "RX-" + crypto::toHex(bytes.data(), bytes.size());
}

bool checkDbAvailable(DatabaseManager* db, int& outHttpStatus, std::string& outErrorCode, std::string& outErrorMsg) {
    if (!db || !db->isOpen()) {
        outHttpStatus = 503;
        outErrorCode = "DATABASE_UNAVAILABLE";
        outErrorMsg = "Database storage is unavailable for prescription operations.";
        return false;
    }
    return true;
}

bool checkHospitalAccess(const AuthUser& caller,
                         const std::string& hospitalId,
                         int& outHttpStatus,
                         std::string& outErrorCode,
                         std::string& outErrorMsg) {
    if (caller.role == "Admin") {
        return true;
    }
    if (!caller.hospitalId.has_value() || *caller.hospitalId != hospitalId) {
        outHttpStatus = 403;
        outErrorCode = "FORBIDDEN";
        outErrorMsg = "Access denied for hospital '" + hospitalId + "'.";
        return false;
    }
    return true;
}

struct VisitContext {
    std::string visitId;
    std::string hospitalId;
    std::string patientId;
    std::string patientName;
    std::optional<std::string> assignedDoctorId;
};

bool loadVisitContext(DatabaseManager* db,
                      const std::string& hospitalId,
                      const std::string& visitId,
                      VisitContext& outCtx) {
    Statement stmt(db->getRawHandle(),
        "SELECT v.visit_id, v.hospital_id, v.patient_id, COALESCE(p.name, 'Unknown'), va.doctor_id "
        "FROM visits v "
        "LEFT JOIN patients p ON p.hospital_id = v.hospital_id AND p.patient_id = v.patient_id "
        "LEFT JOIN visit_assignments va ON va.visit_id = v.visit_id "
        "WHERE v.hospital_id = ? AND v.visit_id = ?;");
    if (!stmt.isValid()) return false;
    stmt.bindText(1, hospitalId);
    stmt.bindText(2, visitId);
    if (stmt.step() != SQLITE_ROW) return false;

    outCtx.visitId = stmt.getText(0);
    outCtx.hospitalId = stmt.getText(1);
    outCtx.patientId = stmt.getText(2);
    outCtx.patientName = stmt.getText(3);
    if (sqlite3_column_type(stmt.get(), 4) != SQLITE_NULL) {
        outCtx.assignedDoctorId = stmt.getText(4);
    } else {
        outCtx.assignedDoctorId = std::nullopt;
    }
    return true;
}

std::vector<PrescriptionMedicine> loadMedicinesForPrescription(DatabaseManager* db, const std::string& rxId) {
    std::vector<PrescriptionMedicine> meds;
    Statement stmt(db->getRawHandle(),
        "SELECT position, medicine_name, dosage, frequency, duration, instructions "
        "FROM prescription_medicines WHERE prescription_id = ? ORDER BY position ASC, id ASC;");
    if (!stmt.isValid()) return meds;
    stmt.bindText(1, rxId);
    while (stmt.step() == SQLITE_ROW) {
        PrescriptionMedicine m;
        m.position = stmt.getInt(0);
        m.medicineName = stmt.getText(1);
        m.dosage = stmt.getText(2);
        m.frequency = stmt.getText(3);
        m.duration = stmt.getText(4);
        m.instructions = stmt.getText(5);
        meds.push_back(std::move(m));
    }
    return meds;
}

PrescriptionRecord readPrescriptionRow(sqlite3_stmt* s) {
    PrescriptionRecord r;
    auto colStr = [s](int idx) -> std::string {
        const unsigned char* txt = sqlite3_column_text(s, idx);
        return txt ? reinterpret_cast<const char*>(txt) : "";
    };
    r.prescriptionId = colStr(0);
    r.visitId = colStr(1);
    r.hospitalId = colStr(2);
    r.patientId = colStr(3);
    r.patientName = colStr(4);
    r.doctorId = colStr(5);
    r.doctorName = colStr(6);
    r.version = sqlite3_column_int(s, 7);
    r.status = colStr(8);
    r.diagnosis = colStr(9);
    r.signatureData = colStr(10);
    r.signedAt = colStr(11);
    r.finalizedAt = colStr(12);
    r.createdAt = colStr(13);
    r.updatedAt = colStr(14);
    if (sqlite3_column_type(s, 15) != SQLITE_NULL) {
        r.previousPrescriptionId = colStr(15);
    }
    r.revisionReason = colStr(16);
    r.cancelReason = colStr(17);
    return r;
}

bool loadPrescriptionById(DatabaseManager* db,
                          const std::string& hospitalId,
                          const std::string& rxId,
                          PrescriptionRecord& outRec) {
    Statement stmt(db->getRawHandle(),
        "SELECT prescription_id, visit_id, hospital_id, patient_id, patient_name, doctor_id, doctor_name, "
        "version, status, diagnosis, signature_data, signed_at, finalized_at, created_at, updated_at, "
        "previous_prescription_id, revision_reason, cancel_reason "
        "FROM prescriptions WHERE hospital_id = ? AND prescription_id = ?;");
    if (!stmt.isValid()) return false;
    stmt.bindText(1, hospitalId);
    stmt.bindText(2, rxId);
    if (stmt.step() != SQLITE_ROW) return false;
    outRec = readPrescriptionRow(stmt.get());
    outRec.medicines = loadMedicinesForPrescription(db, outRec.prescriptionId);
    return true;
}

bool replaceMedicines(DatabaseManager* db,
                      const std::string& rxId,
                      const std::vector<PrescriptionMedicine>& meds) {
    Statement del(db->getRawHandle(), "DELETE FROM prescription_medicines WHERE prescription_id = ?;");
    if (!del.isValid()) return false;
    del.bindText(1, rxId);
    if (del.step() != SQLITE_DONE) return false;

    for (size_t i = 0; i < meds.size(); ++i) {
        Statement ins(db->getRawHandle(),
            "INSERT INTO prescription_medicines "
            "(prescription_id, position, medicine_name, dosage, frequency, duration, instructions) "
            "VALUES (?, ?, ?, ?, ?, ?, ?);");
        if (!ins.isValid()) return false;
        ins.bindText(1, rxId);
        ins.bindInt(2, static_cast<int>(i));
        ins.bindText(3, meds[i].medicineName);
        ins.bindText(4, meds[i].dosage);
        ins.bindText(5, meds[i].frequency);
        ins.bindText(6, meds[i].duration);
        ins.bindText(7, meds[i].instructions);
        if (ins.step() != SQLITE_DONE) return false;
    }
    return true;
}

int getMaxVersionForVisit(DatabaseManager* db, const std::string& visitId) {
    Statement stmt(db->getRawHandle(),
        "SELECT COALESCE(MAX(version), 0) FROM prescriptions WHERE visit_id = ?;");
    if (!stmt.isValid()) return 0;
    stmt.bindText(1, visitId);
    if (stmt.step() == SQLITE_ROW) {
        return stmt.getInt(0);
    }
    return 0;
}

bool hasActiveDraftForVisit(DatabaseManager* db, const std::string& visitId) {
    Statement stmt(db->getRawHandle(),
        "SELECT 1 FROM prescriptions WHERE visit_id = ? AND status = 'DRAFT' LIMIT 1;");
    if (!stmt.isValid()) return false;
    stmt.bindText(1, visitId);
    return stmt.step() == SQLITE_ROW;
}

bool hasFinalizedForVisit(DatabaseManager* db, const std::string& visitId) {
    Statement stmt(db->getRawHandle(),
        "SELECT 1 FROM prescriptions WHERE visit_id = ? AND status = 'FINALIZED' LIMIT 1;");
    if (!stmt.isValid()) return false;
    stmt.bindText(1, visitId);
    return stmt.step() == SQLITE_ROW;
}

} // anonymous namespace

std::string PrescriptionService::nowIsoUtc() {
    auto now = std::chrono::system_clock::now();
    std::time_t t = std::chrono::system_clock::to_time_t(now);
    std::tm tmBuf{};
#ifdef _WIN32
    gmtime_s(&tmBuf, &t);
#else
    gmtime_r(&t, &tmBuf);
#endif
    std::ostringstream oss;
    oss << std::put_time(&tmBuf, "%Y-%m-%dT%H:%M:%SZ");
    return oss.str();
}

bool PrescriptionService::isValidSignatureDataUrl(const std::string& sig, std::string& outError) {
    const std::string prefix = "data:image/png;base64,";
    if (sig.size() <= prefix.size() || sig.compare(0, prefix.size(), prefix) != 0) {
        outError = "Signature must be a valid data:image/png;base64 PNG image.";
        return false;
    }
    if (sig.size() > prescription_limits::MAX_SIGNATURE_LEN) {
        outError = "Signature image exceeds maximum allowed size (200 KB).";
        return false;
    }
    return true;
}

bool PrescriptionService::validateDraftInput(const std::string& diagnosis,
                                             const std::vector<PrescriptionMedicine>& medicines,
                                             const std::optional<std::string>& signatureData,
                                             std::string& outError) {
    if (diagnosis.size() > prescription_limits::MAX_DIAGNOSIS_LEN) {
        outError = "Diagnosis exceeds maximum length.";
        return false;
    }
    if (medicines.size() > prescription_limits::MAX_MEDICINES) {
        outError = "Too many medicine entries (maximum " + std::to_string(prescription_limits::MAX_MEDICINES) + ").";
        return false;
    }
    for (const auto& m : medicines) {
        if (m.medicineName.size() > prescription_limits::MAX_FIELD_LEN ||
            m.dosage.size() > prescription_limits::MAX_FIELD_LEN ||
            m.frequency.size() > prescription_limits::MAX_FIELD_LEN ||
            m.duration.size() > prescription_limits::MAX_FIELD_LEN ||
            m.instructions.size() > prescription_limits::MAX_FIELD_LEN) {
            outError = "A medicine field exceeds maximum allowed length.";
            return false;
        }
    }
    if (signatureData.has_value() && !signatureData->empty()) {
        if (!isValidSignatureDataUrl(*signatureData, outError)) {
            return false;
        }
    }
    return true;
}

bool PrescriptionService::getSummaryForHospital(DatabaseManager* db,
                                                const AuthUser& caller,
                                                const std::string& hospitalId,
                                                std::vector<PrescriptionSummaryItem>& outItems,
                                                int& outHttpStatus,
                                                std::string& outErrorCode,
                                                std::string& outErrorMsg) {
    if (!checkDbAvailable(db, outHttpStatus, outErrorCode, outErrorMsg)) return false;
    if (!checkHospitalAccess(caller, hospitalId, outHttpStatus, outErrorCode, outErrorMsg)) return false;

    outItems.clear();

    // Load all visits for hospital with assigned doctor
    Statement vStmt(db->getRawHandle(),
        "SELECT v.visit_id, va.doctor_id "
        "FROM visits v "
        "LEFT JOIN visit_assignments va ON va.visit_id = v.visit_id "
        "WHERE v.hospital_id = ?;");
    if (!vStmt.isValid()) {
        outHttpStatus = 500;
        outErrorCode = "QUERY_FAILED";
        outErrorMsg = "Failed to query visit summaries.";
        return false;
    }
    vStmt.bindText(1, hospitalId);

    struct VisitRow {
        std::string visitId;
        std::optional<std::string> doctorId;
    };
    std::vector<VisitRow> visits;
    while (vStmt.step() == SQLITE_ROW) {
        VisitRow row;
        row.visitId = vStmt.getText(0);
        if (sqlite3_column_type(vStmt.get(), 1) != SQLITE_NULL) {
            row.doctorId = vStmt.getText(1);
        }
        visits.push_back(std::move(row));
    }

    for (const auto& vr : visits) {
        Statement pStmt(db->getRawHandle(),
            "SELECT status, previous_prescription_id FROM prescriptions "
            "WHERE hospital_id = ? AND visit_id = ?;");
        if (!pStmt.isValid()) continue;
        pStmt.bindText(1, hospitalId);
        pStmt.bindText(2, vr.visitId);

        bool hasFinalized = false;
        bool finalizedHasPrev = false;
        bool hasDraft = false;
        bool hasCancelled = false;

        while (pStmt.step() == SQLITE_ROW) {
            std::string st = pStmt.getText(0);
            bool hasPrev = (sqlite3_column_type(pStmt.get(), 1) != SQLITE_NULL);
            if (st == "FINALIZED") {
                hasFinalized = true;
                if (hasPrev) finalizedHasPrev = true;
            } else if (st == "DRAFT") {
                hasDraft = true;
            } else if (st == "CANCELLED") {
                hasCancelled = true;
            }
        }

        std::string displayState = "NOT_PRESCRIBED";
        if (hasFinalized && finalizedHasPrev) {
            displayState = "REVISED";
        } else if (hasFinalized) {
            displayState = "FINALIZED";
        } else if (hasDraft) {
            displayState = "DRAFT";
        } else if (hasCancelled) {
            displayState = "CANCELLED";
        }

        bool isServingDoctor = (caller.role == "Doctor" && vr.doctorId.has_value() && *vr.doctorId == caller.id);
        bool canView = false;
        bool canEdit = false;

        if (caller.role == "Triage Nurse") {
            canView = hasFinalized;
        } else if (caller.role == "Doctor") {
            canView = hasFinalized || hasCancelled || (hasDraft && isServingDoctor);
            canEdit = isServingDoctor;
        }

        outItems.push_back({vr.visitId, displayState, canView, canEdit});
    }

    return true;
}

bool PrescriptionService::getPrescriptionsForVisit(DatabaseManager* db,
                                                   const AuthUser& caller,
                                                   const std::string& hospitalId,
                                                   const std::string& visitId,
                                                   std::vector<PrescriptionRecord>& outRecords,
                                                   int& outHttpStatus,
                                                   std::string& outErrorCode,
                                                   std::string& outErrorMsg) {
    if (!checkDbAvailable(db, outHttpStatus, outErrorCode, outErrorMsg)) return false;
    if (!checkHospitalAccess(caller, hospitalId, outHttpStatus, outErrorCode, outErrorMsg)) return false;

    if (caller.role != "Doctor" && caller.role != "Triage Nurse") {
        outHttpStatus = 403;
        outErrorCode = "FORBIDDEN";
        outErrorMsg = "Only Doctors and Triage Nurses may view prescriptions.";
        return false;
    }

    VisitContext vCtx;
    if (!loadVisitContext(db, hospitalId, visitId, vCtx)) {
        outHttpStatus = 404;
        outErrorCode = "VISIT_NOT_FOUND";
        outErrorMsg = "Visit '" + visitId + "' was not found in Hospital '" + hospitalId + "'.";
        return false;
    }

    outRecords.clear();
    Statement stmt(db->getRawHandle(),
        "SELECT prescription_id, visit_id, hospital_id, patient_id, patient_name, doctor_id, doctor_name, "
        "version, status, diagnosis, signature_data, signed_at, finalized_at, created_at, updated_at, "
        "previous_prescription_id, revision_reason, cancel_reason "
        "FROM prescriptions WHERE hospital_id = ? AND visit_id = ? ORDER BY version ASC, rowid ASC;");
    if (!stmt.isValid()) {
        outHttpStatus = 500;
        outErrorCode = "QUERY_FAILED";
        outErrorMsg = "Failed to load prescriptions.";
        return false;
    }
    stmt.bindText(1, hospitalId);
    stmt.bindText(2, visitId);

    bool isServingDoctor = (caller.role == "Doctor" && vCtx.assignedDoctorId.has_value() && *vCtx.assignedDoctorId == caller.id);

    while (stmt.step() == SQLITE_ROW) {
        PrescriptionRecord rec = readPrescriptionRow(stmt.get());
        if (caller.role == "Triage Nurse") {
            if (rec.status != "FINALIZED") continue;
        } else if (caller.role == "Doctor") {
            if (rec.status == "DRAFT" && !isServingDoctor) continue;
        }
        rec.medicines = loadMedicinesForPrescription(db, rec.prescriptionId);
        outRecords.push_back(std::move(rec));
    }

    return true;
}

bool PrescriptionService::createDraft(DatabaseManager* db,
                                      const AuthUser& caller,
                                      const std::string& hospitalId,
                                      const std::string& visitId,
                                      const std::string& diagnosis,
                                      const std::vector<PrescriptionMedicine>& medicines,
                                      const std::optional<std::string>& signatureData,
                                      PrescriptionRecord& outRecord,
                                      int& outHttpStatus,
                                      std::string& outErrorCode,
                                      std::string& outErrorMsg) {
    if (!checkDbAvailable(db, outHttpStatus, outErrorCode, outErrorMsg)) return false;
    if (caller.role != "Doctor") {
        outHttpStatus = 403;
        outErrorCode = "FORBIDDEN";
        outErrorMsg = "Only Doctors may create prescriptions.";
        return false;
    }
    if (!checkHospitalAccess(caller, hospitalId, outHttpStatus, outErrorCode, outErrorMsg)) return false;

    VisitContext vCtx;
    if (!loadVisitContext(db, hospitalId, visitId, vCtx)) {
        outHttpStatus = 404;
        outErrorCode = "VISIT_NOT_FOUND";
        outErrorMsg = "Visit '" + visitId + "' was not found in Hospital '" + hospitalId + "'.";
        return false;
    }

    if (!vCtx.assignedDoctorId.has_value() || *vCtx.assignedDoctorId != caller.id) {
        outHttpStatus = 403;
        outErrorCode = "NOT_SERVING_DOCTOR";
        outErrorMsg = "Only the doctor who served this visit may create a prescription.";
        return false;
    }

    if (hasActiveDraftForVisit(db, visitId)) {
        outHttpStatus = 409;
        outErrorCode = "DRAFT_ALREADY_EXISTS";
        outErrorMsg = "A draft prescription already exists for this visit.";
        return false;
    }
    if (hasFinalizedForVisit(db, visitId)) {
        outHttpStatus = 409;
        outErrorCode = "FINALIZED_ALREADY_EXISTS";
        outErrorMsg = "A finalised prescription already exists for this visit. Use revise instead.";
        return false;
    }

    std::string valErr;
    if (!validateDraftInput(diagnosis, medicines, signatureData, valErr)) {
        outHttpStatus = 400;
        outErrorCode = "VALIDATION_ERROR";
        outErrorMsg = valErr;
        return false;
    }

    std::string now = nowIsoUtc();
    int nextVer = getMaxVersionForVisit(db, visitId) + 1;
    std::string rxId = generatePrescriptionId();
    std::string sig = (signatureData.has_value()) ? *signatureData : "";
    std::string signedAt = sig.empty() ? "" : now;

    ScopedTransaction tx(*db);
    if (!tx.isActive()) {
        outHttpStatus = 500;
        outErrorCode = "TX_FAILED";
        outErrorMsg = "Failed to begin database transaction.";
        return false;
    }

    Statement ins(db->getRawHandle(),
        "INSERT INTO prescriptions (prescription_id, visit_id, hospital_id, patient_id, patient_name, "
        "doctor_id, doctor_name, version, status, diagnosis, signature_data, signed_at, finalized_at, "
        "created_at, updated_at, previous_prescription_id, revision_reason, cancel_reason) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT', ?, ?, ?, '', ?, ?, NULL, '', '');");
    if (!ins.isValid()) {
        outHttpStatus = 500;
        outErrorCode = "INSERT_FAILED";
        outErrorMsg = "Failed to prepare prescription insert.";
        return false;
    }
    ins.bindText(1, rxId);
    ins.bindText(2, vCtx.visitId);
    ins.bindText(3, vCtx.hospitalId);
    ins.bindText(4, vCtx.patientId);
    ins.bindText(5, vCtx.patientName);
    ins.bindText(6, caller.id);
    ins.bindText(7, caller.name);
    ins.bindInt(8, nextVer);
    ins.bindText(9, diagnosis);
    ins.bindText(10, sig);
    ins.bindText(11, signedAt);
    ins.bindText(12, now);
    ins.bindText(13, now);

    if (ins.step() != SQLITE_DONE) {
        outHttpStatus = 500;
        outErrorCode = "INSERT_FAILED";
        outErrorMsg = "Failed to save prescription draft.";
        return false;
    }

    if (!replaceMedicines(db, rxId, medicines)) {
        outHttpStatus = 500;
        outErrorCode = "INSERT_FAILED";
        outErrorMsg = "Failed to save prescription medicines.";
        return false;
    }

    if (!tx.commit()) {
        outHttpStatus = 500;
        outErrorCode = "TX_COMMIT_FAILED";
        outErrorMsg = "Failed to commit prescription draft.";
        return false;
    }

    loadPrescriptionById(db, hospitalId, rxId, outRecord);
    return true;
}

bool PrescriptionService::updateDraft(DatabaseManager* db,
                                      const AuthUser& caller,
                                      const std::string& hospitalId,
                                      const std::string& prescriptionId,
                                      const std::optional<std::string>& diagnosis,
                                      const std::optional<std::vector<PrescriptionMedicine>>& medicines,
                                      const std::optional<std::string>& signatureData,
                                      PrescriptionRecord& outRecord,
                                      int& outHttpStatus,
                                      std::string& outErrorCode,
                                      std::string& outErrorMsg) {
    if (!checkDbAvailable(db, outHttpStatus, outErrorCode, outErrorMsg)) return false;
    if (caller.role != "Doctor") {
        outHttpStatus = 403;
        outErrorCode = "FORBIDDEN";
        outErrorMsg = "Only Doctors may edit prescriptions.";
        return false;
    }
    if (!checkHospitalAccess(caller, hospitalId, outHttpStatus, outErrorCode, outErrorMsg)) return false;

    PrescriptionRecord existing;
    if (!loadPrescriptionById(db, hospitalId, prescriptionId, existing)) {
        outHttpStatus = 404;
        outErrorCode = "PRESCRIPTION_NOT_FOUND";
        outErrorMsg = "Prescription '" + prescriptionId + "' was not found.";
        return false;
    }

    if (existing.doctorId != caller.id) {
        outHttpStatus = 403;
        outErrorCode = "NOT_SERVING_DOCTOR";
        outErrorMsg = "Only the serving doctor who created this prescription may edit it.";
        return false;
    }

    if (existing.status != "DRAFT") {
        outHttpStatus = 409;
        outErrorCode = "PRESCRIPTION_NOT_EDITABLE";
        outErrorMsg = "Finalised, revised, or cancelled prescriptions cannot be edited.";
        return false;
    }

    std::string newDiag = diagnosis.has_value() ? *diagnosis : existing.diagnosis;
    std::vector<PrescriptionMedicine> newMeds = medicines.has_value() ? *medicines : existing.medicines;
    std::optional<std::string> sigCheck = signatureData.has_value()
        ? signatureData
        : std::optional<std::string>(existing.signatureData);

    std::string valErr;
    if (!validateDraftInput(newDiag, newMeds, sigCheck, valErr)) {
        outHttpStatus = 400;
        outErrorCode = "VALIDATION_ERROR";
        outErrorMsg = valErr;
        return false;
    }

    std::string now = nowIsoUtc();
    std::string newSig = signatureData.has_value() ? *signatureData : existing.signatureData;
    std::string newSignedAt = newSig.empty() ? "" : (signatureData.has_value() ? now : existing.signedAt);

    ScopedTransaction tx(*db);
    if (!tx.isActive()) {
        outHttpStatus = 500;
        outErrorCode = "TX_FAILED";
        outErrorMsg = "Failed to start transaction.";
        return false;
    }

    Statement upd(db->getRawHandle(),
        "UPDATE prescriptions SET diagnosis = ?, signature_data = ?, signed_at = ?, updated_at = ? "
        "WHERE prescription_id = ? AND status = 'DRAFT';");
    if (!upd.isValid()) {
        outHttpStatus = 500;
        outErrorCode = "UPDATE_FAILED";
        outErrorMsg = "Failed to prepare prescription update.";
        return false;
    }
    upd.bindText(1, newDiag);
    upd.bindText(2, newSig);
    upd.bindText(3, newSignedAt);
    upd.bindText(4, now);
    upd.bindText(5, prescriptionId);
    if (upd.step() != SQLITE_DONE) {
        outHttpStatus = 500;
        outErrorCode = "UPDATE_FAILED";
        outErrorMsg = "Failed to update prescription draft.";
        return false;
    }

    if (medicines.has_value() && !replaceMedicines(db, prescriptionId, newMeds)) {
        outHttpStatus = 500;
        outErrorCode = "UPDATE_FAILED";
        outErrorMsg = "Failed to update prescription medicines.";
        return false;
    }

    if (!tx.commit()) {
        outHttpStatus = 500;
        outErrorCode = "TX_COMMIT_FAILED";
        outErrorMsg = "Failed to commit prescription update.";
        return false;
    }

    loadPrescriptionById(db, hospitalId, prescriptionId, outRecord);
    return true;
}

bool PrescriptionService::finalizePrescription(DatabaseManager* db,
                                               const AuthUser& caller,
                                               const std::string& hospitalId,
                                               const std::string& prescriptionId,
                                               PrescriptionRecord& outRecord,
                                               int& outHttpStatus,
                                               std::string& outErrorCode,
                                               std::string& outErrorMsg) {
    if (!checkDbAvailable(db, outHttpStatus, outErrorCode, outErrorMsg)) return false;
    if (caller.role != "Doctor") {
        outHttpStatus = 403;
        outErrorCode = "FORBIDDEN";
        outErrorMsg = "Only Doctors may finalise prescriptions.";
        return false;
    }
    if (!checkHospitalAccess(caller, hospitalId, outHttpStatus, outErrorCode, outErrorMsg)) return false;

    PrescriptionRecord existing;
    if (!loadPrescriptionById(db, hospitalId, prescriptionId, existing)) {
        outHttpStatus = 404;
        outErrorCode = "PRESCRIPTION_NOT_FOUND";
        outErrorMsg = "Prescription '" + prescriptionId + "' was not found.";
        return false;
    }

    if (existing.doctorId != caller.id) {
        outHttpStatus = 403;
        outErrorCode = "NOT_SERVING_DOCTOR";
        outErrorMsg = "Only the serving doctor may finalise this prescription.";
        return false;
    }

    if (existing.status != "DRAFT") {
        outHttpStatus = 409;
        outErrorCode = "PRESCRIPTION_NOT_DRAFT";
        outErrorMsg = "Only a DRAFT prescription can be finalised.";
        return false;
    }

    if (trimCopy(existing.diagnosis).empty()) {
        outHttpStatus = 400;
        outErrorCode = "VALIDATION_ERROR";
        outErrorMsg = "Diagnosis is required before finalising.";
        return false;
    }
    if (existing.medicines.empty()) {
        outHttpStatus = 400;
        outErrorCode = "VALIDATION_ERROR";
        outErrorMsg = "At least one medicine is required before finalising.";
        return false;
    }
    for (const auto& m : existing.medicines) {
        if (trimCopy(m.medicineName).empty() || trimCopy(m.dosage).empty() ||
            trimCopy(m.frequency).empty() || trimCopy(m.duration).empty() ||
            trimCopy(m.instructions).empty()) {
            outHttpStatus = 400;
            outErrorCode = "VALIDATION_ERROR";
            outErrorMsg = "Every medicine field (name, dosage, frequency, duration, instructions) must be filled before finalising.";
            return false;
        }
    }
    std::string sigErr;
    if (!isValidSignatureDataUrl(existing.signatureData, sigErr)) {
        outHttpStatus = 400;
        outErrorCode = "VALIDATION_ERROR";
        outErrorMsg = sigErr;
        return false;
    }

    std::string now = nowIsoUtc();

    ScopedTransaction tx(*db);
    if (!tx.isActive()) {
        outHttpStatus = 500;
        outErrorCode = "TX_FAILED";
        outErrorMsg = "Failed to begin finalisation transaction.";
        return false;
    }

    // If this draft supersedes a previous finalised version, mark the previous version REVISED first
    if (existing.previousPrescriptionId.has_value() && !existing.previousPrescriptionId->empty()) {
        Statement sup(db->getRawHandle(),
            "UPDATE prescriptions SET status = 'REVISED', updated_at = ? "
            "WHERE prescription_id = ? AND status = 'FINALIZED';");
        if (!sup.isValid()) {
            outHttpStatus = 500;
            outErrorCode = "FINALIZE_FAILED";
            outErrorMsg = "Failed to supersede previous prescription.";
            return false;
        }
        sup.bindText(1, now);
        sup.bindText(2, *existing.previousPrescriptionId);
        if (sup.step() != SQLITE_DONE) {
            outHttpStatus = 500;
            outErrorCode = "FINALIZE_FAILED";
            outErrorMsg = "Failed to mark previous version as REVISED.";
            return false;
        }
    }

    Statement fin(db->getRawHandle(),
        "UPDATE prescriptions SET status = 'FINALIZED', finalized_at = ?, updated_at = ? "
        "WHERE prescription_id = ? AND status = 'DRAFT';");
    if (!fin.isValid()) {
        outHttpStatus = 500;
        outErrorCode = "FINALIZE_FAILED";
        outErrorMsg = "Failed to prepare prescription finalisation.";
        return false;
    }
    fin.bindText(1, now);
    fin.bindText(2, now);
    fin.bindText(3, prescriptionId);
    if (fin.step() != SQLITE_DONE) {
        outHttpStatus = 500;
        outErrorCode = "FINALIZE_FAILED";
        outErrorMsg = "Failed to finalise prescription.";
        return false;
    }

    if (!tx.commit()) {
        outHttpStatus = 500;
        outErrorCode = "TX_COMMIT_FAILED";
        outErrorMsg = "Failed to commit prescription finalisation.";
        return false;
    }

    loadPrescriptionById(db, hospitalId, prescriptionId, outRecord);
    return true;
}

bool PrescriptionService::revisePrescription(DatabaseManager* db,
                                             const AuthUser& caller,
                                             const std::string& hospitalId,
                                             const std::string& prescriptionId,
                                             const std::string& reason,
                                             PrescriptionRecord& outRecord,
                                             int& outHttpStatus,
                                             std::string& outErrorCode,
                                             std::string& outErrorMsg) {
    if (!checkDbAvailable(db, outHttpStatus, outErrorCode, outErrorMsg)) return false;
    if (caller.role != "Doctor") {
        outHttpStatus = 403;
        outErrorCode = "FORBIDDEN";
        outErrorMsg = "Only Doctors may revise prescriptions.";
        return false;
    }
    if (!checkHospitalAccess(caller, hospitalId, outHttpStatus, outErrorCode, outErrorMsg)) return false;

    std::string cleanReason = trimCopy(reason);
    if (cleanReason.empty()) {
        outHttpStatus = 400;
        outErrorCode = "MISSING_REASON";
        outErrorMsg = "A revision reason is required.";
        return false;
    }
    if (cleanReason.size() > prescription_limits::MAX_REASON_LEN) {
        outHttpStatus = 400;
        outErrorCode = "VALIDATION_ERROR";
        outErrorMsg = "Revision reason exceeds maximum length.";
        return false;
    }

    PrescriptionRecord existing;
    if (!loadPrescriptionById(db, hospitalId, prescriptionId, existing)) {
        outHttpStatus = 404;
        outErrorCode = "PRESCRIPTION_NOT_FOUND";
        outErrorMsg = "Prescription '" + prescriptionId + "' was not found.";
        return false;
    }

    if (existing.doctorId != caller.id) {
        outHttpStatus = 403;
        outErrorCode = "NOT_SERVING_DOCTOR";
        outErrorMsg = "Only the serving doctor may revise this prescription.";
        return false;
    }

    if (existing.status != "FINALIZED") {
        outHttpStatus = 409;
        outErrorCode = "PRESCRIPTION_NOT_FINALIZED";
        outErrorMsg = "Only a FINALIZED prescription can be revised.";
        return false;
    }

    if (hasActiveDraftForVisit(db, existing.visitId)) {
        outHttpStatus = 409;
        outErrorCode = "DRAFT_ALREADY_EXISTS";
        outErrorMsg = "A revision draft already exists for this visit.";
        return false;
    }

    std::string now = nowIsoUtc();
    int nextVer = getMaxVersionForVisit(db, existing.visitId) + 1;
    std::string newRxId = generatePrescriptionId();

    ScopedTransaction tx(*db);
    if (!tx.isActive()) {
        outHttpStatus = 500;
        outErrorCode = "TX_FAILED";
        outErrorMsg = "Failed to begin revision transaction.";
        return false;
    }

    Statement ins(db->getRawHandle(),
        "INSERT INTO prescriptions (prescription_id, visit_id, hospital_id, patient_id, patient_name, "
        "doctor_id, doctor_name, version, status, diagnosis, signature_data, signed_at, finalized_at, "
        "created_at, updated_at, previous_prescription_id, revision_reason, cancel_reason) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT', ?, '', '', '', ?, ?, ?, ?, '');");
    if (!ins.isValid()) {
        outHttpStatus = 500;
        outErrorCode = "REVISE_FAILED";
        outErrorMsg = "Failed to prepare revision draft.";
        return false;
    }
    ins.bindText(1, newRxId);
    ins.bindText(2, existing.visitId);
    ins.bindText(3, existing.hospitalId);
    ins.bindText(4, existing.patientId);
    ins.bindText(5, existing.patientName);
    ins.bindText(6, caller.id);
    ins.bindText(7, caller.name);
    ins.bindInt(8, nextVer);
    ins.bindText(9, existing.diagnosis);
    ins.bindText(10, now);
    ins.bindText(11, now);
    ins.bindText(12, existing.prescriptionId);
    ins.bindText(13, cleanReason);

    if (ins.step() != SQLITE_DONE) {
        outHttpStatus = 500;
        outErrorCode = "REVISE_FAILED";
        outErrorMsg = "Failed to create revision draft.";
        return false;
    }

    if (!replaceMedicines(db, newRxId, existing.medicines)) {
        outHttpStatus = 500;
        outErrorCode = "REVISE_FAILED";
        outErrorMsg = "Failed to copy medicines to revision draft.";
        return false;
    }

    if (!tx.commit()) {
        outHttpStatus = 500;
        outErrorCode = "TX_COMMIT_FAILED";
        outErrorMsg = "Failed to commit revision draft.";
        return false;
    }

    loadPrescriptionById(db, hospitalId, newRxId, outRecord);
    return true;
}

bool PrescriptionService::cancelPrescription(DatabaseManager* db,
                                             const AuthUser& caller,
                                             const std::string& hospitalId,
                                             const std::string& prescriptionId,
                                             const std::string& reason,
                                             PrescriptionRecord& outRecord,
                                             int& outHttpStatus,
                                             std::string& outErrorCode,
                                             std::string& outErrorMsg) {
    if (!checkDbAvailable(db, outHttpStatus, outErrorCode, outErrorMsg)) return false;
    if (caller.role != "Doctor") {
        outHttpStatus = 403;
        outErrorCode = "FORBIDDEN";
        outErrorMsg = "Only Doctors may cancel prescriptions.";
        return false;
    }
    if (!checkHospitalAccess(caller, hospitalId, outHttpStatus, outErrorCode, outErrorMsg)) return false;

    std::string cleanReason = trimCopy(reason);
    if (cleanReason.empty()) {
        outHttpStatus = 400;
        outErrorCode = "MISSING_REASON";
        outErrorMsg = "A cancellation reason is required.";
        return false;
    }
    if (cleanReason.size() > prescription_limits::MAX_REASON_LEN) {
        outHttpStatus = 400;
        outErrorCode = "VALIDATION_ERROR";
        outErrorMsg = "Cancellation reason exceeds maximum length.";
        return false;
    }

    PrescriptionRecord existing;
    if (!loadPrescriptionById(db, hospitalId, prescriptionId, existing)) {
        outHttpStatus = 404;
        outErrorCode = "PRESCRIPTION_NOT_FOUND";
        outErrorMsg = "Prescription '" + prescriptionId + "' was not found.";
        return false;
    }

    if (existing.doctorId != caller.id) {
        outHttpStatus = 403;
        outErrorCode = "NOT_SERVING_DOCTOR";
        outErrorMsg = "Only the serving doctor may cancel this prescription.";
        return false;
    }

    if (existing.status != "DRAFT" && existing.status != "FINALIZED") {
        outHttpStatus = 409;
        outErrorCode = "INVALID_STATE";
        outErrorMsg = "Only a DRAFT or FINALIZED prescription can be cancelled.";
        return false;
    }

    std::string now = nowIsoUtc();
    ScopedTransaction tx(*db);
    if (!tx.isActive()) {
        outHttpStatus = 500;
        outErrorCode = "TX_FAILED";
        outErrorMsg = "Failed to start cancellation transaction.";
        return false;
    }

    Statement upd(db->getRawHandle(),
        "UPDATE prescriptions SET status = 'CANCELLED', cancel_reason = ?, updated_at = ? "
        "WHERE prescription_id = ?;");
    if (!upd.isValid()) {
        outHttpStatus = 500;
        outErrorCode = "CANCEL_FAILED";
        outErrorMsg = "Failed to prepare cancellation.";
        return false;
    }
    upd.bindText(1, cleanReason);
    upd.bindText(2, now);
    upd.bindText(3, prescriptionId);
    if (upd.step() != SQLITE_DONE) {
        outHttpStatus = 500;
        outErrorCode = "CANCEL_FAILED";
        outErrorMsg = "Failed to cancel prescription.";
        return false;
    }

    // Cancelling the current finalised version also cancels any pending revision draft for this visit
    if (existing.status == "FINALIZED") {
        Statement updDraft(db->getRawHandle(),
            "UPDATE prescriptions SET status = 'CANCELLED', cancel_reason = ?, updated_at = ? "
            "WHERE visit_id = ? AND status = 'DRAFT';");
        if (!updDraft.isValid()) {
            outHttpStatus = 500;
            outErrorCode = "CANCEL_FAILED";
            outErrorMsg = "Failed to cancel pending revision draft.";
            return false;
        }
        updDraft.bindText(1, cleanReason);
        updDraft.bindText(2, now);
        updDraft.bindText(3, existing.visitId);
        if (updDraft.step() != SQLITE_DONE) {
            outHttpStatus = 500;
            outErrorCode = "CANCEL_FAILED";
            outErrorMsg = "Failed to cancel pending revision draft.";
            return false;
        }
    }

    if (!tx.commit()) {
        outHttpStatus = 500;
        outErrorCode = "TX_COMMIT_FAILED";
        outErrorMsg = "Failed to commit cancellation.";
        return false;
    }

    loadPrescriptionById(db, hospitalId, prescriptionId, outRecord);
    return true;
}

} // namespace smarter
