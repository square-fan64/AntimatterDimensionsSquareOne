import * as ADNotations from "@antimatter-dimensions/notations";

import { DEV } from "@/env";
import { devMigrations } from "./dev-migrations";
import { migrations } from "./migrations";

import { deepmergeAll } from "@/utility/deepmerge";

export const BACKUP_SLOT_TYPE = {
  ONLINE: 0,
  OFFLINE: 1,
  RESERVE: 2,
};

// Note: interval is in seconds, and only the first RESERVE slot is ever used. Having intervalStr as a redundant
// prop is necessary because using our TimeSpan formatting functions produces undesirable strings like "1.00 minutes"
export const AutoBackupSlots = [
  {
    id: 1,
    type: BACKUP_SLOT_TYPE.ONLINE,
    intervalStr: () => `${formatInt(1)} minute`,
    interval: 60,
  },
  {
    id: 2,
    type: BACKUP_SLOT_TYPE.ONLINE,
    intervalStr: () => `${formatInt(5)} minutes`,
    interval: 5 * 60,
  },
  {
    id: 3,
    type: BACKUP_SLOT_TYPE.ONLINE,
    intervalStr: () => `${formatInt(20)} minutes`,
    interval: 20 * 60,
  },
  {
    id: 4,
    type: BACKUP_SLOT_TYPE.ONLINE,
    intervalStr: () => `${formatInt(1)} hour`,
    interval: 3600,
  },
  {
    id: 5,
    type: BACKUP_SLOT_TYPE.OFFLINE,
    intervalStr: () => `${formatInt(10)} minutes`,
    interval: 10 * 60,
  },
  {
    id: 6,
    type: BACKUP_SLOT_TYPE.OFFLINE,
    intervalStr: () => `${formatInt(1)} hour`,
    interval: 3600,
  },
  {
    id: 7,
    type: BACKUP_SLOT_TYPE.OFFLINE,
    intervalStr: () => `${formatInt(5)} hours`,
    interval: 5 * 3600,
  },
  {
    id: 8,
    type: BACKUP_SLOT_TYPE.RESERVE,
    intervalStr: () => "Before importing",
  },
];

export const GameStorage = {
  currentSlot: 0,
  saves: {
    0: undefined,
    1: undefined,
    2: undefined,
  },
  saved: 0,
  lastSave: Date.now(),
  lastCloudSave: Date.now(),
  offlineTime: undefined,
  forceOffline: false,
  lastUpdateOnLoad: 0,
  lastBackupTimes: [],
  oldBackupTimer: 0,
  ignoreSave: false,

  get localStorageKey() {
    return DEV ? "dimensionTestSave-dev" : "dimensionTestSave";
  },

  backupDataKey(slot, id) {
    return DEV
      ? `dimensionTestSave-dev-backup-${slot}-${id}`
      : `dimensionTestSave-backup-${slot}-${id}`;
  },

  backupTimeKey(slot) {
    return DEV
      ? `dimensionTestSave-dev-backup-time-${slot}`
      : `dimensionTestSave-backup-time-${slot}`;
  },

    load() {
    try {
      const save = localStorage.getItem(this.localStorageKey);
      const root = GameSaveSerializer.deserialize(save);

      this.loadRoot(root);
      Achievements.checkForSync();
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error("Save load failed, falling back to defaultStart:", e);
      this.currentSlot = 0;
      this.loadPlayerObject(Player.defaultStart);
      Achievements.checkForSync();
    }
  },


  loadRoot(root) {
    if (root === undefined) {
      this.currentSlot = 0;
      this.loadPlayerObject(Player.defaultStart);
      return;
    }

    if (root.saves === undefined) {
      // Migrate old format
      this.currentSlot = 0;
      this.loadPlayerObject(root);
      this.loadBackupTimes();
      this.backupOfflineSlots();
      this.save(true);
      return;
    }

    this.saves = root.saves;
    this.currentSlot = root.current ?? 0;
    this.loadPlayerObject(this.saves[this.currentSlot] ?? Player.defaultStart);
    this.loadBackupTimes();
    this.backupOfflineSlots();
  },

  loadSlot(slot) {
    // FIX: Save the outgoing slot's current player state BEFORE switching currentSlot
    this.saves[this.currentSlot] = player;
    this.save(true);

    this.currentSlot = slot;
    this.loadPlayerObject(this.saves[slot] ?? Player.defaultStart);
    this.loadBackupTimes();
    this.backupOfflineSlots();
    this.save(true);
    tabs.all.find(t => t.id === player.options.lastOpenTab).show(false);
    Modal.hideAll();
    GameUI.notify.info(`Game slot #${slot + 1} loaded`);
  },

  import(saveData) {
    if (tryImportSecret(saveData) || Theme.tryUnlock(saveData)) {
      return;
    }
    const newPlayer = GameSaveSerializer.deserialize(saveData);
    if (this.checkPlayerObject(newPlayer) !== "") {
      Modal.message.show("Could not load the save (format unrecognized or invalid).");
      return;
    }
    this.oldBackupTimer = player.backupTimer;
    // We want to force a backup, but the notification is space-constrained so we do it manually
    this.saveToBackup(8, BACKUP_SLOT_TYPE.RESERVE);
    // Reset deadline so the player isn't stuck with a dead/broken deadline on import
    newPlayer.reality.glyphs.filter.trash = Math.min(
      newPlayer.reality.glyphs.filter.trash,
      GlyphGenerator.maxRarity
    );
    this.create(newPlayer);
    // This is a bit of a hack, but we need to update the backup timer after creating the new player
    // because otherwise it gets overwritten with the imported player's backup timer
    player.backupTimer = this.oldBackupTimer;
    this.save(true);
    GameUI.notify.info("Save imported");
    Modal.hideAll();
  },

  // FIX: Accept `file` argument and read asynchronously via `reader.onload`
  importAsFile(file) {
    if (GameEnd.creditsEverClosed || !file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        this.import(reader.result);
      }
    };
    reader.readAsText(file);
  },

  overwriteSlot(slot) {
    this.saves[slot] = this.saves[this.currentSlot];
    this.save(true);
    GameUI.notify.info(`Game slot #${slot + 1} overwritten`);
  },

  // Some minimal save verification; if the save is valid then this returns an empty string, otherwise it returns a
  // a string roughly stating what's wrong with the save. In order for importing to work properly, this must return
  // an empty string.
  checkPlayerObject(save) {
    // Sometimes save is the output of GameSaveSerializer.deserialize, and if that function fails then it will result
    // in the input parameter here being undefined
    if (save === undefined || save === null) return "Save decoding failed (invalid format)";
    // Right now all we do is check for the existence of an antimatter prop, but if we wanted to do further save
    // verification then here's where we'd do it
    if (save.matter === undefined && save.antimatter === undefined) return "Save does not have antimatter property";

    // Recursively check for any NaN props. If any are found, then we're probably dealing with an electronic-scale
    // catastrophe, or someone edited their save poorly
    const checkNaN = (obj, path) => {
      let hasNaN = false;
      for (const key in obj) {
        if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
        const prop = obj[key];
        let thisNaN;
        switch (typeof prop) {
          case "object":
            // FIX: Guard against `null` since `typeof null === "object"`
            if (prop === null) {
              thisNaN = false;
            } else {
              thisNaN = checkNaN(prop, `${path}.${key}`);
            }
            break;
          case "number":
            thisNaN = Number.isNaN(prop);
            break;
          case "string":
            // Decimal props get serialized as strings, so we need to check if they're valid decimals
            thisNaN = prop === "NaN";
            break;
        }
        if (thisNaN) {
          // eslint-disable-next-line no-console
          console.log(`Found NaN at ${path}.${key}`);
          hasNaN = true;
        }
      }
      return hasNaN;
    };
    return checkNaN(save, "player") ? "Save has NaN values" : "";
  },

  // A few things in the save file can be corrupted or invalid, and if we detect any of these then we should fix them
  // before loading the save. Note that this is only called on load, and not on save.
  loadPlayerObject(playerObject) {
    this.saved = 0;

    const checkVersion = migrations.firstVersion(playerObject);
    let player = migrations.patchPreInit(playerObject);
    player = deepmergeAll([Player.defaultStart, player]);
    player = migrations.patchPostInit(player, checkVersion);

    // FIX: Ensure Atomic celestial fallback is always initialized safely (including non-finite quoteBits)
    if (!player.celestials) {
      player.celestials = {};
    }
    if (!player.celestials.atomic) {
      player.celestials.atomic = { quoteBits: 0, run: false };
    } else {
      const parsedQuoteBits = Number(player.celestials.atomic.quoteBits ?? 0);
      player.celestials.atomic.quoteBits = Number.isFinite(parsedQuoteBits) ? parsedQuoteBits : 0;
      player.celestials.atomic.run = Boolean(player.celestials.atomic.run);
    }

    if (DEV) {
      devMigrations.patch(player);
      guardFromNaNValues(player);
    }

    this.saves[this.currentSlot] = player;
    this.lastUpdateOnLoad = player.lastUpdate;

    if (DEV && this.forceOffline) {
      player.lastUpdate -= 1000 * 60 * 60 * 24;
    }

    const now = Date.now();
    // We don't want to simulate offline time if it's less than 10 seconds, or if the player disabled offline progress
    const simulateOffline = player.options.offlineProgress && (now - player.lastUpdate) > 10000;
    if (simulateOffline) {
      let offlineTimeMs = now - player.lastUpdate;
      // Offline time is capped at 30 days, and if the player has offline progress disabled then we don't simulate any
      offlineTimeMs = Math.min(offlineTimeMs, 1000 * 60 * 60 * 24 * 30);
      player.lastUpdate = now;
      this.offlineTime = {
        tick: 0,
        length: offlineTimeMs,
      };
      simulateTime(offlineTimeMs / 1000);
    } else {
      player.lastUpdate = now;
    }

    // Load the notations after the player object is initialized, because otherwise the notation won't be initialized
    // properly (and may throw errors if the notation is invalid)
    ADNotations.Settings.exponentCommas.min = 10 ** player.options.notationDigits.comma;
    ADNotations.Settings.exponentCommas.max = 10 ** player.options.notationDigits.notation;

    GameUI.update();
    EventHub.dispatch(GAME_EVENT.GAME_LOAD);
  },

  create(player) {
    this.loadPlayerObject(player);
    this.save(true);
  },

  canSave() {
    return !this.ignoreSave && !GameEnd.creditsEverClosed && !player.celestials.pelle.doomed;
  },

  save(silent = true, manual = false) {
if (!this.canSave()) return;
this.saved = 0;
this.lastSave = Date.now();
this.saves[this.currentSlot] = player;
const root = {
current: this.currentSlot,
saves: this.saves,
};
localStorage.setItem(this.localStorageKey, GameSaveSerializer.serialize(root));
if (!silent) {
GameUI.notify.info("Game saved");
}
if (manual) {
this.saveToBackup(8, BACKUP_SLOT_TYPE.RESERVE);
}
},
saveToBackup(id, type) {
if (!this.canSave()) return;
const slot = this.currentSlot;
localStorage.setItem(this.backupDataKey(slot, id), GameSaveSerializer.serialize(player));
this.lastBackupTimes[id] = {
backupTimer: player.backupTimer,
date: Date.now(),
};
localStorage.setItem(this.backupTimeKey(slot), JSON.stringify(this.lastBackupTimes));
if (type === BACKUP_SLOT_TYPE.RESERVE) {
GameUI.notify.info("Reserve backup created");
}
},
loadFromBackup(id) {
const save = localStorage.getItem(this.backupDataKey(this.currentSlot, id));
const newPlayer = GameSaveSerializer.deserialize(save);
if (this.checkPlayerObject(newPlayer) !== "") {
Modal.message.show("Could not load the backup (format unrecognized or invalid).");
return;
}
this.oldBackupTimer = player.backupTimer;
this.create(newPlayer);
player.backupTimer = this.oldBackupTimer;
this.save(true);
GameUI.notify.info("Backup loaded");
Modal.hideAll();
},
loadBackupTimes() {
const times = localStorage.getItem(this.backupTimeKey(this.currentSlot));
this.lastBackupTimes = times ? JSON.parse(times) : [];
},
backupOfflineSlots() {
const offlineTimeMs = Date.now() - this.lastUpdateOnLoad;
const offlineTimeSec = offlineTimeMs / 1000;
for (const backupInfo of AutoBackupSlots) {
if (backupInfo.type !== BACKUP_SLOT_TYPE.OFFLINE) continue;
if (offlineTimeSec >= backupInfo.interval) {
this.saveToBackup(backupInfo.id, backupInfo.type);
}
}
},
backupOnlineSlots(diff) {
player.backupTimer += diff;
for (const backupInfo of AutoBackupSlots) {
if (backupInfo.type !== BACKUP_SLOT_TYPE.ONLINE) continue;
const lastBackup = this.lastBackupTimes[backupInfo.id]?.backupTimer ?? 0;
if (player.backupTimer - lastBackup >= backupInfo.interval) {
this.saveToBackup(backupInfo.id, backupInfo.type);
}
}
},
exportBackupsAsFile() {
const backupData = {
time: this.lastBackupTimes,
slots: {},
};
for (const id of AutoBackupSlots.map(s => s.id)) {
const save = localStorage.getItem(this.backupDataKey(this.currentSlot, id));
if (save) {
backupData.slots[id] = save;
}
}
    download(
      `AD-backups-slot-${this.currentSlot + 1}-${new Date().toGMTString()}.txt`,
      GameSaveSerializer.serialize(backupData)
    );
},
importBackupsFromFile(importText) {
const backupData = GameSaveSerializer.deserialize(importText);
if (!backupData || !backupData.time || !backupData.slots) {
Modal.message.show("Could not load backups (format unrecognized or invalid).");
return;
}
for (const id of Object.keys(backupData.slots)) {
const save = backupData.slots[id];
if (this.checkPlayerObject(GameSaveSerializer.deserialize(save)) !== "") continue;
localStorage.setItem(this.backupDataKey(this.currentSlot, id), save);
if (backupData.time[id]) {
// FIX: Use this.lastBackupTimes instead of undefined this.backupTimeData
this.lastBackupTimes[id] = {
backupTimer: backupData.time[id].backupTimer,
date: backupData.time[id].date,
};
}
}
localStorage.setItem(this.backupTimeKey(this.currentSlot), JSON.stringify(this.lastBackupTimes));
GameUI.notify.info("Backups imported");
},
};
  load() {
    try {
      const save = localStorage.getItem(this.localStorageKey);
      const root = GameSaveSerializer.deserialize(save);

      this.loadRoot(root);
      Achievements.checkForSync();
    } catch (e) {
      // If a corrupted save crashes boot, fall back to a clean save instead of hanging forever
      // eslint-disable-next-line no-console
      console.error("Save load failed, falling back to defaultStart:", e);
      this.currentSlot = 0;
      this.loadPlayerObject(Player.defaultStart);
      Achievements.checkForSync();
    }
  },
