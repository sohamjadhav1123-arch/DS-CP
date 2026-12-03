#pragma once

#include <string>
#include <vector>
#include <optional>

namespace smarter {

struct PrescriptionMedicine {
    int position = 0;
    std::string medicineName;
    std::string dosage;
    std::string frequency;
    std::string duration;
    std::string instructions;
};

struct PrescriptionRecord {
    std::string prescriptionId;
    std::string visitId;
    std::string hospitalId;
    std::string patientId;
    std::string patientName;
    std::string doctorId;
    std::string doctorName;
    int version = 1;
    std::string status; // "DRAFT", "FINALIZED", "REVISED", "CANCELLED"
    std::string diagnosis;
    std::string signatureData;
    std::string signedAt;
    std::string finalizedAt;
    std::string createdAt;
    std::string updatedAt;
    std::optional<std::string> previousPrescriptionId;
    std::string revisionReason;
    std::string cancelReason;
    std::vector<PrescriptionMedicine> medicines;
};

struct PrescriptionSummaryItem {
    std::string visitId;
    std::string displayState; // NOT_PRESCRIBED, DRAFT, FINALIZED, REVISED, CANCELLED
    bool canView = false;
    bool canEdit = false;
};

namespace prescription_limits {
    constexpr size_t MAX_MEDICINES = 25;
    constexpr size_t MAX_DIAGNOSIS_LEN = 2000;
    constexpr size_t MAX_REASON_LEN = 500;
    constexpr size_t MAX_FIELD_LEN = 200;
    constexpr size_t MAX_SIGNATURE_LEN = 220000; // ~200 KB PNG data URL
} // namespace prescription_limits

} // namespace smarter
