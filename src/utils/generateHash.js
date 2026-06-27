/**
 * Generează un hash SHA-256 dintr-un string (ex: email).
 * Necesită HTTPS — WebCrypto nu e disponibil pe HTTP.
 */
export async function generateHash(value) {
  const normalized = (value ?? "").trim().toLowerCase();

  if (!normalized) {
    throw new Error("generateHash: valoarea primită este goală.");
  }

  const encoded = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  const hashArray = Array.from(new Uint8Array(hashBuffer));

  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}