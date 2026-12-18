import Activity from "../models/Activity.js";
import { getBoardForUser } from "../middleware/boardAccess.js";

// Latest 50 entries, newest first (any member can read)
export const getActivity = async (req, res) => {
  try {
    const { error } = await getBoardForUser(req.params.id, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });

    const items = await Activity.find({ board: req.params.id })
      .sort("-createdAt")
      .limit(50)
      .populate("user", "name");

    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};