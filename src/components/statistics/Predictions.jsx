import React, { useState, useMemo } from "react";
import { prettifyPlaceType, GENERIC_PLACE_TYPES } from "../../constants/placeTypes";
import { IconTarget } from "../ui/Icons";
import "./Predictions.css";

// Parametrii indicelui de risc relativ (location quotient cu regularizare).
const RISK_HALF_TRUST = 10;  // câte raportări locale dau "jumătate de încredere"
const RISK_LQ_MAX     = 3;   // de câte ori peste media națională = risc maxim (100)

function extractCity(address = "") {
  if (!address) return "Necunoscut";
  const parts = address.split(",");
  // Adresele Google au de regulă forma „stradă, oraș, țară", deci orașul e
  // penultimul segment. Pentru adrese fără virgulă folosim singurul segment.
  const cityPart = (parts.length >= 2 ? parts[parts.length - 2] : parts[0])?.trim() ?? "";
  return cityPart.replace(/\d+/g, "").trim() || "Necunoscut";
}

// Accent semantic unic (tokenii din index.css), nu culori Tailwind generice
function getRiskLevel(score) {
  if (score > 75) return { label: "Critic",  color: "#C0392B", tint: "rgba(192,57,43,0.06)" };
  if (score > 40) return { label: "Moderat", color: "#C4913A", tint: "rgba(196,145,58,0.09)" };
  return            { label: "Scăzut",  color: "#2D7A4F", tint: "rgba(45,122,79,0.07)" };
}

export default function Predictions({ locations }) {
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedType, setSelectedType] = useState("");

  // Calculează mediile naționale și locale din toate locațiile
  const stats = useMemo(() => {
    if (!locations?.length) return null;

    const nationalTypeCounts = {};
    const cityMap            = {};
    let nationalTotalReports  = 0;

    locations.forEach((loc) => {
      const reports = loc.no || 0;
      const city    = extractCity(loc.address);
      nationalTotalReports += reports;

      if (Array.isArray(loc.types)) {
        loc.types.forEach((type) => {
          nationalTypeCounts[type] = (nationalTypeCounts[type] || 0) + reports;
        });
      }

      if (!cityMap[city]) cityMap[city] = { total: 0, types: {} };
      cityMap[city].total += reports;

      if (Array.isArray(loc.types)) {
        loc.types.forEach((type) => {
          cityMap[city].types[type] = (cityMap[city].types[type] || 0) + reports;
        });
      }
    });

    return {
      nationalTypeCounts,
      nationalTotalReports,
      cityMap,
      cities:   Object.keys(cityMap).sort((a, b) => a.localeCompare(b, "ro")),
      allTypes: Object.keys(nationalTypeCounts)
        .filter((t) => !GENERIC_PLACE_TYPES.has(t))
        .sort((a, b) => prettifyPlaceType(a).localeCompare(prettifyPlaceType(b), "ro")),
    };
  }, [locations]);

  // Indice de risc relativ pentru combinația oraș + tip.
  //  Pas 1: location quotient — cât de peste/sub media națională este segmentul.
  //  Pas 2: regularizare către media națională, ponderată cu volumul local.
  //  Pas 3: normalizare la un scor 0–100 (un indice de risc, NU o probabilitate).
  const prediction = useMemo(() => {
    if (!selectedCity || !selectedType || !stats) return null;

    const cityData       = stats.cityMap[selectedCity];
    const localTypeCount = cityData.types[selectedType] || 0;

    // Cota segmentului din totalul raportărilor: local vs. național
    const localShare    = cityData.total > 0 ? localTypeCount / cityData.total : 0;
    const nationalShare = stats.nationalTotalReports > 0
      ? stats.nationalTypeCounts[selectedType] / stats.nationalTotalReports
      : 0;

    // Location quotient: >1 = peste media națională, <1 = sub
    const lq = nationalShare > 0 ? localShare / nationalShare : 0;

    // Regularizare spre 1 (neutru) când raportările locale sunt puține
    const trust = localTypeCount / (localTypeCount + RISK_HALF_TRUST);
    const lqAdj = 1 + trust * (lq - 1);

    // Normalizare 0–100: 0 la media națională, 100 la RISK_LQ_MAX× peste medie
    const risk  = Math.max(0, Math.min((lqAdj - 1) / (RISK_LQ_MAX - 1), 1));
    const score = Math.round(risk * 100);
    const { label, color, tint } = getRiskLevel(score);

    return {
      score,
      color,
      tint,
      label,
      isAnomaly: lqAdj > 1.5,
    };
  }, [selectedCity, selectedType, stats]);

  if (!stats) return <div className="pred-empty">Se încarcă datele…</div>;

  return (
    <div className="pred">
      <header className="pred-head">
        <div className="card__title"><IconTarget size={17} className="card__icon" />Indice de Anomalie Locală</div>
        <p className="card__text">
          Prezicăm riscul comparând frecvența raportărilor locale cu media națională.
        </p>
      </header>

      <div className="pred-fields">
        <select className="pred-select" value={selectedCity} onChange={(e) => setSelectedCity(e.target.value)}>
          <option value="">Alege orașul…</option>
          {stats.cities.map((city) => (
            <option key={city} value={city}>{city}</option>
          ))}
        </select>

        <select className="pred-select" value={selectedType} onChange={(e) => setSelectedType(e.target.value)}>
          <option value="">Alege tip activitate…</option>
          {stats.allTypes.map((type) => (
            <option key={type} value={type}>{prettifyPlaceType(type)}</option>
          ))}
        </select>
      </div>

      {prediction ? (
        <div className="pred-result" style={{ "--risk": prediction.color, "--risk-tint": prediction.tint }}>
          <div className="pred-result__label">Indice de risc relativ</div>
          <div className="pred-result__score">
            {prediction.score}<span>/100</span>
          </div>
          <div className="pred-result__badge">Nivel {prediction.label}</div>
          <p className="pred-result__note">
            {prediction.isAnomaly
              ? `În ${selectedCity}, segmentul „${prettifyPlaceType(selectedType)}” prezintă o frecvență peste media națională.`
              : `Segmentul „${prettifyPlaceType(selectedType)}” în ${selectedCity} se încadrează în parametrii normali.`}
          </p>
        </div>
      ) : (
        <div className="pred-empty">
          Selectează datele pentru a rula algoritmul de predicție.
        </div>
      )}
    </div>
  );
}
