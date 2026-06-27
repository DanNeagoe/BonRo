import { db } from "./firebase";
import {
  doc, runTransaction, serverTimestamp, increment,
  collection, query, where, orderBy, limit, getDocs,
} from "firebase/firestore";

// Rate limiting: maximum 5 raportări per utilizator în 5 minute.
// Previne flood-ul automat și raportările impulsive în lanț.
//
// Notă: verificarea e best-effort pe client — tranzacțiile Firestore din SDK-ul web
// nu pot rula interogări, deci nu poate fi atomică. Dublarea pe aceeași locație e
// oricum blocată în tranzacția din saveVoteAuthenticated; pentru o limită strictă ar
// fi nevoie de aplicare server-side (Cloud Function sau reguli).
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX_VOTES = 5;

export class RateLimitedError extends Error {
  constructor(retryAfterSec) {
    super("rate-limited");
    this.name = "RateLimitedError";
    this.retryAfterSec = retryAfterSec;
  }
}

async function checkRateLimit(uid) {
  const recentQuery = query(
    collection(db, "userVotes"),
    where("uid", "==", uid),
    orderBy("createdAt", "desc"),
    limit(RATE_LIMIT_MAX_VOTES + 1),
  );
  const snap = await getDocs(recentQuery);
  const now = Date.now();
  const inWindow = snap.docs
    .map((d) => {
      const ts = d.data().createdAt;
      if (ts?.toMillis) return ts.toMillis();
      if (ts?.seconds)  return ts.seconds * 1000;
      return 0;
    })
    .filter((ms) => ms > 0 && now - ms < RATE_LIMIT_WINDOW_MS);

  if (inWindow.length >= RATE_LIMIT_MAX_VOTES) {
    const oldest = Math.min(...inWindow);
    const retryAfterSec = Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000);
    throw new RateLimitedError(retryAfterSec);
  }
}

/**
 * Salvează un raport "fără bon" pentru un utilizator autentificat (uid).
 * Blochează dublarea: un utilizator poate raporta o locație o singură dată.
 * Aplică rate limiting pentru a preveni flood-ul.
 *
 * @param {string} locationId
 * @param {{ lat: number, lng: number }} coords
 * @param {string} uid
 * @param {{ name?: string, address?: string, county?: string, types?: string[] }} placeMeta
 */
export async function saveVoteAuthenticated({ locationId, coords, uid, placeMeta = {} }) {
  await checkRateLimit(uid);

  const locationRef = doc(db, "locations", locationId);
  const userVoteRef = doc(db, "userVotes", `${locationId}_${uid}`);

  await runTransaction(db, async (tx) => {
    const existingVote = await tx.get(userVoteRef);

    if (existingVote.exists()) return; // utilizatorul a raportat deja această locație

    const locationSnap = await tx.get(locationRef);

    if (!locationSnap.exists()) {
      tx.set(locationRef, {
        name:      placeMeta.name    || "Fără nume",
        address:   placeMeta.address || null,
        county:    placeMeta.county  || null,
        types:     placeMeta.types   || [],
        lat:       coords?.lat       ?? null,
        lng:       coords?.lng       ?? null,
        no:        1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      tx.update(locationRef, {
        no:        increment(1),
        updatedAt: serverTimestamp(),
        ...(placeMeta.name    && { name:    placeMeta.name }),
        ...(placeMeta.address && { address: placeMeta.address }),
        ...(placeMeta.county  && { county:  placeMeta.county }),
      });
    }

    tx.set(userVoteRef, {
      uid,
      locationId,
      createdAt: serverTimestamp(),
    });
  });
}
