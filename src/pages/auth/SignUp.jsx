import "./SignUp.scss";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { useState } from "react";
import { auth, db } from "../../services/firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { useNavigate, Link } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import { IconReceipt, IconCheck } from "../../components/ui/Icons";
import { PASSWORD_RULES, isPasswordValid, sanitizeUsername } from "../../utils/validation";

export const SignUp = () => {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [verifyPassword, setVerifyPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleSignUp = async (e) => {
    e.preventDefault();
    setError("");

    if (username.trim().length < 3) {
      return setError("Numele trebuie să aibă minim 3 litere.");
    }
    if (!isPasswordValid(password)) {
      return setError("Parola nu respectă toate cerințele de mai jos.");
    }
    if (password !== verifyPassword) {
      return setError("Parolele nu corespund.");
    }

    setLoading(true);
    let createdUser = null;
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      createdUser = userCredential.user;

      // Setăm displayName în Firebase Auth
      await updateProfile(createdUser, { displayName: username });

      // Creăm documentul minimal de utilizator în Firestore
      await setDoc(doc(db, "users", createdUser.uid), {
        email: createdUser.email,
        username,
        createdAt: serverTimestamp(),
        points: 0,
        badges: [],
      });

      navigate("/login");
    } catch (err) {
      // Dacă scrierea profilului eșuează după ce contul Auth a fost deja creat,
      // ștergem contul ca să nu rămână orfan (fără document Firestore) — astfel
      // utilizatorul poate relua înregistrarea cu același email.
      if (createdUser) {
        try { await createdUser.delete(); } catch { /* ștergere best-effort */ }
      }
      if (err.code === "auth/email-already-in-use") {
        setError("Adresa de email este deja utilizată.");
      } else if (err.code === "auth/weak-password") {
        setError("Parola este prea slabă (minim 6 caractere).");
      } else if (err.code === "auth/invalid-email") {
        setError("Adresa de email nu este validă.");
      } else {
        setError("A apărut o eroare la înregistrare. Încearcă din nou.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <form className="authCard" onSubmit={handleSignUp}>
        <div className="authCard__header">
          <div className="authBrand">
            <span className="authBrand__icon"><IconReceipt size={20} /></span>
            <span className="authBrand__name">BonRo</span>
          </div>
          <h1 className="authCard__title">Creează cont</h1>
          <p className="authCard__subtitle">Email + username + parolă. Atât.</p>
        </div>

        <div className="authField">
          <label>Email</label>
          <input
            type="email"
            data-testid="signup-email"
            placeholder="ex: nume@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div className="authField">
          <label>Username</label>
          <input
            type="text"
            data-testid="signup-username"
            placeholder="ex: danpopescu"
            value={username}
            onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
            autoComplete="nickname"
            maxLength={20}
            required
          />
        </div>
        <div className="authHint">Doar litere, maxim 20 de caractere.</div>

        <div className="authField">
          <label>Parolă</label>
          <input
            type="password"
            data-testid="signup-password"
            placeholder="Parola"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </div>

        {password.length > 0 && (
          <div className="authReqs">
            {PASSWORD_RULES.map((rule) => {
              const met = rule.test(password);
              return (
                <div key={rule.id} className={`authReq${met ? " authReq--met" : ""}`}>
                  <span className="authReq__icon">{met && <IconCheck size={11} />}</span>
                  {rule.label}
                </div>
              );
            })}
          </div>
        )}

        <div className="authField">
          <label>Confirmă parola</label>
          <input
            type="password"
            data-testid="signup-verify-password"
            placeholder="Repetă parola"
            value={verifyPassword}
            onChange={(e) => setVerifyPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </div>

        {error && <div className="authError" data-testid="signup-error">{error}</div>}

        <button className="authPrimaryBtn" data-testid="signup-submit" type="submit" disabled={loading}>
          {loading ? "Se creează…" : "Înscrie-te"}
        </button>

        <div className="authLinks authLinks--single">
          <Link to="/login">Ai deja cont? Login</Link>
        </div>
      </form>
    </AuthLayout>
  );
};
