import express from "express";
import {
  createBoard,
  getBoards,
  getBoardById,
  updateBoard,
  deleteBoard,
} from "../controllers/boardController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.use(protect); // every board route requires login

router.route("/").get(getBoards).post(createBoard);
router
  .route("/:id")
  .get(getBoardById)
  .put(updateBoard)
  .delete(deleteBoard);

export default router;