import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  addSupplierCategory,
  addSupplier,
  deleteSupplier,
  subscribeSupplierCategories,
  subscribeSuppliers,
  updateSupplier,
} from "../../lib/suppliers.service";
import type {
  Supplier,
  SupplierCategory,
  SupplierQuality,
} from "../../types";
import { exportSuppliersToExcel } from "../../lib/exportToExcel";
import {
  isIsraeliMobile,
  isPhoneNumberLike,
  normalizeSupplierPhone,
  stripPhoneFormatting,
} from "../../lib/supplierUtils";
import CategoryCombobox from "./CategoryCombobox";
import type { CategoryOption } from "./CategoryCombobox";
import ConfirmModal from "../ConfirmModal";

type SupplierService = { serviceName: string; price: number | null };
type SupplierDraft = Omit<Supplier, "id">;
type SortMode = "rating" | "price" | "name";

const CATEGORY_LABELS: Record<SupplierCategory, string> = {
  electricity: "חשמל",
  plumbing: "אינסטלציה",
  locksmith: "מנעולנים",
  intercom: "טכנאי אינטרקום",
  sewage: "ביובית",
  glazier: "זגג",
  metalworker: "מסגר",
  pumps: "איש משאבות",
  fire_safety: "כיבוי אש",
  pest_control: "הדברה",
  waterproofing: "איטום וגגות",
  gates_doors: "שערים ודלתות",
  gas: "טכנאי גז",
  elevator: "מעליות",
  cleaning: "ניקיון",
  gardening: "גינון",
  security: "אבטחה",
  construction: "בניה",
  other: "אחר",
};

const CATEGORY_ORDER: SupplierCategory[] = [
  "electricity",
  "plumbing",
  "locksmith",
  "intercom",
  "sewage",
  "glazier",
  "metalworker",
  "pumps",
  "fire_safety",
  "pest_control",
  "waterproofing",
  "gates_doors",
  "gas",
  "elevator",
  "cleaning",
  "gardening",
  "security",
  "construction",
  "other",
];

const CATEGORY_COLORS: Record<SupplierCategory, string> = {
  electricity: "bg-yellow-100 text-yellow-900",
  plumbing: "bg-cyan-100 text-cyan-900",
  locksmith: "bg-orange-100 text-orange-900",
  intercom: "bg-indigo-100 text-indigo-900",
  sewage: "bg-teal-100 text-teal-900",
  glazier: "bg-sky-100 text-sky-900",
  metalworker: "bg-slate-200 text-slate-900",
  pumps: "bg-blue-100 text-blue-900",
  fire_safety: "bg-red-100 text-red-900",
  pest_control: "bg-lime-100 text-lime-900",
  waterproofing: "bg-stone-200 text-stone-900",
  gates_doors: "bg-orange-100 text-orange-900",
  gas: "bg-yellow-100 text-yellow-900",
  elevator: "bg-blue-100 text-blue-900",
  cleaning: "bg-green-100 text-green-900",
  gardening: "bg-emerald-100 text-emerald-900",
  security: "bg-red-100 text-red-900",
  construction: "bg-amber-100 text-amber-900",
  other: "bg-gray-100 text-gray-800",
};

const AREAS = [
  "צפון",
  "חיפה והקריות",
  "שרון",
  "גוש דן",
  "תל אביב",
  "ירושלים והסביבה",
  "שפלה",
  "דרום",
  "אילת והערבה",
];

const QUALITY_LABELS: Record<SupplierQuality, string> = {
  professional: "מקצועי",
  affordable: "זול",
  reliable: "אמין",
  fast: "מהיר",
  saturday: "זמין בשבת",
};

const QUALITY_ORDER = Object.keys(QUALITY_LABELS) as SupplierQuality[];
const FIELD_CLASS =
  "w-full min-h-11 rounded-xl border border-gray-300 bg-white px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-blue-400";
const DEFAULT_SERVICES: Partial<Record<SupplierCategory, string>> = {
  plumbing: "סתימה",
  electricity: "התקנת גוף תאורה",
  locksmith: "החלפת מחזיר דלת",
  sewage: "פינוי / שאיבה",
};
const DEFAULT_DRAFT: SupplierDraft = {
  name: "",
  phone: "",
  alternatePhone: "",
  category: "",
  serviceAreas: [],
  services: [],
  rating: null,
  qualities: [],
  details: [],
  notes: "",
  email: "",
  contactPerson: "",
  isActive: true,
};

const getCategoryLabel = (category: string) =>
  CATEGORY_LABELS[category as SupplierCategory] || category || "אחר";

const BUILT_IN_CATEGORY_OPTIONS: CategoryOption[] = CATEGORY_ORDER.map(
  (category) => ({
    value: category,
    label: CATEGORY_LABELS[category],
  }),
);

const categoryFromInput = (value: string) => {
  const normalized = value.trim().toLocaleLowerCase("he");
  const knownCategory = CATEGORY_ORDER.find(
    (category) =>
      category === normalized ||
      CATEGORY_LABELS[category].toLocaleLowerCase("he") === normalized,
  );
  return knownCategory || value.trim();
};

const getDefaultService = (category: string) =>
  DEFAULT_SERVICES[category as SupplierCategory];

function toWhatsAppPhone(phone: string) {
  const normalized = stripPhoneFormatting(phone);
  if (normalized.startsWith("+")) return normalized.slice(1);
  if (normalized.startsWith("00972")) return normalized.slice(2);
  if (normalized.startsWith("0")) return `972${normalized.slice(1)}`;
  return normalized;
}

function normalizeSupplier(supplier: Supplier): Supplier {
  const legacy = supplier as Omit<Supplier, "category"> & {
    category: string;
    serviceArea?: string;
    vehicle?: string;
    servicePrices?: Record<string, number | null>;
  };
  const legacyServices = Object.entries(legacy.servicePrices || {})
    .filter(([, price]) => price !== null && price !== undefined)
    .map(([serviceName, price]) => ({ serviceName, price }));
  const services = supplier.services || legacyServices;
  const serviceArea = supplier.serviceAreas?.length
    ? supplier.serviceAreas
    : legacy.serviceArea
      ? [legacy.serviceArea]
      : [];
  const vehicle =
    legacy.vehicle === "motorcycle" ||
    legacy.vehicle === "car" ||
    legacy.vehicle === "both"
      ? legacy.vehicle
      : undefined;
  return {
    ...supplier,
    category:
      legacy.category === "air_conditioning" || legacy.category === "it"
        ? "other"
        : (legacy.category as SupplierCategory),
    services,
    serviceAreas: serviceArea,
    vehicle,
    qualities: supplier.qualities || [],
    details: supplier.details || [],
  };
}

function draftFromSupplier(supplier: Supplier): SupplierDraft {
  const normalized = normalizeSupplier(supplier);
  const { id, ...draft } = normalized;
  void id;
  return draft;
}

function getServicesForDraft(draft: Partial<SupplierDraft>): SupplierService[] {
  return draft.services || [];
}

function primaryPrice(supplier: Supplier) {
  const normalized = normalizeSupplier(supplier);
  const defaultName = getDefaultService(normalized.category);
  const mainService =
    (defaultName &&
      normalized.services?.find((service) => service.serviceName === defaultName)) ||
    normalized.services?.[0];
  return mainService?.price ?? Number.POSITIVE_INFINITY;
}

function timestampToDate(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const timestamp = value as { toDate?: () => Date };
  if (typeof timestamp.toDate !== "function") return "";
  return timestamp.toDate().toLocaleDateString("he-IL");
}

function SupplierForm({
  initialValue,
  categories,
  onSave,
  onCancel,
  saving,
  isEditing,
}: {
  initialValue: SupplierDraft;
  categories: CategoryOption[];
  onSave: (supplier: SupplierDraft) => Promise<void>;
  onCancel: () => void;
  saving: boolean;
  isEditing: boolean;
}) {
  const [draft, setDraft] = useState<SupplierDraft>(initialValue);
  const [validationError, setValidationError] = useState("");
  const services = getServicesForDraft(draft);
  const patch = (change: Partial<SupplierDraft>) =>
    setDraft((current) => ({ ...current, ...change }));

  const save = async () => {
    if (!draft.name.trim()) {
      setValidationError("יש להזין שם ספק");
      return;
    }
    if (!draft.category.trim()) {
      setValidationError("יש לבחור קטגוריה");
      return;
    }
    setValidationError("");
    try {
      await onSave({
        ...draft,
        name: draft.name.trim(),
        phone: normalizeSupplierPhone(draft.phone),
        alternatePhone: draft.alternatePhone?.trim(),
        category: draft.category,
        services: services.filter(
          (service) => service.serviceName.trim() || service.price !== null,
        ),
      });
    } catch {
      setValidationError("שמירת הספק נכשלה. אפשר לנסות שוב.");
    }
  };

  const updateService = (index: number, change: Partial<SupplierService>) =>
    patch({
      services: services.map((service, currentIndex) =>
        currentIndex === index ? { ...service, ...change } : service,
      ),
    });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center md:p-4"
      dir="rtl"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="supplier-form-title"
        className="flex max-h-[100dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-gray-50 shadow-xl md:max-h-[92vh] md:max-w-2xl md:rounded-2xl"
      >
        <header className="flex shrink-0 items-center justify-between border-b bg-white px-4 py-4">
          <h2 id="supplier-form-title" className="text-xl font-bold">
            {isEditing ? "עריכת ספק" : "ספק חדש"}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="סגירת הטופס"
            className="flex h-11 w-11 items-center justify-center rounded-full text-2xl text-gray-500 hover:bg-gray-100"
          >
            ×
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-6">
          <label className="block space-y-1">
            <span className="text-sm font-semibold">שם ספק *</span>
            <input
              autoFocus
              value={draft.name}
              onChange={(event) => patch({ name: event.target.value })}
              placeholder="שם בעל המקצוע"
              className={FIELD_CLASS}
              required
            />
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-semibold">טלפון סלולרי (אופציונלי)</span>
            <input
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={draft.phone}
              onChange={(event) => patch({ phone: event.target.value })}
              onBlur={() =>
                patch({ phone: normalizeSupplierPhone(draft.phone) })
              }
              placeholder="050-1234567"
              className={`${FIELD_CLASS} text-right`}
              aria-describedby={validationError ? "supplier-form-error" : undefined}
            />
            <span className="block text-xs text-gray-500">
              אפשר להקליד עם מקפים או בלי 0 בהתחלה; המספר יעוצב בשמירה. מספר שלא מזוהה כנייד יישמר כטקסט.
            </span>
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-semibold">קטגוריה *</span>
            <CategoryCombobox
              options={categories}
              value={draft.category}
              onChange={(category) => patch({ category })}
              placeholder="חיפוש או בחירת תחום..."
              ariaLabel="חיפוש ובחירת קטגוריה לספק"
              className={FIELD_CLASS}
            />
            <p className="text-xs text-gray-500">
              הקלידו כדי לחפש. קטגוריות חדשות מוסיפים בכפתור „הוספת תחום” שמחוץ לטופס.
            </p>
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">אזור פעילות בארץ</legend>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={draft.serviceAreas?.includes("כל הארץ") || false}
                onClick={() =>
                  patch({
                    serviceAreas: draft.serviceAreas?.includes("כל הארץ")
                      ? []
                      : ["כל הארץ"],
                  })
                }
                className={`min-h-11 rounded-xl border px-3 text-sm ${
                  draft.serviceAreas?.includes("כל הארץ")
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "bg-white text-gray-700"
                }`}
              >
                כל הארץ
              </button>
              {AREAS.map((area) => {
                const active = draft.serviceAreas?.includes(area) || false;
                return (
                  <button
                    key={area}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      const current = (draft.serviceAreas || []).filter(
                        (item) => item !== "כל הארץ",
                      );
                      patch({
                        serviceAreas: active
                          ? current.filter((item) => item !== area)
                          : [...current, area],
                      });
                    }}
                    className={`min-h-11 rounded-xl border px-3 text-sm ${
                      active
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "bg-white text-gray-700"
                    }`}
                  >
                    {area}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">כלי תנועה</legend>
            <div className="grid grid-cols-3 gap-2">
              {([
                ["motorcycle", "🏍️", "אופנוע"],
                ["car", "🚗", "רכב"],
                ["both", "🏍️🚗", "שניהם"],
              ] as const).map(([vehicle, icon, label]) => (
                <label
                  key={vehicle}
                  className={`flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border text-sm ${
                    draft.vehicle === vehicle
                      ? "border-blue-600 bg-blue-50 text-blue-800"
                      : "bg-white text-gray-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="supplier-vehicle"
                    value={vehicle}
                    checked={draft.vehicle === vehicle}
                    onChange={() => patch({ vehicle })}
                    className="accent-blue-600"
                  />
                  <span>{icon}</span>
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <section className="space-y-3 rounded-xl border bg-white p-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">מחירים (₪)</h3>
              <div className="flex flex-wrap justify-end gap-1">
                {getDefaultService(draft.category) &&
                  !services.some(
                    (service) =>
                      service.serviceName === getDefaultService(draft.category),
                  ) && (
                    <button
                      type="button"
                      onClick={() =>
                        patch({
                          services: [
                            ...services,
                            {
                              serviceName: getDefaultService(draft.category)!,
                              price: null,
                            },
                          ],
                        })
                      }
                      className="min-h-11 rounded-lg px-3 text-sm font-medium text-blue-700 hover:bg-blue-50"
                    >
                      הוסף {getDefaultService(draft.category)}
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      services: [...services, { serviceName: "", price: null }],
                    })
                  }
                  className="min-h-11 rounded-lg px-3 text-sm font-medium text-blue-700 hover:bg-blue-50"
                >
                  + הוסף שירות
                </button>
              </div>
            </div>
            {services.length === 0 && (
              <p className="text-sm text-gray-500">אין שירותים מוגדרים לקטגוריה זו</p>
            )}
            {services.map((service, index) => (
              <div
                key={`${service.serviceName}-${index}`}
                className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_44px] items-center gap-2"
              >
                <input
                  value={service.serviceName}
                  onChange={(event) =>
                    updateService(index, { serviceName: event.target.value })
                  }
                  placeholder="שם השירות"
                  aria-label="שם השירות"
                  className={FIELD_CLASS}
                />
                <div className="relative">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={service.price ?? ""}
                    onChange={(event) =>
                      updateService(index, {
                        price: event.target.value
                          ? Number(event.target.value)
                          : null,
                      })
                    }
                    placeholder="מחיר"
                    aria-label={`מחיר עבור ${service.serviceName || "השירות"}`}
                    className={`${FIELD_CLASS} pl-8`}
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
                    ₪
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="הסרת שירות"
                  onClick={() =>
                    patch({
                      services: services.filter(
                        (_, currentIndex) => currentIndex !== index,
                      ),
                    })
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-xl text-red-600 hover:bg-red-50"
                >
                  ×
                </button>
              </div>
            ))}
          </section>

          <section className="space-y-3 rounded-xl border bg-white p-3">
            <h3 className="font-semibold">דירוג ואיכות</h3>
            <fieldset>
              <legend className="mb-2 text-sm">דירוג בכוכבים</legend>
              <div className="flex flex-row-reverse justify-end gap-1" dir="ltr">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button
                    key={rating}
                    type="button"
                    onClick={() =>
                      patch({
                        rating: draft.rating === rating ? null : (rating as 1 | 2 | 3 | 4 | 5),
                      })
                    }
                    aria-label={`${rating} מתוך 5 כוכבים`}
                    aria-pressed={draft.rating === rating}
                    className={`min-h-12 min-w-12 text-3xl ${
                      draft.rating && rating <= draft.rating
                        ? "text-amber-500"
                        : "text-gray-300"
                    }`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm">איכויות</legend>
              <div className="flex flex-wrap gap-2">
                {QUALITY_ORDER.map((quality) => {
                  const active = draft.qualities?.includes(quality) || false;
                  return (
                    <button
                      key={quality}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        patch({
                          qualities: active
                            ? (draft.qualities || []).filter(
                                (item) => item !== quality,
                              )
                            : [...(draft.qualities || []), quality],
                        })
                      }
                      className={`min-h-11 rounded-full border px-4 text-sm ${
                        active
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-gray-300 bg-white text-gray-700"
                      }`}
                    >
                      {QUALITY_LABELS[quality]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </section>

          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-sm font-semibold">איש קשר</span>
              <input
                value={draft.contactPerson || ""}
                onChange={(event) => patch({ contactPerson: event.target.value })}
                className={FIELD_CLASS}
              />
            </label>
            <label className="space-y-1">
              <span className="text-sm font-semibold">אימייל</span>
              <input
                type="email"
                dir="ltr"
                value={draft.email || ""}
                onChange={(event) => patch({ email: event.target.value })}
                className={FIELD_CLASS}
              />
            </label>
          </section>

          <label className="block space-y-1">
            <span className="text-sm font-semibold">טלפון נוסף / פרטי קשר (טקסט חופשי)</span>
            <input
              value={draft.alternatePhone || ""}
              onChange={(event) => patch({ alternatePhone: event.target.value })}
              placeholder="מספר נוסף או דרך נוספת ליצור קשר"
              className={FIELD_CLASS}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-semibold">הערות</span>
            <textarea
              rows={4}
              value={draft.notes || ""}
              onChange={(event) => patch({ notes: event.target.value })}
              className={FIELD_CLASS}
            />
          </label>

          {draft.details?.length ? (
            <section className="space-y-2 rounded-xl border bg-white p-3">
              <h3 className="font-semibold">פרטים נוספים</h3>
              {draft.details.map((detail) => (
                <div
                  key={detail.id}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_44px] gap-2"
                >
                  <input
                    value={detail.label}
                    onChange={(event) =>
                      patch({
                        details: draft.details?.map((item) =>
                          item.id === detail.id
                            ? { ...item, label: event.target.value }
                            : item,
                        ),
                      })
                    }
                    placeholder="שם הפרט"
                    className={FIELD_CLASS}
                  />
                  <input
                    value={detail.value}
                    onChange={(event) =>
                      patch({
                        details: draft.details?.map((item) =>
                          item.id === detail.id
                            ? { ...item, value: event.target.value }
                            : item,
                        ),
                      })
                    }
                    placeholder="ערך"
                    className={FIELD_CLASS}
                  />
                  <button
                    type="button"
                    aria-label="הסרת פרט"
                    onClick={() =>
                      patch({
                        details: draft.details?.filter(
                          (item) => item.id !== detail.id,
                        ),
                      })
                    }
                    className="min-h-11 text-xl text-red-600"
                  >
                    ×
                  </button>
                </div>
              ))}
            </section>
          ) : null}
          <button
            type="button"
            onClick={() =>
              patch({
                details: [
                  ...(draft.details || []),
                  { id: crypto.randomUUID(), label: "", value: "" },
                ],
              })
            }
            className="min-h-11 rounded-lg border border-blue-200 px-4 text-sm font-medium text-blue-700"
          >
            + הוסף פרט נוסף
          </button>

          {isEditing && (
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={draft.isActive !== false}
                onChange={(event) => patch({ isActive: event.target.checked })}
                className="h-5 w-5 accent-blue-600"
              />
              ספק פעיל
            </label>
          )}

          {validationError && (
            <p
              id="supplier-form-error"
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
            >
              {validationError}
            </p>
          )}
        </div>

        <footer className="sticky bottom-0 flex shrink-0 gap-3 border-t bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="min-h-12 flex-1 rounded-xl bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "שומר..." : "שמור ספק"}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-12 rounded-xl border px-5 font-medium text-gray-700"
          >
            ביטול
          </button>
        </footer>
      </section>
    </div>
  );
}

function ImportSuppliers({
  suppliers,
  onClose,
  onImport,
}: {
  suppliers: Supplier[];
  onClose: () => void;
  onImport: (rows: SupplierDraft[]) => Promise<void>;
}) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [category, setCategory] = useState<string>("electricity");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const fieldLabels = [
    ["name", "שם ספק"],
    ["phone", "טלפון"],
    ["category", "קטגוריה"],
    ["serviceAreas", "אזור פעילות"],
    ["email", "אימייל"],
    ["contactPerson", "איש קשר"],
    ["notes", "הערות"],
  ] as const;

  const readFile = async (file?: File) => {
    if (!file) return;
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!sheet) throw new Error("לא נמצא גיליון בקובץ");
      const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: "",
      });
      if (!data.length) throw new Error("הקובץ לא מכיל שורות נתונים");
      const fileHeaders = Object.keys(data[0]);
      setHeaders(fileHeaders);
      setRows(data);
      const guess = (terms: string[]) =>
        fileHeaders.find((header) =>
          terms.some((term) => header.toLowerCase().includes(term)),
        ) || "";
      setMapping({
        name: guess(["שם", "name", "ספק"]),
        phone: guess(["טלפון", "נייד", "סלולרי", "phone", "mobile"]),
        category: guess(["קטגוריה", "מקצוע", "תחום", "category", "profession"]),
        serviceAreas: guess(["אזור", "מיקום", "region", "area"]),
        email: guess(["אימייל", "דוא", "email"]),
        contactPerson: guess(["איש קשר", "contact"]),
        notes: guess(["הערות", "notes"]),
      });
      setError("");
    } catch (readError) {
      console.error("Error reading supplier import file:", readError);
      setError(
        readError instanceof Error ? readError.message : "שגיאה בקריאת הקובץ",
      );
    }
  };

  const categoryFromCell = (value: string) =>
    value.trim() ? categoryFromInput(value) : undefined;
  const preview = rows.map((row) => {
    const rowCategory = String(row[mapping.category] || "");
    const rowAreas = String(row[mapping.serviceAreas] || "")
      .split(/[;,|]/)
      .map((area) => area.trim())
      .filter(Boolean);
    return {
      name: String(row[mapping.name] || "").trim(),
      phone: String(row[mapping.phone] || "").trim(),
      category: categoryFromCell(rowCategory) || category,
      serviceAreas: rowAreas,
      email: String(row[mapping.email] || "").trim(),
      contactPerson: String(row[mapping.contactPerson] || "").trim(),
      notes: String(row[mapping.notes] || "").trim(),
    };
  });
  const knownPhones = new Set(
    suppliers.map((supplier) => normalizeSupplierPhone(supplier.phone)),
  );
  const validRows: SupplierDraft[] = [];

  for (const row of preview) {
    const phone = normalizeSupplierPhone(row.phone);
    if (
      !row.name ||
      (phone && knownPhones.has(phone))
    ) {
      continue;
    }
    if (phone) knownPhones.add(phone);
    validRows.push({
      ...DEFAULT_DRAFT,
      ...row,
      category: row.category,
      phone,
      services: [],
    });
  }

  const submit = async () => {
    if (!validRows.length) {
      setError("אין שורות תקינות לייבוא. בדקו שם וטלפון, וכפילויות.");
      return;
    }
    setSaving(true);
    try {
      await onImport(validRows);
      onClose();
    } catch (importError) {
      console.error("Error importing suppliers:", importError);
      setError("חלק מהספקים לא נשמרו. בדקו את החיבור ונסו שוב.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center md:p-4" dir="rtl">
      <section className="flex max-h-[100dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white md:max-h-[90vh] md:max-w-3xl md:rounded-2xl">
        <header className="flex items-center justify-between border-b p-4">
          <h2 className="text-xl font-bold">ייבוא ספקים מקובץ</h2>
          <button onClick={onClose} aria-label="סגירה" className="min-h-11 min-w-11 text-2xl">×</button>
        </header>
        <div className="space-y-4 overflow-y-auto p-4">
          <input
            type="file"
            accept=".csv,.xls,.xlsx"
            onChange={(event) => void readFile(event.target.files?.[0])}
            className="w-full rounded-xl border p-3"
            aria-label="בחירת קובץ CSV או Excel"
          />
          {rows.length > 0 && (
            <>
              <label className="block space-y-1">
                <span className="text-sm font-medium">קטגוריה לספקים המיובאים</span>
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value as SupplierCategory)}
                  className={FIELD_CLASS}
                >
                  {CATEGORY_ORDER.map((item) => (
                    <option key={item} value={item}>{CATEGORY_LABELS[item]}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {fieldLabels.map(([field, label]) => (
                  <label key={field} className="space-y-1 text-sm">
                    <span>{label}</span>
                    <select
                      value={mapping[field] || ""}
                      onChange={(event) =>
                        setMapping((current) => ({
                          ...current,
                          [field]: event.target.value,
                        }))
                      }
                      className={FIELD_CLASS}
                    >
                      <option value="">לא למפות</option>
                      {headers.map((header) => (
                        <option key={header} value={header}>{header}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <p className="text-sm text-gray-700">
                תצוגה מקדימה: {validRows.length} ספקים תקינים ·{" "}
                {preview.length - validRows.length} שורות יידחו (שם חסר או מספר כפול)
              </p>
              <div className="max-h-56 overflow-auto rounded-xl border">
                <table className="w-full text-right text-sm">
                  <thead className="sticky top-0 bg-gray-100">
                    <tr><th className="p-2">שם</th><th className="p-2">טלפון</th><th className="p-2">קטגוריה</th><th className="p-2">בדיקה</th></tr>
                  </thead>
                  <tbody>
                    {preview.slice(0, 100).map((row, index) => {
                      const valid =
                        !!row.name &&
                        (!row.phone ||
                          !suppliers.some(
                            (item) =>
                              normalizeSupplierPhone(item.phone) ===
                              normalizeSupplierPhone(row.phone),
                          )) &&
                        preview
                          .slice(0, index)
                          .every(
                            (earlier) =>
                              !row.phone ||
                              !earlier.phone ||
                              normalizeSupplierPhone(earlier.phone) !==
                                normalizeSupplierPhone(row.phone),
                          );
                      return (
                        <tr key={`${row.phone}-${index}`} className="border-t">
                          <td className="p-2">{row.name || "—"}</td>
                          <td className="p-2" dir="ltr">{row.phone || "—"}</td>
                          <td className="p-2">{getCategoryLabel(row.category)}</td>
                          <td className={`p-2 ${valid ? "text-green-700" : "text-red-700"}`}>
                            {valid ? "ייבוא" : "דחייה"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        </div>
        <footer className="flex gap-3 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            disabled={saving || !rows.length}
            onClick={() => void submit()}
            className="min-h-12 flex-1 rounded-xl bg-blue-600 font-semibold text-white disabled:opacity-50"
          >
            {saving ? "מייבא..." : `ייבא ${validRows.length} ספקים`}
          </button>
          <button onClick={onClose} className="min-h-12 rounded-xl border px-5">ביטול</button>
        </footer>
      </section>
    </div>
  );
}

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [savedCategories, setSavedCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<Supplier | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [areaFilter, setAreaFilter] = useState("all");
  const [vehicleFilter, setVehicleFilter] = useState("all");
  const [minRating, setMinRating] = useState(0);
  const [qualityFilter, setQualityFilter] = useState<SupplierQuality | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"active" | "inactive" | "all">("active");
  const [sortMode, setSortMode] = useState<SortMode>("rating");
  useEffect(() => {
    const unsubscribe = subscribeSuppliers(
      (data) => {
        setSuppliers(data.map(normalizeSupplier));
        setLoading(false);
        setLoadError("");
      },
      (error) => {
        console.error("Error fetching suppliers:", error);
        setLoading(false);
        setLoadError("לא ניתן לטעון ספקים. בדקו את החיבור ונסו לרענן.");
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeSupplierCategories(
      setSavedCategories,
      (error) => {
        console.error("Error fetching supplier categories:", error);
        setCategoryError("לא ניתן לטעון קטגוריות שמורות.");
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 2800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const categoryOptions = useMemo(() => {
    const customNames = [
      ...savedCategories,
      ...suppliers.map((supplier) => supplier.category),
    ].filter(Boolean);
    const customOptions = Array.from(
      new Map(
        customNames
          .filter(
            (name) =>
              !CATEGORY_ORDER.includes(name as SupplierCategory) &&
              !Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, name) &&
              !Object.values(CATEGORY_LABELS).some(
                (label) =>
                  label.toLocaleLowerCase("he") ===
                  name.toLocaleLowerCase("he"),
              ),
          )
          .map((name) => [name.toLocaleLowerCase("he"), name]),
      ).values(),
    ).map((name) => ({ value: name, label: name }));
    return [...BUILT_IN_CATEGORY_OPTIONS, ...customOptions];
  }, [savedCategories, suppliers]);

  const availableCategories = categoryOptions.map((option) => option.value);

  const counts = useMemo(() => {
    const result: Record<string, number> = {
      all: suppliers.filter((supplier) => supplier.isActive !== false).length,
    };
    for (const category of availableCategories) {
      result[category] = suppliers.filter(
        (supplier) =>
          supplier.isActive !== false && supplier.category === category,
      ).length;
    }
    return result;
  }, [suppliers, availableCategories]);

  const filteredSuppliers = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("he");
    const visible = suppliers.filter((supplier) => {
      if (statusFilter === "active" && supplier.isActive === false) return false;
      if (statusFilter === "inactive" && supplier.isActive !== false) return false;
      if (filter !== "all" && supplier.category !== filter) return false;
      const textMatches =
        !term ||
        [
          supplier.name,
          supplier.phone,
          supplier.notes,
          supplier.contactPerson,
          supplier.email,
          getCategoryLabel(supplier.category),
          ...(supplier.services || []).map((service) => service.serviceName),
          ...(supplier.serviceAreas || []),
          ...(supplier.details || []).flatMap((detail) => [
            detail.label,
            detail.value,
          ]),
        ]
          .filter(Boolean)
          .some((value) => value!.toLocaleLowerCase("he").includes(term));
      if (!textMatches) return false;
      if (
        areaFilter !== "all" &&
        !supplier.serviceAreas?.includes("כל הארץ") &&
        !supplier.serviceAreas?.includes(areaFilter)
      )
        return false;
      if (vehicleFilter !== "all" && supplier.vehicle !== vehicleFilter) return false;
      if (minRating && (supplier.rating || 0) < minRating) return false;
      if (qualityFilter !== "all" && !supplier.qualities?.includes(qualityFilter)) {
        return false;
      }
      return true;
    });
    return visible.sort((a, b) => {
      if (sortMode === "name") return a.name.localeCompare(b.name, "he");
      if (sortMode === "price") return primaryPrice(a) - primaryPrice(b);
      return (b.rating || 0) - (a.rating || 0) || a.name.localeCompare(b.name, "he");
    });
  }, [
    suppliers,
    filter,
    search,
    areaFilter,
    vehicleFilter,
    minRating,
    qualityFilter,
    statusFilter,
    sortMode,
  ]);

  const openNewForm = () => {
    setEditing(null);
    setShowForm(true);
  };

  const saveCategory = async () => {
    const name = categoryName.trim();
    if (!name) {
      setCategoryError("יש להזין שם לתחום החדש.");
      return;
    }
    const existing = categoryOptions.find(
      (option) =>
        option.label.toLocaleLowerCase("he") === name.toLocaleLowerCase("he") ||
        option.value.toLocaleLowerCase("he") === name.toLocaleLowerCase("he"),
    );
    if (existing) {
      setFilter(existing.value);
      setCategoryName("");
      setShowCategoryForm(false);
      setCategoryError("");
      return;
    }

    setSavingCategory(true);
    setCategoryError("");
    try {
      await addSupplierCategory(name);
      setSavedCategories((current) =>
        current.some(
          (category) =>
            category.toLocaleLowerCase("he") === name.toLocaleLowerCase("he"),
        )
          ? current
          : [...current, name],
      );
      setFilter(name);
      setCategoryName("");
      setShowCategoryForm(false);
      setToast(`התחום „${name}” נוסף לרשימה`);
    } catch (error) {
      console.error("Error saving supplier category:", error);
      setCategoryError("שמירת התחום נכשלה. בדקו את החיבור ונסו שוב.");
    } finally {
      setSavingCategory(false);
    }
  };

  const saveSupplier = async (draft: SupplierDraft) => {
    setSaving(true);
    try {
      if (editing?.id) {
        await updateSupplier(editing.id, draft);
        setToast("פרטי הספק נשמרו");
      } else {
        await addSupplier(draft);
        setToast("הספק נוסף בהצלחה");
      }
      setShowForm(false);
      setEditing(null);
    } catch (error) {
      console.error("Error saving supplier:", error);
      alert("שגיאה בשמירת הספק. בדקו את החיבור ונסו שוב.");
      throw error;
    } finally {
      setSaving(false);
    }
  };

  const importSuppliers = async (rows: SupplierDraft[]) => {
    const errors: string[] = [];
    for (const row of rows) {
      try {
        await addSupplier(row);
      } catch (error) {
        console.error(`Error importing supplier ${row.name}:`, error);
        errors.push(row.name);
      }
    }
    if (errors.length) {
      throw new Error(`Failed to import: ${errors.join(", ")}`);
    }
    setToast(`${rows.length} ספקים יובאו בהצלחה`);
  };

  const toggleActive = async (supplier: Supplier) => {
    if (!supplier.id) return;
    try {
      const isActive = supplier.isActive === false;
      await updateSupplier(supplier.id, { isActive });
      setMenuId(null);
      setToast(isActive ? "הספק הופעל" : "הספק הושבת");
    } catch (error) {
      console.error("Error deactivating supplier:", error);
      alert("שגיאה בהשבתת הספק");
    }
  };

  const confirmDelete = async () => {
    if (!deleteConfirm?.id) return;
    try {
      await deleteSupplier(deleteConfirm.id);
      setDeleteConfirm(null);
      setToast("הספק נמחק");
    } catch (error) {
      console.error("Error deleting supplier:", error);
      alert("שגיאה במחיקת הספק");
    }
  };

  const resetFilters = () => {
    setAreaFilter("all");
    setVehicleFilter("all");
    setMinRating(0);
    setQualityFilter("all");
  };

  return (
    <main dir="rtl" className="mx-auto max-w-7xl px-3 pb-24 sm:px-5">
      <header className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">🔧 ניהול ספקים</h1>
          <p className="mt-1 text-sm text-gray-600">
            {counts.all} ספקים פעילים · {suppliers.length} בסך הכול
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportSuppliersToExcel(suppliers)}
            className="min-h-11 rounded-xl bg-green-600 px-4 text-sm font-semibold text-white hover:bg-green-700"
          >
            📊 ייצוא לאקסל
          </button>
          <button
            onClick={() => setShowImport(true)}
            className="hidden min-h-11 rounded-xl border border-blue-200 px-4 text-sm font-medium text-blue-700 hover:bg-blue-50 md:block"
          >
            ייבוא ספקים
          </button>
          <button
            onClick={openNewForm}
            className="hidden min-h-11 rounded-xl bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700 md:block"
          >
            + ספק חדש
          </button>
          <button
            type="button"
            onClick={() => {
              setCategoryName("");
              setCategoryError("");
              setShowCategoryForm(true);
            }}
            className="min-h-11 rounded-xl border border-blue-200 bg-white px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50 sm:px-4"
          >
            + הוספת תחום
          </button>
        </div>
      </header>

      <div className="mb-3 flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">חיפוש ספקים לפי שם, טלפון, תחום או הערות</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="חיפוש שם, טלפון, תחום או הערות..."
            className="min-h-12 w-full rounded-xl border bg-white px-4 text-base shadow-sm"
          />
        </label>
        <button
          type="button"
          onClick={() => setShowFilters(true)}
          aria-label="פתיחת מסנני ספקים"
          className="min-h-12 shrink-0 rounded-xl border bg-white px-4 font-medium shadow-sm"
        >
          ☷ סינון
        </button>
      </div>

      <div className="sticky top-0 z-30 -mx-3 mb-4 border-y bg-gray-50/95 px-3 py-3 backdrop-blur sm:-mx-5 sm:px-5">
        <div className="flex items-center gap-2">
          <span className="hidden shrink-0 text-sm font-medium text-gray-500 sm:block">
            תחום:
          </span>
          <nav
            aria-label="סינון לפי תחום"
            className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-nowrap"
          >
            {(["all", "electricity", "plumbing"] as const).map((category) => {
              const label =
                category === "all" ? "הכל" : getCategoryLabel(category);
              const icon =
                category === "electricity"
                  ? "⚡"
                  : category === "plumbing"
                    ? "🔧"
                    : "";
              const selected = filter === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setFilter(category)}
                  aria-pressed={selected}
                  className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-colors ${
                    selected
                      ? "border-blue-700 bg-blue-700 text-white shadow-sm"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-blue-50"
                  }`}
                >
                  {icon && <span aria-hidden="true">{icon}</span>}
                  {label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-xs ${
                      selected
                        ? "bg-white/20 text-white"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {counts[category] || 0}
                  </span>
                </button>
              );
            })}
            <div className="min-w-0 basis-full sm:basis-auto sm:flex-none sm:w-64">
              <CategoryCombobox
                options={[
                  { value: "all", label: "כל התחומים" },
                  ...categoryOptions,
                ]}
                value={filter}
                onChange={setFilter}
                placeholder="חיפוש תחום..."
                ariaLabel="חיפוש וסינון לפי תחום"
                className="min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-400"
                renderOption={(option) =>
                  `${counts[option.value] || 0} ספקים`
                }
              />
            </div>
          </nav>
          {filter !== "all" && (
            <button
              type="button"
              onClick={() => setFilter("all")}
              aria-label="נקה סינון תחום"
              className="hidden min-h-11 shrink-0 rounded-lg px-2 text-sm text-gray-600 hover:bg-gray-200 sm:block"
            >
              נקה
            </button>
          )}
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-gray-600">
          {filteredSuppliers.length} ספקים
          {filter !== "all" && ` · ${getCategoryLabel(filter)}`}
        </p>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-gray-600">מיון:</span>
          <select
            value={sortMode}
            onChange={(event) => setSortMode(event.target.value as SortMode)}
            className="min-h-11 rounded-lg border bg-white px-2"
            aria-label="מיון ספקים"
          >
            <option value="rating">דירוג</option>
            <option value="price">מחיר נמוך</option>
            <option value="name">א"ב</option>
          </select>
        </label>
      </div>

      {loadError && (
        <div role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-800">
          {loadError}
        </div>
      )}
      {categoryError && !showCategoryForm && (
        <div role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-800">
          {categoryError}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-60 animate-pulse rounded-2xl border bg-white p-4">
              <div className="mb-4 h-6 w-2/3 rounded bg-gray-200" />
              <div className="mb-3 h-4 w-1/2 rounded bg-gray-100" />
              <div className="mb-8 h-16 rounded bg-gray-100" />
              <div className="h-11 rounded bg-gray-100" />
            </div>
          ))}
        </div>
      ) : filteredSuppliers.length === 0 ? (
        <section className="rounded-2xl border border-dashed bg-white px-5 py-14 text-center">
          <div className="mb-3 text-5xl" aria-hidden="true">🧰</div>
          <h2 className="text-lg font-semibold">אין ספקים{filter !== "all" ? ` בקטגוריית ${getCategoryLabel(filter)}` : ""}</h2>
          <p className="mt-1 text-sm text-gray-600">
            {search ? "לא נמצאו ספקים שתואמים לחיפוש" : "אפשר להוסיף ספק חדש כדי להתחיל"}
          </p>
          <button onClick={openNewForm} className="mt-5 min-h-12 rounded-xl bg-blue-600 px-5 font-semibold text-white">
            + הוסף ספק
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredSuppliers.map((supplier) => {
            const categoryLabel = getCategoryLabel(supplier.category);
            const serviceList = normalizeSupplier(supplier).services || [];
            return (
              <article
                key={supplier.id}
                className="flex min-w-0 flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="break-words text-lg font-bold text-gray-900">{supplier.name}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-1 text-sm font-medium ${CATEGORY_COLORS[supplier.category as SupplierCategory] || CATEGORY_COLORS.other}`}>
                        {categoryLabel}
                      </span>
                      {supplier.rating ? (
                        <span className="text-sm font-semibold text-amber-600" aria-label={`דירוג ${supplier.rating} מתוך 5`}>
                          {"★".repeat(supplier.rating)}
                          <span className="text-gray-300">{"☆".repeat(5 - supplier.rating)}</span>
                          <span className="mr-1 text-gray-600">{supplier.rating}/5</span>
                        </span>
                      ) : (
                        <span className="text-sm text-gray-500">ללא דירוג</span>
                      )}
                    </div>
                  </div>
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setMenuId(menuId === supplier.id ? null : supplier.id || null)}
                      aria-label={`אפשרויות עבור ${supplier.name}`}
                      aria-expanded={menuId === supplier.id}
                      className="flex h-11 w-11 items-center justify-center rounded-full text-xl hover:bg-gray-100"
                    >
                      ⋮
                    </button>
                    {menuId === supplier.id && (
                      <div className="absolute left-0 top-11 z-20 min-w-40 rounded-xl border bg-white p-1 shadow-lg">
                        <button
                          onClick={() => {
                            setEditing(supplier);
                            setShowForm(true);
                            setMenuId(null);
                          }}
                          className="min-h-11 w-full rounded-lg px-3 text-right text-sm hover:bg-gray-50"
                        >
                          ✏️ עריכה
                        </button>
                        <button
                          onClick={() => void toggleActive(supplier)}
                          className="min-h-11 w-full rounded-lg px-3 text-right text-sm hover:bg-gray-50"
                        >
                          {supplier.isActive === false ? "הפעלת ספק" : "השבתת ספק"}
                        </button>
                        <button
                          onClick={() => {
                            setDeleteConfirm(supplier);
                            setMenuId(null);
                          }}
                          className="min-h-11 w-full rounded-lg px-3 text-right text-sm text-red-700 hover:bg-red-50"
                        >
                          🗑️ מחיקה
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {supplier.vehicle && (
                    <span className="rounded-full bg-gray-100 px-2.5 py-1 text-sm" aria-label="כלי תנועה">
                      {supplier.vehicle === "motorcycle" ? "🏍️ אופנוע" : supplier.vehicle === "car" ? "🚗 רכב" : "🏍️🚗 שניהם"}
                    </span>
                  )}
                  {supplier.serviceAreas?.map((area) => (
                    <span key={area} className="rounded-full bg-blue-50 px-2.5 py-1 text-sm text-blue-800">
                      {area}
                    </span>
                  ))}
                </div>

                {supplier.qualities?.length ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {supplier.qualities.map((quality) => (
                      <span key={quality} className="rounded-full bg-emerald-50 px-2.5 py-1 text-sm text-emerald-800">
                        {QUALITY_LABELS[quality] || quality}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="mt-3 flex-1 space-y-2">
                  {supplier.phone && (
                    <p className="text-lg font-semibold" dir="ltr">{supplier.phone}</p>
                  )}
                  {supplier.alternatePhone && (
                    <p className="whitespace-pre-wrap text-sm text-gray-700">
                      טלפון נוסף / פרטי קשר: {supplier.alternatePhone}
                    </p>
                  )}
                  {supplier.contactPerson && <p className="text-sm text-gray-700">איש קשר: {supplier.contactPerson}</p>}
                  {supplier.email && <p className="break-all text-sm text-gray-700">{supplier.email}</p>}
                  {serviceList.length > 0 && (
                    <ul className="space-y-1 rounded-xl bg-gray-50 p-3 text-sm text-gray-800">
                      {serviceList.map((service, index) => (
                        <li key={`${service.serviceName}-${index}`} className="flex justify-between gap-3">
                          <span>{service.serviceName || "שירות"}</span>
                          <span className="shrink-0 font-semibold">
                            {service.price !== null && service.price !== undefined
                              ? `₪${service.price}`
                              : "לא צוין"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {supplier.notes && (
                    <p className="line-clamp-3 whitespace-pre-wrap text-sm text-gray-700">{supplier.notes}</p>
                  )}
                  {supplier.details?.filter((detail) => detail.label || detail.value).map((detail) => (
                    <p key={detail.id} className="text-sm text-gray-700">
                      {detail.label && <strong>{detail.label}: </strong>}{detail.value}
                    </p>
                  ))}
                </div>

                {supplier.phone && isPhoneNumberLike(supplier.phone) && (
                  <div
                    className={`mt-4 grid gap-2 ${
                      isIsraeliMobile(supplier.phone)
                        ? "grid-cols-2"
                        : "grid-cols-1"
                    }`}
                  >
                    <a
                      href={`tel:${stripPhoneFormatting(supplier.phone)}`}
                      aria-label={`התקשרו אל ${supplier.name}`}
                      className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 text-base font-semibold text-white hover:bg-blue-700"
                    >
                      📞 חיוג
                    </a>
                    {isIsraeliMobile(supplier.phone) && (
                      <a
                        href={`https://wa.me/${toWhatsAppPhone(supplier.phone)}`}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`שליחת WhatsApp ל${supplier.name}`}
                        className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-green-700 px-3 text-base font-semibold text-white hover:bg-green-800"
                      >
                        💬 WhatsApp
                      </a>
                    )}
                  </div>
                )}
                <p className="mt-2 text-sm text-gray-500">
                  {timestampToDate(supplier.createdAt) && `נוסף ${timestampToDate(supplier.createdAt)}`}
                  {timestampToDate(supplier.updatedAt) && ` · עודכן ${timestampToDate(supplier.updatedAt)}`}
                </p>
              </article>
            );
          })}
        </section>
      )}

      <button
        type="button"
        onClick={openNewForm}
        aria-label="הוספת ספק חדש"
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-5 z-40 flex h-14 items-center justify-center gap-2 rounded-full bg-blue-700 px-5 text-base font-bold text-white shadow-xl md:hidden"
      >
        <span className="text-2xl">+</span> ספק חדש
      </button>

      <button
        type="button"
        onClick={() => setShowImport(true)}
        aria-label="ייבוא ספקים מקובץ"
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-5 z-40 flex h-14 items-center justify-center rounded-full border bg-white px-4 text-sm font-semibold text-blue-800 shadow-xl md:hidden"
      >
        ייבוא
      </button>

      {showForm && (
        <SupplierForm
          key={editing?.id || "new"}
          initialValue={editing ? draftFromSupplier(editing) : DEFAULT_DRAFT}
          categories={categoryOptions}
          isEditing={!!editing}
          saving={saving}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
          onSave={saveSupplier}
        />
      )}

      {showCategoryForm && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 md:items-center md:p-4"
          dir="rtl"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingCategory) {
              setShowCategoryForm(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="supplier-category-title"
            className="w-full space-y-4 rounded-t-2xl bg-white p-5 shadow-xl md:max-w-md md:rounded-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="supplier-category-title" className="text-xl font-bold">
                הוספת תחום לרשימה
              </h2>
              <button
                type="button"
                disabled={savingCategory}
                onClick={() => setShowCategoryForm(false)}
                aria-label="סגירה"
                className="h-10 w-10 rounded-full text-2xl text-gray-500 hover:bg-gray-100"
              >
                ×
              </button>
            </div>
            <p className="text-sm text-gray-600">
              התחום יישמר ברשימת התחומים ויהיה זמין לבחירה עבור כל ספק.
            </p>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">שם התחום *</span>
              <input
                autoFocus
                maxLength={80}
                value={categoryName}
                onChange={(event) => setCategoryName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void saveCategory();
                  }
                }}
                placeholder="למשל אלומיניום"
                className={FIELD_CLASS}
              />
            </label>
            {categoryError && (
              <p role="alert" className="text-sm text-red-700">
                {categoryError}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={savingCategory}
                onClick={() => void saveCategory()}
                className="min-h-12 flex-1 rounded-xl bg-blue-600 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {savingCategory ? "שומר..." : "שמור תחום"}
              </button>
              <button
                type="button"
                disabled={savingCategory}
                onClick={() => setShowCategoryForm(false)}
                className="min-h-12 rounded-xl border px-4"
              >
                ביטול
              </button>
            </div>
          </section>
        </div>
      )}

      {showImport && (
        <ImportSuppliers
          suppliers={suppliers}
          onClose={() => setShowImport(false)}
          onImport={importSuppliers}
        />
      )}

      {showFilters && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/50 md:items-center md:justify-center md:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowFilters(false);
          }}
        >
          <section className="w-full space-y-4 rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:max-w-lg md:rounded-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">סינון ספקים</h2>
              <button onClick={() => setShowFilters(false)} aria-label="סגירת סינון" className="min-h-11 min-w-11 text-2xl">×</button>
            </div>
            <label className="block space-y-1 text-sm">
              <span>אזור</span>
              <select value={areaFilter} onChange={(event) => setAreaFilter(event.target.value)} className={FIELD_CLASS}>
                <option value="all">כל האזורים</option>
                <option value="כל הארץ">כל הארץ</option>
                {AREAS.map((area) => <option key={area}>{area}</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span>כלי תנועה</span>
              <select value={vehicleFilter} onChange={(event) => setVehicleFilter(event.target.value)} className={FIELD_CLASS}>
                <option value="all">כל כלי התנועה</option>
                <option value="motorcycle">אופנוע</option>
                <option value="car">רכב</option>
                <option value="both">שניהם</option>
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span>דירוג מינימלי</span>
              <select value={minRating} onChange={(event) => setMinRating(Number(event.target.value))} className={FIELD_CLASS}>
                <option value={0}>כל הדירוגים</option>
                {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating}+ כוכבים</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span>איכות</span>
              <select value={qualityFilter} onChange={(event) => setQualityFilter(event.target.value as SupplierQuality | "all")} className={FIELD_CLASS}>
                <option value="all">כל האיכויות</option>
                {QUALITY_ORDER.map((quality) => <option key={quality} value={quality}>{QUALITY_LABELS[quality]}</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span>סטטוס</span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className={FIELD_CLASS}>
                <option value="active">פעילים</option>
                <option value="inactive">לא פעילים</option>
                <option value="all">כולם</option>
              </select>
            </label>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setShowFilters(false)} className="min-h-12 flex-1 rounded-xl bg-blue-600 font-semibold text-white">הצג תוצאות</button>
              <button onClick={resetFilters} className="min-h-12 rounded-xl border px-4">נקה</button>
            </div>
          </section>
        </div>
      )}

      {toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-[70] -translate-x-1/2 rounded-xl bg-gray-900 px-5 py-3 text-sm font-medium text-white shadow-lg md:bottom-6">
          {toast}
        </div>
      )}

      {deleteConfirm && (
        <ConfirmModal
          title="למחוק ספק זה?"
          message={`${deleteConfirm.name}\nהפעולה הזו לא ניתנת לביטול`}
          confirmLabel="מחק"
          confirmColor="bg-red-500 hover:bg-red-600"
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleteConfirm(null)}
        />
      )}
    </main>
  );
}
