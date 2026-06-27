import {
  collection,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import { db } from "./firebase";

const BATCH_DELETE_LIMIT = 450;

async function getReportRefs(locationId) {
  const [userSnap, emailSnap] = await Promise.all([
    getDocs(query(collection(db, "userVotes"), where("locationId", "==", locationId))),
    getDocs(query(collection(db, "votes"), where("locationId", "==", locationId))),
  ]);

  return [
    ...userSnap.docs.map((d) => d.ref),
    ...emailSnap.docs.map((d) => d.ref),
  ];
}

async function deleteRefsInBatches(refs) {
  for (let i = 0; i < refs.length; i += BATCH_DELETE_LIMIT) {
    const batch = writeBatch(db);
    refs.slice(i, i + BATCH_DELETE_LIMIT).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

export async function purgeLocationHistory(locationId) {
  if (!locationId) return { deletedReports: 0 };

  const reportRefs = await getReportRefs(locationId);

  await deleteRefsInBatches([
    ...reportRefs,
    doc(db, "locations", locationId),
  ]);

  return { deletedReports: reportRefs.length };
}

export async function resetLocationReports(locationId) {
  if (!locationId) return { deletedReports: 0 };

  const reportRefs = await getReportRefs(locationId);
  await deleteRefsInBatches(reportRefs);
  await updateDoc(doc(db, "locations", locationId), { no: 0 });

  return { deletedReports: reportRefs.length };
}
