import { lazy, Suspense } from "react";
import { Link, Route, Routes } from "react-router-dom";
import ChoiceScreen from "./components/ChoiceScreen";
import Home from "./components/Home";
import Navbar from "./components/Navbar";
import "./App.css";

const GenerateQuiz = lazy(() => import("./components/GenerateQuiz"));

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Suspense fallback={<p role="status">Loading quiz…</p>}>
          <Routes>
            <Route path="MathApp?">
              <Route index element={<Home />} />
              <Route path="choiceScreen" element={<ChoiceScreen />} />
              <Route path="quiz" element={<GenerateQuiz />} />
            </Route>
            <Route path="*" element={<div className="panel"><h1>Page not found</h1><Link to="/">Back to home</Link></div>} />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}
