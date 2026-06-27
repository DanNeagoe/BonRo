import React, { useEffect, useMemo, useState } from "react";
import { db } from "../../services/firebase";
import { collection, getDocs } from "firebase/firestore";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { prettifyPlaceType, GENERIC_PLACE_TYPES } from "../../constants/placeTypes";
import "./Statistics.css";

// ─── Constante ────────────────────────────────────────────────────────────────

// Extindem setul generic cu tipurile prea largi pentru statistici
const IGNORED_TYPES = new Set([...GENERIC_PLACE_TYPES, "store", "food"]);

// Accent unic pe tab (aliniat la tokenii din index.css): auriu neutru / roșu semantic
const GOLD   = "#C4913A"; // var(--gold)
const DANGER = "#C0392B"; // var(--danger)

// Axe & grilă recharts — discrete, fără greutăți „țipătoare"
const AXIS_TICK    = { fontSize: 12,   fontWeight: 500, fill: "#424245" };
const GRID         = "rgba(13,12,10,0.06)";

const TABS = [
  { id: "counties",  label: "Județe"      },
  { id: "types",     label: "Tipuri"      },
  { id: "locations", label: "Top locații" },
  { id: "brands",    label: "Branduri"    },
];

// Branduri/lanțuri cunoscute în România — ordine: cele mai specifice primele
const BRAND_PATTERNS = [
  { re: /\bmega\s*image\b/i,       name: "Mega Image"   },
  { re: /\bbrico\s*depot\b/i,      name: "Brico Depot"  },
  { re: /\bleroy\s*merlin\b/i,     name: "Leroy Merlin" },
  { re: /\bpizza\s*hut\b/i,        name: "Pizza Hut"    },
  { re: /\bburger\s*king\b/i,      name: "Burger King"  },
  { re: /\bla\s*coco[şs]\b/i,      name: "La Cocoș"     },
  { re: /\bxxl\s*mega\b/i,         name: "XXL Mega Discount" },
  { re: /\blidl\b/i,               name: "Lidl"         },
  { re: /\bkaufland\b/i,           name: "Kaufland"     },
  { re: /\bprofi\b/i,              name: "Profi"        },
  { re: /\bpenny\b/i,              name: "Penny"        },
  { re: /\bcarrefour\b/i,          name: "Carrefour"    },
  { re: /\bauchan\b/i,             name: "Auchan"       },
  { re: /\bcora\b/i,               name: "Cora"         },
  { re: /\bselgros\b/i,            name: "Selgros"      },
  { re: /\bmetro\b/i,              name: "Metro"        },
  { re: /\bdedeman\b/i,            name: "Dedeman"      },
  { re: /\bhornbach\b/i,           name: "Hornbach"     },
  { re: /\baltex\b/i,              name: "Altex"        },
  { re: /\bflanco\b/i,             name: "Flanco"       },
  { re: /\bkfc\b/i,                name: "KFC"          },
  { re: /\bmcdonald'?s?\b/i,       name: "McDonald's"   },
  { re: /\bstarbucks\b/i,          name: "Starbucks"    },
  { re: /\bsubway\b/i,             name: "Subway"       },
  { re: /\bspar\b/i,               name: "Spar"         },
  { re: /\bpepco\b/i,              name: "Pepco"        },
  { re: /\bsinsay\b/i,             name: "Sinsay"       },
  { re: /\bjumbo\b/i,              name: "Jumbo"        },
  { re: /\bdomino'?s\b/i,          name: "Domino's"     },
  { re: /\bdm\b/i,                 name: "dm drogerie"  },
  { re: /\bomv\b/i,                name: "OMV"          },
  { re: /\bpetrom\b/i,             name: "Petrom"       },
  { re: /\brompetrol\b/i,          name: "Rompetrol"    },
  { re: /\bmol\b/i,                name: "MOL"          },
  { re: /\blukoil\b/i,             name: "Lukoil"       },
];

function detectBrand(name) {
  if (!name) return null;
  for (const { re, name: brand } of BRAND_PATTERNS) {
    if (re.test(name)) return brand;
  }
  return null;
}

// ─── Funcții utilitare ────────────────────────────────────────────────────────

function formatCount(n) {
  return Number(n || 0).toLocaleString("ro-RO");
}

function truncate(s = "", max = 22) {
  const str = String(s);
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

// ─── Componente mici ──────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, danger }) {
  return (
    <div className="st-kpi">
      <div className="st-kpi__label">{label}</div>
      <div className={`st-kpi__value${danger ? " st-kpi__value--danger" : ""}`}>{value}</div>
      {sub && <div className="st-kpi__sub">{sub}</div>}
    </div>
  );
}

function SortChip({ field, label, current, dir, onClick }) {
  const active = current === field;
  return (
    <button
      type="button"
      onClick={() => onClick(field)}
      className={`st-sort${active ? " st-sort--active" : ""}`}
    >
      {label}
      {active && <span>{dir === "asc" ? "↑" : "↓"}</span>}
    </button>
  );
}

// Rând de clasament reutilizabil: [rang] [nume + bară] [valoare]
function RankRow({ rank, name, value, pct, cols = "26px 1fr 72px" }) {
  return (
    <div className="st-row" style={{ gridTemplateColumns: cols }}>
      <div className="st-row__rank">{rank}</div>
      <div style={{ minWidth: 0 }}>
        <div className="st-row__name">{name}</div>
        <div className="st-track"><div className="st-track__fill" style={{ width: `${pct}%` }} /></div>
      </div>
      <div className="st-row__num">{formatCount(value)}</div>
    </div>
  );
}

function ValueTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { name, value } = payload[0].payload;
  return (
    <div className="st-tip">
      <div className="st-tip__label">{name}</div>
      <div className="st-tip__value">{formatCount(value)} <span>raportări</span></div>
    </div>
  );
}

function EmptyState({ message }) {
  return <div className="st-empty">{message}</div>;
}

// Bară orizontală cu un singur accent (fără curcubeu de culori)
function RankingChart({ data, accent, height }) {
  return (
    <ResponsiveContainer width="100%" height={height ?? data.length * 40 + 16}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 40, left: 10, bottom: 0 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="2 4" horizontal={false} />
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="name"
          width={120}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
          tickFormatter={(v) => truncate(v, 18)}
        />
        <Tooltip cursor={{ fill: "rgba(13,12,10,0.04)" }} content={<ValueTooltip />} />
        <Bar dataKey="value" fill={accent} radius={[0, 6, 6, 0]} barSize={20} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// Hook mic pentru starea de sortare (folosit de toate tab-urile cu tabel)
function useSort(initialField, initialDir = "desc") {
  const [sortField, setSortField] = useState(initialField);
  const [sortDir, setSortDir]     = useState(initialDir);
  const handleSort = (field) => {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortField(field); setSortDir("desc"); }
  };
  return { sortField, sortDir, handleSort };
}

// ─── Tab generic: Județe + Tipuri (markup identic) ────────────────────────────

function RankingTab({ data, chartTitle, tableTitle, emptyMsg, accent = GOLD }) {
  const { sortField, sortDir, handleSort } = useSort("value");

  const sorted = useMemo(() => {
    return [...data].sort((a, b) => {
      const mult = sortDir === "asc" ? 1 : -1;
      return sortField === "name"
        ? mult * a.name.localeCompare(b.name)
        : mult * (a.value - b.value);
    });
  }, [data, sortField, sortDir]);

  if (!data.length) return <EmptyState message={emptyMsg} />;

  const chartData = [...data].sort((a, b) => b.value - a.value).slice(0, 10);
  const maxVal    = chartData[0]?.value || 1;

  return (
    <div className="st-stack" style={{ "--st-accent": accent }}>
      <div className="st-panel">
        <div className="st-panel__title">{chartTitle}</div>
        <div className="st-chart"><RankingChart data={chartData} accent={accent} /></div>
      </div>

      <div className="st-panel">
        <div className="st-panel__head">
          <div className="st-panel__title">{tableTitle} ({data.length})</div>
          <div className="st-sorts">
            <SortChip field="name"  label="Nume"      current={sortField} dir={sortDir} onClick={handleSort} />
            <SortChip field="value" label="Raportări" current={sortField} dir={sortDir} onClick={handleSort} />
          </div>
        </div>
        <div className="st-rows">
          {sorted.map((row, idx) => (
            <RankRow
              key={row.name}
              rank={idx + 1}
              name={row.name}
              value={row.value}
              pct={Math.round((row.value / maxVal) * 100)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Top Locații ─────────────────────────────────────────────────────────

function LocationsTab({ data }) {
  const [search, setSearch] = useState("");
  const { sortField, sortDir, handleSort } = useSort("no");

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return data
      .filter((loc) =>
        !q ||
        (loc.name    || "").toLowerCase().includes(q) ||
        (loc.address || "").toLowerCase().includes(q) ||
        (loc.county  || "").toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const mult = sortDir === "asc" ? 1 : -1;
        return sortField === "name"
          ? mult * (a.name || "").localeCompare(b.name || "")
          : mult * ((a.no || 0) - (b.no || 0));
      });
  }, [data, search, sortField, sortDir]);

  const maxVal = data.length ? Math.max(...data.map((l) => l.no || 0)) : 1;

  if (!data.length) return <EmptyState message="Încă nu există locații raportate." />;

  return (
    <div className="st-stack" style={{ "--st-accent": DANGER }}>
      <div className="st-toolbar">
        <div className="st-search">
          <span className="st-search__icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Caută locație, județ, adresă…"
          />
          {search && (
            <button className="st-search__clear" onClick={() => setSearch("")} aria-label="Șterge căutarea">✕</button>
          )}
        </div>
        <div className="st-sorts">
          <SortChip field="name" label="Nume"      current={sortField} dir={sortDir} onClick={handleSort} />
          <SortChip field="no"   label="Raportări" current={sortField} dir={sortDir} onClick={handleSort} />
        </div>
      </div>

      <div className="st-count">{filtered.length} din {data.length} locații</div>

      {filtered.length === 0 ? (
        <EmptyState message={`Niciun rezultat pentru „${search}”.`} />
      ) : (
        <div className="st-rows">
          {filtered.map((loc, idx) => {
            const pct = Math.round(((loc.no || 0) / maxVal) * 100);
            return (
              <div key={loc.id || idx} className="st-row" style={{ gridTemplateColumns: "1fr auto" }}>
                <div style={{ minWidth: 0 }}>
                  <div className="st-row__name">{loc.name || "Fără nume"}</div>
                  {loc.address && <div className="st-row__sub">{loc.address}</div>}
                  <div className="st-track"><div className="st-track__fill" style={{ width: `${pct}%` }} /></div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div className="st-row__big">{formatCount(loc.no)}</div>
                  <div className="st-row__big-label">raportări</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Tab: Branduri / Lanțuri ──────────────────────────────────────────────────

function BrandsTab({ data }) {
  const { sortField, sortDir, handleSort } = useSort("value");

  const sorted = useMemo(() => {
    return [...data].sort((a, b) => {
      const mult = sortDir === "asc" ? 1 : -1;
      return sortField === "name"
        ? mult * a.name.localeCompare(b.name)
        : mult * (a.value - b.value);
    });
  }, [data, sortField, sortDir]);

  if (!data.length) return <EmptyState message="Niciun brand recunoscut încă (Lidl, Mega Image, KFC etc.)." />;

  const chartData = [...data].sort((a, b) => b.value - a.value).slice(0, 10);
  const maxVal    = chartData[0]?.value || 1;

  return (
    <div className="st-stack" style={{ "--st-accent": GOLD }}>
      <div className="st-panel">
        <div className="st-panel__title">Top 10 branduri</div>
        <div className="st-panel__desc">
          Raportări agregate pe lanț (toate filialele Lidl, Mega Image etc. la un loc)
        </div>
        <div className="st-chart"><RankingChart data={chartData} accent={GOLD} /></div>
      </div>

      <div className="st-panel">
        <div className="st-panel__head">
          <div className="st-panel__title">Toate brandurile ({data.length})</div>
          <div className="st-sorts">
            <SortChip field="name"  label="Nume"      current={sortField} dir={sortDir} onClick={handleSort} />
            <SortChip field="value" label="Raportări" current={sortField} dir={sortDir} onClick={handleSort} />
          </div>
        </div>
        <div className="st-rows">
          {sorted.map((row, idx) => {
            const pct = Math.round((row.value / maxVal) * 100);
            return (
              <div key={row.name} className="st-row" style={{ gridTemplateColumns: "26px 1fr 84px 72px" }}>
                <div className="st-row__rank">{idx + 1}</div>
                <div style={{ minWidth: 0 }}>
                  <div className="st-row__name">{row.name}</div>
                  <div className="st-track"><div className="st-track__fill" style={{ width: `${pct}%` }} /></div>
                </div>
                <div className="st-row__num st-row__num--muted">{row.locations} filiale</div>
                <div className="st-row__num">{formatCount(row.value)}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Componenta principală ────────────────────────────────────────────────────

export default function Statistics() {
  const [locations, setLocations] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [loadErr, setLoadErr]     = useState("");
  const [activeTab, setActiveTab] = useState("counties");

  useEffect(() => {
    let alive = true;
    const fetchLocations = async () => {
      setLoading(true);
      setLoadErr("");
      try {
        const snap = await getDocs(collection(db, "locations"));
        if (alive) setLocations(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch {
        if (alive) setLoadErr("Nu am putut încărca statisticile. Încearcă din nou.");
      } finally {
        if (alive) setLoading(false);
      }
    };
    fetchLocations();
    return () => { alive = false; };
  }, []);

  const computed = useMemo(() => {
    const totalNo    = locations.reduce((s, l) => s + (l.no  || 0), 0);
    const totalVotes = locations.reduce((s, l) => s + (l.no  || 0) + (l.yes || 0), 0);
    const evasionRate = totalVotes ? Math.round((totalNo / totalVotes) * 100) : 0;
    const locationsWithReports = locations.filter((l) => (l.no || 0) > 0).length;

    // Județe
    const countyMap = {};
    for (const loc of locations) {
      const no = loc.no || 0;
      if (!no) continue;
      const county = loc.county || "Necunoscut";
      countyMap[county] = (countyMap[county] || 0) + no;
    }
    const countyData = Object.entries(countyMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // Tipuri
    const typeMap = {};
    for (const loc of locations) {
      const no = loc.no || 0;
      if (!no) continue;
      const types    = Array.isArray(loc.types) ? loc.types : [];
      const mainType = types.find((t) => t && !IGNORED_TYPES.has(t)) || "altele";
      typeMap[mainType] = (typeMap[mainType] || 0) + no;
    }
    const typeData = Object.entries(typeMap)
      .map(([name, value]) => ({ name: prettifyPlaceType(name), value }))
      .sort((a, b) => b.value - a.value);

    // Top locații
    const topLocations = [...locations]
      .map((l) => ({ ...l, no: l.no || 0, name: l.name || "Fără nume" }))
      .filter((l) => l.no > 0)
      .sort((a, b) => b.no - a.no);

    // Branduri / lanțuri — grupare după nume normalizat
    const brandMap = {};
    for (const loc of locations) {
      const no = loc.no || 0;
      if (!no) continue;
      const brand = detectBrand(loc.name);
      if (!brand) continue;
      if (!brandMap[brand]) brandMap[brand] = { value: 0, locations: 0 };
      brandMap[brand].value += no;
      brandMap[brand].locations += 1;
    }
    const brandData = Object.entries(brandMap)
      .map(([name, v]) => ({ name, value: v.value, locations: v.locations }))
      .sort((a, b) => b.value - a.value);

    const topCounty = countyData[0]?.name  || "—";
    const topType   = typeData[0]?.name    || "—";

    return { totalNo, totalVotes, evasionRate, locationsWithReports, countyData, typeData, topLocations, topCounty, topType, brandData };
  }, [locations]);

  // ── Loading ──
  if (loading) {
    return (
      <div style={{ display: "grid", gap: 16 }}>
        <div className="st-kpis">
          {[1, 2, 3, 4].map((i) => <div key={i} className="st-skel" style={{ height: 92 }} />)}
        </div>
        <div className="st-skel" style={{ height: 300 }} />
      </div>
    );
  }

  // ── Eroare ──
  if (loadErr) {
    return <div className="st-error">{loadErr}</div>;
  }

  // ── Render ──
  return (
    <div className="st">
      {/* KPI-uri */}
      <div className="st-kpis">
        <KpiCard
          label='Total "lipsă bon"'
          value={formatCount(computed.totalNo)}
          sub={`Rată evaziune: ${computed.evasionRate}%`}
          danger
        />
        <KpiCard
          label="Locații raportate"
          value={formatCount(computed.locationsWithReports)}
          sub={`Din ${formatCount(locations.length)} totale`}
        />
        <KpiCard
          label="Județ fruntaș"
          value={truncate(computed.topCounty, 16)}
          sub="Cele mai multe sesizări"
        />
        <KpiCard
          label="Tip activitate #1"
          value={truncate(computed.topType, 16)}
          sub="Cel mai raportat tip"
        />
      </div>

      {/* Tab-uri */}
      <div className="st-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`st-tab${activeTab === tab.id ? " st-tab--active" : ""}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Conținut tab activ */}
      {activeTab === "counties" && (
        <RankingTab
          data={computed.countyData}
          chartTitle="Top 10 județe"
          tableTitle="Toate județele"
          emptyMsg="Încă nu există județe cu sesizări."
        />
      )}
      {activeTab === "types" && (
        <RankingTab
          data={computed.typeData}
          chartTitle="Distribuție tipuri (top 10)"
          tableTitle="Toate tipurile"
          emptyMsg="Încă nu există tipuri de activitate cu sesizări."
        />
      )}
      {activeTab === "locations" && <LocationsTab data={computed.topLocations} />}
      {activeTab === "brands"    && <BrandsTab data={computed.brandData} />}
    </div>
  );
}
