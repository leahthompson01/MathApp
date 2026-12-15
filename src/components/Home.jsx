import { Link } from "react-router-dom";
import Lobby from "./Lobby";

const tokens = ["+", "−", "×", "÷", "∫", "7", "3", "12", "4", "9"];

export default function Home() {
  return (
    <div className="layout">
      <section className="panel hero">
        <span className="eyebrow">Math arcade mission control</span>
        <h1>Operation Battles</h1>
        <p>Practice arithmetic and calculus on your own, or challenge friends in a multiplayer quiz.</p>
        <div className="hero-actions">
          <Link className="button" to="/choiceScreen">Get started</Link>
          <span className="hero-note">Solo drills + friend battles</span>
        </div>
        <div className="battle-board" aria-hidden="true">
          {tokens.map((token, index) => (
            <span className="operation-token" style={{ "--tilt": `${((index % 5) - 2) * 2}deg` }} key={`${token}-${index}`}>{token}</span>
          ))}
        </div>
      </section>
      <Lobby />
    </div>
  );
}
