import { Link } from "react-router-dom";
import logo from "./Logo2.png";

export default function Navbar() {
  return (
    <nav className="navbar" aria-label="Main navigation">
      <Link to="/" aria-label="Operation Battles home">
        <img src={logo} alt="" width="48" height="48" />
      </Link>
      <Link to="/">Home</Link>
      <Link to="/choiceScreen">Quizzes</Link>
    </nav>
  );
}
