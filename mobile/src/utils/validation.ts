// Every function returns an error message, or "" when the value is valid.

export const validateName = (v: string) =>
  v.trim().length < 2 ? "Enter your full name" : "";

export const validateEmail = (v: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? "" : "Enter a valid email address";

// Sri Lankan numbers: 0771234567, 077 123 4567 or +94 77 123 4567
export const validatePhone = (v: string) => {
  const cleaned = v.replace(/[\s-]/g, "");
  return /^(\+94|0)\d{9}$/.test(cleaned) ? "" : "Enter a valid number, e.g. +94 77 123 4567";
};

export const validatePassword = (v: string) => {
  if (v.length < 8) return "Password must be at least 8 characters";
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return "Use at least one letter and one number";
  return "";
};
