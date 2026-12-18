import List from "../models/List.js";
import Card from "../models/Card.js";
import Comment from "../models/Comment.js";
import { getBoardForUser } from "../middleware/boardAccess.js";
import { emitToBoard } from "../socket.js";
import { logActivity } from "../utils/activity.js";

// Get all lists and cards of a board, plus the user's role
export const getBoardContent = async (req, res) => {
  try {
    const { error, role } = await getBoardForUser(req.params.boardId, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });

    const lists = await List.find({ board: req.params.boardId }).sort("position");
    const cards = await Card.find({ board: req.params.boardId }).sort("position");

    res.json({ lists, cards, role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Create a list (admin or owner)
export const createList = async (req, res) => {
  try {
    const { title, boardId } = req.body;
    if (!title || !boardId) {
      return res.status(400).json({ message: "Title and boardId are required" });
    }

    const { error } = await getBoardForUser(boardId, req.user._id, "admin");
    if (error) return res.status(error.status).json({ message: error.message });

    const last = await List.findOne({ board: boardId }).sort("-position");
    const position = last ? last.position + 1000 : 1000;

    const list = await List.create({ title, board: boardId, position });

    emitToBoard(boardId, "list:created", list);
    await logActivity(boardId, req.user._id, `created list "${list.title}"`);
    res.status(201).json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Rename a list (admin or owner)
export const updateList = async (req, res) => {
  try {
    const list = await List.findById(req.params.id);
    if (!list) return res.status(404).json({ message: "List not found" });

    const { error } = await getBoardForUser(list.board, req.user._id, "admin");
    if (error) return res.status(error.status).json({ message: error.message });

    const oldTitle = list.title;
    list.title = req.body.title ?? list.title;
    await list.save();

    emitToBoard(list.board, "list:updated", list);
    if (list.title !== oldTitle) {
      await logActivity(
        list.board,
        req.user._id,
        `renamed list "${oldTitle}" to "${list.title}"`
      );
    }
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete a list, its cards and their comments (admin or owner)
export const deleteList = async (req, res) => {
  try {
    const list = await List.findById(req.params.id);
    if (!list) return res.status(404).json({ message: "List not found" });

    const { error } = await getBoardForUser(list.board, req.user._id, "admin");
    if (error) return res.status(error.status).json({ message: error.message });

    const doomed = await Card.find({ list: list._id }).select("_id");
    await Comment.deleteMany({ card: { $in: doomed.map((c) => c._id) } });
    await Card.deleteMany({ list: list._id });
    await list.deleteOne();

    emitToBoard(list.board, "list:deleted", { _id: list._id });
    await logActivity(list.board, req.user._id, `deleted list "${list.title}"`);
    res.json({ message: "List deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};