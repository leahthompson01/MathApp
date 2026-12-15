import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App";

const { io } = vi.hoisted(() => ({ io: vi.fn() }));
vi.mock("socket.io-client", () => ({ io }));

const question = {
  question: "What is 2 + 2?",
  rightAnswer: 4,
  answerChoices: { a: 2, b: 4 },
};
const people = [{ username: "Ada Lovelace" }, { username: "Grace" }];
const calculusQuestion = {
  question: "What is the derivative of 2x² at x = 3?",
  rightAnswer: 12,
  answerChoices: [4, 6, 18, 12],
};

let fetchMock;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function open(path = "/") {
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
  return userEvent.setup();
}

function respond(body) {
  return Promise.resolve({ ok: true, json: async () => body });
}

function mockSocket() {
  const handlers = new Map();
  const socket = {
    connected: true,
    once: (event, handler) => handlers.set(event, handler),
    on: (event, handler) => handlers.set(event, handler),
    emit: vi.fn(),
    trigger: (event, data) => handlers.get(event)?.(data),
    off: vi.fn(() => handlers.clear()),
    connect: vi.fn(() => handlers.get("connect")()),
    disconnect: vi.fn(),
  };
  io.mockReturnValue(socket);
  return socket;
}

it("links from the legacy home URL to playable solo calculus without contacting an API", async () => {
  const user = open("/MathApp/");
  expect(screen.getByRole("main")).toBeTruthy();
  await user.click(screen.getByRole("link", { name: "Get started" }));
  await user.click(screen.getByRole("link", { name: "Calculus" }));
  expect(await screen.findByRole("heading", { name: "What is the derivative of 2x² at x = 3?" })).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(io).not.toHaveBeenCalled();
});

it("loads the backend's encoded arithmetic questions and submits a one-question quiz", async () => {
  fetchMock.mockImplementation(() => respond([JSON.stringify(question)]));
  const user = open("/choiceScreen");
  await user.click(screen.getByRole("link", { name: "Addition" }));
  expect(await screen.findByRole("heading", { name: question.question })).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/quiz\/addition$/), expect.objectContaining({ signal: expect.any(AbortSignal) }));
  expect(screen.getByRole("button", { name: "Next" }).disabled).toBe(true);
  await user.click(screen.getByRole("button", { name: "4" }));
  await user.click(screen.getByRole("button", { name: "Submit quiz" }));
  expect(screen.getByRole("status").textContent).toBe("Your score: 1 / 1");
  expect(io).not.toHaveBeenCalled();
});

it("falls back to local arithmetic and reports multiplayer offline if the request is blocked", async () => {
  fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
  const user = open("/choiceScreen");
  await user.click(screen.getByRole("link", { name: "Division" }));
  expect(await screen.findByRole("heading", { name: /What is \d+ ÷ \d+\?/ })).toBeTruthy();
  expect(screen.getByRole("status").textContent).toContain("Multiplayer is unavailable");
  expect(io).not.toHaveBeenCalled();
});

it("reports that hosting is offline when the API rejects access", async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 401 });
  const user = open("/choiceScreen");
  await user.type(screen.getByLabelText("Your username"), "Grace");
  await user.click(screen.getByRole("button", { name: "Host Addition" }));
  expect((await screen.findByRole("alert")).textContent).toContain("Multiplayer is offline");
  expect(io).not.toHaveBeenCalled();
});

it("reports that hosting is offline if the quiz loads but the socket fails", async () => {
  const socket = mockSocket();
  fetchMock.mockImplementation(() => respond([question]));
  const user = open("/choiceScreen");
  await user.type(screen.getByLabelText("Your username"), "Grace");
  await user.click(screen.getByRole("button", { name: "Host Addition" }));
  await waitFor(() => expect(socket.connect).toHaveBeenCalledOnce());
  await act(async () => socket.trigger("connect_error"));
  expect((await screen.findByRole("alert")).textContent).toContain("Multiplayer is offline");
});

it("publishes the host quiz once the room is assigned, submits a score and cleans up", async () => {
  const socket = mockSocket();
  fetchMock.mockImplementation((url) => respond(url.includes("/users/") ? people : [JSON.stringify(question)]));
  const user = open("/choiceScreen");
  const host = screen.getByRole("button", { name: "Host Addition" });
  expect(host.disabled).toBe(true);
  await user.type(screen.getByLabelText("Your username"), " Ada Lovelace ");
  await user.click(host);
  await waitFor(() => expect(socket.emit).toHaveBeenCalledWith("create_room", { username: "Ada Lovelace", operation: "addition" }));
  await act(async () => socket.trigger("message", "Ada Lovelace example-room"));
  expect(screen.getByText("example-room")).toBeTruthy();
  expect(socket.emit).toHaveBeenCalledWith("quiz_start", { msg: "example-room", quiz: [expect.objectContaining({ rightAnswer: 4 })] });
  await act(async () => socket.trigger("message", "Grace has joined the room"));
  expect(await screen.findByText("Grace")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "2" }));
  await user.click(screen.getByRole("button", { name: "Submit quiz" }));
  expect(socket.emit).toHaveBeenCalledWith("submit_quiz", { lobbyCode: "example-room", username: "Ada Lovelace", score: 0 });
  await act(async () => socket.trigger("all_submit", "Ada Lovelace:0,Grace:1"));
  expect(screen.getByRole("list", { name: "" }).firstElementChild.textContent).toBe("Grace: 1");
  await user.click(screen.getByRole("button", { name: "Leave lobby" }));
  expect(socket.emit).toHaveBeenCalledWith("leave", { username: "Ada Lovelace", room: "example-room" });
  expect(socket.off).toHaveBeenCalledOnce();
  expect(socket.disconnect).toHaveBeenCalledOnce();
});

it("starts a calculus lobby with the backend quiz and submits the graded answer", async () => {
  const socket = mockSocket();
  fetchMock.mockImplementation(() => respond([calculusQuestion]));
  const user = open("/choiceScreen");
  await user.type(screen.getByLabelText("Your username"), "Ada");
  await user.click(screen.getByRole("button", { name: "Host Calculus" }));
  await waitFor(() => expect(socket.emit).toHaveBeenCalledWith("create_room", { username: "Ada", operation: "calculus" }));
  expect(fetchMock).not.toHaveBeenCalled();
  await act(async () => socket.trigger("message", "Ada calculus-room"));
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/joinquiz\/calculus-room$/), expect.anything());
  expect(await screen.findByRole("heading", { name: calculusQuestion.question })).toBeTruthy();
  expect(socket.emit).not.toHaveBeenCalledWith("quiz_start", expect.anything());
  expect(io).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("button", { name: "12" }));
  await user.click(screen.getByRole("button", { name: "Submit quiz" }));
  expect(socket.emit).toHaveBeenCalledWith("submit_quiz", { lobbyCode: "calculus-room", username: "Ada", answers: [12] });
  await act(async () => socket.trigger("all_submit", "Ada:1,Grace:0"));
  expect(screen.getByRole("status").textContent).toBe("Your score: 1 / 1");
});

it("does not replace the shared calculus quiz if it cannot be fetched", async () => {
  const socket = mockSocket();
  fetchMock.mockResolvedValue({ ok: false, status: 404 });
  const user = open("/choiceScreen");
  await user.type(screen.getByLabelText("Your username"), "Ada");
  await user.click(screen.getByRole("button", { name: "Host Calculus" }));
  await waitFor(() => expect(socket.emit).toHaveBeenCalledWith("create_room", { username: "Ada", operation: "calculus" }));
  await act(async () => socket.trigger("message", "Ada calculus-room"));
  expect((await screen.findByRole("alert")).textContent).toContain("Multiplayer is offline");
  expect(socket.emit).not.toHaveBeenCalledWith("quiz_start", expect.anything());
  expect(screen.getByText("calculus-room")).toBeTruthy();
});

it("joins the same calculus quiz by room code and shows the multiplayer results", async () => {
  const socket = mockSocket();
  fetchMock.mockImplementation((url) => {
    if (url.includes("/users/")) return respond(people);
    if (url.includes("/lobby/")) return respond({ roomId: "calculus-room", topic: "calculus" });
    return respond([calculusQuestion]);
  });
  const user = open();
  await user.type(screen.getByLabelText("Username"), "Grace");
  await user.type(screen.getByLabelText("Lobby code"), "calculus-room");
  await user.click(screen.getByRole("button", { name: "Join lobby" }));
  await waitFor(() => expect(socket.emit).toHaveBeenCalledWith("existing_room", { username: "Grace", lobbyCode: "calculus-room" }));
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/joinquiz\/calculus-room$/), expect.anything());
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/lobby\/calculus-room$/), expect.anything());
  await act(async () => socket.trigger("message", "Grace has joined the room"));
  expect(await screen.findByRole("heading", { name: calculusQuestion.question })).toBeTruthy();
  expect(screen.getByText("Calculus mission")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Calculus quiz" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "6" }));
  await user.click(screen.getByRole("button", { name: "Submit quiz" }));
  expect(socket.emit).toHaveBeenCalledWith("submit_quiz", { lobbyCode: "calculus-room", username: "Grace", answers: [6], score: 0 });
  await act(async () => socket.trigger("all_submit", "Ada:1,Grace:0"));
  expect(screen.getByRole("list", { name: "" }).textContent).toBe("Ada: 1Grace: 0");
});

it("infers calculus labels for a guest when the lobby topic is unavailable", async () => {
  const socket = mockSocket();
  fetchMock.mockImplementation((url) => {
    if (url.includes("/lobby/")) return Promise.resolve({ ok: false, status: 404 });
    return respond([calculusQuestion]);
  });
  const user = open();
  await user.type(screen.getByLabelText("Username"), "Grace");
  await user.type(screen.getByLabelText("Lobby code"), "calculus-room");
  await user.click(screen.getByRole("button", { name: "Join lobby" }));
  await act(async () => socket.trigger("message", "Grace has joined the room"));
  expect(await screen.findByText("Calculus mission")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Calculus quiz" })).toBeTruthy();
});

it("joins an existing room and waits for the server confirmation before opening its quiz", async () => {
  const socket = mockSocket();
  fetchMock.mockImplementation((url) => respond(url.includes("/users/") ? people : [question]));
  const user = open();
  await user.type(screen.getByLabelText("Username"), "Grace");
  await user.type(screen.getByLabelText("Lobby code"), " quiz-room ");
  await user.click(screen.getByRole("button", { name: "Join lobby" }));
  await waitFor(() => expect(socket.emit).toHaveBeenCalledWith("existing_room", { username: "Grace", lobbyCode: "quiz-room" }));
  expect(screen.getByRole("status").textContent).toBe("Loading quiz…");
  await act(async () => socket.trigger("message", "Grace has joined the room"));
  expect(await screen.findByText("quiz-room")).toBeTruthy();
  expect(await screen.findByRole("heading", { name: question.question })).toBeTruthy();
});

it("shows a useful error instead of joining an invalid lobby", async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 404 });
  const user = open();
  await user.type(screen.getByLabelText("Username"), "Grace");
  await user.type(screen.getByLabelText("Lobby code"), "wrong");
  await user.click(screen.getByRole("button", { name: "Join lobby" }));
  expect((await screen.findByRole("alert")).textContent).toContain("Check the code");
  expect(io).not.toHaveBeenCalled();
});

it("offers a way back when the quiz route is opened without a selection", async () => {
  open("/quiz");
  expect(await screen.findByRole("heading", { name: "Choose a quiz first" })).toBeTruthy();
});
