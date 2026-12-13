import List from "../models/List.js";
import Card from "../models/Card.js";
import { emitToBoard, emitToUser, kickFromBoard } from "../socket.js";
import { getBoardForUser } from "../middleware/boardAccess.js";

// Get all lists and cards of a board
export const getBoardContent = async (req, res) => {
  try {
    const { error , role } = await getBoardForUser(req.params.boardId, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });


    const lists = await List.find({ board: req.params.boardId }).sort("position");
    
    const cards = await Card.find({ board: req.params.boardId }).sort("position");

    res.json({ lists, cards , role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Create a list
export const createList = async (req, res) => {
  try {
    const { title, boardId } = req.body;
    if (!title || !boardId) {
      return res.status(400).json({ message: "Title and boardId are required" });
    }

    const { error } = await getBoardForUser(boardId, req.user._id,"admin");
    if (error) return res.status(error.status).json({ message: error.message });

    const last = await List.findOne({ board: boardId }).sort("-position");
    const position = last ? last.position + 1000 : 1000;

    const list = await List.create({ title, board: boardId, position });
    emitToBoard(boardId, "list:created", list);
    res.status(201).json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Rename a list
export const updateList = async (req, res) => {
  try {
    const list = await List.findById(req.params.id);
    if (!list) return res.status(404).json({ message: "List not found" });

    const { error } = await getBoardForUser(list.board, req.user._id,"admin");
    if (error) return res.status(error.status).json({ message: error.message });

    list.title = req.body.title ?? list.title;
    await list.save();
    emitToBoard(list.board, "list:updated", list);
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete a list and its cards
export const deleteList = async (req, res) => {
  try {
    const list = await List.findById(req.params.id);
    if (!list) return res.status(404).json({ message: "List not found" });

    const { error } = await getBoardForUser(list.board, req.user._id,"admin");
    if (error) return res.status(error.status).json({ message: error.message });

    await Card.deleteMany({ list: list._id });
    await list.deleteOne();
    emitToBoard(list.board, "list:deleted", { _id: list._id });
    res.json({ message: "List deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};