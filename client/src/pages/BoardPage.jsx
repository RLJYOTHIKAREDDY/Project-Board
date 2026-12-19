import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import API from "../api/axios";
import { getSocket } from "../socket";
import MembersPanel from "../components/MembersPanel";
import CardModal from "../components/CardModal";
import ActivityPanel from "../components/ActivityPanel";

export default function BoardPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [lists, setLists] = useState([]);
  const [cards, setCards] = useState([]);
  const [role, setRole] = useState("viewer");
  const [showMembers, setShowMembers] = useState(false);
  const [showActivity, setShowActivity] = useState(false);
  const [openCardId, setOpenCardId] = useState(null);
  const [newList, setNewList] = useState("");
  const [newCards, setNewCards] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // 7.4: search and filter state
  const [search, setSearch] = useState("");
  const [labelFilter, setLabelFilter] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [members, setMembers] = useState([]);

  const canEdit = ["owner", "admin", "member"].includes(role);
  const canManage = ["owner", "admin"].includes(role);

  // Load board data
  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await API.get(`/lists/board/${id}`);
        setLists(data.lists);
        setCards(data.cards);
        setRole(data.role);
      } catch (err) {
        setLoadError(err.response?.data?.message || "Failed to load board");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  // 7.4: load members for the assignee filter
  useEffect(() => {
    const loadMembers = async () => {
      try {
        const { data } = await API.get(`/boards/${id}/members`);
        setMembers(data);
      } catch {
        // filter just stays empty
      }
    };
    loadMembers();
  }, [id]);

  // Real-time listeners
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const reload = async () => {
      try {
        const { data } = await API.get(`/lists/board/${id}`);
        setLists(data.lists);
        setCards(data.cards);
        setRole(data.role);
        const m = await API.get(`/boards/${id}/members`);
        setMembers(m.data);
      } catch (err) {
        navigate("/dashboard");
      }
    };

    const join = () => socket.emit("joinBoard", id);
    if (socket.connected) join();
    socket.on("connect", join);

    const upsert = (arr, item) =>
      arr.some((x) => x._id === item._id)
        ? arr.map((x) => (x._id === item._id ? item : x))
        : [...arr, item];

    socket.on("list:created", (l) => setLists((p) => upsert(p, l)));
    socket.on("list:updated", (l) => setLists((p) => upsert(p, l)));
    socket.on("list:deleted", ({ _id }) => {
      setLists((p) => p.filter((l) => l._id !== _id));
      setCards((p) => p.filter((c) => c.list !== _id));
    });

    socket.on("card:created", (c) => setCards((p) => upsert(p, c)));
    socket.on("card:updated", (c) => setCards((p) => upsert(p, c)));
    socket.on("card:moved", (c) => setCards((p) => upsert(p, c)));
    socket.on("card:deleted", ({ _id }) =>
      setCards((p) => p.filter((c) => c._id !== _id))
    );

    socket.on("members:changed", reload);
    socket.on("member:removed", ({ boardId }) => {
      if (boardId === id) navigate("/dashboard");
    });
    socket.on("board:deleted", ({ boardId }) => {
      if (boardId === id) navigate("/dashboard");
    });

    return () => {
      socket.emit("leaveBoard", id);
      socket.off("connect", join);
      [
        "list:created", "list:updated", "list:deleted",
        "card:created", "card:updated", "card:moved", "card:deleted",
        "members:changed", "member:removed", "board:deleted",
      ].forEach((e) => socket.off(e));
    };
  }, [id, navigate]);

  // 7.4: does a card pass the current search and filters?
  const matches = (c) => {
    const q = search.trim().toLowerCase();
    if (
      q &&
      !c.title.toLowerCase().includes(q) &&
      !(c.description || "").toLowerCase().includes(q)
    )
      return false;
    if (labelFilter && !(c.labels || []).includes(labelFilter)) return false;
    if (assigneeFilter === "none" && c.assignee) return false;
    if (
      assigneeFilter &&
      assigneeFilter !== "none" &&
      c.assignee !== assigneeFilter
    )
      return false;
    return true;
  };

  const filtering = search.trim() || labelFilter || assigneeFilter;

  const cardsOf = (listId) =>
    cards
      .filter((c) => c.list === listId && matches(c))
      .sort((a, b) => a.position - b.position);

  // Unfiltered version, used to calculate drag positions
  const allCardsOf = (listId) =>
    cards.filter((c) => c.list === listId).sort((a, b) => a.position - b.position);

  const addList = async (e) => {
    e.preventDefault();
    if (!newList.trim()) return;
    try {
      const { data } = await API.post("/lists", { title: newList, boardId: id });
      setLists((p) => (p.some((x) => x._id === data._id) ? p : [...p, data]));
      setNewList("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to add list");
    }
  };

  const addCard = async (listId) => {
    const title = (newCards[listId] || "").trim();
    if (!title) return;
    try {
      const { data } = await API.post("/cards", { title, listId });
      setCards((p) => (p.some((x) => x._id === data._id) ? p : [...p, data]));
      setNewCards({ ...newCards, [listId]: "" });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to add card");
    }
  };

  const deleteCard = async (cardId) => {
    try {
      await API.delete(`/cards/${cardId}`);
      setCards((p) => p.filter((c) => c._id !== cardId));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete card");
    }
  };

  const onDragEnd = async (result) => {
    if (!canEdit) return;

    // 7.4: positions would be wrong while cards are hidden
    if (filtering) {
      setError("Clear the search and filters before moving cards");
      return;
    }

    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    )
      return;

    const target = allCardsOf(destination.droppableId).filter(
      (c) => c._id !== draggableId
    );
    const before = target[destination.index - 1];
    const after = target[destination.index];

    let position;
    if (!before && !after) position = 1000;
    else if (!before) position = after.position / 2;
    else if (!after) position = before.position + 1000;
    else position = (before.position + after.position) / 2;

    const previous = cards;
    setCards(
      cards.map((c) =>
        c._id === draggableId
          ? { ...c, list: destination.droppableId, position }
          : c
      )
    );

    try {
      await API.put(`/cards/${draggableId}/move`, {
        listId: destination.droppableId,
        position,
      });
    } catch (err) {
      setCards(previous);
      setError(err.response?.data?.message || "Failed to move card");
    }
  };

  if (loadError) {
  return (
    <div className="board-page">
      <Link to="/dashboard" className="back-link">← Back to boards</Link>
      <p className="error board-error">{loadError}</p>
    </div>
  );
}
  const openCard = cards.find((c) => c._id === openCardId);

  return (
    <div className="board-page">
      <div className="board-top">
        <Link to="/dashboard" className="back-link">← Back to boards</Link>
        <div>
          <span className="role-badge">{role}</span>
          <button className="members-btn" onClick={() => setShowActivity((s) => !s)}>
            Activity
          </button>{" "}
          <button className="members-btn" onClick={() => setShowMembers(true)}>
            Members
          </button>
        </div>
      </div>

      {error && <p className="error board-error">{error}</p>}

      {/* 7.4: search and filter bar */}
      <div className="filter-bar">
        <input
          placeholder="Search cards..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={labelFilter} onChange={(e) => setLabelFilter(e.target.value)}>
          <option value="">All labels</option>
          {["red", "orange", "yellow", "green", "blue", "purple"].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
        >
          <option value="">Anyone</option>
          <option value="none">Unassigned</option>
          {members.map((m) => (
            <option key={m.user._id} value={m.user._id}>{m.user.name}</option>
          ))}
        </select>
        {filtering && (
          <button
            onClick={() => {
              setSearch("");
              setLabelFilter("");
              setAssigneeFilter("");
            }}
          >
            Clear
          </button>
        )}
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="lists-row">
          {lists.map((list) => (
            <div className="list" key={list._id}>
              <h3>{list.title}</h3>

              <Droppable droppableId={list._id}>
                {(provided) => (
                  <div
                    className="card-area"
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                  >
                    {cardsOf(list._id).map((card, index) => (
                      <Draggable
                        key={card._id}
                        draggableId={card._id}
                        index={index}
                        isDragDisabled={!canEdit}
                      >
                        {(prov) => (
                          <div
                            className="card"
                            ref={prov.innerRef}
                            {...prov.draggableProps}
                            {...prov.dragHandleProps}
                          >
                            <div
                              className="card-body"
                              onClick={() => setOpenCardId(card._id)}
                            >
                              {card.labels?.length > 0 && (
                                <div className="card-labels">
                                  {card.labels.map((l) => (
                                    <span key={l} className={`label-chip small ${l}`} />
                                  ))}
                                </div>
                              )}
                              <span>{card.title}</span>
                              {card.dueDate && (
                                <small className="due">
                                  📅 {new Date(card.dueDate).toLocaleDateString()}
                                </small>
                              )}
                            </div>
                            {canEdit && (
                              <button onClick={() => deleteCard(card._id)}>×</button>
                            )}
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>

              {canEdit && (
                <div className="add-card">
                  <input
                    placeholder="Add a card"
                    value={newCards[list._id] || ""}
                    onChange={(e) =>
                      setNewCards({ ...newCards, [list._id]: e.target.value })
                    }
                    onKeyDown={(e) => e.key === "Enter" && addCard(list._id)}
                  />
                  <button onClick={() => addCard(list._id)}>Add</button>
                </div>
              )}
            </div>
          ))}

          {canManage && (
            <form className="list add-list" onSubmit={addList}>
              <input
                placeholder="Add another list"
                value={newList}
                onChange={(e) => setNewList(e.target.value)}
              />
              <button>Add list</button>
            </form>
          )}
        </div>
      </DragDropContext>

      {showActivity && (
        <ActivityPanel boardId={id} onClose={() => setShowActivity(false)} />
      )}

      {showMembers && (
        <MembersPanel
          boardId={id}
          role={role}
          onClose={() => setShowMembers(false)}
        />
      )}

      {openCard && (
        <CardModal
          key={openCard._id}
          card={openCard}
          boardId={id}
          role={role}
          canEdit={canEdit}
          onClose={() => setOpenCardId(null)}
        />
      )}
    </div>
  );
}