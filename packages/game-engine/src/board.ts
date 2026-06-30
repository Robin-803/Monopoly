import type { BoardField, EventCard } from "./types.js";

// This board, its places, districts, and prices are original to Crossroads & Coin.
export const BOARD_FIELDS: BoardField[] = [
  { id: "lantern-gate", name: "Lantern Gate", type: "start", reward: 120 },
  { id: "mosslight-bakery", name: "Mosslight Bakery", type: "property", district: "Old Quarter", color: "#d18b47", price: 70, rent: 14 },
  { id: "copper-kettle-row", name: "Copper Kettle Row", type: "property", district: "Old Quarter", color: "#d18b47", price: 80, rent: 16 },
  { id: "dispatch-west", name: "Town Dispatch", type: "event", deck: "town-dispatch" },
  { id: "foxglove-workshop", name: "Foxglove Workshop", type: "property", district: "Maker Ward", color: "#66a3c7", price: 100, rent: 20 },
  { id: "bridge-repairs", name: "Bridge Repairs", type: "fee", amount: 45 },
  { id: "whistlewheel-foundry", name: "Whistlewheel Foundry", type: "property", district: "Maker Ward", color: "#66a3c7", price: 110, rent: 22 },
  { id: "moonwell-park", name: "Moonwell Park", type: "rest", description: "A quiet turn beside the silver pond." },
  { id: "cloudberry-market", name: "Cloudberry Market", type: "property", district: "Market Mile", color: "#d76892", price: 130, rent: 26 },
  { id: "juniper-arcade", name: "Juniper Arcade", type: "property", district: "Market Mile", color: "#d76892", price: 140, rent: 28 },
  { id: "dispatch-north", name: "Town Dispatch", type: "event", deck: "town-dispatch" },
  { id: "paper-moon-theatre", name: "Paper Moon Theatre", type: "property", district: "Market Mile", color: "#d76892", price: 155, rent: 31 },
  { id: "sunclock-square", name: "Sunclock Square", type: "rest", description: "Street musicians fill the square." },
  { id: "starling-observatory", name: "Starling Observatory", type: "property", district: "High Garden", color: "#e4b948", price: 175, rent: 35 },
  { id: "glasswing-terrace", name: "Glasswing Terrace", type: "property", district: "High Garden", color: "#e4b948", price: 185, rent: 37 },
  { id: "clocktower-upkeep", name: "Clocktower Upkeep", type: "fee", amount: 70 },
  { id: "raincatcher-court", name: "Raincatcher Court", type: "property", district: "High Garden", color: "#e4b948", price: 200, rent: 40 },
  { id: "dispatch-east", name: "Town Dispatch", type: "event", deck: "town-dispatch" },
  { id: "aurora-bathhouse", name: "Aurora Bathhouse", type: "property", district: "River Crown", color: "#6ba979", price: 220, rent: 44 },
  { id: "rooftop-orchard", name: "Rooftop Orchard", type: "rest", description: "The city looks kinder from up here." },
  { id: "nightjar-promenade", name: "Nightjar Promenade", type: "property", district: "River Crown", color: "#6ba979", price: 240, rent: 48 },
  { id: "opal-ferry-house", name: "Opal Ferry House", type: "property", district: "River Crown", color: "#6ba979", price: 255, rent: 51 },
  { id: "dispatch-south", name: "Town Dispatch", type: "event", deck: "town-dispatch" },
  { id: "comet-hall", name: "Comet Hall", type: "property", district: "River Crown", color: "#6ba979", price: 280, rent: 56 }
];

// Card copy and effects are original. Positive amounts are received; negative amounts are paid.
export const TOWN_DISPATCH_CARDS: EventCard[] = [
  { id: "mural-grant", title: "A Brighter Wall", text: "Your neighborhood mural wins a civic grant. Receive 70 coins.", amount: 70 },
  { id: "bicycle-rack", title: "Loose Spokes", text: "Help repair the shared bicycle rack. Pay 35 coins.", amount: -35 },
  { id: "night-market", title: "After-Dark Crowd", text: "Your late-night market stall is a hit. Receive 50 coins.", amount: 50 },
  { id: "greenhouse-glass", title: "A Windy Afternoon", text: "Replace panes in the community greenhouse. Pay 40 coins.", amount: -40 },
  { id: "local-patron", title: "Small-Town Famous", text: "The local newsletter names you patron of the week. Receive 25 coins.", amount: 25 },
  { id: "footbridge-lanterns", title: "Lantern Fund", text: "Fund new lanterns along the footbridge. Pay 60 coins.", amount: -60 },
  { id: "recipe-prize", title: "Secret Ingredient", text: "Your cloudberry tart takes first prize. Receive 45 coins.", amount: 45 },
  { id: "runaway-awning", title: "Awning on the Loose", text: "A gust sends your shop awning sailing. Repairs cost 30 coins.", amount: -30 }
];
