export const Atomic = {
  displayName: "Atomic",
  possessiveName: "Atomic's",
  get isUnlocked() {
    return player.celestials.atomic.unlocked || player.records.totalAntimatter.gte(DC.E10);
  },
  get isRunning() {
    return player.celestials.atomic.run;
  },
  unlock() {
    if (player.celestials.atomic.unlocked) return;
    player.celestials.atomic.unlocked = true;
  },
  symbol: "⚛"
};
export const Atomic = {
  // ... your existing Atomic methods and getters
};

window.Atomic = Atomic;
