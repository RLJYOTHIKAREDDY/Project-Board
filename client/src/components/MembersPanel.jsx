import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function MembersPanel({ boardId, role, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [members, setMembers] = useState([]);
  const [email, setEmail] = useState("");
  const [newRole, setNewRole] = useState("member");
  const [error, setError] = useState("");

  const isOwner = role === "owner";
  const canManage = role === "owner" || role === "admin";

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await API.get(`/boards/${boardId}/members`);
        setMembers(data);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load members");
      }
    };
    load();
  }, [boardId]);

  const invite = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const { data } = await API.post(`/boards/${boardId}/members`, {
        email,
        role: newRole,
      });
      setMembers(data);
      setEmail("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to invite");
    }
  };

  const changeRole = async (userId, role) => {
    setError("");
    try {
      const { data } = await API.put(`/boards/${boardId}/members/${userId}`, { role });
      setMembers(data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to change role");
    }
  };

  const remove = async (userId) => {
    setError("");
    try {
      const { data } = await API.delete(`/boards/${boardId}/members/${userId}`);
      if (userId === user._id) {
        navigate("/dashboard");
      } else {
        setMembers(data);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to remove");
    }
  };

  const canRemove = (m) => {
    if (m.role === "owner") return false;
    if (m.user._id === user._id) return true; // leave the board
    if (isOwner) return true;
    return role === "admin" && (m.role === "member" || m.role === "viewer");
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Members</h3>
          <button onClick={onClose}>×</button>
        </div>

        {error && <p className="error">{error}</p>}

        <ul className="member-list">
          {members.map((m) => (
            <li key={m.user._id}>
              <div>
                <strong>{m.user.name}</strong>
                <small>{m.user.email}</small>
              </div>

              {isOwner && m.role !== "owner" ? (
                <select
                  value={m.role}
                  onChange={(e) => changeRole(m.user._id, e.target.value)}
                >
                  <option value="admin">admin</option>
                  <option value="member">member</option>
                  <option value="viewer">viewer</option>
                </select>
              ) : (
                <span className="role-badge dark">{m.role}</span>
              )}

              {canRemove(m) && (
                <button className="remove-btn" onClick={() => remove(m.user._id)}>
                  {m.user._id === user._id ? "Leave" : "Remove"}
                </button>
              )}
            </li>
          ))}
        </ul>

        {canManage && (
          <form className="invite-form" onSubmit={invite}>
            <input
              type="email"
              placeholder="Email of a registered user"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <select value={newRole} onChange={(e) => setNewRole(e.target.value)}>
              {isOwner && <option value="admin">admin</option>}
              <option value="member">member</option>
              <option value="viewer">viewer</option>
            </select>
            <button>Invite</button>
          </form>
        )}
      </div>
    </div>
  );
}