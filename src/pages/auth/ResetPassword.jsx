import { useState } from "react";
import { getAuth, sendPasswordResetEmail } from "firebase/auth";
import { Link } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import { IconReceipt } from "../../components/ui/Icons";
import "./ResetPassword.scss";

const auth = getAuth();

export const ResetPassword = () => {
  const [email, setEmail] = useState("");
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setInfo("");
    setError("");

    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err) {
      // Nu dezvăluim dacă adresa există (anti-enumerare): erorile legate de existența
      // contului sau de formatul adresei produc același mesaj neutru ca la succes.
      if (err?.code !== "auth/user-not-found" && err?.code !== "auth/invalid-email") {
        setError("Nu am putut trimite emailul. Încearcă din nou în câteva momente.");
        return;
      }
    }
    setInfo("Dacă există un cont cu acest email, vei primi un link de resetare.");
  };

  return (
    <AuthLayout>
      <form className="authCard" onSubmit={handleResetPassword}>
        <div className="authCard__header">
          <div className="authBrand">
            <span className="authBrand__icon"><IconReceipt size={20} /></span>
            <span className="authBrand__name">BonRo</span>
          </div>
          <h1 className="authCard__title">Resetare parolă</h1>
          <p className="authCard__subtitle">
            Introdu emailul și îți trimitem un link de resetare.
          </p>
        </div>

        <div className="authField">
          <label>Email</label>
          <input
            type="email"
            data-testid="reset-email"
            placeholder="ex: nume@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>

        {info && <div className="authInfo">{info}</div>}
        {error && <div className="authError">{error}</div>}

        <button className="authPrimaryBtn" type="submit">
          Trimite link resetare
        </button>

        <div className="authLinks authLinks--single">
          <Link to="/login">Înapoi la login</Link>
        </div>
      </form>
    </AuthLayout>
  );
};
