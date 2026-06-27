import React, { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection, getDocs, doc, deleteDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "../../services/firebase";
import { purgeLocationHistory, resetLocationReports } from "../../services/locationCleanupService";
import { IconShield, IconArrowLeft } from "../../components/ui/Icons";
import "../../styles/App.css";
import "./AdminPage.css";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatNum(n) {
  return Number(n || 0).toLocaleString("ro-RO");
}

function formatCurrency(n) {
  return new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON", minimumFractionDigits: 2 }).format(n || 0);
}

// ─── Sub-componente UI ────────────────────────────────────────────────────────

function KpiCard({ label, value, sub }) {
  return (
    <div className="adm-kpi">
      <div className="adm-kpi__value">{value}</div>
      <div className="adm-kpi__label">{label}</div>
      {sub && <div className="adm-kpi__sub">{sub}</div>}
    </div>
  );
}

function Badge({ children, variant }) {
  return <span className={`adm-badge${variant ? ` adm-badge--${variant}` : ""}`}>{children}</span>;
}

function Confirm({ message, onConfirm, onCancel }) {
  return (
    <div className="confirm-overlay" onClick={onCancel}>
      <div className="confirm-card" onClick={(e) => e.stopPropagation()}>
        <div className="confirm-card__title">Confirmare</div>
        <div className="confirm-card__text">{message}</div>
        <div className="confirm-card__actions">
          <button onClick={onCancel} className="btn btn--ghost">Anulează</button>
          <button onClick={onConfirm} className="btn btn--danger">Confirmă</button>
        </div>
      </div>
    </div>
  );
}

function EditLocationModal({ loc, onSave, onClose }) {
  const [name, setName]       = useState(loc.name    || "");
  const [address, setAddress] = useState(loc.address || "");
  const [county, setCounty]   = useState(loc.county  || "");
  const [no, setNo]           = useState(loc.no      ?? 0);
  const [saving, setSaving]   = useState(false);

  const handleSave = async () => {
    // Evităm scrierea unui `no` invalid (NaN); revenim la valoarea anterioară dacă e cazul.
    const parsedNo = Number.isFinite(Number(no)) ? Number(no) : (loc.no ?? 0);
    setSaving(true);
    await onSave(loc.id, { name, address, county, no: parsedNo });
    setSaving(false);
  };

  return (
    <div className="stats-modal" onClick={onClose}>
      <div className="stats-modal__inner stats-modal__inner--narrow" onClick={(e) => e.stopPropagation()}>
        <div className="stats-modal__head">
          <div className="stats-modal__title">Editează locație</div>
          <button className="btn btn--ghost" onClick={onClose}>Închide</button>
        </div>

        <div className="profile-form">
          <label className="profile-label">Nume</label>
          <input className="profile-input" value={name} onChange={(e) => setName(e.target.value)} />

          <label className="profile-label">Adresă</label>
          <input className="profile-input" value={address} onChange={(e) => setAddress(e.target.value)} />

          <label className="profile-label">Județ</label>
          <input className="profile-input" value={county} onChange={(e) => setCounty(e.target.value)} />

          <label className="profile-label">Raportări „lipsă bon"</label>
          <input className="profile-input" type="number" value={no} onChange={(e) => setNo(e.target.value)} min={0} />

          <button className="btn btn--primary btn--wide" onClick={handleSave} disabled={saving}>
            {saving ? "Se salvează…" : "Salvează"}
          </button>
        </div>
      </div>
    </div>
  );
}

const TABS = ["Overview", "Locații", "Utilizatori"];

// ─── AdminPage ────────────────────────────────────────────────────────────────

export default function AdminPage() {
  const navigate = useNavigate();

  const [user, setUser]           = useState(() => auth.currentUser);
  const [activeTab, setActiveTab] = useState(0);

  // Date
  const [locations, setLocations]   = useState([]);
  const [users, setUsers]           = useState([]);
  const [receipts, setReceipts]     = useState([]);
  const [loading, setLoading]       = useState(true);

  // UI state
  const [search, setSearch]           = useState("");
  const [editLoc, setEditLoc]         = useState(null);
  const [confirm, setConfirm]         = useState(null); // { message, action }
  const [toast, setToast]             = useState("");
  const toastTimerRef = useRef(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => setUser(u));
  }, []);

  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  // ── Fetch date ──
  useEffect(() => {
    if (!user) return;
    const fetchAll = async () => {
      setLoading(true);
      try {
        const [locSnap, userSnap, recSnap] = await Promise.all([
          getDocs(collection(db, "locations")),
          getDocs(collection(db, "users")),
          getDocs(collection(db, "receipts")),
        ]);
        setLocations(locSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setUsers(userSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setReceipts(recSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [user]);

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(""), 3000);
  };

  const askConfirm = (message, action) => setConfirm({ message, action });

  // ── Totaluri ──
  const stats = useMemo(() => ({
    totalLocations:  locations.length,
    totalReports:    locations.reduce((s, l) => s + (l.no || 0), 0),
    totalUsers:      users.length,
    totalReceipts:   receipts.length,
    totalSpent:      receipts.reduce((s, r) => s + (r.totalAmount || 0), 0),
    totalVat:        receipts.reduce((s, r) => s + (r.vatToState || 0), 0),
  }), [locations, users, receipts]);

  // ── Acțiuni locații ──
  const handleDeleteLocation = (loc) => {
    askConfirm(
      `Ștergi locația "${loc.name}"? Se vor șterge și toate raportările asociate.`,
      async () => {
        await purgeLocationHistory(loc.id);
        setLocations((prev) => prev.filter((l) => l.id !== loc.id));
        showToast("Locație ștearsă.");
        setConfirm(null);
      }
    );
  };

  const handleResetVotes = (loc) => {
    askConfirm(
      `Resetezi voturile pentru "${loc.name}"? Contorul va deveni 0.`,
      async () => {
        await resetLocationReports(loc.id);
        setLocations((prev) => prev.map((l) => l.id === loc.id ? { ...l, no: 0 } : l));
        showToast("Voturi resetate.");
        setConfirm(null);
      }
    );
  };

  const handleSaveLocation = async (id, data) => {
    await updateDoc(doc(db, "locations", id), data);
    setLocations((prev) => prev.map((l) => l.id === id ? { ...l, ...data } : l));
    setEditLoc(null);
    showToast("Locație actualizată.");
  };

  // ── Acțiuni utilizatori ──
  const handleDeleteUser = (u) => {
    askConfirm(
      `Ștergi datele utilizatorului "${u.username || u.email || u.id}" din Firestore? Contul Firebase Auth rămâne activ.`,
      async () => {
        await deleteDoc(doc(db, "users", u.id));
        setUsers((prev) => prev.filter((x) => x.id !== u.id));
        showToast("Utilizator șters din Firestore.");
        setConfirm(null);
      }
    );
  };

  // ── Filtrare ──
  const filteredLocations = useMemo(() => {
    const q = search.toLowerCase();
    return locations.filter((l) =>
      (l.name    || "").toLowerCase().includes(q) ||
      (l.address || "").toLowerCase().includes(q) ||
      (l.county  || "").toLowerCase().includes(q)
    );
  }, [locations, search]);

  const filteredUsers = useMemo(() => {
    const q = search.toLowerCase();
    return users.filter((u) =>
      (u.username || "").toLowerCase().includes(q) ||
      (u.email    || "").toLowerCase().includes(q)
    );
  }, [users, search]);

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <div className="adm">

      {/* Toast */}
      {toast && <div className="adm-toast">{toast}</div>}

      {/* Confirm dialog */}
      {confirm && (
        <Confirm
          message={confirm.message}
          onConfirm={confirm.action}
          onCancel={() => setConfirm(null)}
        />
      )}

      {/* Edit modal */}
      {editLoc && (
        <EditLocationModal
          loc={editLoc}
          onSave={handleSaveLocation}
          onClose={() => setEditLoc(null)}
        />
      )}

      {/* Header */}
      <div className="adm-header">
        <div className="adm-header__brand">
          <span className="adm-header__icon"><IconShield size={18} /></span>
          <span className="adm-header__title">Admin Panel</span>
        </div>
        <span className="adm-header__email">{user?.email}</span>
        <div className="adm-header__actions">
          <button onClick={() => navigate("/")} className="btn btn--ghost"><IconArrowLeft size={15} />Înapoi la aplicație</button>
          <button
            onClick={() => askConfirm(
              "Sigur vrei să te deconectezi din panoul de administrare?",
              async () => { setConfirm(null); await signOut(auth); }
            )}
            className="btn btn--danger"
          >
            Logout
          </button>
        </div>
      </div>

      <div className="adm-main">

        {/* Tabs */}
        <div className="adm-tabs">
          {TABS.map((tab, i) => (
            <button
              key={i}
              onClick={() => { setActiveTab(i); setSearch(""); }}
              className={`adm-tab${activeTab === i ? " adm-tab--active" : ""}`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* ── TAB 0: Overview ── */}
        {activeTab === 0 && (
          <div>
            <div className="adm-kpis">
              <KpiCard label="Locații raportate" value={formatNum(stats.totalLocations)} />
              <KpiCard label="Total raportări"    value={formatNum(stats.totalReports)} />
              <KpiCard label="Utilizatori"        value={formatNum(stats.totalUsers)} />
              <KpiCard label="Bonuri scanate"     value={formatNum(stats.totalReceipts)} />
              <KpiCard label="Total scanat"       value={formatCurrency(stats.totalSpent)} sub="sumă agregată" />
              <KpiCard label="TVA colectat"       value={formatCurrency(stats.totalVat)} sub="21% din total" />
            </div>

            {/* Top 5 locații cu cele mai multe raportări */}
            <div className="adm-panel">
              <div className="adm-panel__title">Top 5 locații cu cele mai multe raportări</div>
              {[...locations].sort((a, b) => (b.no || 0) - (a.no || 0)).slice(0, 5).map((loc) => (
                <div key={loc.id} className="adm-top-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="adm-row__name">{loc.name}</div>
                    <div className="adm-row__sub">{loc.address}</div>
                  </div>
                  <Badge variant="danger">{loc.no || 0} raportări</Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB 1: Locații ── */}
        {activeTab === 1 && (
          <div>
            <div className="adm-toolbar">
              <input className="adm-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Caută după nume, adresă, județ…" />
              <div className="adm-count">{filteredLocations.length} locații</div>
            </div>

            {loading ? (
              <div className="adm-empty">Se încarcă…</div>
            ) : (
              <div className="adm-list">
                {filteredLocations.map((loc) => (
                  <div key={loc.id} className="adm-row">
                    <div style={{ minWidth: 0 }}>
                      <div className="adm-row__name">{loc.name}</div>
                      <div className="adm-row__sub">{loc.address} {loc.county ? `• ${loc.county}` : ""}</div>
                      <div className="adm-row__badges">
                        <Badge variant="danger">{loc.no || 0} lipsă bon</Badge>
                        {loc.yes > 0 && <Badge variant="success">{loc.yes} cu bon</Badge>}
                      </div>
                    </div>
                    <div className="adm-row__actions">
                      <button onClick={() => setEditLoc(loc)} className="btn btn--ghost">Editează</button>
                      <button onClick={() => handleResetVotes(loc)} className="btn btn--ghost">Reset voturi</button>
                      <button onClick={() => handleDeleteLocation(loc)} className="btn btn--danger">Șterge</button>
                    </div>
                  </div>
                ))}
                {filteredLocations.length === 0 && (
                  <div className="adm-empty">Nicio locație găsită.</div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: Utilizatori ── */}
        {activeTab === 2 && (
          <div>
            <div className="adm-toolbar">
              <input className="adm-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Caută după username sau email…" />
              <div className="adm-count">{filteredUsers.length} utilizatori</div>
            </div>

            {loading ? (
              <div className="adm-empty">Se încarcă…</div>
            ) : (
              <div className="adm-list">
                {filteredUsers.map((u) => (
                  <div key={u.id} className="adm-row">
                    <div style={{ minWidth: 0 }}>
                      <div className="adm-row__name">{u.username || u.name || "—"}</div>
                      <div className="adm-row__sub">{u.email || u.id}</div>
                      <div className="adm-row__badges">
                        <Badge>{u.receiptsCount || 0} bonuri</Badge>
                        <Badge>{u.points || 0} puncte</Badge>
                        {u.totalSpent > 0 && <Badge>{formatCurrency(u.totalSpent)} scanat</Badge>}
                      </div>
                    </div>
                    <button onClick={() => handleDeleteUser(u)} className="btn btn--danger">Șterge</button>
                  </div>
                ))}
                {filteredUsers.length === 0 && (
                  <div className="adm-empty">Niciun utilizator găsit.</div>
                )}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
