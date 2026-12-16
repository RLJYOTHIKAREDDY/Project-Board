import { useEffect, useState } from "react";
import API from "../api/axios";
import { getSocket } from "../socket";
import { useAuth } from "../context/AuthContext";

const COLORS = ["red", "orange", "yellow", "green", "blue", "purple"];

export default function CardModal({ card, boardId, role, canEdit, onClose }) {
  const { user } = useAuth();
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description || "");
  const [dueDate, setDueDate] = useState(
    card.dueDate ? card.dueDate.slice(0, 10) : ""
  );
  const [labels, setLabels] = useState(card.labels || []);
  const [assignee, setAssignee] = useState(card.assignee || "");
  const [members, setMembers] = useState([]);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const isModerator = role === "owner" || role === "admin";

  // Load members (for the assignee list)
  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await API.get(`/boards/${boardId}/members`);
        setMembers(data);
      } catch {
        // optional
      }
    };
    load();
  }, [boardId]);

  // Load comments
  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await API.get(`/cards/${card._id}/comments`);
        setComments(data);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load comments");
      }
    };
    load();
  }, [card._id]);

  // Live comments
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onCreated = (c) => {
      if (c.card !== card._id) return;
      setComments((prev) =>
        prev.some((x) => x._id === c._id) ? prev : [...prev, c]
      );
    };
    const onDeleted = ({ _id, card: cardId }) => {
      if (cardId !== card._id) return;
      setComments((prev) => prev.filter((x) => x._id !== _id));
    };

    socket.on("comment:created", onCreated);
    socket.on("comment:deleted", onDeleted);
    return () => {
      socket.off("comment:created", onCreated);
      socket.off("comment:deleted", onDeleted);
    };
  }, [card._id]);

  const toggleLabel = (color) => {
    if (!canEdit) return;
    setLabels((prev) =>
      prev.includes(color) ? prev.filter((l) => l !== color) : [...prev, color]
    );
  };

  const save = async () => {
    if (!title.trim()) {
      setError("Title cannot be empty");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await API.put(`/cards/${card._id}`, {
        title,
        description,
        dueDate: dueDate || null,
        labels,
        assignee: assignee || null,
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const postComment = async (e) => {
    e.preventDefault();
    const text = newComment.trim();
    if (!text) return;
    setError("");
    try {
      const { data } = await API.post(`/cards/${card._id}/comments`, { text });
      setComments((prev) =>
        prev.some((x) => x._id === data._id) ? prev : [...prev, data]
      );
      setNewComment("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to add comment");
    }
  };

  const removeComment = async (commentId) => {
    setError("");
    try {
      await API.delete(`/cards/${card._id}/comments/${commentId}`);
      setComments((prev) => prev.filter((x) => x._id !== commentId));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete comment");
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal card-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Card details</h3>
          <button onClick={onClose}>×</button>
        </div>

        {error && <p className="error">{error}</p>}

        <label>Title</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={!canEdit}
          maxLength={120}
        />

        <label>Description</label>
        <textarea
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={!canEdit}
          placeholder="Add more details..."
        />

        <label>Due date</label>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          disabled={!canEdit}
        />

        <label>Labels</label>
        <div className="label-row">
          {COLORS.map((c) => (
            <button
              type="button"
              key={c}
              className={`label-chip ${c} ${labels.includes(c) ? "on" : ""}`}
              onClick={() => toggleLabel(c)}
              title={c}
            />
          ))}
        </div>

        <label>Assignee</label>
        <select
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          disabled={!canEdit}
        >
          <option value="">Unassigned</option>
          {members.map((m) => (
            <option key={m.user._id} value={m.user._id}>
              {m.user.name}
            </option>
          ))}
        </select>

        {canEdit && (
          <button className="save-btn" onClick={save} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </button>
        )}

        <hr className="divider" />

        <h4 className="comments-title">Comments ({comments.length})</h4>

        {canEdit && (
          <form className="comment-form" onSubmit={postComment}>
            <input
              placeholder="Write a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              maxLength={500}
            />
            <button>Post</button>
          </form>
        )}

        <ul className="comment-list">
          {comments.length === 0 && (
            <li className="comment-empty">No comments yet.</li>
          )}
          {comments.map((c) => {
            const mine = c.user?._id === user._id;
            return (
              <li key={c._id}>
                <div className="comment-head">
                  <strong>{c.user?.name || "Unknown"}</strong>
                  <small>{new Date(c.createdAt).toLocaleString()}</small>
                  {(mine || isModerator) && (
                    <button
                      type="button"
                      className="comment-del"
                      onClick={() => removeComment(c._id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
                <p>{c.text}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}