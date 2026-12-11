import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import API from "../api/axios";

export default function BoardPage() {
  const { id } = useParams();
  const [lists, setLists] = useState([]);
  const [cards, setCards] = useState([]);
  const [newList, setNewList] = useState("");
  const [newCards, setNewCards] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await API.get(`/lists/board/${id}`);
        setLists(data.lists);
        setCards(data.cards);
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
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    )
      return;

    // cards in the destination list, without the dragged card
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
    // update the screen first so it feels instant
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
      setCards(previous); // undo if the server rejects it
      setError(err.response?.data?.message || "Failed to move card");
    }
  };

  if (loading) return <p style={{ padding: 24 }}>Loading board...</p>;

  return (
    <div className="board-page">
      <Link to="/dashboard" className="back-link">← Back to boards</Link>
      {error && <p className="error">{error}</p>}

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
                      <Draggable key={card._id} draggableId={card._id} index={index}>
                        {(prov) => (
                          <div
                            className="card"
                            ref={prov.innerRef}
                            {...prov.draggableProps}
                            {...prov.dragHandleProps}
                          >
                            <span>{card.title}</span>
                            <button onClick={() => deleteCard(card._id)}>×</button>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>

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
            </div>
          ))}

          <form className="list add-list" onSubmit={addList}>
            <input
              placeholder="Add another list"
              value={newList}
              onChange={(e) => setNewList(e.target.value)}
            />
            <button>Add list</button>
          </form>
        </div>
      </DragDropContext>
    </div>
  );
}