import express from "express";
import {
  createBoard,
  getBoards,
  getBoardById,
  updateBoard,
  deleteBoard,
} from "../controllers/boardController.js";
import { protect } from "../middleware/auth.js";
import {
  getMembers,
  addMember,
  updateMemberRole,
  removeMember,
} from "../controllers/memberController.js";
const router = express.Router();

router.use(protect); // every board route requires login

router.get("/:id/members", getMembers);
router.post("/:id/members", addMember);
router.put("/:id/members/:userId", updateMemberRole);
router.delete("/:id/members/:userId", removeMember);

router.route("/").get(getBoards).post(createBoard);
router
  .route("/:id")
  .get(getBoardById)
  .put(updateBoard)
  .delete(deleteBoard);

export default router;