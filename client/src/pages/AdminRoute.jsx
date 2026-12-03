import { Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

export default function AdminRoute({ children }) {
  const user = JSON.parse(localStorage.getItem("user") || "null");
   const { t } = useTranslation();

  if (!user) return <Navigate to="/login" replace />;   // not logged in
  if (user.role !== "admin") return <Navigate to="/" replace />; // not the owner

  return children;
}