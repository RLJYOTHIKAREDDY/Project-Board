import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 15000, // never wait forever
});

// Attach the token to every request
API.interceptors.request.use((config) => {
  try {
    const user = JSON.parse(localStorage.getItem("user"));
    if (user?.token) {
      config.headers.Authorization = `Bearer ${user.token}`;
    }
  } catch {
    localStorage.removeItem("user"); // broken saved data
  }
  return config;
});

API.interceptors.response.use(
  (res) => res,
  (err) => {
    // No response at all: server down, timeout, or no internet.
    // We fill in a message so every page shows something useful.
    if (!err.response) {
      err.response = {
        data: { message: "Cannot reach the server. Check your connection." },
      };
    } else if (err.response.status === 401) {
      const url = err.config?.url || "";
      const isAuthForm = url.startsWith("/auth/login") || url.startsWith("/auth/register");
      // A rejected token means the login is stale: log out
      if (!isAuthForm) {
        localStorage.removeItem("user");
        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(err);
  }
);

export default API;