import express from "express";
import {
  createCard,
  updateCard,
  moveCard,
  deleteCard,
} from "../controllers/cardController.js";
import {
  getComments,
  addComment,
  deleteComment,
} from "../controllers/commentController.js";
import { protect } from "../middleware/auth.js";
import { checkId } from "../middleware/validateId.js";

const router = express.Router();
router.use(protect);
router.param("id", checkId);
router.param("commentId", checkId);

router.post("/", createCard);
router.put("/:id/move", moveCard);

router.get("/:id/comments", getComments);
router.post("/:id/comments", addComment);
router.delete("/:id/comments/:commentId", deleteComment);

router.route("/:id").put(updateCard).delete(deleteCard);

export default router;