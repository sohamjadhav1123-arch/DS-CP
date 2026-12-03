#pragma once

#include "smarter/AuthService.h"
#include "smarter/Prescription.hpp"

#include <optional>
#include <string>
#include <vector>

namespace smarter {

class DatabaseManager;

class PrescriptionService {
public:
    static std::string nowIsoUtc();

    static bool isValidSignatureDataUrl(const std::string& sig, std::string& outError);
    static bool validateDraftInput(const std::string& diagnosis,
                                   const std::vector<PrescriptionMedicine>& medicines,
                                   const std::optional<std::string>& signatureData,
                                   std::string& outError);

    static bool getSummaryForHospital(DatabaseManager* db,
                                      const AuthUser& caller,
                                      const std::string& hospitalId,
                                      std::vector<PrescriptionSummaryItem>& outItems,
                                      int& outHttpStatus,
                                      std::string& outErrorCode,
                                      std::string& outErrorMsg);

    static bool getPrescriptionsForVisit(DatabaseManager* db,
                                         const AuthUser& caller,
                                         const std::string& hospitalId,
                                         const std::string& visitId,
                                         std::vector<PrescriptionRecord>& outRecords,
                                         int& outHttpStatus,
                                         std::string& outErrorCode,
                                         std::string& outErrorMsg);

    static bool createDraft(DatabaseManager* db,
                            const AuthUser& caller,
                            const std::string& hospitalId,
                            const std::string& visitId,
                            const std::string& diagnosis,
                            const std::vector<PrescriptionMedicine>& medicines,
                            const std::optional<std::string>& signatureData,
                            PrescriptionRecord& outRecord,
                            int& outHttpStatus,
                            std::string& outErrorCode,
                            std::string& outErrorMsg);

    static bool updateDraft(DatabaseManager* db,
                            const AuthUser& caller,
                            const std::string& hospitalId,
                            const std::string& prescriptionId,
                            const std::optional<std::string>& diagnosis,
                            const std::optional<std::vector<PrescriptionMedicine>>& medicines,
                            const std::optional<std::string>& signatureData,
                            PrescriptionRecord& outRecord,
                            int& outHttpStatus,
                            std::string& outErrorCode,
                            std::string& outErrorMsg);

    static bool finalizePrescription(DatabaseManager* db,
                                     const AuthUser& caller,
                                     const std::string& hospitalId,
                                     const std::string& prescriptionId,
                                     PrescriptionRecord& outRecord,
                                     int& outHttpStatus,
                                     std::string& outErrorCode,
                                     std::string& outErrorMsg);

    static bool revisePrescription(DatabaseManager* db,
                                   const AuthUser& caller,
                                   const std::string& hospitalId,
                                   const std::string& prescriptionId,
                                   const std::string& reason,
                                   PrescriptionRecord& outRecord,
                                   int& outHttpStatus,
                                   std::string& outErrorCode,
                                   std::string& outErrorMsg);

    static bool cancelPrescription(DatabaseManager* db,
                                   const AuthUser& caller,
                                   const std::string& hospitalId,
                                   const std::string& prescriptionId,
                                   const std::string& reason,
                                   PrescriptionRecord& outRecord,
                                   int& outHttpStatus,
                                   std::string& outErrorCode,
                                   std::string& outErrorMsg);
};

} // namespace smarter
