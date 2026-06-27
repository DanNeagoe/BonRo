import { db } from "./firebase";
import { doc, onSnapshot } from "firebase/firestore";

/**
 * Ascultă în timp real raportările pentru o locație.
 * Returnează funcția de unsubscribe.
 */
export function listenToVotes(placeId, callback) {
  const ref = doc(db, "locations", placeId);

  return onSnapshot(ref, (snapshot) => {
    if (snapshot.exists()) {
      const { no = 0 } = snapshot.data();
      callback({ no });
    } else {
      callback({ no: 0 });
    }
  });
}