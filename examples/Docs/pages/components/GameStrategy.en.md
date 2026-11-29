<!-- generated -->
# GameStrategy

A strategy game on the ground of a Scene, declared inside it: <Scene> ... <GameStrategy Team="blue" Fog="true" /> </Scene> (the trait SceneBehaviour). The units of the player are the walkers of its Team: a press selects one (Shift adds or takes it away), a frame drawn with the left button selects all in it, a double press all of its kind on the screen, Ctrl+A all of them, Escape none. A right press orders them: on the ground they go there and spread round it (Spread metres apart), on a unit of another team they attack it; S stops them. A unit with Damage (per second, 10) attacks what is within its Range (3 metres), going to it first, and by itself what comes within half its Sight; a unit with no Health left is gone. What it does not say itself (Damage, Range, Sight, its health) is of its model (Vitals.Units, resources/vitals/units). A unit with a Weapon (of the weapons of the Scene: rifle, rocket, mortar...) shoots it from its Range (25 metres) with a Spread of its own (degrees, 2), its shots hitting what is in their way; the damage is of the health of the scene (Vitals). Fog hides what the units of the Team do not see (Sight of a unit, 30 metres) and darkens what they have not seen yet or see no more; the units of other teams are hidden there. The right button with Ctrl turns the view (without it it only orders), the wheel brings it near. By fingers (Gestures): a tap selects, a double tap all of that kind on the screen, a press orders, one finger carries the map (with Framing on it draws a frame that selects), two bring it near, turn and tilt it. Selected: the units selected from the start, as they come into the scene.

With no Command it plays while no hero is under the keys (Control): beside one (a game of a hero and squads) the presses are the scene's, which takes the pointer and fires. Command seat: it plays only while the hero is in the strategic view of its seat (SceneTactics: Tactic strategic), and its units are then those it commands from there (Command of the scene: the crew of its vehicle on foot, or every crew of its fleet), whatever their team; the units it has told go on doing it when the view is left (none is selected then).

Methods: Selection(), Select(ids), Order(ids, target, kind) (target [x, z], {X, Z} or the ID of a unit; kind move or attack), Stop(ids), Seen(x, z) and Explored(x, z) (of the fog), Framing(on) (one finger draws a frame; no on: whether it does). Events: select ({IDs}), order ({Kind, IDs, X, Z, Target}), death ({ID, By}).

## Properties

| Property | Default |
| --- | --- |
| `Team` | `'blue'` |
| `Fog` | `false` |
| `Spread` | `2.5` |
| `Selected` | `''` |
| `Command` | `''` |
| `Label` | `''` |

## Events

- `select`: The units selected changed: {IDs}.
- `order`: Units were told to move or attack: {Kind, IDs, X, Z, Target}.
- `death`: A unit has no health left and is gone: {ID, By}.

## Methods

- `Selection()`
- `Select(ids)`
- `Framing(on)`
- `Order(ids, target, kind)`
- `Stop(ids)`
- `Seen(x, z)`
- `Explored(x, z)`

## Tests

- [is a picture of its Label for screen readers, hidden from them with none](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-game-strategy.test.js#L76) — `tests/regression/library-game-strategy.test.js`
- [selects the units of its team only, by code, by Ctrl+A and by a frame drawn over them, and none by Escape](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-game-strategy.test.js#L90) — `tests/regression/library-game-strategy.test.js`
- [orders by the right button and turns the view only with Ctrl; by fingers selects, orders, carries the map and frames](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-game-strategy.test.js#L155) — `tests/regression/library-game-strategy.test.js`
- [sends units to a place, each to its own spot, stops them, and has them attack a foe until it is gone](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-game-strategy.test.js#L245) — `tests/regression/library-game-strategy.test.js`
- [hides in its fog the units of other teams that its units do not see, and tells what was seen and explored](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-game-strategy.test.js#L293) — `tests/regression/library-game-strategy.test.js`
- [sees no farther than the weather and the light let it: a fog takes the range of sight of its units](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-game-strategy.test.js#L321) — `tests/regression/library-game-strategy.test.js`
- [sets no timer of no function while the scene and its game are made](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-game-strategy.test.js#L342) — `tests/regression/library-game-strategy.test.js`
- [commands from the seat of command: its crew, or every crew of its fleet from the flagship; the view of a strategy carried by the keys; GameStrategy orders only them, only there](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-tactics.test.js#L329) — `tests/regression/library-tactics.test.js`
- [has the armed units of a strategy shoot their foe from afar until it is gone](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGaming/components/GameCombat/GameCombat.test.js#L182) — `libraries/ElemenxGaming/components/GameCombat/GameCombat.test.js`
