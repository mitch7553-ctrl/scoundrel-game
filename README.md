# Scoundrel

A polished, self-contained browser version of **Scoundrel**, the solo dungeon-crawl card game. It uses vanilla HTML, CSS, and JavaScript—no framework, build step, or server required.

## Play

Open `index.html` in a modern browser. Your run saves automatically in that browser’s local storage and resumes when you reopen the page.

## Rules

- The 44-card dungeon contains all clubs and spades (2–A), diamond weapons (2–10), and heart potions (2–10). Your health starts at 20.
- A room reveals up to four cards. Resolve three cards in any order; the remaining card is carried into the next room. In the final partial room, resolve every remaining card.
- Instead of facing a room, you may put all its cards at the bottom of the dungeon. You cannot avoid two rooms in a row.
- Monsters deal their full value as damage when fought bare-handed. With a weapon, damage is `max(0, monster value − weapon value)`.
- A weapon can only be used on a monster no stronger than the last monster it defeated. For example, a weapon that last defeated a 9 can fight monsters valued 9 or less. Equipping another weapon discards the old weapon and its defeated monsters.
- Potions heal up to 20 health. Only the first potion resolved in each room takes effect.
- Clear the dungeon to win; your score is remaining health. At zero health, your loss score is the negative total value of monsters left in the dungeon.

Select three cards, then choose **Face selected** to resolve them in order. Or choose **Avoid room** to return all room cards to the bottom of the dungeon. After facing or avoiding a room, choose **Continue** to reveal the next one. The **How to Play** guide is also available in-game. On defeat, a game-over dialog shows the monster that dealt the final blow. **Restart run** replays the original shuffled deal; **Quit** dismisses the dialog and returns to the game page, where **New game** starts a fresh deal.

## Files

- `index.html` — accessible page structure, game controls, action log, and rules/game-over dialogs.
- `css/styles.css` — responsive visual design, card styling, dialogs, motion, and reduced-motion support.
- `js/game.js` — deck setup and Fisher–Yates shuffle, rules and turn flow, rendering, loss details, local-storage persistence.
- `assets/` — `favicon.png` for the browser tab and card artwork: hearts use `heart.jpg`; clubs and spades use tiers 1/2/3 for values 2–5, 6–10, and J–A; diamonds use tiers 1/2/3 for values 2–4, 5–7, and 8–10.
