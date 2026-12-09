// Client-side validation helpers mirroring src/server/http.ts and auth schemas.

export type FieldErrors = Record<string, string>;

export function validateText(value: string, label: string, max: number, min = 1): string | undefined {
  const s = value.trim();
  if (s.length < min) return min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`;
  if (s.length > max) return `${label} is too long`;
  return undefined;
}

export function validateMobile(value: string): string | undefined {
  const s = value.trim();
  if (!s) return "Mobile number is required";
  if (!/^[6-9]\d{9}$/.test(s)) return "Enter a valid 10-digit mobile number";
  return undefined;
}

export function validateEmail(value: string): string | undefined {
  const s = value.trim();
  if (!s) return "Email address is required";
  if (s.length > 120) return "Email address is too long";
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(s)) {
    return "Enter a valid email address";
  }
  return undefined;
}

export function validatePassword(value: string): string | undefined {
  if (!value) return "Password is required";
  if (value.length < 8) return "Use at least 8 characters";
  if (value.length > 100) return "Password is too long";
  if (!/[A-Za-z]/.test(value)) return "Include at least one letter";
  if (!/\d/.test(value)) return "Include at least one number";
  return undefined;
}

export function validateConfirmPassword(password: string, confirm: string): string | undefined {
  if (!confirm) return "Please confirm your password";
  if (password !== confirm) return "Passwords do not match";
  return undefined;
}

export function validateOtp(value: string): string | undefined {
  const s = value.trim();
  if (!s) return "Verification code is required";
  if (!/^\d{6}$/.test(s)) return "Enter the 6-digit verification code";
  return undefined;
}

export function validateProfileFields(
  d: { name: string; village: string; mandal: string; district: string; state: string; address: string },
): FieldErrors {
  const errors: FieldErrors = {};
  const set = (k: string, msg?: string) => { if (msg) errors[k] = msg; };
  set("name", validateText(d.name, "Full name", 80, 2));
  set("state", validateText(d.state, "State", 60, 2));
  set("district", validateText(d.district, "District", 80, 2));
  set("mandal", validateText(d.mandal, "Mandal", 80, 2));
  set("village", validateText(d.village, "Village", 80, 2));
  set("address", validateText(d.address, "Full address", 300, 5));
  return errors;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
