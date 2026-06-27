import React, { useMemo } from "react";
import { IconAward, IconLock, IconArrowUpRight } from "../ui/Icons";
import "./Receipt.css";

const MILESTONES = [
  { n: 10,  label: "10",  title: "Bronz"    },
  { n: 25,  label: "25",  title: "Argint I" },
  { n: 50,  label: "50",  title: "Argint II"},
  { n: 75,  label: "75",  title: "Aur I"    },
  { n: 100, label: "100", title: "Aur II"   },
];

const MAX = MILESTONES[MILESTONES.length - 1].n;

async function shareBadge(milestone, username) {
  const text = `🏅 ${username} a deblocat badge-ul ${milestone.n} bonuri (${milestone.title}) în Raportează Lipsa Bonului Fiscal! 🧾`;
  const url  = window.location.origin;

  if (navigator.share) {
    try {
      await navigator.share({ title: `Badge ${milestone.n} bonuri`, text, url });
      return;
    } catch {
      // utilizatorul a anulat
    }
  }

  const encoded = encodeURIComponent(`${text}\n${url}`);
  const links = {
    "1": `https://wa.me/?text=${encoded}`,
    "2": `https://twitter.com/intent/tweet?text=${encoded}`,
    "3": `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`,
  };

  const choice = window.prompt("Alege: 1=WhatsApp, 2=X(Twitter), 3=Facebook", "1");
  const target = links[choice] || links["1"];
  window.open(target, "_blank", "noopener,noreferrer");
}

export default function ReceiptProgress({ count = 0, username = "Utilizator" }) {
  const safeCount = Number.isFinite(Number(count)) ? Number(count) : 0;
  const pct = useMemo(() => Math.min(100, Math.max(0, Math.round((safeCount / MAX) * 100))), [safeCount]);

  return (
    <div className="rp">
      {/* Bara de progres */}
      <div className="rp-bar">
        <div className="rp-bar__fill" style={{ width: `${pct}%` }} />
      </div>

      <div className="rp-caption">Progres către {MAX} bonuri</div>

      {/* Badge-uri */}
      <div className="rp-badges">
        {MILESTONES.map((milestone) => {
          const unlocked = count >= milestone.n;
          return (
            <button
              key={milestone.n}
              type="button"
              disabled={!unlocked}
              onClick={() => unlocked && shareBadge(milestone, username)}
              title={unlocked ? `Distribuie badge-ul ${milestone.n} (${milestone.title})` : `Blocat până la ${milestone.n} bonuri`}
              className={`rp-badge${unlocked ? " rp-badge--unlocked" : ""}`}
            >
              <IconAward size={20} />
              <div className="rp-badge__n">{milestone.label}</div>
              <div className="rp-badge__state">
                {unlocked ? <IconArrowUpRight size={13} /> : <IconLock size={13} />}
              </div>
            </button>
          );
        })}
      </div>

      <div className="rp-hint">Apasă pe un badge deblocat ca să îl distribui.</div>
    </div>
  );
}