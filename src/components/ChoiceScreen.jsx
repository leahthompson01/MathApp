import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Lobby from "./Lobby";

const operations = [
  ["Addition", "+", "Warm up the fleet"],
  ["Subtraction", "−", "Dodge every gap"],
  ["Multiplication", "×", "Power up fast"],
  ["Division", "÷", "Split the squad"],
  ["Calculus", "∫", "Derivative quest"],
];

export default function ChoiceScreen() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");

  return (
    <div className="layout">
      <section className="panel choice-panel">
        <h1>Choose a quiz</h1>
        <p className="panel-intro">Pick a solo mission or open a multiplayer room.</p>
        <div className="choice-section">
          <h2>Solo practice</h2>
          <div className="options">
            {operations.map(([name, symbol, detail]) => (
              <Link
                key={name}
                aria-label={name}
                className="button operation-card"
                to="/quiz"
                state={{ operation: name.toLowerCase() }}
              >
                <span className="symbol" aria-hidden="true">{symbol}</span>
                <span className="name" aria-hidden="true">{name}</span>
                <span className="detail" aria-hidden="true">{detail}</span>
              </Link>
            ))}
          </div>
        </div>
        <div className="choice-section">
          <h2>Host a multiplayer quiz</h2>
          <label htmlFor="host-username">Your username</label>
          <input id="host-username" value={username} onChange={(event) => setUsername(event.target.value)} />
          <div className="host-options">
            {operations.map(([name]) => (
              <button
                key={name}
                aria-label={`Host ${name}`}
                disabled={!username.trim()}
                onClick={() => navigate("/quiz", { state: { operation: name.toLowerCase(), username: username.trim(), mode: "host" } })}
              >
                Host {name}
              </button>
            ))}
          </div>
        </div>
      </section>
      <Lobby />
    </div>
  );
}
