export type PlayerId = string;
export type PropertyId = string;

export type GameStatus = "lobby" | "active" | "finished";

export type GamePhase =
  | "lobby"
  | "roll"
  | "propertyDecision"
  | "turnEnd"
  | "gameOver";

interface BaseField {
  id: string;
  name: string;
}

export interface StartField extends BaseField {
  type: "start";
  reward: number;
}

export interface PropertyField extends BaseField {
  type: "property";
  district: string;
  color: string;
  price: number;
  rent: number;
}

export interface EventField extends BaseField {
  type: "event";
  deck: "town-dispatch";
}

export interface FeeField extends BaseField {
  type: "fee";
  amount: number;
}

export interface RestField extends BaseField {
  type: "rest";
  description: string;
}

export type BoardField =
  | StartField
  | PropertyField
  | EventField
  | FeeField
  | RestField;

export interface EventCard {
  id: string;
  title: string;
  text: string;
  amount: number;
}

export interface Player {
  id: PlayerId;
  name: string;
  money: number;
  position: number;
  propertyIds: PropertyId[];
  bankrupt: boolean;
}

export type GameEventType =
  | "gameCreated"
  | "playerJoined"
  | "gameStarted"
  | "turnStarted"
  | "diceRolled"
  | "passedStart"
  | "landed"
  | "propertyBought"
  | "propertyDeclined"
  | "rentPaid"
  | "feePaid"
  | "cardDrawn"
  | "bankrupt"
  | "gameWon";

export interface GameEvent {
  id: number;
  type: GameEventType;
  message: string;
}

export type Action =
  | { type: "START_GAME" }
  | { type: "ROLL_DICE" }
  | { type: "BUY_PROPERTY" }
  | { type: "END_TURN" };

export interface GameState {
  id: string;
  hostId: PlayerId;
  status: GameStatus;
  phase: GamePhase;
  players: Player[];
  board: BoardField[];
  currentPlayerId: PlayerId | null;
  turnNumber: number;
  lastRoll: [number, number] | null;
  pendingPropertyId: PropertyId | null;
  winnerId: PlayerId | null;
  events: GameEvent[];
  nextEventId: number;
}

export interface CreateGameInput {
  id: string;
  host: {
    id: PlayerId;
    name: string;
  };
}

export type RandomSource = () => number;
