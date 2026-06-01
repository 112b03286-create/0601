/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Core Patient database schema requested by user
export interface Patient {
  id: string; // UUID
  nationalId: string; // Taiwanese ID (e.g. A123456789)
  name: string;
  birthDate: string; // YYYY-MM-DD
  gender: string; // Male / Female / Other
  phone: string;
  address: string;
  insuranceCardNumber: string; // 12-digit NHI card number
  createdAt: number; // timestamp MS
  updatedAt: number; // timestamp MS
  source: "ocr_scan" | "manual";
  status?: "pending" | "admitted" | "consulting" | "completed";
  consultNotes?: string;
  prescription?: string;
  digitalSignature?: string; // base64 SVG signature
}

// FHIR Patient resource definition for Taiwanese interoperability (Taiwan FHIR Core Guidelines)
export interface FHIRPatient {
  resourceType: "Patient";
  id: string;
  active: boolean;
  name: Array<{
    use: "official";
    text: string;
    family?: string;
    given?: string[];
  }>;
  identifier: Array<{
    use: "official";
    system: "https://dep.mohw.gov.tw/fhir/id/nationalId" | "https://dep.mohw.gov.tw/fhir/id/nhiCard";
    value: string;
  }>;
  telecom: Array<{
    system: "phone";
    value: string;
    use: "mobile" | "home";
  }>;
  gender: "male" | "female" | "other" | "unknown";
  birthDate: string;
  address: Array<{
    use: "home";
    text: string;
  }>;
  meta: {
    lastUpdated: string;
    source: string;
    profile: string[];
  };
}

// Helper to convert real patient document to FHIR standard JSON
export function convertToFHIRPatient(patient: Patient): FHIRPatient {
  let mappedGender: FHIRPatient["gender"] = "unknown";
  const genLower = patient.gender?.toLowerCase() || "";
  if (genLower.includes("m") || genLower.includes("男")) {
    mappedGender = "male";
  } else if (genLower.includes("f") || genLower.includes("女")) {
    mappedGender = "female";
  } else if (genLower.includes("other") || genLower.includes("其他")) {
    mappedGender = "other";
  }

  return {
    resourceType: "Patient",
    id: patient.id,
    active: true,
    name: [
      {
        use: "official",
        text: patient.name,
        family: patient.name.substring(0, 1),
        given: [patient.name.substring(1)]
      }
    ],
    identifier: [
      {
        use: "official",
        system: "https://dep.mohw.gov.tw/fhir/id/nationalId",
        value: patient.nationalId
      },
      {
        use: "official",
        system: "https://dep.mohw.gov.tw/fhir/id/nhiCard",
        value: patient.insuranceCardNumber
      }
    ],
    telecom: [
      {
        system: "phone",
        value: patient.phone,
        use: "mobile"
      }
    ],
    gender: mappedGender,
    birthDate: patient.birthDate,
    address: [
      {
        use: "home",
        text: patient.address
      }
    ],
    meta: {
      lastUpdated: new Date(patient.updatedAt || patient.createdAt || Date.now()).toISOString(),
      source: `CareBridge Portal (FHIR ${patient.source || "ocr_scan"})`,
      profile: ["https://twcore.fhir.tw/fhir/StructureDefinition/Patient-twcore"]
    }
  };
}
