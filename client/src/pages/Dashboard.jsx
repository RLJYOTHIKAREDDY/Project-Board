{boards.map((board) => {
  const myRole = board.members.find((m) => m.user === user._id)?.role;
  return (
    <div className="board-card" key={board._id}>
      <Link to={`/board/${board._id}`} style={{ color: "white" }}>
        <h3>{board.title}</h3>
      </Link>
      <p>{myRole} · {new Date(board.createdAt).toLocaleDateString()}</p>
      {myRole === "owner" && (
        <button onClick={() => handleDelete(board._id)}>Delete</button>
      )}
    </div>
  );
})}