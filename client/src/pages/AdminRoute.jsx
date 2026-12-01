import { Navigate } from "react-router-dom";

export default function AdminRoute({ children }) {
  const user = JSON.parse(localStorage.getItem("user") || "null");

  if (!user) return <Navigate to="/login" replace />;   // not logged in
  if (user.role !== "admin") return <Navigate to="/" replace />; // not the owner

  return children;
}