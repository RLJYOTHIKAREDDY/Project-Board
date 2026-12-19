import express from "express";
import {
  getBoardContent,
  createList,
  updateList,
  deleteList,
} from "../controllers/listController.js";
import { protect } from "../middleware/auth.js";
import { checkId } from "../middleware/validateId.js";

const router = express.Router();
router.use(protect);
router.param("id", checkId);
router.param("boardId", checkId);

router.get("/board/:boardId", getBoardContent);
router.post("/", createList);
router.route("/:id").put(updateList).delete(deleteList);

export default router;