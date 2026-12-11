import express from "express";
import {
  createCard,
  updateCard,
  moveCard,
  deleteCard,
} from "../controllers/cardController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();
router.use(protect);

router.post("/", createCard);
router.put("/:id/move", moveCard);
router.route("/:id").put(updateCard).delete(deleteCard);

export default router;