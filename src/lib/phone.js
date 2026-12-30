export function normalizePhone(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return null;
  return digits.length > 11 ? digits.slice(-11) : digits;
}

export function normalizePhoneOrEmpty(raw) {
  return normalizePhone(raw) || '';
}
