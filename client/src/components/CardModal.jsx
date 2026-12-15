import { useEffect, useState } from "react";
import API from "../api/axios";

const COLORS = ["red", "orange", "yellow", "green", "blue", "purple"];

export default function CardModal({ card, boardId, canEdit, onClose }) {
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description || "");
  const [dueDate, setDueDate] = useState(
    card.dueDate ? card.dueDate.slice(0, 10) : ""
  );
  const [labels, setLabels] = useState(card.labels || []);
  const [assignee, setAssignee] = useState(card.assignee || "");
  const [members, setMembers] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await API.get(`/boards/${boardId}/members`);
        setMembers(data);
      } catch {
        // members list is optional for display
      }
    };
    load();
  }, [boardId]);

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
      </div>
    </div>
  );
}