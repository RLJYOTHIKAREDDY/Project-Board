import { io } from "socket.io-client";

let socket = null;

export const getSocket = () => {
  const saved = JSON.parse(localStorage.getItem("user"));
  if (!saved?.token) return null;

  if (!socket) {
    // API URL is .../api, the socket server is at the root
    const url = import.meta.env.VITE_API_URL.replace(/\/api\/?$/, "");
    socket = io(url, { auth: { token: saved.token } });
  }
  return socket;
};

export const closeSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};