import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "./models/User.js";
import Board from "./models/Board.js";

let io;

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_URL, credentials: true },
  });

  // Authenticate every socket with the JWT
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("No token"));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (!user) return next(new Error("User not found"));
      socket.user = user;
      next();
    } catch (err) {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    // personal room, used to tell a user they were added or removed
    socket.join(`user:${socket.user._id}`);

    socket.on("joinBoard", async (boardId, ack) => {
      try {
        const board = await Board.findById(boardId);
        const isMember = board?.members.some(
          (m) => m.user.toString() === socket.user._id.toString()
        );
        if (!isMember) return ack?.({ ok: false });
        socket.join(`board:${boardId}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false });
      }
    });

    socket.on("leaveBoard", (boardId) => {
      socket.leave(`board:${boardId}`);
    });
  });

  return io;
};

// Send an event to everyone viewing a board
export const emitToBoard = (boardId, event, payload) => {
  if (io) io.to(`board:${boardId}`).emit(event, payload);
};

// Send an event to one user (all their tabs)
export const emitToUser = (userId, event, payload) => {
  if (io) io.to(`user:${userId}`).emit(event, payload);
};

// Make a removed user's open tabs leave the board room
export const kickFromBoard = (userId, boardId) => {
  if (io) io.in(`user:${userId}`).socketsLeave(`board:${boardId}`);
};