import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { createSocket, getLobby, getQuestions, getUsers, parseResults, roomCodeFrom } from "../api";
import { arithmeticQuestions, calculusQuestions, gradeQuiz } from "../quiz";

const offlineMessage = "Multiplayer is offline. Solo practice is still available.";

function inferTopic(questions) {
  const text = questions.map(({ question }) => question).join(" ").toLowerCase();
  if (/derivative|integral/.test(text)) return "calculus";
  if (text.includes("÷")) return "division";
  if (text.includes("×")) return "multiplication";
  if (text.includes("−")) return "subtraction";
  if (text.includes("+")) return "addition";
  return null;
}

export default function GenerateQuiz() {
  const { key, state } = useLocation();
  if (!state?.operation && !state?.room) {
    return <section className="panel"><h1>Choose a quiz first</h1><Link to="/choiceScreen">See quizzes</Link></section>;
  }
  return <Quiz key={key} {...state} />;
}

function Quiz({ operation, room, username, mode }) {
  const navigate = useNavigate();
  const multiplayer = mode === "host" || mode === "join";
  const soloCalculus = operation === "calculus" && !multiplayer;
  const hostsCalculus = mode === "host" && operation === "calculus";
  const [questions, setQuestions] = useState(() => soloCalculus ? calculusQuestions() : null);
  const lobbyQuestions = hostsCalculus ? null : questions;
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [roomCode, setRoomCode] = useState(null);
  const [users, setUsers] = useState([]);
  const [results, setResults] = useState([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [score, setScore] = useState(null);
  const [topic, setTopic] = useState(operation ?? null);
  const socketRef = useRef(null);

  useEffect(() => {
    if (soloCalculus || hostsCalculus) return;
    const controller = new AbortController();
    if (room && !operation) {
      getLobby(room, controller.signal).then((lobby) => {
        if (!controller.signal.aborted) setTopic(lobby.topic);
      }).catch(() => {});
    }
    getQuestions({ operation, room }, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      setQuestions(data);
      if (!operation) setTopic((current) => current ?? inferTopic(data));
    }).catch((failure) => {
      if (controller.signal.aborted) return;
      if (room && failure.status === 404) {
        setError("Couldn't load that lobby. Check the code and ask the host if the quiz is ready.");
      } else if (multiplayer) {
        setError(offlineMessage);
      } else {
        setOffline(true);
        setQuestions(arithmeticQuestions(operation));
      }
    });
    return () => controller.abort();
  }, [hostsCalculus, multiplayer, operation, room, soloCalculus]);

  useEffect(() => {
    if (!multiplayer || (!hostsCalculus && !lobbyQuestions)) return;
    const socket = createSocket();
    const controller = new AbortController();
    socketRef.current = socket;
    let activeRoom;

    function refreshUsers() {
      if (activeRoom) {
        getUsers(activeRoom, controller.signal).then((people) => {
          if (!controller.signal.aborted && Array.isArray(people)) setUsers(people);
        }).catch(() => {});
      }
    }

    socket.once("connect", () => {
      if (mode === "host") socket.emit("create_room", { username, operation });
      else socket.emit("existing_room", { username, lobbyCode: room });
    });
    socket.on("message", (message) => {
      const createdRoom = roomCodeFrom(message, username);
      if (mode === "host" && !activeRoom && createdRoom) {
        window.clearTimeout(timeout);
        activeRoom = createdRoom;
        setRoomCode(createdRoom);
        setUsers([{ username }]);
        if (hostsCalculus) {
          getQuestions({ room: createdRoom }, controller.signal).then((data) => {
            if (!controller.signal.aborted) setQuestions(data);
          }).catch(() => {
            if (!controller.signal.aborted) setError(offlineMessage);
          });
        } else {
          socket.emit("quiz_start", { msg: createdRoom, quiz: lobbyQuestions });
        }
      } else {
        if (mode === "join" && message === `${username} has joined the room`) {
          window.clearTimeout(timeout);
          activeRoom = room;
          setRoomCode(room);
        }
        refreshUsers();
      }
    });
    socket.on("all_submit", (data) => setResults(parseResults(data)));
    socket.on("blank_quiz", () => {
      if (mode === "host" && activeRoom && lobbyQuestions) socket.emit("quiz_start", { msg: activeRoom, quiz: lobbyQuestions });
    });
    socket.on("connect_error", () => {
      window.clearTimeout(timeout);
      setError(offlineMessage);
    });
    socket.on("disconnect", () => setError("The lobby connection closed. Rejoin to continue."));
    const timeout = window.setTimeout(() => setError("Couldn't enter the lobby. Try again in a moment."), 10_000);
    socket.connect();

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
      if (activeRoom && socket.connected) socket.emit("leave", { username, room: activeRoom });
      socket.off();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [hostsCalculus, lobbyQuestions, mode, multiplayer, operation, room, username]);

  function submit() {
    const total = gradeQuiz(questions, answers);
    setScore(total);
    if (roomCode) {
      const submission = { lobbyCode: roomCode, username };
      if (!hostsCalculus) submission.score = total;
      if (hostsCalculus || mode === "join") submission.answers = questions.map((_, index) => answers[index]);
      socketRef.current?.emit("submit_quiz", submission);
    }
  }

  const question = questions?.[index];
  const submitted = score !== null;
  const reportedScore = results.find((result) => result.username === username)?.score ?? score;
  const ready = !multiplayer || roomCode;
  const topicName = topic ? `${topic[0].toUpperCase()}${topic.slice(1)}` : null;

  return (
    <div className={multiplayer ? "layout" : undefined}>
      <section className="panel quiz-panel">
        <div className="quiz-topline">
          <span className="quiz-label">{topicName ? `${topicName} mission` : "Math mission"}</span>
          {questions && <div className="progress-track" aria-hidden="true"><div className="progress-fill" style={{ width: `${((index + 1) / questions.length) * 100}%` }} /></div>}
        </div>
        <h1>{topicName ? `${topicName} quiz` : "Math quiz"}</h1>
        {offline && <p className="status-card" role="status">You're practicing offline. Multiplayer is unavailable.</p>}
        {error ? <p className="error-card" role="alert">{error}</p> : !question || !ready ? <p role="status">Loading quiz…</p> : (
          <>
            {submitted && <p className="status-card" role="status">Your score: {reportedScore} / {questions.length}</p>}
            <p>Question {index + 1} of {questions.length}</p>
            <div className="question-card"><h2>{question.question}</h2></div>
            <div className="answerChoices" role="group" aria-label="Answer choices">
              {question.answerChoices.map((answer) => (
                <button
                  key={answer}
                  className={submitted && answer === question.rightAnswer ? "correct" : submitted && answers[index] === answer ? "incorrect" : undefined}
                  aria-pressed={answers[index] === answer}
                  disabled={submitted}
                  onClick={() => setAnswers((previous) => ({ ...previous, [index]: answer }))}
                >
                  {answer}
                  {submitted && answer === question.rightAnswer && " (correct)"}
                  {submitted && answers[index] === answer && " (your choice)"}
                </button>
              ))}
            </div>
            <div className="quizButtons">
              <button disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</button>
              <button disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>Next</button>
              {!submitted && <button disabled={Object.keys(answers).length !== questions.length} onClick={submit}>Submit quiz</button>}
            </div>
          </>
        )}
        {(!multiplayer || error) && <p><Link to="/choiceScreen">Back to quizzes</Link></p>}
      </section>
      {multiplayer && (
        <aside className="panel lobby">
          <h2>Lobby</h2>
          {roomCode && <p>Lobby code: <strong className="lobby-code">{roomCode}</strong></p>}
          {!!users.length && <ul className="players-list" aria-label="Players">{users.map((user) => <li key={user.username}>{user.username}</li>)}</ul>}
          {!!results.length && (
            <>
              <h3>Results</h3>
              <ol className="results-list">{results.map((result) => <li key={result.username}>{result.username}: {result.score}</li>)}</ol>
            </>
          )}
          <button onClick={() => navigate("/")}>Leave lobby</button>
        </aside>
      )}
    </div>
  );
}
