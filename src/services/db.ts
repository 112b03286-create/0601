import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc,
  updateDoc,
  getDocs,
  onSnapshot, 
  getDocFromServer,
  query,
  where
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";
import { Patient } from "../types";

// Firebase error instrumentation conforming to system integrations skill
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: "anonymous_kiosk_portal",
      email: "kiosk@carebridge.tw"
    },
    operationType,
    path
  };
  console.error("Firestore Core Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Check if Firebase has active credentials
const isFirebaseReady = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId);

let db: any = null;
if (isFirebaseReady) {
  try {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    
    // Perform standard connection verification
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, "test", "connection"));
        console.log("Firestore ready & successfully verified server contact.");
      } catch (error) {
        if (error instanceof Error && error.message.includes("client is offline")) {
          console.warn("Firestore initialized, but server reports client is offline.");
        }
      }
    };
    testConnection();
  } catch (err) {
    console.error("Error setting up Firebase client, running fallback database.", err);
  }
} else {
  console.log("Firebase credentials unavailable. running CareBridge Local DB Engine with Cross-Frame Broadcast.");
}

// Local Storage Helper keys
const LS_KEY = "carebridge_patients";
const DB_UPDATE_EVENT = "carebridge_patient_updated";

// Helper to write mock local list
function getLocalPatients(): Patient[] {
  const raw = localStorage.getItem(LS_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch (err) {
    return [];
  }
}

function saveLocalPatients(patients: Patient[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(patients));
  // Dispatch custom client notification so other views sync instantly
  window.dispatchEvent(new CustomEvent(DB_UPDATE_EVENT, { detail: patients }));
}

// ---------------- DATABASE ACTIONS ----------------

// Verify if National ID is already registered to avoid duplication
export async function isNationalIdRegistered(nationalId: string): Promise<boolean> {
  const cleanId = nationalId.trim().toUpperCase();
  if (!cleanId) return false;

  if (isFirebaseReady && db) {
    try {
      const q = query(collection(db, "patients"), where("nationalId", "==", cleanId));
      const querySnapshot = await getDocs(q);
      return !querySnapshot.empty;
    } catch (err) {
      console.error("Firebase duplicate check failed, using local fallback", err);
    }
  }

  // Fallback check
  const localList = getLocalPatients();
  return localList.some(p => p.nationalId.trim().toUpperCase() === cleanId);
}

// Add a patient record
export async function addPatient(patient: Patient): Promise<void> {
  // Prevent duplicate insertion
  const isDuplicate = await isNationalIdRegistered(patient.nationalId);
  if (isDuplicate) {
    throw new Error(`身分證字號 ${patient.nationalId} 已經註冊過，請勿重複新增`);
  }

  // Ensure patient values are properly capitalized & trimmed
  const cleanPatient: Patient = {
    ...patient,
    nationalId: patient.nationalId.trim().toUpperCase(),
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  if (isFirebaseReady && db) {
    const path = `patients/${cleanPatient.id}`;
    try {
      await setDoc(doc(db, "patients", cleanPatient.id), cleanPatient);
      console.log(`Successfully persisted patient ${cleanPatient.id} to Firestore.`);
      return;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Fallback to local storage persistence
  console.log("Persisting patient via local storage database...", cleanPatient);
  const current = getLocalPatients();
  saveLocalPatients([...current, cleanPatient]);
}

// Update an existing patient's clinical details (consult notes, prescription, status)
export async function updatePatient(patientId: string, updates: Partial<Patient>): Promise<void> {
  const updatedTime = Date.now();

  if (isFirebaseReady && db) {
    const path = `patients/${patientId}`;
    try {
      await updateDoc(doc(db, "patients", patientId), {
        ...updates,
        updatedAt: updatedTime
      });
      console.log(`Successfully updated patient ${patientId} in Firestore.`);
      return;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Fallback local update
  const current = getLocalPatients();
  const updatedList = current.map(p => {
    if (p.id === patientId) {
      return { ...p, ...updates, updatedAt: updatedTime };
    }
    return p;
  });
  saveLocalPatients(updatedList);
}

// Subscribe to real-time clinical patient updates
export function subscribePatients(onChange: (patients: Patient[]) => void): () => void {
  if (isFirebaseReady && db) {
    const collRef = collection(db, "patients");
    console.log("Subscribing to live Firestore updates on path: patients");
    
    // Attach standard Firestore listener
    const unsubscribe = onSnapshot(collRef, (snapshot) => {
      const records: Patient[] = [];
      snapshot.forEach((docSnap) => {
        records.push(docSnap.data() as Patient);
      });
      // Sort patients chronologically by default
      records.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      onChange(records);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "patients");
    });
    
    return unsubscribe;
  }

  // Fallback real-time state machine using localStorage & custom event pipeline
  console.log("Attaching synchronized react storage monitor for Real-Time preview.");
  
  // Handler for custom local database changes
  const handleDBUpdate = (e: Event) => {
    const customEvent = e as CustomEvent<Patient[]>;
    const sorted = [...(customEvent.detail || [])].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    onChange(sorted);
  };

  // Handler for changes made from separate frames/tabs (Storage API)
  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === LS_KEY) {
      const parsed = getLocalPatients().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      onChange(parsed);
    }
  };

  // Bind listeners
  window.addEventListener(DB_UPDATE_EVENT, handleDBUpdate);
  window.addEventListener("storage", handleStorageEvent);

  // Trigger initial list render
  const initial = getLocalPatients().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  onChange(initial);

  // Return unsubscribe handler to clean garbage
  return () => {
    window.removeEventListener(DB_UPDATE_EVENT, handleDBUpdate);
    window.removeEventListener("storage", handleStorageEvent);
  };
}
