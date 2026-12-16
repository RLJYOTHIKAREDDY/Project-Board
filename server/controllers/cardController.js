import Card from "../models/Card.js";
import List from "../models/List.js";
import Comment from "../models/Comment.js";
import { getBoardForUser } from "../middleware/boardAccess.js";
import { emitToBoard } from "../socket.js";

// Create a card (member or higher)
export const createCard = async (req, res) => {
  try {
    const { title, listId } = req.body;
    if (!title || !listId) {
      return res.status(400).json({ message: "Title and listId are required" });
    }

    const list = await List.findById(listId);
    if (!list) return res.status(404).json({ message: "List not found" });

    const { error } = await getBoardForUser(list.board, req.user._id, "member");
    if (error) return res.status(error.status).json({ message: error.message });

    const last = await Card.findOne({ list: listId }).sort("-position");
    const position = last ? last.position + 1000 : 1000;

    const card = await Card.create({
      title,
      list: listId,
      board: list.board,
      position,
    });

    emitToBoard(list.board, "card:created", card);
    res.status(201).json(card);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Edit a card: title, description, due date, labels, assignee
export const updateCard = async (req, res) => {
  try {
    const card = await Card.findById(req.params.id);
    if (!card) return res.status(404).json({ message: "Card not found" });

    const { board, error } = await getBoardForUser(card.board, req.user._id, "member");
    if (error) return res.status(error.status).json({ message: error.message });

    const { title, description, dueDate, labels, assignee } = req.body;

    if (title !== undefined) {
      if (!title.trim()) {
        return res.status(400).json({ message: "Title cannot be empty" });
      }
      card.title = title;
    }
    if (description !== undefined) card.description = description;
    if (dueDate !== undefined) card.dueDate = dueDate || null;
    if (labels !== undefined) {
      const valid = ["red", "orange", "yellow", "green", "blue", "purple"];
      if (!Array.isArray(labels) || labels.some((l) => !valid.includes(l))) {
        return res.status(400).json({ message: "Invalid labels" });
      }
      card.labels = labels;
    }
    if (assignee !== undefined) {
      if (assignee) {
        const isMember = board.members.some((m) => m.user.toString() === assignee);
        if (!isMember) {
          return res.status(400).json({ message: "Assignee must be a board member" });
        }
      }
      card.assignee = assignee || null;
    }

    await card.save();
    emitToBoard(card.board, "card:updated", card);
    res.json(card);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Move a card to another list and/or position (drag and drop)
export const moveCard = async (req, res) => {
  try {
    const { listId, position } = req.body;
    if (!listId || typeof position !== "number") {
      return res.status(400).json({ message: "listId and position are required" });
    }

    const card = await Card.findById(req.params.id);
    if (!card) return res.status(404).json({ message: "Card not found" });

    const { error } = await getBoardForUser(card.board, req.user._id, "member");
    if (error) return res.status(error.status).json({ message: error.message });

    const targetList = await List.findById(listId);
    if (!targetList || targetList.board.toString() !== card.board.toString()) {
      return res.status(400).json({ message: "Invalid target list" });
    }

    card.list = listId;
    card.position = position;
    await card.save();

    emitToBoard(card.board, "card:moved", card);
    res.json(card);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete a card and its comments
export const deleteCard = async (req, res) => {
  try {
    const card = await Card.findById(req.params.id);
    if (!card) return res.status(404).json({ message: "Card not found" });

    const { error } = await getBoardForUser(card.board, req.user._id, "member");
    if (error) return res.status(error.status).json({ message: error.message });

    await Comment.deleteMany({ card: card._id });
    await card.deleteOne();

    emitToBoard(card.board, "card:deleted", { _id: card._id });
    res.json({ message: "Card deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};