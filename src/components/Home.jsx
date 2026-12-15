import { Link } from "react-router-dom";
import Lobby from "./Lobby";

export default function Home() {
  return (
    <div className="layout">
      <section className="panel hero">
        <h1>Operation Battles</h1>
        <p>Practice arithmetic and calculus on your own, or challenge friends in a multiplayer arithmetic quiz.</p>
        <Link className="button" to="/choiceScreen">Get started</Link>
      </section>
      <Lobby />
    </div>
  );
}
