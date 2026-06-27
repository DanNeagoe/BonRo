import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../../services/firebase";
import { ADMIN_EMAILS } from "../../constants/adminEmails";

export default function RequireGuest({ children }) {
  const [status, setStatus] = useState("loading");
  const [redirectTo, setRedirectTo] = useState("/");

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      if (!u) {
        setStatus("guest");
        return;
      }
      setRedirectTo(ADMIN_EMAILS.includes(u.email) ? "/admin" : "/");
      setStatus("authenticated");
    });
  }, []);

  if (status === "loading") {
    return (
      <div style={{ display: "grid", placeItems: "center", height: "100vh", fontWeight: 800 }}>
        Se verifică sesiunea…
      </div>
    );
  }

  if (status === "authenticated") return <Navigate to={redirectTo} replace />;

  return children;
}
