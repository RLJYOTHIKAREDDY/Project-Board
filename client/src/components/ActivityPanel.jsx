import { useEffect, useState } from "react";
import API from "../api/axios";
import { getSocket } from "../socket";

export default function ActivityPanel({ boardId, onClose }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await API.get(`/boards/${boardId}/activity`);
        setItems(data);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load activity");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [boardId]);

  // New entries appear live at the top
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onCreated = (a) => {
      if (a.board !== boardId) return;
      setItems((prev) =>
        prev.some((x) => x._id === a._id) ? prev : [a, ...prev].slice(0, 50)
      );
    };

    socket.on("activity:created", onCreated);
    return () => socket.off("activity:created", onCreated);
  }, [boardId]);

  return (
    <div className="activity-panel">
      <div className="modal-head">
        <h3>Activity</h3>
        <button onClick={onClose}>×</button>
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p>Loading...</p>}
      {!loading && items.length === 0 && (
        <p className="activity-empty">No activity yet.</p>
      )}

      <ul className="activity-list">
        {items.map((a) => (
          <li key={a._id}>
            <p>
              <strong>{a.user?.name || "Someone"}</strong> {a.text}
            </p>
            <small>{new Date(a.createdAt).toLocaleString()}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}