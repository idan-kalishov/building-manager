// types.ts
export type LeadStatus =
  | "new"
  | "contacted"
  | "proposal"
  | "negotiation"
  | "closed"
  | "irrelevant";
export type LeadPriority = "high" | "medium" | "low";

export type TaskPriority = "high" | "medium" | "low";
export type Technician = "גדי" | "עידן" | "אחר";

export interface TaskUpdate {
  id: string;
  technician: Technician;
  message: string;
  timestamp: string;
  oldDueDate?: string;
  newDueDate?: string;
}

export interface ContactPerson {
  id: string;
  name: string;
  phone: string;
  role?: string;
  notes?: string;
}

export interface Task {
  id?: string;
  taskType?: "regular" | "field";
  title: string;
  description?: string;
  buildingAddress?: string;
  dueDate?: string;
  priority?: TaskPriority;
  done?: boolean;
  createdAt?: any;
  updates?: TaskUpdate[];
  contactPersons?: ContactPerson[];
  notes?: string;
  supplierId?: string; // קישור לספק
  supplierName?: string; // שם הספק (להצגה מהירה)
}

export interface LeadNote {
  id: string;
  timestamp: string;
  author: string;
  message: string;
  createdAt?: string;
  text?: string;
}

export interface Lead {
  id?: string;
  address?: string;
  tenantsCount?: number;
  contactPersons?: ContactPerson[];
  name: string;
  phone: string;
  email?: string;
  currentCompany?: string;
  currentCost?: number;
  proposalDate?: string;
  proposalConfirmed?: boolean;
  followUpDate?: string;
  followUpNotes?: string;
  managementCost?: number;
  cleaningCost?: string;
  gardeningCost?: string;
  status: LeadStatus;
  priority?: LeadPriority;
  order?: number;
  notes?: string;
  notesList?: LeadNote[];
  createdAt?: any;
  updatedAt?: any;
  customFields?: { id: string; label: string; value: string }[];
}

export interface GlobalCustomField {
  id: string;
  label: string;
}

export interface GlobalCustomSection {
  id: string;
  title: string;
  fields: GlobalCustomField[];
}

export interface Building {
  id?: string;
  address: string;
  floors: number;
  units: number;
  entryCode?: string;
  contractStart?: string;
  notes?: string;
  specialNotes?: string;
  general?: Record<string, any>;
  technical?: Record<string, any>;
  intercom?: Record<string, any>;
  suppliers?: Record<string, any>;
  gardening?: Record<string, any>;
  bank?: Record<string, any>;
  insurance?: Record<string, any>;
  gas?: Record<string, any>;
  roof?: Record<string, any>;
  parking?: Record<string, any>;
  electricity?: Record<string, any>;
  elevator?: Record<string, any>;
  firefighting?: Record<string, any>;
  keys?: Record<string, any>;
  water?: Record<string, any>;
  cleaning?: Record<string, any>;
  lights?: Record<string, any>;
  security?: Record<string, any>;
  airConditioning?: Record<string, any>;
  shelter?: Record<string, any>;
  gates?: Record<string, any>;
  municipality?: Record<string, any>;
  committee?: Record<string, any>;
  culturalAssociation?: Record<string, any>;
  customSections?: {
    id: string;
    title: string;
    fields: { id: string; label: string; value: string }[];
  }[];
  customSectionValues?: Record<string, Record<string, string>>;
}

// types.ts - הוסף את זה בסוף הקובץ

export type SupplierCategory =
  | "electricity" // חשמל
  | "plumbing" // אינסטלציה
  | "locksmith" // מנעולנות
  | "intercom" // אינטרקום
  | "sewage" // ביובית
  | "glazier" // זגג
  | "metalworker" // מסגר
  | "pumps" // משאבות
  | "fire_safety" // כיבוי אש
  | "pest_control" // הדברה
  | "waterproofing" // איטום וגגות
  | "gates_doors" // שערים ודלתות
  | "gas" // גז
  | "elevator" // מעליות
  | "cleaning" // ניקיון
  | "gardening" // גינון
  | "security" // אבטחה
  | "construction" // בניה
  | "other"; // אחר

export type SupplierQuality =
  | "professional"
  | "affordable"
  | "reliable"
  | "fast"
  | "saturday";

export interface Supplier {
  id?: string;
  name: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  address?: string;
  category: string;
  contactPerson?: string;
  notes?: string;
  details?: { id: string; label: string; value: string }[];
  serviceAreas?: string[];
  vehicle?: "motorcycle" | "car" | "both";
  services?: { serviceName: string; price: number | null }[];
  website?: string;
  createdAt?: any;
  updatedAt?: any;
  isActive?: boolean;
  rating?: 1 | 2 | 3 | 4 | 5 | null;
  qualities?: (SupplierQuality | "fast" | "saturday")[];
  tasksCount?: number; // מספר משימות מקושרות
}

// עדכן את Task
