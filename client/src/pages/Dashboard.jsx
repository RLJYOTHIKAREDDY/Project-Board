import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { user, logout } = useAuth();

  return (
    <div style={{ padding: 24 }}>
      <h1>Welcome, {user.name}</h1>
      <p>Your boards will appear here in Phase 3.</p>
      <button onClick={logout}>Logout</button>
    </div>
  );
}