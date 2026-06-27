import "./Login.scss";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useState } from "react";
import { auth, db } from "../../services/firebase";
import { ADMIN_EMAILS } from "../../constants/adminEmails";
import { getDoc, doc, setDoc, serverTimestamp } from "firebase/firestore";
import { useNavigate, Link } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import { IconReceipt } from "../../components/ui/Icons";

export const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const uid = userCredential.user.uid;

      // Păstrăm datele utilizatorului pentru UI
      localStorage.setItem("user", JSON.stringify(userCredential.user));

      // Determinăm rolul: documentele de cont sunt în /users sau /admins
      const userDocRef = doc(db, "users", uid);
      const adminDocRef = doc(db, "admins", uid);

      const userSnap = await getDoc(userDocRef);
      const adminSnap = await getDoc(adminDocRef);

      if (adminSnap.exists() || ADMIN_EMAILS.includes(userCredential.user.email)) {
        localStorage.setItem("type", "admin");
        localStorage.setItem("userData", JSON.stringify(adminSnap.exists() ? adminSnap.data() : {}));
        navigate("/admin");
      } else {
        localStorage.setItem("type", "user");

        // Dacă documentul de utilizator lipsește (cont creat doar în Auth), îl creăm minimal
        if (!userSnap.exists()) {
          await setDoc(userDocRef, {
            email: userCredential.user.email,
            username: userCredential.user.displayName || "",
            createdAt: serverTimestamp(),
            points: 0,
            badges: [],
          });
          const fresh = await getDoc(userDocRef);
          localStorage.setItem("userData", JSON.stringify(fresh.data() || {}));
        } else {
          localStorage.setItem("userData", JSON.stringify(userSnap.data()));
        }

        navigate("/"); // harta
      }
    } catch {
      setError("Adresa de email sau parola sunt greșite.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <form className="authCard" onSubmit={handleLogin}>
        <div className="authCard__header">
          <div className="authBrand">
            <span className="authBrand__icon"><IconReceipt size={20} /></span>
            <span className="authBrand__name">BonRo</span>
          </div>
          <h1 className="authCard__title">Autentificare</h1>
          <p className="authCard__subtitle">
            Intră în cont pentru a raporta și a-ți urmări punctele/badge-urile.
          </p>
        </div>

        <div className="authField">
          <label>Email</label>
          <input
            type="email"
            data-testid="login-email"
            placeholder="ex: nume@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div className="authField">
          <label>Parolă</label>
          <input
            type="password"
            data-testid="login-password"
            placeholder="Parola"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>

        {error && <div className="authError" data-testid="login-error">{error}</div>}

        <button className="authPrimaryBtn" data-testid="login-submit" type="submit" disabled={loading}>
          {loading ? "Se autentifică…" : "Conectează-te"}
        </button>

        <div className="authLinks">
          <Link to="/resetareParola" data-testid="login-link-reset">Ai uitat parola?</Link>
          <Link to="/inregistrare" data-testid="login-link-signup">Creează cont</Link>
        </div>
      </form>
    </AuthLayout>
  );
};
