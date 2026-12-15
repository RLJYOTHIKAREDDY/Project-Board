import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { getSocket } from "../socket";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [boards, setBoards] = useState([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Effect 1: load boards once
  useEffect(() => {
    const fetchBoards = async () => {
      try {
        const { data } = await API.get("/boards");
        setBoards(data);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load boards");
      } finally {
        setLoading(false);
      }
    };
    fetchBoards();
  }, []);

  // Effect 2: live refresh when invited or removed
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const refresh = async () => {
      try {
        const { data } = await API.get("/boards");
        setBoards(data);
      } catch {
        // ignore
      }
    };
    socket.on("boards:changed", refresh);
    socket.on("member:removed", refresh);
    return () => {
      socket.off("boards:changed", refresh);
      socket.off("member:removed", refresh);
    };
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const { data } = await API.post("/boards", { title });
      setBoards([data, ...boards]);
      setTitle("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create board");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this board?")) return;
    try {
      await API.delete(`/boards/${id}`);
      setBoards(boards.filter((b) => b._id !== id));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete board");
    }
  };

  return (
    <div className="dashboard">
      <header className="dash-header">
        <h1>Welcome, {user.name}</h1>
        <button onClick={logout}>Logout</button>
      </header>

      <form className="board-form" onSubmit={handleCreate}>
        <input
          placeholder="New board title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={60}
        />
        <button>Create board</button>
      </form>

      {error && <p className="error">{error}</p>}
      {loading && <p>Loading boards...</p>}
      {!loading && boards.length === 0 && (
        <p>No boards yet. Create your first one above.</p>
      )}

      <div className="board-grid">
        {boards.map((board) => {
          const myRole = board.members?.find((m) => m.user === user._id)?.role;
          return (
            <div className="board-card" key={board._id}>
              <Link to={`/board/${board._id}`} style={{ color: "white" }}>
                <h3>{board.title}</h3>
              </Link>
              <p>
                {myRole} · {new Date(board.createdAt).toLocaleDateString()}
              </p>
              {myRole === "owner" && (
                <button onClick={() => handleDelete(board._id)}>Delete</button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}