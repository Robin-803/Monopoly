import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import {
  getAvailableActions,
  type Action,
  type BoardField,
  type GameState,
  type Player,
  type PropertyField
} from "@crossroads/game-engine";
import { io, type Socket } from "socket.io-client";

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

interface ServerToClientEvents {
  "room:state": (state: GameState) => void;
  "server:error": (message: string) => void;
}

interface ClientToServerEvents {
  "room:create": (payload: { playerName: string }, reply: (result: RoomReply) => void) => void;
  "room:join": (
    payload: { roomCode: string; playerName: string },
    reply: (result: RoomReply) => void
  ) => void;
  "game:action": (action: Action, reply: (result: ActionReply) => void) => void;
}

interface Session {
  roomCode: string;
  playerId: string;
}

const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  import.meta.env.VITE_SERVER_URL ?? "http://localhost:3001",
  { autoConnect: true }
);

const playerColors = ["#e85d4a", "#2d78b7", "#e6a72f", "#7b5eb5", "#29966f", "#d95f98"];

function boardGridPosition(index: number): CSSProperties {
  if (index <= 6) return { gridRow: 1, gridColumn: index + 1 };
  if (index <= 12) return { gridRow: index - 5, gridColumn: 7 };
  if (index <= 18) return { gridRow: 7, gridColumn: 19 - index };
  return { gridRow: 25 - index, gridColumn: 1 };
}

function ownerOf(game: GameState, propertyId: string): Player | undefined {
  return game.players.find((player) => player.propertyIds.includes(propertyId));
}

function Board({ game }: { game: GameState }) {
  return (
    <section className="board-shell" aria-label="Crossroads & Coin board">
      <div className="board">
        {game.board.map((field, index) => {
          const playersHere = game.players.filter((player) => !player.bankrupt && player.position === index);
          const owner = field.type === "property" ? ownerOf(game, field.id) : undefined;
          const fieldStyle = {
            ...boardGridPosition(index),
            "--field-color": field.type === "property" ? field.color : undefined
          } as CSSProperties;

          return (
            <article
              className={`board-field field-${field.type}`}
              style={fieldStyle}
              key={field.id}
              title={fieldDescription(field, owner)}
            >
              <span className="field-index">{index}</span>
              {field.type === "property" && <span className="district-stripe" />}
              <strong>{field.name}</strong>
              <small>{fieldLabel(field, owner)}</small>
              <div className="tokens">
                {playersHere.map((player) => {
                  const playerIndex = game.players.findIndex((candidate) => candidate.id === player.id);
                  return (
                    <span
                      className="token"
                      style={{ backgroundColor: playerColors[playerIndex % playerColors.length] }}
                      title={player.name}
                      key={player.id}
                    >
                      {player.name.slice(0, 1).toUpperCase()}
                    </span>
                  );
                })}
              </div>
            </article>
          );
        })}

        <div className="board-center">
          <p className="eyebrow">A city of small fortunes</p>
          <h2>Crossroads <span>&amp;</span> Coin</h2>
          {game.status === "lobby" ? (
            <p>Waiting for the host to open the city gates.</p>
          ) : game.status === "finished" ? (
            <p className="turn-callout">{game.players.find((player) => player.id === game.winnerId)?.name} wins!</p>
          ) : (
            <>
              <p className="turn-callout">
                {game.players.find((player) => player.id === game.currentPlayerId)?.name}'s turn
              </p>
              {game.lastRoll && (
                <div className="dice" aria-label={`Dice: ${game.lastRoll[0]} and ${game.lastRoll[1]}`}>
                  <span>{game.lastRoll[0]}</span><span>{game.lastRoll[1]}</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function fieldLabel(field: BoardField, owner: Player | undefined): string {
  switch (field.type) {
    case "start": return `Pass: +${field.reward}`;
    case "property": return owner ? `Owned by ${owner.name}` : `${field.price} · rent ${field.rent}`;
    case "fee": return `Pay ${field.amount}`;
    case "event": return "Draw a card";
    case "rest": return "Take a breath";
  }
}

function fieldDescription(field: BoardField, owner: Player | undefined): string {
  if (field.type === "property") {
    return `${field.name}, ${field.district}. Costs ${field.price}; rent ${field.rent}.${owner ? ` Owned by ${owner.name}.` : ""}`;
  }
  return fieldLabel(field, owner);
}

function PlayerPanel({ game, playerId }: { game: GameState; playerId: string }) {
  return (
    <section className="panel player-panel">
      <div className="panel-heading">
        <p className="eyebrow">City ledgers</p>
        <span>{game.players.filter((player) => !player.bankrupt).length} active</span>
      </div>
      <div className="player-list">
        {game.players.map((player, index) => {
          const active = player.id === game.currentPlayerId && game.status === "active";
          return (
            <div className={`player-row ${active ? "is-current" : ""} ${player.bankrupt ? "is-bankrupt" : ""}`} key={player.id}>
              <span className="player-dot" style={{ backgroundColor: playerColors[index % playerColors.length] }} />
              <div>
                <strong>{player.name}{player.id === playerId ? " (you)" : ""}</strong>
                <small>{player.propertyIds.length} deed{player.propertyIds.length === 1 ? "" : "s"}</small>
              </div>
              <b>{player.bankrupt ? "Bankrupt" : `${player.money} ¢`}</b>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function DeedPanel({ game, playerId }: { game: GameState; playerId: string }) {
  const player = game.players.find((candidate) => candidate.id === playerId);
  const properties = (player?.propertyIds ?? [])
    .map((id) => game.board.find((field): field is PropertyField => field.id === id && field.type === "property"))
    .filter((field): field is PropertyField => Boolean(field));

  return (
    <section className="panel deed-panel">
      <p className="eyebrow">Your places</p>
      {properties.length === 0 ? (
        <p className="empty-copy">No deeds yet. The city is young.</p>
      ) : (
        <div className="deed-list">
          {properties.map((property) => (
            <div className="deed" style={{ borderLeftColor: property.color }} key={property.id}>
              <strong>{property.name}</strong><span>rent {property.rent}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function GameLog({ game }: { game: GameState }) {
  return (
    <section className="panel log-panel">
      <p className="eyebrow">Town chronicle</p>
      <ol>
        {[...game.events].reverse().slice(0, 9).map((event) => <li key={event.id}>{event.message}</li>)}
      </ol>
    </section>
  );
}

function ActionPanel({
  game,
  playerId,
  busy,
  onAction
}: {
  game: GameState;
  playerId: string;
  busy: boolean;
  onAction: (type: Action["type"]) => void;
}) {
  const actions = getAvailableActions(game, playerId);
  const pending = game.board.find((field) => field.id === game.pendingPropertyId);

  return (
    <section className="action-panel">
      {game.status === "lobby" && <p>Share the room code. The host can begin with 2–6 players.</p>}
      {pending?.type === "property" && game.currentPlayerId === playerId && (
        <p><strong>{pending.name}</strong> is available for {pending.price} coins.</p>
      )}
      {actions.length === 0 && game.status === "active" && (
        <p>{game.currentPlayerId === playerId ? "The city is resolving your move…" : "Waiting for the current player."}</p>
      )}
      <div className="action-buttons">
        {actions.map((action) => (
          <button
            className={action === "END_TURN" ? "button secondary" : "button"}
            disabled={busy}
            onClick={() => onAction(action)}
            key={action}
          >
            {actionLabel(action, game.phase)}
          </button>
        ))}
      </div>
    </section>
  );
}

function actionLabel(action: Action["type"], phase: GameState["phase"]): string {
  if (action === "START_GAME") return "Start the game";
  if (action === "ROLL_DICE") return "Roll the dice";
  if (action === "BUY_PROPERTY") return "Buy this place";
  return phase === "propertyDecision" ? "Pass on it" : "End turn";
}

function Welcome({
  connected,
  busy,
  error,
  onCreate,
  onJoin
}: {
  connected: boolean;
  busy: boolean;
  error: string;
  onCreate: (name: string) => void;
  onJoin: (name: string, roomCode: string) => void;
}) {
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");

  function submitCreate(event: FormEvent) {
    event.preventDefault();
    onCreate(name);
  }

  function submitJoin(event: FormEvent) {
    event.preventDefault();
    onJoin(name, roomCode);
  }

  return (
    <main className="welcome">
      <div className="welcome-card">
        <p className="eyebrow">A new board game for old friends</p>
        <h1>Crossroads <span>&amp;</span> Coin</h1>
        <p className="intro">Roll through a peculiar little city, buy its brightest corners, and try to keep your purse from echoing.</p>
        <label>
          Your name
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={24} placeholder="e.g. Rowan" autoFocus />
        </label>
        <div className="welcome-actions">
          <form onSubmit={submitCreate}>
            <button className="button" disabled={busy || !connected || !name.trim()}>Create a room</button>
          </form>
          <span className="or">or</span>
          <form className="join-form" onSubmit={submitJoin}>
            <input
              className="code-input"
              value={roomCode}
              onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
              maxLength={5}
              placeholder="ROOM CODE"
              aria-label="Room code"
            />
            <button className="button secondary" disabled={busy || !connected || !name.trim() || roomCode.length !== 5}>Join</button>
          </form>
        </div>
        {!connected && <p className="notice">Connecting to the game server…</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
      <p className="footer-note">2–6 players · live in your browser · one shared city</p>
    </main>
  );
}

export function App() {
  const [connected, setConnected] = useState(socket.connected);
  const [session, setSession] = useState<Session | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onState = (state: GameState) => setGame(state);
    const onError = (message: string) => setError(message);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("room:state", onState);
    socket.on("server:error", onError);
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("room:state", onState);
      socket.off("server:error", onError);
    };
  }, []);

  const me = useMemo(
    () => game?.players.find((player) => player.id === session?.playerId),
    [game, session]
  );

  function finishRoomRequest(reply: RoomReply) {
    setBusy(false);
    if (!reply.ok || !reply.roomCode || !reply.playerId) {
      setError(reply.error ?? "Could not enter the room.");
      return;
    }
    setError("");
    setSession({ roomCode: reply.roomCode, playerId: reply.playerId });
  }

  function createRoom(playerName: string) {
    setBusy(true);
    setError("");
    socket.emit("room:create", { playerName }, finishRoomRequest);
  }

  function joinRoom(playerName: string, roomCode: string) {
    setBusy(true);
    setError("");
    socket.emit("room:join", { playerName, roomCode }, finishRoomRequest);
  }

  function takeAction(type: Action["type"]) {
    setBusy(true);
    setError("");
    socket.emit("game:action", { type }, (reply) => {
      setBusy(false);
      if (!reply.ok) setError(reply.error ?? "The action could not be completed.");
    });
  }

  if (!session || !game || !me) {
    return <Welcome connected={connected} busy={busy} error={error} onCreate={createRoom} onJoin={joinRoom} />;
  }

  return (
    <main className="game-page">
      <header className="topbar">
        <div>
          <p className="brand">Crossroads <span>&amp;</span> Coin</p>
          <p className="connection"><i className={connected ? "online" : ""} />{connected ? "Connected" : "Reconnecting"}</p>
        </div>
        <div className="room-code">
          <small>Room code</small>
          <strong>{session.roomCode}</strong>
        </div>
      </header>

      {error && <p className="error floating-error" role="alert">{error}</p>}
      <div className="game-layout">
        <Board game={game} />
        <aside className="sidebar">
          <PlayerPanel game={game} playerId={session.playerId} />
          <ActionPanel game={game} playerId={session.playerId} busy={busy || !connected} onAction={takeAction} />
          <DeedPanel game={game} playerId={session.playerId} />
          <GameLog game={game} />
        </aside>
      </div>
    </main>
  );
}
