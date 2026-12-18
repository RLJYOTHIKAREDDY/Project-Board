import Activity from "../models/Activity.js";
import { emitToBoard } from "../socket.js";

// Never throws: a logging problem must not break the real action
export const logActivity = async (boardId, userId, text) => {
  try {
    const activity = await Activity.create({
      board: boardId,
      user: userId,
      text: text.slice(0, 300),
    });
    await activity.populate("user", "name");
    emitToBoard(boardId, "activity:created", activity);
  } catch (err) {
    console.error("Activity log failed:", err.message);
  }
};