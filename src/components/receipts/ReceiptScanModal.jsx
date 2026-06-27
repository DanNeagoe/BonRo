import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import {
  addDoc,
  collection,
  serverTimestamp,
  doc,
  updateDoc,
  increment,
  setDoc,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import { db } from "../../services/firebase";
import { IconReceipt } from "../ui/Icons";
import "./Receipt.css";

// ─── Constante ────────────────────────────────────────────────────────────────

const VAT_RATE = 1.21;

const QR_FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.DATA_MATRIX,
  Html5QrcodeSupportedFormats.PDF_417,
  Html5QrcodeSupportedFormats.AZTEC,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
];

const FISCAL_SERIES_REGEX = /^[A-Z0-9]{7,10}$/;
const DATE_REGEX          = /^\d{6}$/;
const AMOUNT_REGEX        = /^\d+(,\d{2})$/;

// ─── ReceiptProcessor ─────────────────────────────────────────────────────────

class ReceiptProcessor {
  constructor(rawData) {
    this.rawData = rawData;
  }

  isValid() {
    const segments = this.rawData.split("/");
    if (segments.length < 5) return false;

    const [fiscalSeries, , dateStr, receiptNo, amountStr] = segments;

    const isStructureOk =
      FISCAL_SERIES_REGEX.test(fiscalSeries) &&
      DATE_REGEX.test(dateStr)               &&
      AMOUNT_REGEX.test(amountStr)           &&
      receiptNo.length > 0;

    const year = parseInt(dateStr.substring(0, 2), 10);
    const currentYY = new Date().getFullYear() % 100;
    const isDatePlausible = year >= 0 && year <= currentYY;

    return isStructureOk && isDatePlausible;
  }

  parse() {
    const segments    = this.rawData.split("/");
    this.terminalId   = segments[0];
    this.receiptNo    = segments[3];
    this.dateStr      = segments[2];
    this.totalAmount  = parseFloat(segments[4].replace(",", "."));
  }

  calculateVAT() {
    const net = this.totalAmount / VAT_RATE;
    return parseFloat((this.totalAmount - net).toFixed(2));
  }

  getSummary() {
    const vat = this.calculateVAT();
    return {
      terminalId: this.terminalId,
      receiptNo:  this.receiptNo,
      total:      this.totalAmount,
      vat,
      net:        parseFloat((this.totalAmount - vat).toFixed(2)),
      date:       `20${this.dateStr.slice(0, 2)}-${this.dateStr.slice(2, 4)}-${this.dateStr.slice(4, 6)}`,
    };
  }

  async checkDuplicate() {
    const { terminalId, receiptNo } = this;
    if (!terminalId || !receiptNo) throw new Error("Datele de identificare ale bonului lipsesc.");

    const q    = query(collection(db, "receipts"), where("terminalId", "==", terminalId), where("receiptNo", "==", receiptNo));
    const snap = await getDocs(q);

    if (!snap.empty) throw new Error("Acest bon a fost deja înregistrat în sistem.");
  }
}

// ─── Componenta ───────────────────────────────────────────────────────────────

export default function ReceiptScanModal({ open, onClose, uid, displayName }) {
  const [code, setCode]       = useState("");
  const [source, setSource]   = useState("qr");
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [camError, setCamError] = useState("");
  const [infoOk, setInfoOk]     = useState("");

  const qrRef        = useRef(null);
  const startingRef  = useRef(false);
  const stoppingRef  = useRef(false);
  const closeTimerRef = useRef(null);

  const REGION_ID = "qr-reader-region";

  // ── Camera ──────────────────────────────────────────────────────────────────

  const safeStop = async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    try {
      if (qrRef.current) {
        try { await qrRef.current.stop();  } catch { /* deja oprit */ }
        try { await qrRef.current.clear(); } catch { /* deja curățat */ }
      }
    } finally {
      setScanning(false);
      startingRef.current = false;
      stoppingRef.current = false;
    }
  };

  const handleClose = async () => {
    clearTimeout(closeTimerRef.current);
    await safeStop();
    onClose?.();
  };

  useEffect(() => {
    if (!open) {
      safeStop();
      setCode("");
      setSource("qr");
      setCamError("");
      setInfoOk("");
      setLoading(false);
      return;
    }
    setCamError("");
    setInfoOk("");
  }, [open]);

  useEffect(() => {
    return () => { clearTimeout(closeTimerRef.current); safeStop(); };
  }, []);

  const startScan = async () => {
    if (startingRef.current || scanning) return;
    startingRef.current = true;
    setCamError("");
    setInfoOk("");

    try {
      if (!qrRef.current) qrRef.current = new Html5Qrcode(REGION_ID);

      const cams = await Html5Qrcode.getCameras();
      if (!cams?.length) {
        setCamError("Nu am găsit camere disponibile.");
        startingRef.current = false;
        return;
      }

      const preferred = cams.find((c) => /back|rear|environment/i.test(c.label)) || cams[0];

      setScanning(true);

      await qrRef.current.start(
        preferred.id,
        {
          fps: 15,
          qrbox: (vw, vh) => {
            const size = Math.floor(Math.min(vw, vh) * 0.75);
            return { width: size, height: size };
          },
          formatsToSupport: QR_FORMATS,
          experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        },
        async (decodedText) => {
          setCode(decodedText);
          setSource("qr");
          setInfoOk("Cod detectat! Poți salva bonul.");
          await safeStop();
        },
        () => {} // scan failure — ignorat intenționat
      );
    } catch (e) {
      console.error(e);
      setScanning(false);
      startingRef.current = false;
      setCamError(`Nu pot porni camera (${e?.name || "eroare"}). Verifică permisiunile. Pe telefon ai nevoie de HTTPS.`);
    }
  };

  // ── Salvare bon ──────────────────────────────────────────────────────────────

  const save = async () => {
    const proc = new ReceiptProcessor(code);

    if (!proc.isValid()) {
      setCamError("Codul scanat nu respectă formatul oficial ANAF (Serie/Nr/Data/Suma).");
      return;
    }

    proc.parse();
    const summary = proc.getSummary();

    try {
      await proc.checkDuplicate();
    } catch (err) {
      setCamError(err.message);
      return;
    }

    if (!uid || !code.trim()) return;

    setLoading(true);
    setCamError("");
    setInfoOk("");

    try {
      await addDoc(collection(db, "receipts"), {
        uid,
        method:      source,
        rawInput:    code.trim(),
        terminalId:  summary.terminalId,
        receiptNo:   summary.receiptNo,
        totalAmount: summary.total,
        vatToState:  summary.vat,
        receiptDate: summary.date,
        createdAt:   serverTimestamp(),
        pointsAwarded: 1,
      });

      try {
        await updateDoc(doc(db, "users", uid), {
          receiptsCount:       increment(1),
          points:              increment(1),
          totalSpent:          increment(summary.total),
          totalVatContributed: increment(summary.vat),
          updatedAt:           serverTimestamp(),
        });
      } catch {
        await setDoc(
          doc(db, "users", uid),
          { receiptsCount: 1, points: 1, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
          { merge: true }
        );
      }

      const yearKey = String(new Date().getFullYear());
      await setDoc(
        doc(db, "leaderboards", yearKey, "users", uid),
        { uid, displayName: displayName || null, score: increment(1), updatedAt: serverTimestamp() },
        { merge: true }
      );

      setInfoOk("Bon salvat! +1 la scor.");
      closeTimerRef.current = setTimeout(handleClose, 650);
    } catch (e) {
      console.error(e);
      setCamError("Eroare la salvare. Încearcă din nou.");
      setLoading(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  if (!open) return null;

  return (
    <div className="stats-modal" onClick={handleClose}>
      <div className="stats-modal__inner stats-modal__inner--narrow" onClick={(e) => e.stopPropagation()}>
        <div className="stats-modal__head">
          <div className="stats-modal__title"><IconReceipt size={18} />Scanează bon</div>
          <button className="btn btn--ghost" onClick={handleClose} type="button">Închide</button>
        </div>

        <div className="rc-sub">
          Apasă „Pornește camera" și scanează codul QR de pe bon.
        </div>

        {/* Zona cameră */}
        <div className="rc-camera">
          <div id={REGION_ID} style={{ width: "100%", minHeight: "min(320px, 35vh)" }} />
          {!scanning && (
            <div className="rc-camera__hint">
              Camera este oprită. Apasă „Pornește camera" ca să scanezi.
            </div>
          )}
        </div>

        {infoOk   && <div className="rc-alert rc-alert--ok">{infoOk}</div>}
        {camError && <div className="rc-alert rc-alert--err">{camError}</div>}

        {/* Butoane cameră */}
        <div className="rc-row">
          {!scanning ? (
            <button className="btn btn--primary" onClick={startScan} type="button">Pornește camera</button>
          ) : (
            <button className="btn btn--ghost" onClick={safeStop} type="button">Oprește camera</button>
          )}
          <button className="btn btn--ghost" type="button" onClick={() => { setCode(""); setInfoOk(""); }}>
            Șterge cod
          </button>
        </div>

        {/* Buton acțiune */}
        <div className="rc-row rc-row--end">
          <button className="btn btn--primary" onClick={save} disabled={loading || !code.trim()} type="button">
            {loading ? "Se salvează…" : "Salvează bon"}
          </button>
        </div>

        <div className="rc-note">
          Tip: pe telefon, camera merge doar pe <b>HTTPS</b>. Pe desktop poate cere permisiune în browser.
        </div>
      </div>
    </div>
  );
}