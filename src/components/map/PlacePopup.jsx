// eslint-disable-next-line no-unused-vars -- `motion` e folosit ca <motion.div>
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";
import { sendCodeToEmail, verifyCode, hasVotedRecently } from "../../services/emailVoteService";
import { prettifyPlaceType, GENERIC_PLACE_TYPES } from "../../constants/placeTypes";
import { IconX } from "../ui/Icons";
import LocationHistory from "../profile/LocationHistory";

export default function PlacePopup({
  name,
  address,
  votes,
  onClose,
  locationId,
  coords,
  placeMeta,         // { name, address, county, types }
  onVoteSaved,       // (email flow)  async (email, locationId, coords) => {}
  user,              // firebase user (din App.jsx)
  onReportNoBonAuth, // (authed flow) async () => {}
}) {
  // Primul tip non-generic, formatat în română
  const mainType = Array.isArray(placeMeta?.types)
    ? placeMeta.types.find((t) => t && !GENERIC_PLACE_TYPES.has(t))
    : null;
  const prettyType = mainType ? prettifyPlaceType(mainType) : "";
  const [step, setStep]       = useState("email"); // email | code | authed | alreadyVoted | done
  const [email, setEmail]     = useState("");
  const [code, setCode]       = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");

  const isLoggedIn  = !!user;
  const authedEmail = user?.email || "";
  const authedUid   = user?.uid   || "";

  // Reset la fiecare locație nouă
  useEffect(() => {
    setError("");
    setLoading(false);
    setCode("");
    setEmail("");
    setStep(isLoggedIn ? "authed" : "email");
  }, [locationId, isLoggedIn]);

  const safeClose = () => {
    if (loading) return;
    onClose?.();
  };

  // ── Flow email ──────────────────────────────────────────────────────────────

  const handleSendCode = async () => {
    setError("");
    if (!email.includes("@")) return setError("Email invalid.");
    setLoading(true);
    try {
      await sendCodeToEmail(email, locationId);
      setStep("code");
    } catch (err) {
      console.error(err);
      setError("Eroare la trimiterea codului.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    setError("");
    setLoading(true);
    try {
      const ok = await verifyCode(email, locationId, code);
      if (!ok) {
        setError("Cod invalid sau expirat.");
        setLoading(false);
        return;
      }
    } catch (err) {
      console.error("verifyCode failed:", err);
      setError("Cod invalid sau expirat.");
      setLoading(false);
      return;
    }
    try {
      const voted = await hasVotedRecently(email, locationId);
      if (voted) { setStep("alreadyVoted"); return; }
      await onVoteSaved?.(email, locationId, coords);
      setStep("done");
    } catch (err) {
      // Backstop pentru cazul de cursă: tranzacția de salvare a respins un vot duplicat.
      if (err?.name === "AlreadyVotedError") { setStep("alreadyVoted"); return; }
      console.error("Post-verify flow failed:", err);
      setError("A apărut o eroare la salvarea votului.");
    } finally {
      setLoading(false);
    }
  };

  // ── Flow autentificat ───────────────────────────────────────────────────────

  const handleAuthedReport = async () => {
    setError("");
    setLoading(true);
    try {
      const identity = authedEmail || authedUid;
      if (identity) {
        const voted = await hasVotedRecently(identity, locationId).catch(() => false);
        if (voted) { setStep("alreadyVoted"); return; }
      }

      if (typeof onReportNoBonAuth === "function") {
        await onReportNoBonAuth();
      } else {
        await onVoteSaved?.(authedEmail || authedUid, locationId, coords);
      }
      setStep("done");
    } catch (err) {
      console.error("Authed report failed:", err);
      if (err?.name === "RateLimitedError") {
        const sec = err.retryAfterSec || 60;
        const min = Math.ceil(sec / 60);
        setError(`Prea multe raportări într-un interval scurt. Încearcă din nou peste ${min} minut${min === 1 ? "" : "e"}.`);
      } else {
        setError("A apărut o eroare la salvarea votului.");
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        transition={{ type: "spring", damping: 22, stiffness: 320 }}
        style={{
          position:     "absolute",
          left:         12,
          right:        12,
          bottom:       12,
          background:   "var(--surface)",
          padding:      "18px 16px",
          borderRadius: "var(--radius-lg)",
          border:       "1px solid var(--border)",
          boxShadow:    "var(--shadow-modal)",
          zIndex:       50,
          color:        "var(--text)",
          maxHeight:    "52vh",
          overflowY:    "auto",
        }}
        role="dialog"
        aria-label="Raportează lipsa bonului"
      >
        {/* Buton închide */}
        <button
          onClick={safeClose}
          disabled={loading}
          style={{ position: "absolute", top: 12, right: 12, background: "transparent", border: "none", cursor: loading ? "not-allowed" : "pointer", color: "var(--muted)", display: "grid", placeItems: "center", padding: 0 }}
          aria-label="Închide"
          type="button"
        >
          <IconX size={18} />
        </button>

        {/* Header locație */}
        {["email", "code", "authed"].includes(step) && (
          <>
            <h2 style={{ fontSize: 17, fontWeight: 600, margin: 0, paddingRight: 24, letterSpacing: "-0.2px", color: "var(--text)" }}>{name}</h2>
            {address && (
              <p style={{ fontSize: 13.5, color: "var(--muted)", marginTop: 6, marginBottom: prettyType ? 8 : 12 }}>
                {address}
              </p>
            )}
            {prettyType && (
              <span style={{
                display:      "inline-block",
                padding:      "3px 10px",
                marginBottom: 12,
                fontSize:     12,
                fontWeight:   600,
                color:        "var(--text-2)",
                background:   "var(--panel)",
                border:       "1px solid var(--border)",
                borderRadius: 999,
              }}>
                {prettyType}
              </span>
            )}

            {/* Profil locație: istoric raportări + decay + ANAF */}
            <LocationHistory
              locationId={locationId}
              name={name}
              address={address}
              county={placeMeta?.county}
              coords={coords}
              totalNo={votes?.no || 0}
            />
          </>
        )}

        {/* ── Autentificat → raportează direct ── */}
        {step === "authed" && (
          <>
            <p style={{ fontSize: 14, marginBottom: 10, color: "var(--text)" }}>
              Ești autentificat, deci poți raporta direct că <strong>nu ai primit bon fiscal</strong>.
            </p>
            <button onClick={handleAuthedReport} disabled={loading} type="button"
              className="btn btn--primary btn--wide" style={{ marginTop: 2 }}>
              {loading ? "Se trimite…" : "Raportează direct (fără email)"}
            </button>
            {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 10 }}>{error}</p>}
          </>
        )}

        {/* ── Nelogat → email ── */}
        {step === "email" && (
          <>
            <p style={{ fontSize: 14, marginBottom: 10, color: "var(--text)" }}>
              Dacă <strong>nu ai primit bon fiscal</strong>, introdu adresa ta de email pentru validare.
            </p>
            <input
              type="email"
              className="profile-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Emailul tău…"
            />
            <button onClick={handleSendCode} disabled={loading} type="button"
              className="btn btn--primary btn--wide" style={{ marginTop: 12 }}>
              {loading ? "Se trimite…" : "Trimite codul"}
            </button>
            {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 10 }}>{error}</p>}
          </>
        )}

        {/* ── Verificare cod ── */}
        {step === "code" && (
          <>
            <h3 style={{ fontSize: 15, fontWeight: 600, marginTop: 0, color: "var(--text)" }}>Verifică codul primit</h3>
            <input
              type="text"
              className="profile-input"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Codul primit…"
            />
            <button onClick={handleVerifyCode} disabled={loading} type="button"
              className="btn btn--primary btn--wide" style={{ marginTop: 12 }}>
              {loading ? "Se verifică…" : "Verifică codul"}
            </button>
            {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 10 }}>{error}</p>}
          </>
        )}

        {/* ── Deja votat ── */}
        {step === "alreadyVoted" && (
          <>
            <h2 style={{ fontSize: 16, fontWeight: 600, marginTop: 0, color: "var(--text)" }}>Vot deja înregistrat</h2>
            <p style={{ fontSize: 14, color: "var(--muted)", marginTop: 6 }}>
              Ai raportat deja această locație în ultimele 30 de zile.
            </p>
            <button onClick={safeClose} disabled={loading} type="button"
              className="btn btn--ghost btn--wide" style={{ marginTop: 12 }}>
              Închide
            </button>
          </>
        )}

        {/* ── Succes ── */}
        {step === "done" && (
          <>
            <h2 style={{ fontSize: 16, fontWeight: 600, marginTop: 0, color: "var(--text)" }}>Mulțumim!</h2>
            <p style={{ fontSize: 14, color: "var(--muted)", marginTop: 6 }}>
              Sesizarea ta pentru <strong style={{ color: "var(--text)" }}>{name}</strong> a fost înregistrată.
            </p>
            <button onClick={safeClose} disabled={loading} type="button"
              className="btn btn--ghost btn--wide" style={{ marginTop: 12 }}>
              Închide
            </button>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
