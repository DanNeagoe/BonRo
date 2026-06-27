import { functions, db } from "./firebase";
import { httpsCallable } from "firebase/functions";
import { doc, getDoc, runTransaction, Timestamp } from "firebase/firestore";
import { generateHash } from "../utils/generateHash";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// Aruncată când există deja un vot recent (< 30 zile) de la același email.
export class AlreadyVotedError extends Error {
  constructor() {
    super("already-voted");
    this.name = "AlreadyVotedError";
  }
}

/**
 * Trimite un cod de verificare pe email.
 */
export async function sendCodeToEmail(email, locationId) {
  const sendCode = httpsCallable(functions, "sendVerificationCode");
  await sendCode({ email, locationId });
}

/**
 * Verifică codul introdus de utilizator.
 * Returnează true dacă codul e valid, false altfel.
 */
export async function verifyCode(email, locationId, code) {
  const verify = httpsCallable(functions, "verifyEmailCode");
  const result = await verify({ email, locationId, code });
  return result.data?.success ?? false;
}

/**
 * Verifică dacă utilizatorul a raportat această locație în ultimele 30 de zile.
 */
export async function hasVotedRecently(email, locationId) {
  try {
    const emailHash = await generateHash(email);
    const snapshot = await getDoc(doc(db, "votes", `${emailHash}_${locationId}`));

    if (!snapshot.exists()) return false;

    const timestamp = snapshot.data()?.timestamp;
    if (!timestamp) return false;

    const voteTimeMs = resolveTimestamp(timestamp);
    if (voteTimeMs === null) return false;

    return Timestamp.now().toMillis() - voteTimeMs < THIRTY_DAYS_MS;
  } catch (err) {
    console.error("hasVotedRecently:", err);
    return false; // nu blocăm fluxul dacă verificarea eșuează
  }
}

/**
 * Salvează un raport "fără bon" verificat prin email.
 *
 * @param {string} locationId
 * @param {{ lat: number, lng: number }} coords
 * @param {string} email
 * @param {string} emailHash
 * @param {{ name?: string, address?: string, county?: string, types?: string[] }} placeMeta
 */
export async function saveVoteWithEmail(locationId, coords, email, emailHash, placeMeta = {}) {
  const voteRef     = doc(db, "votes", `${emailHash}_${locationId}`);
  const locationRef = doc(db, "locations", locationId);

  // Tranzacție: dedup + incrementarea contorului sunt atomice, ca să nu se piardă
  // sau să se dubleze voturi la cereri concurente (două taburi / dublu-click).
  await runTransaction(db, async (tx) => {
    // Toate citirile trebuie făcute înaintea oricărei scrieri.
    const voteSnap = await tx.get(voteRef);
    if (voteSnap.exists()) {
      const ts = voteSnap.data()?.timestamp;
      const ms = ts?.toMillis ? ts.toMillis() : null;
      if (ms !== null && Timestamp.now().toMillis() - ms < THIRTY_DAYS_MS) {
        throw new AlreadyVotedError();
      }
    }

    const locationSnap = await tx.get(locationRef);
    const existing = locationSnap.exists() ? locationSnap.data() : {};

    tx.set(voteRef, {
      locationId,
      emailHash,
      timestamp: Timestamp.now(),
    });

    // merge: true păstrează câmpurile scrise de alte fluxuri (ex. createdAt/updatedAt).
    tx.set(locationRef, {
      locationId,
      name:    placeMeta.name    || existing.name    || "Fără nume",
      address: placeMeta.address || existing.address || null,
      county:  placeMeta.county  || existing.county  || null,
      types:   placeMeta.types   || existing.types   || [],
      lat:     coords?.lat ?? existing.lat ?? null,
      lng:     coords?.lng ?? existing.lng ?? null,
      no:      (existing.no || 0) + 1,
    }, { merge: true });
  });
}

// ---------------------------------------------------------------------------
// Funcție internă — nu e exportată
// ---------------------------------------------------------------------------

/**
 * Convertește diferite formate de timestamp într-un număr de milisecunde.
 * Returnează null dacă formatul nu e recunoscut.
 */
function resolveTimestamp(ts) {
  if (typeof ts?.toMillis === "function") return ts.toMillis();
  if (typeof ts === "number")             return ts;
  if (typeof ts === "string") {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}