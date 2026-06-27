// Scoring cu decay exponențial pe vechime.
//
// Idee: un raport de acum 2 ani nu mai are aceeași relevanță ca unul de
// săptămâna trecută — proprietarul s-a schimbat, magazinul s-a putut reforma.
// Folosim half-life de 180 zile (după ~6 luni, un raport contează 0.5).

const DEFAULT_HALF_LIFE_DAYS = 180;
const MS_PER_DAY = 86_400_000;

export function decayWeight(daysAgo, halfLifeDays = DEFAULT_HALF_LIFE_DAYS) {
  if (daysAgo <= 0) return 1;
  return Math.exp(-Math.LN2 * daysAgo / halfLifeDays);
}

export function toDate(ts) {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts.toDate === "function") return ts.toDate();
  if (typeof ts === "number") return new Date(ts);
  if (typeof ts === "string") {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? new Date(parsed) : null;
  }
  if (typeof ts.seconds === "number") return new Date(ts.seconds * 1000);
  return null;
}

// Scor relevant pentru o listă de timestamp-uri (Date | Firestore Timestamp | number | string).
export function relevantScore(timestamps, now = Date.now(), halfLifeDays = DEFAULT_HALF_LIFE_DAYS) {
  let total = 0;
  for (const t of timestamps) {
    const d = toDate(t);
    if (!d) continue;
    const days = (now - d.getTime()) / MS_PER_DAY;
    total += decayWeight(Math.max(0, days), halfLifeDays);
  }
  return total;
}

// Chei sortabile / etichete pentru agregări lunare.
const MONTH_LABELS = ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sep", "oct", "nov", "dec"];

export function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(date) {
  const y = String(date.getFullYear() % 100).padStart(2, "0");
  return `${MONTH_LABELS[date.getMonth()]} '${y}`;
}

// Etichetă „acum 3 zile" / „acum 2 luni" / „acum 1 an" — pentru UI.
export function relativeTime(date) {
  if (!date) return "—";
  const diffMs = Date.now() - date.getTime();
  const days = Math.floor(diffMs / MS_PER_DAY);
  if (days < 1)   return "azi";
  if (days === 1) return "ieri";
  if (days < 30)  return `acum ${days} zile`;
  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? "acum 1 lună" : `acum ${months} luni`;
  const years = Math.max(1, Math.floor(days / 365));
  return years === 1 ? "acum 1 an" : `acum ${years} ani`;
}

// Etichetă de „prospețime" pentru o locație: activ / recent / vechi.
export function freshnessTag(lastDate) {
  if (!lastDate) return { label: "—", color: "#94a3b8" };
  const days = (Date.now() - lastDate.getTime()) / MS_PER_DAY;
  if (days < 30)  return { label: "🔥 Activ",   color: "#ef4444" };
  if (days < 180) return { label: "⚠ Recent",  color: "#f59e0b" };
  return                 { label: "📁 Vechi",  color: "#94a3b8" };
}
