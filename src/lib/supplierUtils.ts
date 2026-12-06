const PHONE_CHARACTERS = /^[\d\s()+.-]+$/;

export function normalizeSupplierPhone(phone: string): string {
  const value = phone.trim();
  if (!value || !PHONE_CHARACTERS.test(value)) return value;

  const digits = value.replace(/\D/g, "");
  if (/^5\d{8}$/.test(digits)) return `0${digits}`;
  if (/^9725\d{8}$/.test(digits)) return `0${digits.slice(3)}`;
  if (/^009725\d{8}$/.test(digits)) return `0${digits.slice(5)}`;
  return digits;
}

export function isIsraeliMobile(phone: string): boolean {
  return /^05\d{8}$/.test(normalizeSupplierPhone(phone));
}

export function isPhoneNumberLike(phone: string): boolean {
  return PHONE_CHARACTERS.test(phone.trim()) && /\d/.test(phone);
}

export function stripPhoneFormatting(phone: string): string {
  return phone.replace(/[\s()-]/g, "");
}
