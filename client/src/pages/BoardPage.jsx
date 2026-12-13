import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import API from "../api/axios";
import MembersPanel from "../components/MembersPanel";

export default function BoardPage() {
  const { id } = useParams();
  const [lists, setLists] = useState([]);
  const [cards, setCards] = useState([]);
  const [role, setRole] = useState("viewer");
  const [showMembers, setShowMembers] = useState(false);
  const [newList, setNewList] = useState("");
  const [newCards, setNewCards] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const canEdit = ["owner", "admin", "member"].includes(role);
  const canManage = ["owner", "admin"].includes(role);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await API.get(`/lists/board/${id}`);
        setLists(data.lists);
        setCards(data.cards);
        setRole(data.role);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load board");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const cardsOf = (listId) =>
    cards.filter((c) => c.list === listId).sort((a, b) => a.position - b.position);

  const addList = async (e) => {
    e.preventDefault();
    if (!newList.trim()) return;
    try {
      const { data } = await API.post("/lists", { title: newList, boardId: id });
      setLists([...lists, data]);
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
      setCards([...cards, data]);
      setNewCards({ ...newCards, [listId]: "" });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to add card");
    }
  };

  const deleteCard = async (cardId) => {
    try {
      await API.delete(`/cards/${cardId}`);
      setCards(cards.filter((c) => c._id !== cardId));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete card");
    }
  };

  const onDragEnd = async (result) => {
    if (!canEdit) return;
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    )
      return;

    const target = cardsOf(destination.droppableId).filter(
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

  if (loading) return <p style={{ padding: 24 }}>Loading board...</p>;

  return (
    <div className="board-page">
      <div className="board-top">
        <Link to="/dashboard" className="back-link">← Back to boards</Link>
        <div>
          <span className="role-badge">{role}</span>
          <button className="members-btn" onClick={() => setShowMembers(true)}>
            Members
          </button>
        </div>
      </div>

      {error && <p className="error board-error">{error}</p>}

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
                            <span>{card.title}</span>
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

      {showMembers && (
        <MembersPanel
          boardId={id}
          role={role}
          onClose={() => setShowMembers(false)}
        />
      )}
    </div>
  );
}