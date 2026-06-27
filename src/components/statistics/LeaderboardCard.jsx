import React, { useEffect, useState } from "react";
import {
  collection,
  doc,
  getDocs,
  getCountFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { db } from "../../services/firebase";
import { IconTrophy } from "../ui/Icons";
import "./Leaderboard.css";

const LEADERBOARD_SIZE = 10;

function shortUid(uid = "") {
  return uid.length > 10 ? `${uid.slice(0, 6)}…${uid.slice(-4)}` : uid;
}

async function shareOrCopy(text) {
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return;
    }
  } catch { /* share anulat sau indisponibil → cădem pe clipboard */ }
  try {
    await navigator.clipboard.writeText(text);
    alert("Am copiat textul pentru distribuire ✅");
  } catch {
    window.prompt("Copiază textul și distribuie:", text);
  }
}

function LeaderboardModal({ open, onClose, year, top10, meRow, myRank }) {
  if (!open) return null;

  return (
    <div className="stats-modal" onClick={onClose}>
      <div className="stats-modal__inner" onClick={(e) => e.stopPropagation()}>
        <div className="stats-modal__head">
          <div>
            <div className="stats-modal__title"><IconTrophy size={18} />Clasament bonuri ({year})</div>
            <div className="lb-subtitle">Top {LEADERBOARD_SIZE} + locul tău.</div>
          </div>
          <button className="btn btn--ghost" onClick={onClose}>Închide</button>
        </div>

        <div className="lb-list">
          {top10.map((row, index) => {
            const rank = index + 1;
            const rowUid = row.uid || row.id;
            const isCurrentUser = meRow && rowUid === (meRow.uid || meRow.id);
            const displayName = row.displayName || row.username || shortUid(rowUid);
            const score = row.score ?? 0;
            const rowClassName = `lb-row lb-row--modal${isCurrentUser ? " lb-row--me" : ""}`;
            const shareText = `🏆 Clasament bonuri (${year})\n#${rank} ${displayName}\nBonuri: ${score}`;

            return (
              <div key={rowUid} className={rowClassName}>
                <div className="lb-rank">{rank}</div>

                <div className="lb-name">
                  {displayName}
                  {isCurrentUser ? " (tu)" : ""}
                </div>

                <div className="lb-score">{score}</div>

                <button className="btn btn--ghost" onClick={() => shareOrCopy(shareText)}>
                  Distribuie
                </button>
              </div>
            );
          })}

          {meRow && !top10.some((row) => (row.uid || row.id) === (meRow.uid || meRow.id)) && (
            <div className="lb-row lb-row--modal lb-row--me lb-row--appended">
              <div className="lb-rank">#{myRank || "?"}</div>
              <div className="lb-name">
                {meRow.displayName || meRow.username || shortUid(meRow.uid || meRow.id)} (tu)
              </div>
              <div className="lb-score">{meRow.score ?? 0}</div>
              <button
                className="btn btn--ghost"
                onClick={() => shareOrCopy(
                  `🏆 Clasament bonuri (${year})\nLocul meu: #${myRank || "?"}\nBonuri: ${meRow.score ?? 0}`
                )}
              >
                Distribuie
              </button>
            </div>
          )}

          {!meRow && (
            <div className="lb-empty">
              Nu ai încă un scor în {year}. Scanează primul bon.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LeaderboardCard({ uid }) {
  const year = String(new Date().getFullYear());

  const [modalOpen, setModalOpen]     = useState(false);
  const [top10, setTop10]             = useState([]);
  const [loadingTop, setLoadingTop]   = useState(false);
  const [meRow, setMeRow]             = useState(null);
  const [myRank, setMyRank]           = useState(null);
  const [loadingRank, setLoadingRank] = useState(false);

  // Încarcă top 10
  useEffect(() => {
    let alive = true;
    const fetchTop = async () => {
      setLoadingTop(true);
      try {
        const q = query(
          collection(db, "leaderboards", year, "users"),
          orderBy("score", "desc"),
          limit(LEADERBOARD_SIZE)
        );
        const snap = await getDocs(q);
        if (alive) setTop10(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } finally {
        if (alive) setLoadingTop(false);
      }
    };
    fetchTop();
    return () => { alive = false; };
  }, [year]);

  // Ascultă intrarea utilizatorului curent în timp real
  useEffect(() => {
    if (!uid) return;
    const ref = doc(db, "leaderboards", year, "users", uid);
    return onSnapshot(ref, (snap) => {
      setMeRow(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    });
  }, [uid, year]);

  // Calculează rangul utilizatorului curent
  useEffect(() => {
    if (!meRow) { setMyRank(null); return; }

    let alive = true;
    const calculateRank = async () => {
      setLoadingRank(true);
      try {
        const q = query(
          collection(db, "leaderboards", year, "users"),
          where("score", ">", Number(meRow.score || 0))
        );
        const result = await getCountFromServer(q);
        if (alive) setMyRank((result.data()?.count || 0) + 1);
      } catch {
        const index = top10.findIndex((row) => (row.uid || row.id) === (meRow.uid || meRow.id));
        if (alive) setMyRank(index >= 0 ? index + 1 : null);
      } finally {
        if (alive) setLoadingRank(false);
      }
    };
    calculateRank();
    return () => { alive = false; };
  }, [meRow, top10, year]);

  const topMini = top10.slice(0, 3);

  return (
    <>
      <div className="card">
        <div className="card__title"><IconTrophy size={17} className="card__icon" />Clasament bonuri ({year})</div>
        <div className="card__text">Campionat anual (Top {LEADERBOARD_SIZE} + locul tău).</div>

        <div style={{ marginTop: 10 }}>
          {loadingTop ? (
            <div className="lb-empty">Se încarcă top {LEADERBOARD_SIZE}…</div>
          ) : topMini.length ? (
            <div className="lb-mini">
              {topMini.map((row, index) => {
                const rowUid = row.uid || row.id;
                const isCurrentUser = meRow && rowUid === (meRow.uid || meRow.id);
                return (
                  <div key={rowUid} className={`lb-row lb-row--mini${isCurrentUser ? " lb-row--me" : ""}`}>
                    <div className="lb-rank">{index + 1}</div>
                    <div className="lb-name">
                      {row.displayName || row.username || shortUid(rowUid)}
                      {isCurrentUser ? " (tu)" : ""}
                    </div>
                    <div className="lb-score">{row.score ?? 0}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="lb-empty">
              Scanează primul bon ca să intri în clasament.
            </div>
          )}
        </div>

        <div className="lb-mystat">
          {meRow ? (
            loadingRank
              ? "Se calculează poziția ta…"
              : <>Locul tău: <b>#{myRank ?? "?"}</b> • Bonuri: <b>{meRow.score ?? 0}</b></>
          ) : (
            <>Nu ai încă un scor în {year}.</>
          )}
        </div>

        <div className="lb-actions">
          <button className="btn btn--primary btn--wide" onClick={() => setModalOpen(true)}>
            Vezi clasamentul →
          </button>
          {meRow && myRank && (
            <button
              className="btn btn--ghost btn--wide"
              onClick={() => shareOrCopy(
                `🏆 Clasament bonuri (${year})\nLocul meu: #${myRank}\nBonuri: ${meRow.score ?? 0}`
              )}
            >
              Distribuie locul meu →
            </button>
          )}
        </div>
      </div>

      <LeaderboardModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        year={year}
        top10={top10}
        meRow={meRow}
        myRank={myRank}
      />
    </>
  );
}
