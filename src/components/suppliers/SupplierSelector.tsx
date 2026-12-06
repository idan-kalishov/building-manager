// components/SupplierSelector.tsx
import { useState, useEffect, useMemo } from "react";
import {
  subscribeSupplierCategories,
  subscribeSuppliers,
  addSupplier,
} from "../../lib/suppliers.service";
import type { Supplier, SupplierCategory } from "../../types";
import { normalizeSupplierPhone } from "../../lib/supplierUtils";
import CategoryCombobox from "./CategoryCombobox";
import type { CategoryOption } from "./CategoryCombobox";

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

interface SupplierSelectorProps {
  selectedSupplierId?: string;
  onSelect: (supplierId: string, supplierName: string) => void;
  onAddNew?: (supplier: Supplier) => void;
  className?: string;
  placeholder?: string;
}

const getCategoryLabel = (category: string) =>
  CATEGORY_LABELS[category as SupplierCategory] || category || "אחר";

export default function SupplierSelector({
  selectedSupplierId,
  onSelect,
  onAddNew,
  className = "",
  placeholder = "בחר ספק...",
}: SupplierSelectorProps) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [savedCategories, setSavedCategories] = useState<string[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [newSupplier, setNewSupplier] = useState<Partial<Supplier>>({
    name: "",
    phone: "",
    alternatePhone: "",
    email: "",
    category: "",
    contactPerson: "",
    notes: "",
  });

  useEffect(() => {
    const unsub = subscribeSuppliers((data) => {
      setSuppliers(data);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeSupplierCategories(
      setSavedCategories,
      (error) => console.error("Error fetching supplier categories:", error),
    );
    return unsubscribe;
  }, []);

  const categoryOptions: CategoryOption[] = Array.from(
    new Set([
      ...Object.keys(CATEGORY_LABELS),
      ...savedCategories,
      ...suppliers.map((supplier) => supplier.category),
    ]),
  )
    .filter(Boolean)
    .map((category) => ({
      value: category,
      label: getCategoryLabel(category),
    }));

  const filteredSuppliers = useMemo(() => {
    if (!searchTerm) return suppliers;
    const term = searchTerm.toLowerCase();
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(term) ||
        getCategoryLabel(s.category).toLowerCase().includes(term) ||
        s.contactPerson?.toLowerCase().includes(term) ||
        s.phone?.includes(term),
    );
  }, [suppliers, searchTerm]);

  const selectSupplier = (supplier: Supplier) => {
    if (!supplier.id) return;
    onSelect(supplier.id, supplier.name);
    setSearchTerm("");
    setIsOpen(false);
    setActiveIndex(0);
  };

  const handleAddSupplier = async () => {
    if (
      !newSupplier.name?.trim() ||
      !newSupplier.phone?.trim() ||
      !newSupplier.category?.trim()
    ) {
      alert("אנא מלא שם, טלפון וקטגוריה");
      return;
    }

    try {
      const supplierData = {
        ...newSupplier,
        name: newSupplier.name.trim(),
        phone: normalizeSupplierPhone(newSupplier.phone),
        category: newSupplier.category,
      } as Omit<Supplier, "id">;
      const docRef = await addSupplier(supplierData);
      const addedSupplier = {
        id: docRef.id,
        ...supplierData,
      } as Supplier;

      // Update local state
      setSuppliers((prev) => [...prev, addedSupplier]);

      // Callback
      if (onAddNew) onAddNew(addedSupplier);
      onSelect(docRef.id, supplierData.name);

      // Reset form
      setNewSupplier({
        name: "",
        phone: "",
        alternatePhone: "",
        email: "",
        category: "",
      });
      setShowAddForm(false);
      setSearchTerm("");
    } catch (error) {
      console.error("Error adding supplier:", error);
      alert("שגיאה בהוספת ספק");
    }
  };

  const selectedSupplier = suppliers.find((s) => s.id === selectedSupplierId);

  return (
    <div className={`space-y-2 ${className}`}>
      {/* Select Dropdown */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-controls="supplier-options-list"
            aria-activedescendant={
              isOpen && filteredSuppliers.length
                ? `supplier-option-${activeIndex}`
                : undefined
            }
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setActiveIndex(0);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onBlur={() => setIsOpen(false)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setIsOpen(false);
              if (event.key === "ArrowDown" && filteredSuppliers.length) {
                event.preventDefault();
                setIsOpen(true);
                setActiveIndex((index) =>
                  Math.min(index + 1, filteredSuppliers.length - 1),
                );
              }
              if (event.key === "ArrowUp" && filteredSuppliers.length) {
                event.preventDefault();
                setActiveIndex((index) => Math.max(index - 1, 0));
              }
              if (event.key === "Enter" && isOpen && filteredSuppliers.length) {
                event.preventDefault();
                selectSupplier(filteredSuppliers[activeIndex]);
              }
              if (event.key === "Backspace" && !searchTerm && selectedSupplierId) {
                onSelect("", "");
              }
            }}
            placeholder={placeholder}
            className="w-full rounded-xl border border-gray-300 px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
          {isOpen && (
            <div
              id="supplier-options-list"
              role="listbox"
              className="absolute right-0 top-full z-40 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg"
            >
              {filteredSuppliers.length ? (
                filteredSuppliers.map((supplier, index) => (
                  <button
                    id={`supplier-option-${index}`}
                    key={supplier.id}
                    type="button"
                    role="option"
                    aria-selected={index === activeIndex}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => selectSupplier(supplier)}
                    className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-right transition-colors ${
                      index === activeIndex
                        ? "bg-blue-50 text-blue-900"
                        : "text-gray-800 hover:bg-gray-50"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">
                        {supplier.name}
                      </span>
                      <span className="mt-0.5 block text-sm text-gray-600">
                        {getCategoryLabel(supplier.category)}
                        {supplier.phone ? ` · ${supplier.phone}` : ""}
                      </span>
                    </span>
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-lg"
                      aria-hidden="true"
                    >
                      🔧
                    </span>
                  </button>
                ))
              ) : (
                <p className="px-3 py-4 text-center text-base text-gray-500">
                  לא נמצאו ספקים מתאימים
                </p>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="px-3 py-2 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600 whitespace-nowrap"
        >
          {showAddForm ? "✕" : "+ ספק חדש"}
        </button>
      </div>

      {/* Selected Supplier Display */}
      {selectedSupplier && !searchTerm && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 flex items-center justify-between">
          <div>
            <span className="font-medium text-sm">{selectedSupplier.name}</span>
            <span className="text-xs text-gray-500 mr-2">
              📞 {selectedSupplier.phone}
            </span>
            {selectedSupplier.category && (
              <span className="text-xs text-gray-500 mr-2">
                🏷️ {getCategoryLabel(selectedSupplier.category)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchTerm("");
              setIsOpen(false);
              onSelect("", "");
            }}
            className="text-xs text-red-500 hover:text-red-700"
          >
            ✕ הסר
          </button>
        </div>
      )}

      {/* Add New Supplier Form */}
      {showAddForm && (
        <div className="bg-gray-50 rounded-lg p-3 border space-y-2">
          <h4 className="text-sm font-medium text-gray-700">➕ הוסף ספק חדש</h4>
          <div className="flex gap-2">
            <input
              value={newSupplier.name || ""}
              onChange={(e) =>
                setNewSupplier((p) => ({ ...p, name: e.target.value }))
              }
              placeholder="שם ספק *"
              className="flex-1 border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
            <input
              value={newSupplier.phone || ""}
              onChange={(e) =>
                setNewSupplier((p) => ({ ...p, phone: e.target.value }))
              }
              onBlur={() =>
                setNewSupplier((p) => ({
                  ...p,
                  phone: normalizeSupplierPhone(p.phone || ""),
                }))
              }
              placeholder="נייד, לדוגמה 050-1234567 *"
              type="tel"
              inputMode="tel"
              dir="ltr"
              className="flex-1 border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
          </div>
          <p className="text-xs text-gray-500">
            אפשר להקליד עם מקפים או בלי 0 בהתחלה; גם מספר שלא מזוהה כנייד יישמר.
          </p>
          <div className="flex gap-2">
            <input
              value={newSupplier.email || ""}
              onChange={(e) =>
                setNewSupplier((p) => ({ ...p, email: e.target.value }))
              }
              placeholder="אימייל (אופציונלי)"
              type="email"
              className="flex-1 border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
          </div>
          <CategoryCombobox
            options={categoryOptions}
            value={newSupplier.category || ""}
            onChange={(category) =>
              setNewSupplier((current) => ({ ...current, category }))
            }
            placeholder="חיפוש או בחירת תחום..."
            ariaLabel="חיפוש ובחירת תחום לספק החדש"
            className="w-full rounded border px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
          <input
            value={newSupplier.alternatePhone || ""}
            onChange={(e) =>
              setNewSupplier((p) => ({ ...p, alternatePhone: e.target.value }))
            }
            placeholder="טלפון נוסף / פרטי קשר (טקסט חופשי)"
            className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
          <input
            value={newSupplier.contactPerson || ""}
            onChange={(e) =>
              setNewSupplier((p) => ({ ...p, contactPerson: e.target.value }))
            }
            placeholder="איש קשר (אופציונלי)"
            className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleAddSupplier}
              className="flex-1 bg-green-600 text-white py-1.5 rounded-lg text-sm hover:bg-green-700"
            >
              הוסף ספק
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setNewSupplier({
                  name: "",
                  phone: "",
                  alternatePhone: "",
                  category: "",
                });
              }}
              className="flex-1 border py-1.5 rounded-lg text-sm text-gray-600 hover:bg-gray-50"
            >
              ביטול
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
