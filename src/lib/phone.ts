export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  // Remove leading country code 55 if user typed +55 (85) 9xxxx-xxxx
  if (digits.length === 13 && digits.startsWith("55")) {
    return digits.slice(2);
  }
  if (digits.length === 12 && digits.startsWith("55")) {
    return digits.slice(2);
  }
  return digits.slice(0, 11);
}

export function isValidBrazilianPhone(raw: string): boolean {
  const digits = normalizePhone(raw);
  return digits.length === 10 || digits.length === 11;
}

export function formatPhoneInput(raw: string): string {
  const digits = normalizePhone(raw);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function formatPhoneDisplay(raw: string): string {
  return formatPhoneInput(raw) || raw;
}
