import { createContext, useContext, useEffect, useState } from "react";
import API from "../api/axios";
import { closeSocket } from "../socket";

const AuthContext = createContext();

// Only accept saved data that looks like a real login
const readSaved = () => {
  try {
    const saved = JSON.parse(localStorage.getItem("user"));
    return saved && saved.token && saved._id && typeof saved.name === "string"
      ? saved
      : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readSaved);
  const [checking, setChecking] = useState(() => readSaved() !== null);

  // If saved data is junk, remove it
  useEffect(() => {
    if (!readSaved()) localStorage.removeItem("user");
  }, []);

  // Verify the saved token once on load.
  // A rejected token is handled by the axios interceptor (auto logout).
  useEffect(() => {
    if (!user) return;
    API.get("/auth/me")
      .catch(() => {})
      .finally(() => setChecking(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveUser = (data) => {
    localStorage.setItem("user", JSON.stringify(data));
    setUser(data);
  };

  const register = async (name, email, password) => {
    const { data } = await API.post("/auth/register", { name, email, password });
    saveUser(data);
  };

  const login = async (email, password) => {
    const { data } = await API.post("/auth/login", { email, password });
    saveUser(data);
  };

  const logout = () => {
    closeSocket();
    localStorage.removeItem("user");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, checking, register, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);