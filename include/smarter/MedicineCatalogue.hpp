#pragma once

#include <string>
#include <vector>

namespace smarter {

struct MedicineCatalogueItem {
    std::string name;
    std::string form;
};

inline const std::vector<MedicineCatalogueItem>& getMedicineCatalogue() {
    static const std::vector<MedicineCatalogueItem> catalogue = {
        {"Paracetamol", "Tablet"},
        {"Ibuprofen", "Tablet"},
        {"Aspirin", "Tablet"},
        {"Amoxicillin", "Capsule"},
        {"Azithromycin", "Tablet"},
        {"Ceftriaxone", "Injection"},
        {"Ciprofloxacin", "Tablet"},
        {"Metronidazole", "Tablet"},
        {"Omeprazole", "Capsule"},
        {"Pantoprazole", "Tablet"},
        {"Ondansetron", "Tablet"},
        {"Metoclopramide", "Injection"},
        {"Salbutamol", "Inhaler"},
        {"Budesonide", "Inhaler"},
        {"Cetirizine", "Tablet"},
        {"Loratadine", "Tablet"},
        {"Hydrocortisone", "Injection"},
        {"Prednisolone", "Tablet"},
        {"Atorvastatin", "Tablet"},
        {"Amlodipine", "Tablet"},
        {"Metoprolol", "Tablet"},
        {"Furosemide", "Injection"},
        {"Metformin", "Tablet"},
        {"Insulin Regular", "Injection"},
        {"Oral Rehydration Salts", "Powder"},
        {"Dextrose Saline", "Infusion"}
    };
    return catalogue;
}

} // namespace smarter
