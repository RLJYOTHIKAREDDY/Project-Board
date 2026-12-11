import Board from "../models/Board.js";

export const getBoardForUser = async (boardId, userId) => {
  const board = await Board.findById(boardId);
  if (!board) return { error: { status: 404, message: "Board not found" } };

  const isMember = board.members.some(
    (m) => m.user.toString() === userId.toString()
  );
  if (!isMember) return { error: { status: 403, message: "Access denied" } };

  return { board };
};