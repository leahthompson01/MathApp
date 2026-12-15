import { io } from "socket.io-client";

const apiUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/+$/, "");

async function get(path, signal) {
  const response = await fetch(`${apiUrl}${path}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
  });
  if (!response.ok) throw Object.assign(new Error(`API returned ${response.status}`), { status: response.status });
  return response.json();
}

export async function getQuestions({ operation, room }, signal) {
  const path = room ? `/joinquiz/${encodeURIComponent(room)}` : `/quiz/${encodeURIComponent(operation)}`;
  const data = await get(path, signal);
  if (!Array.isArray(data) || !data.length) throw new Error("No questions available");
  return data.map((entry) => {
    const { question, rightAnswer, answerChoices } = typeof entry === "string" ? JSON.parse(entry) : entry;
    return { question, rightAnswer, answerChoices: Object.values(answerChoices) };
  });
}

const topics = new Set(["addition", "subtraction", "multiplication", "division", "calculus"]);

export async function getLobby(room, signal) {
  const lobby = await get(`/lobby/${encodeURIComponent(room)}`, signal);
  if (!topics.has(lobby?.topic)) throw new Error("No lobby topic available");
  return lobby;
}

export function getUsers(room, signal) {
  return get(`/users/${encodeURIComponent(room)}`, signal);
}

export function createSocket() {
  return io(apiUrl, { autoConnect: false, reconnection: false });
}

export function roomCodeFrom(message, username) {
  if (typeof message !== "string" || !message.startsWith(`${username} `)) return null;
  const room = message.slice(username.length + 1);
  return /^\S+$/.test(room) ? room : null;
}

export function parseResults(data) {
  if (typeof data !== "string" || !data) return [];
  return data.split(",").map((entry) => {
    const [username, score] = entry.split(":");
    return { username, score: Number(score) };
  }).sort((a, b) => b.score - a.score);
}
