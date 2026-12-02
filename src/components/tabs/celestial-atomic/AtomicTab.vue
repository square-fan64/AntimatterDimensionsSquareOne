<script>
import CelestialQuoteHistory from "@/components/CelestialQuoteHistory";

export default {
  name: "AtomicTab",
  components: {
    CelestialQuoteHistory
  },
  data() {
    return {
      isRunning: false,
      atoms: new Decimal(0)
    };
  },
  computed: {
    runButtonOuterClass() {
      return {
        "l-atomic-run-button": true,
        "c-atomic-run-button": true,
        "c-atomic-run-button--running": this.isRunning
      };
    }
  },
  methods: {
    update() {
      this.isRunning = Atomic.isRunning;
      this.atoms.copyFrom(Currency.atoms.value);
    },
    startRun() {
      if (this.isRunning) {
        Atomic.exitRun();
      } else {
        Atomic.startRun();
      }
    }
  }
};
</script>

<template>
  <div class="l-atomic-celestial-tab">
    <CelestialQuoteHistory celestial="atomic" />
    <div class="l-atomic-mechanics-container">
      <div class="l-atomic-run-button-container">
        <button
          :class="runButtonOuterClass"
          @click="startRun"
        >
          {{ isRunning ? "Exit Atomic's Reality" : "Enter Atomic's Reality" }}
        </button>
      </div>
      <div>
        You have {{ format(atoms, 2) }} Atoms.
      </div>
    </div>
  </div>
</template>

<style scoped>
.l-atomic-celestial-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.l-atomic-mechanics-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 2rem;
}

.c-atomic-run-button {
  font-family: Typewriter, serif;
  font-size: 1.4rem;
  padding: 1rem 2rem;
  border: 0.1rem solid var(--color-atomic--base, #42b983);
  border-radius: var(--var-border-radius, 0.5rem);
  background-color: var(--color-background);
  color: var(--color-text);
  cursor: pointer;
  margin-bottom: 1.5rem;
}

.c-atomic-run-button--running {
  background-color: var(--color-atomic--base, #42b983);
  color: black;
}
</style>
