import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, checking } = useAuth();

  if (checking) return <p className="center-msg">Checking your session...</p>;
  return user ? children : <Navigate to="/login" replace />;
}