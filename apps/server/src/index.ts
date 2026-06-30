import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import {
  GameRuleError,
  addPlayer,
  applyAction,
  createGame,
  type Action,
  type GameState
} from "@crossroads/game-engine";
import cors from "cors";
import express from "express";
import { Server, type Socket } from "socket.io";

interface RoomReply {
  ok: boolean;
  error?: string;
  roomCode?: string;
  playerId?: string;
}

interface ActionReply {
  ok: boolean;
  error?: string;
}

interface ClientToServerEvents {
  "room:create": (payload: { playerName: string }, reply: (result: RoomReply) => void) => void;
  "room:join": (
    payload: { roomCode: string; playerName: string },
    reply: (result: RoomReply) => void
  ) => void;
  "game:action": (action: Action, reply: (result: ActionReply) => void) => void;
}

interface ServerToClientEvents {
  "room:state": (state: GameState) => void;
  "server:error": (message: string) => void;
}

interface SocketData {
  roomCode?: string;
  playerId?: string;
}

type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

const app = express();
const httpServer = createServer(app);
const clientOrigin = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
const port = Number(process.env.PORT ?? 3001);

app.use(cors({ origin: clientOrigin }));
app.use(express.json());

// Active rooms deliberately live only in memory for the MVP.
const rooms = new Map<string, GameState>();

const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(
  httpServer,
  {
    cors: { origin: clientOrigin, methods: ["GET", "POST"] }
  }
);

app.get("/health", (_request, response) => {
  response.json({ ok: true, activeRooms: rooms.size });
});

function makeToken(bytes: number): string {
  return randomBytes(bytes).toString("hex");
}

function makeRoomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  do {
    code = Array.from({ length: 5 }, () => alphabet[randomBytes(1)[0]! % alphabet.length]).join("");
  } while (rooms.has(code));
  return code;
}

function messageFor(error: unknown): string {
  if (error instanceof GameRuleError || error instanceof Error) {
    return error.message;
  }
  return "Something went wrong on the server.";
}

function isAction(value: unknown): value is Action {
  if (!value || typeof value !== "object" || !("type" in value)) {
    return false;
  }
  return ["START_GAME", "ROLL_DICE", "BUY_PROPERTY", "END_TURN"].includes(
    String((value as { type: unknown }).type)
  );
}

async function enterRoom(socket: GameSocket, roomCode: string, playerId: string): Promise<void> {
  if (socket.data.roomCode) {
    await socket.leave(socket.data.roomCode);
  }
  socket.data.roomCode = roomCode;
  socket.data.playerId = playerId;
  await socket.join(roomCode);
}

io.on("connection", (socket) => {
  socket.on("room:create", async ({ playerName }, reply) => {
    try {
      const roomCode = makeRoomCode();
      const playerId = makeToken(12);
      const state = createGame({ id: roomCode, host: { id: playerId, name: playerName } });
      rooms.set(roomCode, state);
      await enterRoom(socket, roomCode, playerId);
      reply({ ok: true, roomCode, playerId });
      io.to(roomCode).emit("room:state", state);
    } catch (error) {
      reply({ ok: false, error: messageFor(error) });
    }
  });

  socket.on("room:join", async ({ roomCode: rawRoomCode, playerName }, reply) => {
    try {
      const roomCode = rawRoomCode.trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room) {
        throw new GameRuleError("Room not found. Check the five-character code.");
      }

      const playerId = makeToken(12);
      const next = addPlayer(room, playerId, playerName);
      rooms.set(roomCode, next);
      await enterRoom(socket, roomCode, playerId);
      reply({ ok: true, roomCode, playerId });
      io.to(roomCode).emit("room:state", next);
    } catch (error) {
      reply({ ok: false, error: messageFor(error) });
    }
  });

  socket.on("game:action", (action, reply) => {
    try {
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) {
        throw new GameRuleError("Join a room before taking a game action.");
      }
      if (!isAction(action)) {
        throw new GameRuleError("Unknown game action.");
      }

      const room = rooms.get(roomCode);
      if (!room) {
        throw new GameRuleError("This room no longer exists.");
      }

      // The server supplies the authenticated socket player and random source.
      // Clients can request an action, but can never submit resulting state or dice values.
      const next = applyAction(room, playerId, { type: action.type });
      rooms.set(roomCode, next);
      reply({ ok: true });
      io.to(roomCode).emit("room:state", next);
    } catch (error) {
      reply({ ok: false, error: messageFor(error) });
    }
  });
});

httpServer.listen(port, () => {
  console.log(`Crossroads & Coin server listening on http://localhost:${port}`);
});
