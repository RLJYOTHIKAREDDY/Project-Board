import mongoose from "mongoose";

// Used with router.param: rejects ids that are not valid MongoDB ObjectIds
export const checkId = (req, res, next, value) => {
  if (!mongoose.isValidObjectId(value)) {
    return res.status(400).json({ message: "Invalid id" });
  }
  next();
};