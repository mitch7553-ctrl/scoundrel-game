"use strict";

(() => {
  const SAVE_KEY = "scoundrel-save-v1";
  const MAX_HEALTH = 20;
  const SUIT_SYMBOLS = {
    "♣": { type: "monster", color: "black", name: "clubs" },
    "♠": { type: "monster", color: "black", name: "spades" },
    "♦": { type: "weapon", color: "red", name: "diamonds" },
    "♥": { type: "potion", color: "red", name: "hearts" }
  };
  const RANKS = [
    ["2", 2], ["3", 3], ["4", 4], ["5", 5], ["6", 6], ["7", 7], ["8", 8],
    ["9", 9], ["10", 10], ["J", 11], ["Q", 12], ["K", 13], ["A", 14]
  ];

  const ui = {
    healthValue: document.querySelector("#health-value"),
    healthBar: document.querySelector("#health-bar"),
    healthFill: document.querySelector("#health-fill"),
    weaponValue: document.querySelector("#weapon-value"),
    weaponHistory: document.querySelector("#weapon-history"),
    turnValue: document.querySelector("#turn-value"),
    roomProgress: document.querySelector("#room-progress"),
    deckCount: document.querySelector("#deck-count"),
    discardCount: document.querySelector("#discard-count"),
    roomGrid: document.querySelector("#room-grid"),
    roomHint: document.querySelector("#room-hint"),
    roomFooter: document.querySelector(".room-footer"),
    faceButton: document.querySelector("#face-button"),
    selectionCount: document.querySelector("#selection-count"),
    avoidButton: document.querySelector("#avoid-button"),
    continueButton: document.querySelector("#continue-button"),
    carryValue: document.querySelector("#carry-value"),
    actionLog: document.querySelector("#action-log"),
    result: document.querySelector("#game-result"),
    storageNote: document.querySelector("#storage-note"),
    rulesDialog: document.querySelector("#rules-dialog"),
    gameOverDialog: document.querySelector("#game-over-dialog"),
    gameOverMessage: document.querySelector("#game-over-message"),
    defeatDisplay: document.querySelector("#defeat-display"),
    defeatCard: document.querySelector("#defeat-card"),
    defeatCardName: document.querySelector("#defeat-card-name"),
    defeatDamage: document.querySelector("#defeat-damage"),
    gameOverScore: document.querySelector("#game-over-score"),
    gameOverQuitButton: document.querySelector("#game-over-quit-button")
  };

  let state;
  let storageWarning = "";

  function makeDeck() {
    const cards = [];
    for (const suit of Object.keys(SUIT_SYMBOLS)) {
      const { type } = SUIT_SYMBOLS[suit];
      const allowedRanks = type === "monster" ? RANKS : RANKS.slice(0, 9);
      for (const [rank, value] of allowedRanks) {
        cards.push({ id: `${suit}${rank}`, suit, rank, value, type });
      }
    }
    return cards;
  }

  function shuffle(cards) {
    const shuffled = cards.slice();
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  function createState(deck) {
    const freshDeck = deck.map((card) => ({ ...card }));
    return {
      health: MAX_HEALTH,
      deck: freshDeck,
      initialDeck: freshDeck.map((card) => ({ ...card })),
      room: [],
      discard: [],
      weapon: null,
      turn: 1,
      roomTarget: 0,
      resolvedThisRoom: 0,
      potionUsed: false,
      avoidedLastRoom: false,
      continuePending: false,
      selectedCardIds: [],
      log: [],
      gameOver: null
    };
  }

  function isCard(card) {
    return card && typeof card.id === "string" && SUIT_SYMBOLS[card.suit] &&
      Number.isInteger(card.value) && typeof card.rank === "string" &&
      card.type === SUIT_SYMBOLS[card.suit].type;
  }

  function isValidSave(saved) {
    return saved && Number.isInteger(saved.health) && saved.health >= 0 &&
      saved.health <= MAX_HEALTH && Array.isArray(saved.deck) &&
      Array.isArray(saved.initialDeck) && Array.isArray(saved.room) &&
      Array.isArray(saved.discard) && Array.isArray(saved.log) &&
      [...saved.deck, ...saved.initialDeck, ...saved.room, ...saved.discard].every(isCard) &&
      Number.isInteger(saved.turn) && saved.turn >= 1 &&
      Number.isInteger(saved.roomTarget) && Number.isInteger(saved.resolvedThisRoom) &&
      typeof saved.potionUsed === "boolean" &&
      typeof saved.avoidedLastRoom === "boolean" &&
      typeof saved.continuePending === "boolean" &&
      Array.isArray(saved.selectedCardIds) &&
      saved.selectedCardIds.length <= 3 &&
      new Set(saved.selectedCardIds).size === saved.selectedCardIds.length &&
      saved.selectedCardIds.every((id) => typeof id === "string" && saved.room.some((card) => card.id === id)) &&
      (saved.weapon === null || (
        saved.weapon && isCard(saved.weapon.card) &&
        (saved.weapon.lastDefeated === null || Number.isInteger(saved.weapon.lastDefeated)) &&
        Array.isArray(saved.weapon.monsters) && saved.weapon.monsters.every(isCard)
      )) &&
      (saved.gameOver === null || (
        saved.gameOver && ["win", "loss"].includes(saved.gameOver.outcome) &&
        (saved.gameOver.defeatedBy === undefined || saved.gameOver.defeatedBy === null ||
          (isCard(saved.gameOver.defeatedBy) && saved.gameOver.defeatedBy.type === "monster")) &&
        (saved.gameOver.damageTaken === undefined || saved.gameOver.damageTaken === null ||
          (Number.isInteger(saved.gameOver.damageTaken) && saved.gameOver.damageTaken >= 0))
      ));
  }

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === "object" && typeof saved.continuePending !== "boolean") {
        saved.continuePending = false;
      }
      if (saved && typeof saved === "object" && !Array.isArray(saved.selectedCardIds)) {
        saved.selectedCardIds = [];
      }
      if (!isValidSave(saved)) {
        storageWarning = "Saved game data was invalid, so a fresh run was started.";
        localStorage.removeItem(SAVE_KEY);
        return null;
      }
      return saved;
    } catch (error) {
      storageWarning = `Autosave could not be read: ${error.message}`;
      return null;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      storageWarning = "";
    } catch (error) {
      storageWarning = `Autosave unavailable: ${error.message}`;
    }
  }

  function log(message, tone = "") {
    state.log.unshift({ turn: state.turn, message, tone });
    state.log = state.log.slice(0, 80);
  }

  function beginRoom() {
    while (state.room.length < 4 && state.deck.length > 0) {
      state.room.push(state.deck.shift());
    }
    if (state.room.length === 0) {
      finishGame("win");
      return;
    }
    // On the final partial room, resolve every remaining card instead of waiting for a fourth.
    state.roomTarget = Math.min(3, state.room.length);
    state.resolvedThisRoom = 0;
    state.potionUsed = false;
    state.selectedCardIds = [];
  }

  function startFreshRun(deck = shuffle(makeDeck())) {
    state = createState(deck);
    beginRoom();
    log("You enter the dungeon. Four cards wait in the dark.", "note");
    saveState();
    render();
  }

  function restartRun() {
    const originalDeck = state.initialDeck.map((card) => ({ ...card }));
    startFreshRun(originalDeck);
  }

  function quitGame() {
    ui.gameOverDialog.close();
    document.querySelector("#new-game-button").focus();
  }

  function finishGame(outcome, defeatedBy = null, damageTaken = null) {
    if (state.gameOver) return;
    let score = state.health;
    if (outcome === "loss") {
      // Cards still in the room are undefeated too, so count them with the undrawn monsters.
      score = -state.deck.concat(state.room)
        .filter((card) => card.type === "monster")
        .reduce((sum, card) => sum + card.value, 0);
    }
    state.gameOver = { outcome, score, defeatedBy, damageTaken };
    log(outcome === "win"
      ? `Dungeon cleared. You escape with ${state.health} health.`
      : `You fall. Monsters left in the dungeon are worth ${Math.abs(score)}.`, outcome === "win" ? "good" : "bad");
  }

  function finishRoom() {
    if (state.gameOver) return;
    state.continuePending = true;
  }

  function continueToNextRoom() {
    if (state.gameOver || !state.continuePending) return;
    state.continuePending = false;
    state.turn += 1;
    beginRoom();
    saveState();
    render();
    ui.roomGrid.querySelector(".room-card")?.focus();
  }

  function takeDamage(amount, reason, monster) {
    state.health = Math.max(0, state.health - amount);
    log(`${reason} Took ${amount} damage. Health: ${state.health}/${MAX_HEALTH}.`, "bad");
    if (state.health <= 0) finishGame("loss", monster, amount);
  }

  function resolveMonster(card) {
    if (!state.weapon) {
      takeDamage(card.value, `Faced ${card.suit}${card.rank} bare-handed.`, card);
      state.discard.push(card);
      return;
    }

    const { value: weaponValue } = state.weapon.card;
    const canUseWeapon = state.weapon.lastDefeated === null ||
      card.value <= state.weapon.lastDefeated;

    if (!canUseWeapon) {
      log(`${card.suit}${card.rank} is stronger than your weapon’s last defeated monster (${state.weapon.lastDefeated}); fought bare-handed.`, "note");
      takeDamage(card.value, `Faced ${card.suit}${card.rank} bare-handed.`, card);
      state.discard.push(card);
      return;
    }

    const damage = Math.max(0, card.value - weaponValue);
    if (damage === 0) {
      // Example: a ♦7 defeats a ♣5 without damage; the weapon's next target must be 5 or less.
      state.weapon.monsters.push(card);
      state.weapon.lastDefeated = card.value;
      log(`Defeated ${card.suit}${card.rank} with ♦${weaponValue}. Last defeated is now ${card.value}.`, "good");
      return;
    }

    takeDamage(damage, `Fought ${card.suit}${card.rank} with ♦${weaponValue}.`, card);
    state.discard.push(card);
  }

  function resolveCard(cardId, refresh = true) {
    if (state.gameOver || state.continuePending) return;
    const index = state.room.findIndex((card) => card.id === cardId);
    if (index < 0) return;

    const [card] = state.room.splice(index, 1);
    state.selectedCardIds = state.selectedCardIds.filter((id) => id !== cardId);
    state.resolvedThisRoom += 1;
    state.avoidedLastRoom = false;

    if (card.type === "monster") {
      resolveMonster(card);
    } else if (card.type === "weapon") {
      if (state.weapon) {
        state.discard.push(state.weapon.card, ...state.weapon.monsters);
      }
      state.weapon = { card, lastDefeated: null, monsters: [] };
      log(`Equipped ♦${card.value}. Your weapon history resets.`, "good");
    } else if (!state.potionUsed) {
      state.potionUsed = true;
      const healed = Math.min(card.value, MAX_HEALTH - state.health);
      state.health += healed;
      state.discard.push(card);
      log(healed > 0
        ? `Drank ♥${card.value}. Restored ${healed} health (${state.health}/${MAX_HEALTH}).`
        : `Drank ♥${card.value}, but your health is already full.`, healed > 0 ? "good" : "");
    } else {
      // Example: the first potion resolved in a room heals; later potions are discarded unused.
      state.discard.push(card);
      log(`♥${card.value} discarded. Only one potion can be used per room.`, "note");
    }

    if (!state.gameOver && state.resolvedThisRoom >= state.roomTarget) {
      if (state.room.length === 0 && state.deck.length === 0) {
        finishGame("win");
      } else {
        finishRoom();
      }
    }
    if (refresh) {
      saveState();
      render();
    }
  }

  function toggleCardSelection(cardId) {
    if (state.gameOver || state.continuePending) return;
    const alreadySelected = state.selectedCardIds.includes(cardId);
    if (alreadySelected) {
      state.selectedCardIds = state.selectedCardIds.filter((id) => id !== cardId);
    } else if (state.selectedCardIds.length < state.roomTarget - state.resolvedThisRoom) {
      state.selectedCardIds.push(cardId);
    } else {
      return;
    }
    saveState();
    render();
    [...ui.roomGrid.querySelectorAll(".room-card")]
      .find((button) => button.dataset.cardId === cardId)
      ?.focus();
  }

  function faceSelectedCards() {
    if (state.gameOver || state.continuePending || state.selectedCardIds.length !== state.roomTarget - state.resolvedThisRoom) return;
    const selectedCards = [...state.selectedCardIds];
    state.selectedCardIds = [];
    for (const cardId of selectedCards) {
      if (state.gameOver || state.continuePending) break;
      resolveCard(cardId, false);
    }
    saveState();
    render();
    if (state.continuePending) ui.continueButton.focus();
  }

  function avoidRoom() {
    if (state.gameOver || state.continuePending || state.avoidedLastRoom || state.room.length === 0) return;
    state.deck.push(...state.room);
    const avoidedCount = state.room.length;
    state.room = [];
    state.selectedCardIds = [];
    state.avoidedLastRoom = true;
    log(`Avoided the room. ${avoidedCount} card${avoidedCount === 1 ? "" : "s"} moved to the bottom of the dungeon.`, "note");
    finishRoom();
    saveState();
    render();
    if (state.continuePending) ui.continueButton.focus();
  }

  function cardLabel(card) {
    const kind = card.type === "monster" ? "monster" : card.type;
    return `${card.suit}${card.rank} ${kind}, value ${card.value}`;
  }

  function artworkForCard(card) {
    if (card.suit === "♥") return "./assets/heart.jpg";

    const prefix = { "♣": "club", "♠": "spade", "♦": "diamond" }[card.suit];
    const tier = card.suit === "♦"
      ? (card.value <= 4 ? 1 : card.value <= 7 ? 2 : 3)
      : (card.value <= 5 ? 1 : card.value <= 10 ? 2 : 3);
    return `./assets/${prefix}-${tier}.jpg`;
  }

  function renderCardCorner(card, isBottom = false) {
    const suitStyle = card.suit === "♦" ? "diamond" : card.suit === "♥" ? "heart" : "black";
    const corner = document.createElement("span");
    corner.className = `card-corner card-corner--${suitStyle}${isBottom ? " card-corner-bottom" : ""}`;
    if (isBottom) corner.setAttribute("aria-hidden", "true");

    const rank = document.createElement("span");
    rank.className = "card-rank";
    rank.textContent = card.rank;

    const suit = document.createElement("span");
    suit.className = `card-suit card-suit--${suitStyle}`;
    suit.textContent = card.suit;

    corner.append(rank, suit);
    return corner;
  }

  function renderCard(card, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `room-card ${card.type}`;
    button.style.animationDelay = `${index * 55}ms`;
    button.dataset.cardId = card.id;
    const selected = state.selectedCardIds.includes(card.id);
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-label", `${selected ? "Selected" : "Select"} ${cardLabel(card)}`);
    button.setAttribute("aria-pressed", String(selected));
    button.disabled = Boolean(state.gameOver || state.continuePending);
    button.addEventListener("click", () => toggleCardSelection(card.id));

    const artwork = document.createElement("img");
    artwork.className = "card-art";
    artwork.src = artworkForCard(card);
    artwork.alt = "";
    artwork.setAttribute("aria-hidden", "true");
    artwork.draggable = false;

    const typeLabel = document.createElement("span");
    typeLabel.className = "card-type";
    typeLabel.textContent = card.type === "monster" ? "MONSTER" : card.type.toUpperCase();

    button.append(artwork, renderCardCorner(card), typeLabel, renderCardCorner(card, true));
    return button;
  }

  function renderDefeatCard(card) {
    const element = document.createElement("div");
    element.id = "defeat-card";
    element.className = "defeat-card";
    element.setAttribute("role", "img");
    element.setAttribute("aria-label", `Defeating monster ${cardLabel(card)}`);

    const artwork = document.createElement("img");
    artwork.className = "card-art";
    artwork.src = artworkForCard(card);
    artwork.alt = "";
    artwork.setAttribute("aria-hidden", "true");
    artwork.draggable = false;

    const typeLabel = document.createElement("span");
    typeLabel.className = "card-type";
    typeLabel.textContent = "MONSTER";

    element.append(artwork, renderCardCorner(card), typeLabel, renderCardCorner(card, true));
    return element;
  }

  function renderRoom() {
    ui.roomGrid.replaceChildren();
    state.room.forEach((card, index) => ui.roomGrid.append(renderCard(card, index)));
    for (let i = state.room.length; i < 4; i += 1) {
      const slot = document.createElement("div");
      slot.className = "empty-slot";
      slot.setAttribute("aria-hidden", "true");
      ui.roomGrid.append(slot);
    }

    if (state.gameOver) {
      ui.roomHint.textContent = state.gameOver.outcome === "win"
        ? "The dungeon is quiet. You made it out."
        : "Your run is over. Start again when you’re ready.";
    } else if (state.continuePending) {
      ui.roomHint.textContent = "Room complete. Continue when you’re ready; the last card carries forward.";
    } else if (state.room.length === 0) {
      ui.roomHint.textContent = "The next room is being dealt…";
    } else if (state.room.length < 4 && state.deck.length === 0) {
      ui.roomHint.textContent = `Final room: resolve ${state.roomTarget} card${state.roomTarget === 1 ? "" : "s"} to clear the dungeon.`;
    } else {
      const needed = state.roomTarget - state.resolvedThisRoom;
      const selected = state.selectedCardIds.length;
      const remaining = needed - selected;
      ui.roomHint.textContent = remaining > 0
        ? `Select ${remaining} more card${remaining === 1 ? "" : "s"}, then face them. The rest carries forward.`
        : "Ready to face your selected cards.";
    }
  }

  function renderLog() {
    ui.actionLog.replaceChildren();
    let previousTurn = null;
    state.log.forEach((entry) => {
      if (entry.turn !== previousTurn) {
        const divider = document.createElement("li");
        divider.className = "log-turn-divider";
        divider.textContent = `Turn ${String(entry.turn).padStart(2, "0")}`;
        ui.actionLog.append(divider);
        previousTurn = entry.turn;
      }

      const item = document.createElement("li");
      item.className = `log-entry${entry.tone ? ` is-${entry.tone}` : ""}`;
      const message = document.createElement("span");
      message.className = "log-message";
      message.textContent = entry.message;
      item.append(message);
      ui.actionLog.append(item);
    });
  }

  function render() {
    ui.healthValue.textContent = String(state.health);
    ui.healthBar.setAttribute("aria-valuenow", String(state.health));
    ui.healthFill.style.width = `${(state.health / MAX_HEALTH) * 100}%`;
    ui.healthFill.style.background = state.health <= 6 ? "var(--red)" : "var(--health)";

    if (state.weapon) {
      ui.weaponValue.className = "weapon-symbol";
      const weaponSuit = document.createElement("span");
      weaponSuit.className = "weapon-suit";
      weaponSuit.textContent = "♦";
      const weaponRank = document.createElement("span");
      weaponRank.textContent = String(state.weapon.card.value);
      ui.weaponValue.replaceChildren(weaponSuit, weaponRank);
      ui.weaponHistory.textContent = state.weapon.lastDefeated === null
        ? "Any monster · no trophies"
        : `Last defeated ≤ ${state.weapon.lastDefeated}`;
      ui.weaponValue.setAttribute("aria-label", `Diamond ${state.weapon.card.value}`);
    } else {
      ui.weaponValue.className = "weapon-empty";
      ui.weaponValue.textContent = "—";
      ui.weaponHistory.textContent = "No weapon";
      ui.weaponValue.removeAttribute("aria-label");
    }

    ui.turnValue.textContent = String(state.turn).padStart(2, "0");
    ui.roomProgress.textContent = state.gameOver
      ? " · done"
      : state.continuePending ? " · ready" : "";
    ui.deckCount.textContent = String(state.deck.length);
    ui.discardCount.textContent = String(state.discard.length);
    const carry = state.continuePending && state.room.length === 1 ? state.room[0] : null;
    ui.carryValue.textContent = carry ? `${carry.suit}${carry.rank}` : "—";
    renderRoom();
    renderLog();

    const canAvoid = !state.gameOver && !state.continuePending && !state.avoidedLastRoom && state.room.length > 0;
    const cardsToFace = state.roomTarget - state.resolvedThisRoom;
    ui.faceButton.disabled = state.gameOver || state.continuePending || state.selectedCardIds.length !== cardsToFace;
    ui.faceButton.hidden = Boolean(state.gameOver || state.continuePending);
    ui.selectionCount.textContent = `(${state.selectedCardIds.length}/${cardsToFace})`;
    ui.avoidButton.disabled = !canAvoid;
    ui.avoidButton.hidden = Boolean(state.gameOver || state.continuePending);
    ui.continueButton.hidden = !state.continuePending;
    ui.roomFooter.classList.toggle("is-continuing", state.continuePending);
    ui.result.hidden = !state.gameOver;
    if (state.gameOver) {
      ui.result.classList.toggle("is-loss", state.gameOver.outcome === "loss");
      const outcome = state.gameOver.outcome === "win" ? "Dungeon cleared" : "Run ended";
      const scoreLabel = state.gameOver.outcome === "win" ? "Final score" : "Loss score";
      ui.result.textContent = `${outcome} · ${scoreLabel}: ${state.gameOver.score > 0 ? "+" : ""}${state.gameOver.score}`;
    }
    if (state.gameOver?.outcome === "loss") {
      const { defeatedBy, damageTaken, score } = state.gameOver;
      ui.gameOverMessage.textContent = defeatedBy
        ? `The ${defeatedBy.suit}${defeatedBy.rank} dealt the final blow.`
        : "Your run ended. The fatal monster was not recorded in this saved game.";
      ui.defeatDisplay.hidden = !defeatedBy;
      if (defeatedBy) {
        ui.defeatCard.replaceWith(renderDefeatCard(defeatedBy));
        ui.defeatCard = document.querySelector("#defeat-card");
        ui.defeatCardName.textContent = `${defeatedBy.suit}${defeatedBy.rank} · value ${defeatedBy.value}`;
        ui.defeatDamage.textContent = damageTaken === null || damageTaken === undefined
          ? ""
          : `${damageTaken} damage`;
      }
      ui.gameOverScore.textContent = `Loss score: ${score > 0 ? "+" : ""}${score}`;
      if (!ui.gameOverDialog.open) ui.gameOverDialog.showModal();
    } else if (ui.gameOverDialog.open) {
      ui.gameOverDialog.close();
    }
    ui.storageNote.hidden = !storageWarning;
    ui.storageNote.textContent = storageWarning;
  }

  document.querySelector("#avoid-button").addEventListener("click", avoidRoom);
  document.querySelector("#face-button").addEventListener("click", faceSelectedCards);
  document.querySelector("#continue-button").addEventListener("click", continueToNextRoom);
  document.querySelector("#new-game-button").addEventListener("click", () => startFreshRun(shuffle(makeDeck())));
  document.querySelector("#restart-button").addEventListener("click", restartRun);
  document.querySelector("#game-over-restart-button").addEventListener("click", restartRun);
  ui.gameOverQuitButton.addEventListener("click", quitGame);
  document.querySelector("#help-button").addEventListener("click", () => ui.rulesDialog.showModal());
  document.querySelector("#close-help-button").addEventListener("click", () => ui.rulesDialog.close());
  document.querySelector("#got-it-button").addEventListener("click", () => ui.rulesDialog.close());
  ui.rulesDialog.addEventListener("click", (event) => {
    if (event.target === ui.rulesDialog) ui.rulesDialog.close();
  });

  state = loadSavedState();
  if (state) {
    render();
  } else {
    startFreshRun();
    if (storageWarning) render();
  }
})();
