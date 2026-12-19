import Board from "../models/Board.js";
import List from "../models/List.js";
import Card from "../models/Card.js";
import Comment from "../models/Comment.js";
import Activity from "../models/Activity.js";
import { emitToBoard } from "../socket.js";

// Create a board
export const createBoard = async (req, res) => {
  try {
    const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
    if (!title) {
      return res.status(400).json({ message: "Title is required" });
    }
    if (title.length > 60) {
      return res.status(400).json({ message: "Title is too long (max 60)" });
    }

    const board = await Board.create({
      title,
      description: req.body.description,
      owner: req.user._id,
      members: [{ user: req.user._id, role: "owner" }],
    });

    res.status(201).json(board);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// Get all boards the user belongs to
export const getBoards = async (req, res) => {
  try {
    const boards = await Board.find({ "members.user": req.user._id }).sort({
      updatedAt: -1,
    });
    res.json(boards);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// Get one board (must be a member)
export const getBoardById = async (req, res) => {
  try {
    const board = await Board.findById(req.params.id).populate(
      "members.user",
      "name email"
    );
    if (!board) {
      return res.status(404).json({ message: "Board not found" });
    }

    const isMember = board.members.some(
      (m) => m.user._id.toString() === req.user._id.toString()
    );
    if (!isMember) {
      return res.status(403).json({ message: "Access denied" });
    }

    res.json(board);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// Update a board (owner only)
export const updateBoard = async (req, res) => {
  try {
    const board = await Board.findById(req.params.id);
    if (!board) {
      return res.status(404).json({ message: "Board not found" });
    }
    if (board.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Only the owner can edit" });
    }

    if (req.body.title !== undefined) {
      const title = String(req.body.title).trim();
      if (!title || title.length > 60) {
        return res.status(400).json({ message: "Title must be 1 to 60 characters" });
      }
      board.title = title;
    }
    board.description = req.body.description ?? board.description;
    await board.save();

    res.json(board);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete a board and everything inside it (owner only)
export const deleteBoard = async (req, res) => {
  try {
    const board = await Board.findById(req.params.id);
    if (!board) {
      return res.status(404).json({ message: "Board not found" });
    }
    if (board.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Only the owner can delete" });
    }

    emitToBoard(board._id, "board:deleted", { boardId: board._id });

    await Comment.deleteMany({ board: board._id });
    await Card.deleteMany({ board: board._id });
    await List.deleteMany({ board: board._id });
    await Activity.deleteMany({ board: board._id });
    await board.deleteOne();

    res.json({ message: "Board deleted" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};