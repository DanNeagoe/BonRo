const functions = require("firebase-functions");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");
const crypto = require("crypto");

admin.initializeApp();
const db = admin.firestore();

const CODE_TTL_MS         = 10 * 60 * 1000; // valabilitatea unui cod
const RESEND_COOLDOWN_MS  = 60 * 1000;      // pauză minimă între două trimiteri
const MAX_VERIFY_ATTEMPTS = 5;              // încercări greșite permise per cod

// Hash-uim adresa de email înainte de a o folosi drept cheie de document,
// ca să nu stocăm emailul în clar în Firestore.
function hashEmail(email) {
  return crypto.createHash("sha256").update(email).digest("hex");
}

// Comparație în timp constant, ca să nu scurgem informație prin durata comparării.
function codesMatch(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_ADDRESS,
    pass: process.env.EMAIL_PASS,
  },
});

// Generează un cod de verificare, îl trimite pe email și îl salvează cu expirare.
// Cooldown-ul anti-spam împiedică folosirea funcției pentru email-bombing.
exports.sendVerificationCode = functions.https.onCall(async (data) => {
  const { email, locationId } = data.data || {};

  if (!email || !locationId) {
    throw new functions.https.HttpsError("invalid-argument", "Email sau locație lipsă.");
  }

  const emailHash = hashEmail(email);
  const ref = db.collection("verificationCodes").doc(`${emailHash}_${locationId}`);
  const now = Date.now();
  const code = Math.floor(100000 + Math.random() * 900000).toString();

  // Rezervăm slotul atomic: dacă s-a trimis deja un cod recent, refuzăm (fără scriere).
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists && now - (snap.data().lastSentAt || 0) < RESEND_COOLDOWN_MS) {
      throw new functions.https.HttpsError(
        "resource-exhausted",
        "Ai cerut deja un cod recent. Așteaptă un minut și încearcă din nou.",
      );
    }
    tx.set(ref, { code, expiresAt: now + CODE_TTL_MS, lastSentAt: now, attempts: 0 });
  });

  await transporter.sendMail({
    from: `Combat Tax Evasion <${process.env.EMAIL_ADDRESS}>`,
    to: email,
    subject: "Cod verificare vot",
    html: `<p>Codul tău este: <b>${code}</b>. Este valabil 10 minute.</p>`,
  });

  return { success: true };
});

// Validează codul: existență, expirare, număr de încercări și potrivire (timing-safe).
// Codul este consumat (șters) la succes, la expirare sau după prea multe încercări,
// pentru a preveni brute-force-ul și reutilizarea (replay).
exports.verifyEmailCode = functions.https.onCall(async (data) => {
  const { email, locationId, code } = data.data || {};

  if (!email || !locationId || !code) {
    throw new functions.https.HttpsError("invalid-argument", "Date lipsă.");
  }

  const emailHash = hashEmail(email);
  const ref = db.collection("verificationCodes").doc(`${emailHash}_${locationId}`);

  // Mutațiile (incrementarea încercărilor / ștergerea) trebuie să rămână comise,
  // de aceea tranzacția întoarce un verdict și aruncăm eroarea DUPĂ commit.
  const outcome = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return "not-found";

    const { code: storedCode, expiresAt, attempts = 0 } = snap.data();

    if (Date.now() > expiresAt) {
      tx.delete(ref);
      return "expired";
    }
    if (attempts >= MAX_VERIFY_ATTEMPTS) {
      tx.delete(ref);
      return "too-many";
    }
    if (!codesMatch(code, storedCode)) {
      tx.update(ref, { attempts: attempts + 1 });
      return "mismatch";
    }
    tx.delete(ref); // cod corect — îl consumăm (anti-replay)
    return "ok";
  });

  switch (outcome) {
    case "not-found":
      throw new functions.https.HttpsError("not-found", "Codul nu a fost găsit.");
    case "expired":
      throw new functions.https.HttpsError("deadline-exceeded", "Codul a expirat.");
    case "too-many":
      throw new functions.https.HttpsError("resource-exhausted", "Prea multe încercări. Cere un cod nou.");
    case "mismatch":
      throw new functions.https.HttpsError("permission-denied", "Cod greșit.");
    default:
      return { success: true };
  }
});
