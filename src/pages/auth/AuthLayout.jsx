import React from "react";
import { Link } from "react-router-dom";
import { IconArrowLeft } from "../../components/ui/Icons";
import "./AuthLayout.scss";

export default function AuthLayout({ children }) {
  return (
    <div className="authShell">
      <Link className="authHomeBtn" to="/" aria-label="Acasă">
        <IconArrowLeft size={16} />Acasă
      </Link>
      <main className="authMain">{children}</main>
    </div>
  );
}