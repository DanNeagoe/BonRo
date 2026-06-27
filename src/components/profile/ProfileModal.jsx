import React, { useState } from "react";
import {
  updateEmail,
  deleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from "firebase/auth";
import { doc, updateDoc, deleteDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { IconGear } from "../ui/Icons";
import { sanitizeUsername } from "../../utils/validation";

export default function ProfileModal({ user, userData, onClose, onLogout }) {
  const [tab, setTab] = useState("name");

  const [username, setUsername] = useState(userData?.username || "");
  const [newEmail, setNewEmail] = useState(user?.email || "");
  const [password, setPassword] = useState("");
  const [confirmDelete, setConfirmDelete] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const showMsg = (type, text) => setMessage({ type, text });

  const switchTab = (key) => {
    setTab(key);
    setPassword("");
    setConfirmDelete("");
    setMessage({ type: "", text: "" });
  };

  const handleUpdateName = async () => {
    if (username.trim().length < 3) return showMsg("error", "Numele trebuie să aibă minim 3 litere.");
    setLoading(true);
    try {
      await updateDoc(doc(db, "users", user.uid), { username: username.trim() });
      showMsg("success", "Numele a fost actualizat cu succes!");
    } catch {
      showMsg("error", "Eroare la actualizarea numelui. Încearcă din nou.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateEmail = async () => {
    if (!newEmail.trim() || !password) {
      return showMsg("error", "Completează toate câmpurile.");
    }
    setLoading(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, password);
      await reauthenticateWithCredential(user, credential);
      await updateEmail(user, newEmail.trim());
      await updateDoc(doc(db, "users", user.uid), { email: newEmail.trim() });
      showMsg("success", "Emailul a fost actualizat cu succes!");
      setPassword("");
    } catch (err) {
      if (err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") {
        showMsg("error", "Parola introdusă este incorectă.");
      } else if (err.code === "auth/email-already-in-use") {
        showMsg("error", "Emailul este deja folosit de alt cont.");
      } else if (err.code === "auth/invalid-email") {
        showMsg("error", "Adresa de email nu este validă.");
      } else {
        showMsg("error", "Eroare la actualizarea emailului. Încearcă din nou.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (confirmDelete !== "STERGE") {
      return showMsg("error", 'Scrie exact "STERGE" pentru confirmare.');
    }
    if (!password) {
      return showMsg("error", "Introdu parola pentru a confirma ștergerea.");
    }
    setLoading(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, password);
      await reauthenticateWithCredential(user, credential);
      await deleteDoc(doc(db, "users", user.uid));
      await deleteUser(user);
      onLogout();
      onClose();
    } catch (err) {
      if (err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") {
        showMsg("error", "Parola introdusă este incorectă.");
      } else {
        showMsg("error", "Eroare la ștergerea contului. Încearcă din nou.");
      }
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { key: "name", label: "Nume" },
    { key: "email", label: "Email" },
    { key: "delete", label: "Șterge cont" },
  ];

  return (
    <div className="stats-modal" onClick={onClose}>
      <div
        className="stats-modal__inner profile-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="stats-modal__head">
          <div className="stats-modal__title"><IconGear size={18} />Setări cont</div>
          <button className="btn btn--ghost" onClick={onClose}>
            Închide
          </button>
        </div>

        <div className="profile-modal__tabs">
          {tabs.map((t) => (
            <button
              key={t.key}
              className={`profile-tab ${tab === t.key ? "profile-tab--active" : ""}`}
              onClick={() => switchTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {message.text && (
          <div
            className={`profile-message profile-message--${message.type}`}
          >
            {message.text}
          </div>
        )}

        {tab === "name" && (
          <div className="profile-form">
            <label className="profile-label">Nume utilizator</label>
            <input
              className="profile-input"
              value={username}
              onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
              placeholder="Noul tău nume de utilizator"
              maxLength={20}
              onKeyDown={(e) => e.key === "Enter" && handleUpdateName()}
            />
            <div className="profile-hint">Doar litere, maxim 20 de caractere.</div>
            <button
              className="btn btn--primary btn--wide"
              onClick={handleUpdateName}
              disabled={loading}
            >
              {loading ? "Se salvează…" : "Salvează numele"}
            </button>
          </div>
        )}

        {tab === "email" && (
          <div className="profile-form">
            <label className="profile-label">Email nou</label>
            <input
              className="profile-input"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="email@exemplu.ro"
            />
            <label className="profile-label">Parolă curentă (pentru confirmare)</label>
            <input
              className="profile-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              onKeyDown={(e) => e.key === "Enter" && handleUpdateEmail()}
            />
            <button
              className="btn btn--primary btn--wide"
              onClick={handleUpdateEmail}
              disabled={loading}
            >
              {loading ? "Se actualizează…" : "Actualizează emailul"}
            </button>
          </div>
        )}

        {tab === "delete" && (
          <div className="profile-form">
            <div className="profile-danger-box">
              Atenție! Această acțiune este <strong>ireversibilă</strong>.
              Contul și toate datele asociate vor fi șterse permanent.
            </div>
            <label className="profile-label">
              Scrie <code>STERGE</code> pentru confirmare
            </label>
            <input
              className="profile-input"
              value={confirmDelete}
              onChange={(e) => setConfirmDelete(e.target.value)}
              placeholder="STERGE"
            />
            <label className="profile-label">Parola curentă</label>
            <input
              className="profile-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
            <button
              className="btn btn--wide btn--danger"
              onClick={handleDeleteAccount}
              disabled={loading}
            >
              {loading ? "Se procesează…" : "Șterge contul definitiv"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
