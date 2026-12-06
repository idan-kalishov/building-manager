// lib/suppliers.service.ts
import { db } from "./firebase";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  where,
  getDocs,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import type { Supplier } from "../types";

const COL = "suppliers";
const CATEGORIES_COL = "supplierCategories";

function stripUndefined(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripUndefined);
  }
  if (
    value &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    return Object.fromEntries(
      Object.entries(value).flatMap(([key, item]) =>
        item === undefined ? [] : [[key, stripUndefined(item)]],
      ),
    );
  }
  return value;
}

export const subscribeSuppliers = (
  cb: (suppliers: Supplier[]) => void,
  onError?: (error: Error) => void,
) =>
  onSnapshot(
    query(collection(db, COL), orderBy("name", "asc")),
    (snap) => {
      const suppliers = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Supplier[];
      cb(suppliers);
    },
    (error) => {
      console.error("Error fetching suppliers:", error);
      onError?.(error);
    },
  );

export const subscribeSupplierCategories = (
  cb: (categories: string[]) => void,
  onError?: (error: Error) => void,
) =>
  onSnapshot(
    query(collection(db, CATEGORIES_COL), orderBy("name", "asc")),
    (snap) => cb(snap.docs.map((categoryDoc) => String(categoryDoc.data().name))),
    (error) => {
      console.error("Error fetching supplier categories:", error);
      onError?.(error);
    },
  );

export const addSupplierCategory = async (name: string) => {
  const normalizedName = name.trim();
  if (!normalizedName) throw new Error("Category name cannot be empty");

  const id = encodeURIComponent(
    normalizedName.toLocaleLowerCase("he"),
  ).replace(/%/g, "_");
  await setDoc(doc(db, CATEGORIES_COL, id), {
    name: normalizedName,
    normalizedName: normalizedName.toLocaleLowerCase("he"),
    createdAt: serverTimestamp(),
  });
  return normalizedName;
};

export const addSupplier = async (data: Omit<Supplier, "id">) => {
  const docRef = await addDoc(collection(db, COL), {
    ...(stripUndefined(data) as Omit<Supplier, "id">),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    isActive: true,
    tasksCount: 0,
  });
  return docRef;
};

export const updateSupplier = (id: string, data: Partial<Supplier>) =>
  updateDoc(doc(db, COL, id), {
    ...(stripUndefined(data) as Partial<Supplier>),
    updatedAt: serverTimestamp(),
  });

export const deleteSupplier = (id: string) => deleteDoc(doc(db, COL, id));

export const getSupplierById = async (id: string) => {
  const snap = await getDocs(query(collection(db, COL), where("id", "==", id)));
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() } as Supplier;
};

export const incrementSupplierTasks = async (
  supplierId: string,
  increment: number = 1,
) => {
  const supplierRef = doc(db, COL, supplierId);
  await updateDoc(supplierRef, {
    tasksCount: increment,
    updatedAt: serverTimestamp(),
  });
};
