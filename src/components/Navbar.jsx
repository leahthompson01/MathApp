import { Link } from "react-router-dom";

export default function Navbar() {
  return (
    <nav className="navbar" aria-label="Main navigation">
      <Link className="home-link" to="/" aria-label="Operation Battles home">
        <span className="logo-badge" aria-hidden="true">×</span>
        <span className="brand-text">Operation Battles</span>
      </Link>
      <span className="nav-spacer" aria-hidden="true" />
      <Link to="/">Home</Link>
      <Link to="/choiceScreen">Quizzes</Link>
    </nav>
  );
}
