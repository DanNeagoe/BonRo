import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../../services/firebase";
import { ADMIN_EMAILS } from "../../constants/adminEmails";

export default function RequireAdmin({ children }) {
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      if (u && ADMIN_EMAILS.includes(u.email)) {
        setStatus("allowed");
      } else {
        setStatus("denied");
      }
    });
  }, []);

  if (status === "loading") {
    return (
      <div style={{ display: "grid", placeItems: "center", height: "100vh", fontWeight: 800 }}>
        Se verifică accesul…
      </div>
    );
  }

  if (status === "denied") return <Navigate to="/" replace />;

  return children;
}
