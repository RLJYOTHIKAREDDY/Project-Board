import express from "express";

import {
  getBoardContent,
  createList,
  updateList,
  deleteList,
} from "../controllers/listController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();
router.use(protect);

router.get("/board/:boardId", getBoardContent);
router.post("/", createList);
router.route("/:id").put(updateList).delete(deleteList);

export default router;