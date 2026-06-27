import { useEffect, useMemo, useState } from "react";
import { db } from "../../services/firebase";
import { collection, getDocs, query, where } from "firebase/firestore";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import {
  toDate, relevantScore, monthKey, monthLabel,
  relativeTime, freshnessTag,
} from "../../utils/voteScoring";
import "./LocationHistory.css";

// ─── Sub-componente UI ───────────────────────────────────────────────────────

function Stat({ label, value, hint, variant }) {
  return (
    <div className="lh-stat">
      <div className="lh-stat__label">{label}</div>
      <div className={`lh-stat__value${variant ? ` lh-stat__value--${variant}` : ""}`}>{value}</div>
      {hint && <div className="lh-stat__hint">{hint}</div>}
    </div>
  );
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { label, count } = payload[0].payload;
  return (
    <div className="lh-tooltip">
      <div className="lh-tooltip__label">{label}</div>
      <div>{count} raportări</div>
    </div>
  );
}

// ─── Componentă principală ───────────────────────────────────────────────────

export default function LocationHistory({
  locationId,
  name,
  address,
  county,
  coords,
  totalNo,
}) {
  const [votes, setVotes]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied]   = useState(false);

  useEffect(() => {
    if (!locationId) return;
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        // Citește din ambele colecții — userVotes (autentificați) și votes (email)
        const [userSnap, emailSnap] = await Promise.all([
          getDocs(query(collection(db, "userVotes"), where("locationId", "==", locationId))),
          getDocs(query(collection(db, "votes"),     where("locationId", "==", locationId))),
        ]);
        const all = [
          ...userSnap.docs.map((d) => d.data().createdAt),
          ...emailSnap.docs.map((d) => d.data().timestamp),
        ];
        if (alive) setVotes(all);
      } catch {
        // tăcut — afișăm doar ce avem din `totalNo`
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [locationId]);

  const stats = useMemo(() => {
    const dates = votes.map(toDate).filter(Boolean).sort((a, b) => a - b);
    if (!dates.length) return null;

    const monthMap = {};
    for (const d of dates) {
      const k = monthKey(d);
      monthMap[k] = (monthMap[k] || 0) + 1;
    }
    const months = Object.entries(monthMap)
      .map(([key, count]) => {
        const [y, m] = key.split("-").map(Number);
        return { key, count, label: monthLabel(new Date(y, m - 1, 1)) };
      })
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-12); // ultimele 12 luni

    return {
      first:   dates[0],
      last:    dates[dates.length - 1],
      months,
      score:   relevantScore(dates),
      total:   dates.length,
    };
  }, [votes]);

  const reportCount = Number(totalNo || 0);
  const hasReports = reportCount > 0;

  const handleAnafReport = async () => {
    const lat = coords?.lat;
    const lng = coords?.lng;
    const mapLink = (lat != null && lng != null)
      ? `https://www.google.com/maps?q=${lat},${lng}`
      : null;

    const evidenceLines = stats
      ? [
          "Conform datelor colectate de utilizatorii platformei BonRo.ro:",
          `• Total raportări: ${stats.total}`,
          `• Prima raportare: ${stats.first.toLocaleDateString("ro-RO")}`,
          `• Ultima raportare: ${stats.last.toLocaleDateString("ro-RO")} (${relativeTime(stats.last)})`,
          `• Scor relevant (ponderat pe vechime, half-life 6 luni): ${stats.score.toFixed(1)}`,
        ]
      : hasReports
        ? [
            "Conform datelor agregate disponibile pe BonRo.ro:",
            `• Total raportări: ${reportCount}`,
            "• Istoricul detaliat nu este disponibil pentru această locație.",
          ]
        : [
            "Nu există încă raportări publice pentru această locație pe BonRo.ro.",
            "Aceasta este o sesizare individuală inițiată pentru verificarea situației.",
          ];

    const text = [
      "Sesizare lipsă bon fiscal",
      "",
      `Unitate comercială: ${name || "—"}`,
      address ? `Adresă: ${address}` : null,
      county  ? `Județ: ${county}`   : null,
      mapLink ? `Locație Google Maps: ${mapLink}` : null,
      "",
      ...evidenceLines,
      "",
      "Solicit verificarea acestei unități pentru posibilă evaziune fiscală",
      "prin refuzul de emitere a bonului fiscal.",
      "",
      "Notă: această sesizare a fost generată automat pe baza raportărilor",
      "publice de pe BonRo.ro. Pentru a finaliza, completați câmpurile",
      "obligatorii (CNP, nume, contact) pe formularul ANAF.",
    ].filter(Boolean).join("\n");

    try {
      await navigator.clipboard?.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // dacă nu putem copia, măcar deschidem formularul
    }
    window.open("https://www.anaf.ro/asistpublic/", "_blank", "noopener");
  };

  const renderAnafAction = ({ helperText = "Pregătim evidența și deschidem formularul oficial.", compact = false } = {}) => (
    <>
      <button
        onClick={handleAnafReport}
        type="button"
        title="Sesizează la ANAF"
        className={`lh-anaf${compact ? " lh-anaf--compact" : ""}${copied ? " lh-anaf--copied" : ""}`}
      >
        {copied
          ? (compact ? "Copiat" : "Copiat în clipboard — completează formularul")
          : (compact ? "Sesizează ANAF" : "Sesizează la ANAF")}
      </button>
      {!compact && (
        <div className="lh-anaf-note">
          {helperText} Alternativ:&nbsp;
          <a href="tel:0800800085">TelVerde 0800 800 085</a>
        </div>
      )}
    </>
  );

  const renderHeaderAction = (title, description, dense = false) => (
    <div className={`lh-head${dense ? " lh-head--dense" : ""}`}>
      <div style={{ minWidth: 0, flex: 1 }}>
        {title && <div className="lh-head__title">{title}</div>}
        {description && <div className="lh-head__desc">{description}</div>}
      </div>
      {renderAnafAction({ compact: true })}
    </div>
  );

  if (!hasReports) {
    return (
      <div className="lh lh--empty">
        {renderHeaderAction(
          "",
          "Poți sesiza direct ANAF dacă ai întâlnit o situație concretă la această locație.",
          true
        )}
      </div>
    );
  }

  // ── Loading state minimal
  if (loading) {
    return (
      <div className="lh">
        {renderHeaderAction(
          `${reportCount} ${reportCount === 1 ? "raportare" : "raportări"} de lipsă bon`,
          "Se încarcă istoricul detaliat."
        )}
        <div className="lh-skel" />
      </div>
    );
  }

  // ── Dacă datele agregate (no) sunt > 0 dar nu avem timestamps individuale,
  //    afișăm doar numărul brut, fără grafic.
  if (!stats) {
    return (
      <div className="lh">
        {renderHeaderAction(
          `${reportCount} ${reportCount === 1 ? "raportare" : "raportări"} de lipsă bon`,
          "Istoricul detaliat nu este disponibil pentru această locație."
        )}
      </div>
    );
  }

  const fresh = freshnessTag(stats.last);
  // „densitate" = scor relevant / total. <0.5 înseamnă că raportările sunt
  // în mare parte vechi (s-au „stins" prin decay).
  const density = stats.score / Math.max(stats.total, 1);

  return (
    <div className="lh">

      {renderHeaderAction(
        `${stats.total} ${stats.total === 1 ? "raportare" : "raportări"} de lipsă bon`,
        `Ultima: ${relativeTime(stats.last)} · ${fresh.label}`
      )}

      {/* Statistici cheie */}
      <div className="lh-stats">
        <Stat
          label="Raportări"
          value={stats.total}
          hint={`prima: ${relativeTime(stats.first)}`}
          variant="danger"
        />
        <Stat
          label="Scor relevant"
          value={stats.score.toFixed(1)}
          hint={`densitate ${Math.round(density * 100)}%`}
          variant={density > 0.6 ? "danger" : undefined}
        />
        <Stat
          label="Stare"
          value={fresh.label}
          hint={relativeTime(stats.last)}
        />
      </div>

      {/* Grafic raportări pe lună */}
      {stats.months.length > 1 && (
        <>
          <div className="lh-chart-label">Raportări pe lună</div>
          <div className="lh-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.months} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                <CartesianGrid stroke="rgba(13,12,10,0.06)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#5D5A54", fontWeight: 500 }} tickLine={false} axisLine={{ stroke: "rgba(13,12,10,0.06)" }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 9, fill: "#5D5A54" }} tickLine={false} axisLine={false} allowDecimals={false} width={20} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(192,57,43,0.08)" }} />
                <Bar dataKey="count" fill="#C0392B" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  );
}
