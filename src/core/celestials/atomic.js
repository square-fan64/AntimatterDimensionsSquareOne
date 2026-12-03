export const Atomic = {
  displayName: "Atomic",
  possessiveName: "Atomic's",
  symbol: "⚛",

  get isUnlocked() {
    return Currency.antimatter.gte(1e10);
  },

  initializeRun() {
    player.celestials.atomic.run = true;
  },

  get isRunning() {
    return Boolean(player.celestials.atomic?.run);
  },
};
import { Quotes } from "./quotes";

export const Atomic = {
  // existing properties...
  quotes: Quotes.atomic,
  // existing properties...
};
