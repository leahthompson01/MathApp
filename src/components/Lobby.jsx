import { useId, useState } from "react";
import { useNavigate } from "react-router-dom";

export default function Lobby() {
  const id = useId();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [room, setRoom] = useState("");

  function join(event) {
    event.preventDefault();
    if (username.trim() && room.trim()) {
      navigate("/quiz", { state: { mode: "join", username: username.trim(), room: room.trim() } });
    }
  }

  return (
    <aside className="panel lobby" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Join a multiplayer quiz</h2>
      <p>Got a lobby code? Jump straight into the battle.</p>
      <form onSubmit={join}>
        <label htmlFor={`${id}-username`}>Username</label>
        <input id={`${id}-username`} value={username} onChange={(event) => setUsername(event.target.value)} required />
        <label htmlFor={`${id}-room`}>Lobby code</label>
        <input id={`${id}-room`} value={room} onChange={(event) => setRoom(event.target.value)} required />
        <button type="submit">Join lobby</button>
      </form>
    </aside>
  );
}
