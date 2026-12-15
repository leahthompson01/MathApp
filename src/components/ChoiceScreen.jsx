import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Lobby from "./Lobby";

const operations = [
  ["Addition", "+"],
  ["Subtraction", "−"],
  ["Multiplication", "×"],
  ["Division", "÷"],
];

export default function ChoiceScreen() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");

  return (
    <div className="layout">
      <section className="panel">
        <h1>Choose a quiz</h1>
        <h2>Solo practice</h2>
        <div className="options">
          {[...operations, ["Calculus", "∫"]].map(([name, symbol]) => (
            <Link key={name} className="button" to="/quiz" state={{ operation: name.toLowerCase() }}>
              <span aria-hidden="true">{symbol} </span>{name}
            </Link>
          ))}
        </div>
        <h2>Host an arithmetic quiz</h2>
        <label htmlFor="host-username">Your username</label>
        <input id="host-username" value={username} onChange={(event) => setUsername(event.target.value)} />
        <div className="options">
          {operations.map(([name]) => (
            <button
              key={name}
              disabled={!username.trim()}
              onClick={() => navigate("/quiz", { state: { operation: name.toLowerCase(), username: username.trim(), mode: "host" } })}
            >
              Host {name}
            </button>
          ))}
        </div>
      </section>
      <Lobby />
    </div>
  );
}
