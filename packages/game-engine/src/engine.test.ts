import { describe, expect, it } from "vitest";
import {
  GameRuleError,
  STARTING_MONEY,
  addPlayer,
  applyRent,
  buyProperty,
  checkBankruptcy,
  createGame,
  endTurn,
  getAvailableActions,
  rollDice,
  startGame,
  type GameState,
  type RandomSource
} from "./index.js";

const host = { id: "p1", name: "Ari" };

function lobby(): GameState {
  return addPlayer(createGame({ id: "ROOM", host }), "p2", "Bo");
}

function activeGame(): GameState {
  return startGame(lobby(), host.id);
}

function randomSequence(...values: number[]): RandomSource {
  let index = 0;
  return () => values[index++] ?? 0;
}

describe("room and game setup", () => {
  it("creates a lobby with the host and original board", () => {
    const state = createGame({ id: "ROOM", host });

    expect(state.players).toHaveLength(1);
    expect(state.players[0]?.money).toBe(STARTING_MONEY);
    expect(state.board).toHaveLength(24);
    expect(state.board[0]?.name).toBe("Lantern Gate");
    expect(state.phase).toBe("lobby");
  });

  it("requires the host and at least two players to start", () => {
    const onePlayer = createGame({ id: "ROOM", host });

    expect(() => startGame(onePlayer, host.id)).toThrow(GameRuleError);
    expect(() => startGame(lobby(), "p2")).toThrow("Only the host");
    expect(startGame(lobby(), host.id).currentPlayerId).toBe(host.id);
  });
});

describe("turn rules", () => {
  it("rolls two dice, moves, and offers an unowned property", () => {
    const state = activeGame();
    const next = rollDice(state, host.id, randomSequence(0, 0));

    expect(next.lastRoll).toEqual([1, 1]);
    expect(next.players[0]?.position).toBe(2);
    expect(next.pendingPropertyId).toBe("copper-kettle-row");
    expect(next.phase).toBe("propertyDecision");
    expect(getAvailableActions(next, host.id)).toEqual(["BUY_PROPERTY", "END_TURN"]);
  });

  it("buys a property without mutating the previous state", () => {
    const landed = rollDice(activeGame(), host.id, randomSequence(0, 0));
    const bought = buyProperty(landed, host.id);

    expect(landed.players[0]?.propertyIds).toEqual([]);
    expect(bought.players[0]?.propertyIds).toEqual(["copper-kettle-row"]);
    expect(bought.players[0]?.money).toBe(STARTING_MONEY - 80);
    expect(bought.phase).toBe("turnEnd");
  });

  it("allows a player to decline a purchase and advances the turn", () => {
    const landed = rollDice(activeGame(), host.id, randomSequence(0, 0));
    const next = endTurn(landed, host.id);

    expect(next.currentPlayerId).toBe("p2");
    expect(next.phase).toBe("roll");
    expect(next.events.at(-2)?.type).toBe("propertyDeclined");
  });

  it("awards money for crossing Lantern Gate", () => {
    const state = activeGame();
    const nearEnd: GameState = {
      ...state,
      players: state.players.map((player) =>
        player.id === host.id ? { ...player, position: 23 } : player
      )
    };
    const next = rollDice(nearEnd, host.id, randomSequence(0, 0));

    expect(next.players[0]?.position).toBe(1);
    expect(next.players[0]?.money).toBe(STARTING_MONEY + 120);
  });
});

describe("payments and bankruptcy", () => {
  it("pays rent to another property's owner", () => {
    const bought = buyProperty(rollDice(activeGame(), host.id, randomSequence(0, 0)), host.id);
    const secondTurn = endTurn(bought, host.id);
    const afterRent = rollDice(secondTurn, "p2", randomSequence(0, 0));

    expect(afterRent.players.find((player) => player.id === "p2")?.money).toBe(STARTING_MONEY - 16);
    expect(afterRent.players.find((player) => player.id === host.id)?.money).toBe(STARTING_MONEY - 80 + 16);
    expect(afterRent.phase).toBe("turnEnd");
  });

  it("marks a player bankrupt when rent exceeds available money", () => {
    const state = activeGame();
    const prepared: GameState = {
      ...state,
      players: state.players.map((player) => {
        if (player.id === host.id) return { ...player, propertyIds: ["copper-kettle-row"] };
        return { ...player, money: 5 };
      })
    };

    expect(checkBankruptcy(prepared, "p2", 16)).toBe(true);
    const result = applyRent(prepared, "p2", host.id, 16);
    expect(result.players.find((player) => player.id === "p2")?.bankrupt).toBe(true);
    expect(result.players.find((player) => player.id === host.id)?.money).toBe(STARTING_MONEY + 5);
    expect(result.status).toBe("finished");
    expect(result.winnerId).toBe(host.id);
  });

  it("draws a deterministic original dispatch card", () => {
    const state = activeGame();
    // Dice 1 + 2 lands on Town Dispatch; the third value draws the first card.
    const next = rollDice(state, host.id, randomSequence(0, 0.2, 0));

    expect(next.players[0]?.money).toBe(STARTING_MONEY + 70);
    expect(next.events.some((event) => event.message.includes("A Brighter Wall"))).toBe(true);
  });
});
