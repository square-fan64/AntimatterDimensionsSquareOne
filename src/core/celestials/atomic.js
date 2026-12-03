export const Atomic = {
  displayName: "Atomic",
  possessiveName: "Atomic's",
  symbol: "⚛",

  get isUnlocked() {
    // Replace with your unlock condition
    return true;
  },

  initializeRun() {
    player.celestials.atomic.run = true;
  },

  get isRunning() {
    return Boolean(player.celestials.atomic?.run);
  },
};
