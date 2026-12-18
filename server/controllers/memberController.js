import Board from "../models/Board.js";
import User from "../models/User.js";
import { getBoardForUser } from "../middleware/boardAccess.js";
import { emitToBoard, emitToUser, kickFromBoard } from "../socket.js";
import { logActivity } from "../utils/activity.js";

const ASSIGNABLE = ["admin", "member", "viewer"];

const populatedMembers = async (boardId) => {
  const board = await Board.findById(boardId).populate("members.user", "name email");
  return board.members;
};

// List members (any member can see)
export const getMembers = async (req, res) => {
  try {
    const { error } = await getBoardForUser(req.params.id, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });

    res.json(await populatedMembers(req.params.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Invite a user by email (admin or owner)
export const addMember = async (req, res) => {
  try {
    const { email, role = "member" } = req.body;
    if (!email) return res.status(400).json({ message: "Email is required" });
    if (!ASSIGNABLE.includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }

    const { board, role: myRole, error } = await getBoardForUser(
      req.params.id,
      req.user._id,
      "admin"
    );
    if (error) return res.status(error.status).json({ message: error.message });

    if (role === "admin" && myRole !== "owner") {
      return res.status(403).json({ message: "Only the owner can add admins" });
    }

    const invitee = await User.findOne({ email: email.toLowerCase().trim() });
    if (!invitee) {
      return res.status(404).json({ message: "No user found with that email" });
    }

    const already = board.members.some(
      (m) => m.user.toString() === invitee._id.toString()
    );
    if (already) {
      return res.status(400).json({ message: "User is already a member" });
    }

    board.members.push({ user: invitee._id, role });
    await board.save();

    emitToBoard(board._id, "members:changed", { boardId: board._id });
    emitToUser(invitee._id, "boards:changed", {});
    await logActivity(board._id, req.user._id, `added ${invitee.name} as ${role}`);

    res.status(201).json(await populatedMembers(board._id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Change a member's role (owner only)
export const updateMemberRole = async (req, res) => {
  try {
    const { role } = req.body;
    if (!ASSIGNABLE.includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }

    const { board, error } = await getBoardForUser(
      req.params.id,
      req.user._id,
      "owner"
    );
    if (error) return res.status(error.status).json({ message: error.message });

    const member = board.members.find(
      (m) => m.user.toString() === req.params.userId
    );
    if (!member) return res.status(404).json({ message: "Member not found" });
    if (member.role === "owner") {
      return res.status(400).json({ message: "Cannot change the owner's role" });
    }

    const target = await User.findById(req.params.userId).select("name");
    member.role = role;
    await board.save();

    emitToBoard(board._id, "members:changed", { boardId: board._id });
    emitToUser(req.params.userId, "boards:changed", {});
    await logActivity(
      board._id,
      req.user._id,
      `changed ${target?.name || "a member"}'s role to ${role}`
    );

    res.json(await populatedMembers(board._id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Remove a member, or leave the board yourself
export const removeMember = async (req, res) => {
  try {
    const { board, role: myRole, error } = await getBoardForUser(
      req.params.id,
      req.user._id
    );
    if (error) return res.status(error.status).json({ message: error.message });

    const target = board.members.find(
      (m) => m.user.toString() === req.params.userId
    );
    if (!target) return res.status(404).json({ message: "Member not found" });
    if (target.role === "owner") {
      return res.status(400).json({ message: "The owner cannot be removed" });
    }

    const isSelf = req.params.userId === req.user._id.toString();
    if (!isSelf) {
      const allowed =
        myRole === "owner" ||
        (myRole === "admin" && ["member", "viewer"].includes(target.role));
      if (!allowed) {
        return res.status(403).json({ message: "You cannot remove this member" });
      }
    }

    const targetUser = await User.findById(req.params.userId).select("name");

    board.members = board.members.filter(
      (m) => m.user.toString() !== req.params.userId
    );
    await board.save();

    emitToBoard(board._id, "members:changed", { boardId: board._id });
    emitToUser(req.params.userId, "member:removed", { boardId: board._id });
    kickFromBoard(req.params.userId, board._id.toString());

    await logActivity(
      board._id,
      req.user._id,
      isSelf ? "left the board" : `removed ${targetUser?.name || "a member"}`
    );

    res.json(await populatedMembers(board._id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};