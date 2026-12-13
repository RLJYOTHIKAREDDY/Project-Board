import Board from "../models/Board.js";

export const ROLE_LEVEL = { viewer: 1, member: 2, admin: 3, owner: 4 };

export const getBoardForUser = async (boardId, userId, minRole = "viewer") => {
  const board = await Board.findById(boardId);
  if (!board) return { error: { status: 404, message: "Board not found" } };

  const member = board.members.find(
    (m) => m.user.toString() === userId.toString()
  );
  if (!member) return { error: { status: 403, message: "Access denied" } };

  if (ROLE_LEVEL[member.role] < ROLE_LEVEL[minRole]) {
    return {
      error: { status: 403, message: `Requires ${minRole} role or higher` },
    };
  }

  return { board, role: member.role };
};