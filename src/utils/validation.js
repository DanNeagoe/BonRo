// Validări pentru formularele de cont (înregistrare + setări cont).

// ── Parolă ───────────────────────────────────────────────────────────────────
// Reguli afișate sub câmpul de parolă; fiecare se bifează când e îndeplinită.
export const PASSWORD_RULES = [
  { id: "len",     label: "Minim 8 caractere",           test: (p) => p.length >= 8 },
  { id: "upper",   label: "O literă mare (A-Z)",         test: (p) => /[A-Z]/.test(p) },
  { id: "lower",   label: "O literă mică (a-z)",         test: (p) => /[a-z]/.test(p) },
  { id: "digit",   label: "O cifră (0-9)",               test: (p) => /[0-9]/.test(p) },
  { id: "special", label: "Un caracter special (!@#$…)", test: (p) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~]/.test(p) },
];

export function isPasswordValid(pw) {
  return PASSWORD_RULES.every((rule) => rule.test(pw || ""));
}

// ── Nume utilizator ──────────────────────────────────────────────────────────
// Doar litere (inclusiv diacritice românești), fără cifre/simboluri/spații, max 20.
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

// Filtrează valoarea la tastare: elimină tot ce nu e literă și taie la 20 caractere.
export function sanitizeUsername(value) {
  return (value || "").replace(/[^\p{L}]/gu, "").slice(0, USERNAME_MAX);
}

export function isUsernameValid(value) {
  const v = (value || "").trim();
  return v.length >= USERNAME_MIN && v.length <= USERNAME_MAX && /^\p{L}+$/u.test(v);
}
