import express from "express";
import {
  createBoard,
  getBoards,
  getBoardById,
  updateBoard,
  deleteBoard,
} from "../controllers/boardController.js";
import {
  getMembers,
  addMember,
  updateMemberRole,
  removeMember,
} from "../controllers/memberController.js";
import { getActivity } from "../controllers/activityController.js";
import { protect } from "../middleware/auth.js";
import { checkId } from "../middleware/validateId.js";

const router = express.Router();

router.use(protect);
router.param("id", checkId);
router.param("userId", checkId);

router.route("/").get(getBoards).post(createBoard);

router.get("/:id/activity", getActivity);
router.get("/:id/members", getMembers);
router.post("/:id/members", addMember);
router.put("/:id/members/:userId", updateMemberRole);
router.delete("/:id/members/:userId", removeMember);

router.route("/:id").get(getBoardById).put(updateBoard).delete(deleteBoard);

export default router;