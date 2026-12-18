import Comment from "../models/Comment.js";
import Card from "../models/Card.js";
import { getBoardForUser } from "../middleware/boardAccess.js";
import { emitToBoard } from "../socket.js";
import { logActivity } from "../utils/activity.js";

// List comments of a card (any member)
export const getComments = async (req, res) => {
  try {
    const card = await Card.findById(req.params.id);
    if (!card) return res.status(404).json({ message: "Card not found" });

    const { error } = await getBoardForUser(card.board, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });

    const comments = await Comment.find({ card: card._id })
      .sort("createdAt")
      .populate("user", "name");

    res.json(comments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Add a comment (member or higher)
export const addComment = async (req, res) => {
  try {
    const text = (req.body.text || "").trim();
    if (!text) return res.status(400).json({ message: "Comment cannot be empty" });
    if (text.length > 500) {
      return res.status(400).json({ message: "Comment is too long (max 500)" });
    }

    const card = await Card.findById(req.params.id);
    if (!card) return res.status(404).json({ message: "Card not found" });

    const { error } = await getBoardForUser(card.board, req.user._id, "member");
    if (error) return res.status(error.status).json({ message: error.message });

    const comment = await Comment.create({
      card: card._id,
      board: card.board,
      user: req.user._id,
      text,
    });
    await comment.populate("user", "name");

    emitToBoard(card.board, "comment:created", comment);
    await logActivity(card.board, req.user._id, `commented on card "${card.title}"`);
    res.status(201).json(comment);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete a comment (own comment, or admin/owner)
export const deleteComment = async (req, res) => {
  try {
    const comment = await Comment.findOne({
      _id: req.params.commentId,
      card: req.params.id,
    });
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    const { role, error } = await getBoardForUser(comment.board, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });

    const isAuthor = comment.user.toString() === req.user._id.toString();
    const isModerator = role === "admin" || role === "owner";
    if (!isAuthor && !isModerator) {
      return res.status(403).json({ message: "You cannot delete this comment" });
    }

    await comment.deleteOne();
    emitToBoard(comment.board, "comment:deleted", {
      _id: comment._id,
      card: comment.card,
    });
    res.json({ message: "Comment deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};