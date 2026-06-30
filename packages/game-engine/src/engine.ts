import { BOARD_FIELDS, TOWN_DISPATCH_CARDS } from "./board.js";
import type {
  Action,
  CreateGameInput,
  GameEventType,
  GameState,
  Player,
  PlayerId,
  PropertyField,
  RandomSource
} from "./types.js";

export const STARTING_MONEY = 700;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;

export class GameRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GameRuleError";
  }
}

function requireRule(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new GameRuleError(message);
  }
}

function cleanName(name: string): string {
  const value = name.trim();
  requireRule(value.length >= 1 && value.length <= 24, "Player names must be 1-24 characters.");
  return value;
}

function addEvent(state: GameState, type: GameEventType, message: string): GameState {
  return {
    ...state,
    events: [...state.events, { id: state.nextEventId, type, message }].slice(-80),
    nextEventId: state.nextEventId + 1
  };
}

function updatePlayer(state: GameState, playerId: PlayerId, update: (player: Player) => Player): GameState {
  return {
    ...state,
    players: state.players.map((player) => (player.id === playerId ? update(player) : player))
  };
}

function playerById(state: GameState, playerId: PlayerId): Player {
  const player = state.players.find((candidate) => candidate.id === playerId);
  requireRule(Boolean(player), "Player is not in this game.");
  return player as Player;
}

function propertyById(state: GameState, propertyId: string): PropertyField {
  const field = state.board.find((candidate) => candidate.id === propertyId);
  requireRule(field?.type === "property", "Property does not exist.");
  return field;
}

function propertyOwner(state: GameState, propertyId: string): Player | undefined {
  return state.players.find((player) => player.propertyIds.includes(propertyId));
}

export function createGame(input: CreateGameInput): GameState {
  requireRule(input.id.trim().length > 0, "A game id is required.");
  requireRule(input.host.id.trim().length > 0, "A host id is required.");

  const host: Player = {
    id: input.host.id,
    name: cleanName(input.host.name),
    money: STARTING_MONEY,
    position: 0,
    propertyIds: [],
    bankrupt: false
  };

  const state: GameState = {
    id: input.id,
    hostId: host.id,
    status: "lobby",
    phase: "lobby",
    players: [host],
    board: BOARD_FIELDS.map((field) => ({ ...field })),
    currentPlayerId: null,
    turnNumber: 0,
    lastRoll: null,
    pendingPropertyId: null,
    winnerId: null,
    events: [],
    nextEventId: 1
  };

  return addEvent(state, "gameCreated", `${host.name} created the room.`);
}

export function addPlayer(state: GameState, playerId: PlayerId, name: string): GameState {
  requireRule(state.status === "lobby", "The game has already started.");
  requireRule(state.players.length < MAX_PLAYERS, "The room is full.");
  requireRule(!state.players.some((player) => player.id === playerId), "Player is already in the room.");

  const normalizedName = cleanName(name);
  requireRule(
    !state.players.some((player) => player.name.toLocaleLowerCase() === normalizedName.toLocaleLowerCase()),
    "That player name is already taken in this room."
  );

  const player: Player = {
    id: playerId,
    name: normalizedName,
    money: STARTING_MONEY,
    position: 0,
    propertyIds: [],
    bankrupt: false
  };

  return addEvent(
    { ...state, players: [...state.players, player] },
    "playerJoined",
    `${player.name} joined the room.`
  );
}

export function startGame(state: GameState, playerId: PlayerId): GameState {
  requireRule(state.status === "lobby", "The game has already started.");
  requireRule(playerId === state.hostId, "Only the host can start the game.");
  requireRule(state.players.length >= MIN_PLAYERS, "At least 2 players are required.");

  const firstPlayer = state.players[0];
  requireRule(firstPlayer !== undefined, "The game has no players.");

  let next: GameState = {
    ...state,
    status: "active",
    phase: "roll",
    currentPlayerId: firstPlayer.id,
    turnNumber: 1
  };
  next = addEvent(next, "gameStarted", `The game started with ${state.players.length} players.`);
  return addEvent(next, "turnStarted", `${firstPlayer.name}'s turn began.`);
}

function nextDie(random: RandomSource): number {
  const sample = random();
  requireRule(Number.isFinite(sample), "Random source returned an invalid value.");
  return Math.max(1, Math.min(6, Math.floor(sample * 6) + 1));
}

function finishIfWinner(state: GameState): GameState {
  const remaining = state.players.filter((player) => !player.bankrupt);
  if (state.status === "active" && remaining.length === 1) {
    const winner = remaining[0] as Player;
    return addEvent(
      {
        ...state,
        status: "finished",
        phase: "gameOver",
        winnerId: winner.id,
        currentPlayerId: winner.id,
        pendingPropertyId: null
      },
      "gameWon",
      `${winner.name} won the game!`
    );
  }
  return state;
}

export function checkBankruptcy(state: GameState, playerId: PlayerId, amountDue: number): boolean {
  requireRule(amountDue >= 0, "Amount due cannot be negative.");
  return playerById(state, playerId).money < amountDue;
}

function bankruptPlayer(
  state: GameState,
  playerId: PlayerId,
  creditorId: PlayerId | null,
  reason: string
): GameState {
  const player = playerById(state, playerId);
  const finalPayment = player.money;
  let next = updatePlayer(state, playerId, (current) => ({
    ...current,
    money: 0,
    propertyIds: [],
    bankrupt: true
  }));

  if (creditorId) {
    next = updatePlayer(next, creditorId, (creditor) => ({
      ...creditor,
      money: creditor.money + finalPayment
    }));
  }

  next = addEvent(next, "bankrupt", `${player.name} could not cover ${reason} and is bankrupt.`);
  return finishIfWinner(next);
}

export function applyRent(
  state: GameState,
  payerId: PlayerId,
  ownerId: PlayerId,
  rent: number
): GameState {
  requireRule(rent >= 0, "Rent cannot be negative.");
  const payer = playerById(state, payerId);
  const owner = playerById(state, ownerId);
  requireRule(payer.id !== owner.id, "A player cannot pay rent to themselves.");

  if (checkBankruptcy(state, payerId, rent)) {
    return bankruptPlayer(state, payerId, ownerId, `${rent} coins in rent to ${owner.name}`);
  }

  let next = updatePlayer(state, payerId, (player) => ({ ...player, money: player.money - rent }));
  next = updatePlayer(next, ownerId, (player) => ({ ...player, money: player.money + rent }));
  return addEvent(next, "rentPaid", `${payer.name} paid ${rent} coins in rent to ${owner.name}.`);
}

function applyBankFee(state: GameState, playerId: PlayerId, amount: number, label: string): GameState {
  const player = playerById(state, playerId);
  if (checkBankruptcy(state, playerId, amount)) {
    return bankruptPlayer(state, playerId, null, `${amount} coins for ${label}`);
  }
  return addEvent(
    updatePlayer(state, playerId, (current) => ({ ...current, money: current.money - amount })),
    "feePaid",
    `${player.name} paid ${amount} coins for ${label}.`
  );
}

function drawTownDispatch(state: GameState, playerId: PlayerId, random: RandomSource): GameState {
  const index = Math.min(
    TOWN_DISPATCH_CARDS.length - 1,
    Math.max(0, Math.floor(random() * TOWN_DISPATCH_CARDS.length))
  );
  const card = TOWN_DISPATCH_CARDS[index];
  requireRule(card !== undefined, "The Town Dispatch deck is empty.");

  let next = addEvent(state, "cardDrawn", `${card.title}: ${card.text}`);
  if (card.amount >= 0) {
    return updatePlayer(next, playerId, (player) => ({ ...player, money: player.money + card.amount }));
  }
  next = applyBankFee(next, playerId, Math.abs(card.amount), card.title);
  return next;
}

function advanceTurn(state: GameState): GameState {
  requireRule(state.status === "active", "Turns cannot advance in an inactive game.");
  const currentIndex = state.players.findIndex((player) => player.id === state.currentPlayerId);
  requireRule(currentIndex >= 0, "Current player is missing.");

  for (let offset = 1; offset <= state.players.length; offset += 1) {
    const candidate = state.players[(currentIndex + offset) % state.players.length];
    if (candidate && !candidate.bankrupt) {
      return addEvent(
        {
          ...state,
          phase: "roll",
          currentPlayerId: candidate.id,
          turnNumber: state.turnNumber + 1,
          lastRoll: null,
          pendingPropertyId: null
        },
        "turnStarted",
        `${candidate.name}'s turn began.`
      );
    }
  }
  throw new GameRuleError("No active player is available for the next turn.");
}

function resolveLanding(state: GameState, playerId: PlayerId, random: RandomSource): GameState {
  const player = playerById(state, playerId);
  const field = state.board[player.position];
  requireRule(field !== undefined, "Player landed outside the board.");

  let next = addEvent(state, "landed", `${player.name} landed on ${field.name}.`);

  if (field.type === "property") {
    const owner = propertyOwner(next, field.id);
    if (!owner) {
      return { ...next, phase: "propertyDecision", pendingPropertyId: field.id };
    }
    if (owner.id === playerId) {
      return { ...next, phase: "turnEnd", pendingPropertyId: null };
    }
    next = applyRent(next, playerId, owner.id, field.rent);
  } else if (field.type === "fee") {
    next = applyBankFee(next, playerId, field.amount, field.name);
  } else if (field.type === "event") {
    next = drawTownDispatch(next, playerId, random);
  }

  if (next.status === "finished") {
    return next;
  }
  if (playerById(next, playerId).bankrupt) {
    return advanceTurn({ ...next, phase: "turnEnd" });
  }
  return { ...next, phase: "turnEnd", pendingPropertyId: null };
}

export function rollDice(state: GameState, playerId: PlayerId, random: RandomSource = Math.random): GameState {
  requireRule(state.status === "active", "The game is not active.");
  requireRule(state.phase === "roll", "Dice cannot be rolled right now.");
  requireRule(state.currentPlayerId === playerId, "It is not your turn.");

  const player = playerById(state, playerId);
  requireRule(!player.bankrupt, "A bankrupt player cannot roll.");

  const dice: [number, number] = [nextDie(random), nextDie(random)];
  const steps = dice[0] + dice[1];
  const destination = (player.position + steps) % state.board.length;
  const passedStart = player.position + steps >= state.board.length;

  let next = updatePlayer(state, playerId, (current) => ({ ...current, position: destination }));
  next = { ...next, lastRoll: dice };
  next = addEvent(next, "diceRolled", `${player.name} rolled ${dice[0]} + ${dice[1]} and moved ${steps} spaces.`);

  if (passedStart) {
    const start = state.board[0];
    requireRule(start?.type === "start", "The board must begin with a start field.");
    next = updatePlayer(next, playerId, (current) => ({ ...current, money: current.money + start.reward }));
    next = addEvent(next, "passedStart", `${player.name} passed ${start.name} and received ${start.reward} coins.`);
  }

  return resolveLanding(next, playerId, random);
}

export function buyProperty(state: GameState, playerId: PlayerId): GameState {
  requireRule(state.status === "active", "The game is not active.");
  requireRule(state.phase === "propertyDecision", "There is no property to buy right now.");
  requireRule(state.currentPlayerId === playerId, "It is not your turn.");
  requireRule(Boolean(state.pendingPropertyId), "There is no pending property.");

  const property = propertyById(state, state.pendingPropertyId as string);
  requireRule(!propertyOwner(state, property.id), "The property is already owned.");
  const player = playerById(state, playerId);
  requireRule(player.money >= property.price, "You do not have enough money for this property.");

  const next = updatePlayer(state, playerId, (current) => ({
    ...current,
    money: current.money - property.price,
    propertyIds: [...current.propertyIds, property.id]
  }));
  return addEvent(
    { ...next, phase: "turnEnd", pendingPropertyId: null },
    "propertyBought",
    `${player.name} bought ${property.name} for ${property.price} coins.`
  );
}

export function endTurn(state: GameState, playerId: PlayerId): GameState {
  requireRule(state.status === "active", "The game is not active.");
  requireRule(state.currentPlayerId === playerId, "It is not your turn.");
  requireRule(
    state.phase === "turnEnd" || state.phase === "propertyDecision",
    "The turn cannot end before the dice are rolled."
  );

  let next = state;
  if (state.phase === "propertyDecision" && state.pendingPropertyId) {
    const property = propertyById(state, state.pendingPropertyId);
    const player = playerById(state, playerId);
    next = addEvent(state, "propertyDeclined", `${player.name} declined to buy ${property.name}.`);
  }
  return advanceTurn({ ...next, pendingPropertyId: null });
}

export function getAvailableActions(state: GameState, playerId: PlayerId): Action["type"][] {
  if (state.status === "lobby") {
    return playerId === state.hostId && state.players.length >= MIN_PLAYERS ? ["START_GAME"] : [];
  }
  if (state.status !== "active" || state.currentPlayerId !== playerId) {
    return [];
  }
  if (state.phase === "roll") {
    return ["ROLL_DICE"];
  }
  if (state.phase === "propertyDecision") {
    const property = state.pendingPropertyId ? propertyById(state, state.pendingPropertyId) : null;
    const player = playerById(state, playerId);
    return property && player.money >= property.price ? ["BUY_PROPERTY", "END_TURN"] : ["END_TURN"];
  }
  return state.phase === "turnEnd" ? ["END_TURN"] : [];
}

export function applyAction(
  state: GameState,
  playerId: PlayerId,
  action: Action,
  random: RandomSource = Math.random
): GameState {
  switch (action.type) {
    case "START_GAME":
      return startGame(state, playerId);
    case "ROLL_DICE":
      return rollDice(state, playerId, random);
    case "BUY_PROPERTY":
      return buyProperty(state, playerId);
    case "END_TURN":
      return endTurn(state, playerId);
  }
}
