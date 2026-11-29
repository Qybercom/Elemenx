<!-- generated -->
# GameWheel

A wheel to choose from, inside a Scene (a wheel of weapons): held open by a button of the pad (Button, lb) or a key (Key, KeyQ), the time of the game slowed meanwhile (Slow: the TimeScale of the scene, 0.15). Items are the inner ring ([{Value, Label, Icon, Color}]), Outer the outer one (spells, as many). The right stick leans to a sector of the inner ring, the left one to one of the outer ring; the mouse (the pointer taken or not) points at one, nearer the middle the inner ring, farther the outer. Let go of the button or the key, or a press: the one pointed at is chosen (choose {Value, Ring: inner or outer, Item}); none pointed at, nothing. While it is open the scene has none of what it takes: the button, the sticks, the right trigger, the mouse (PadTaken of the scene). Value marks the item chosen now. Open() and Close(choose) by hand, Shown() whether it is open. Events: open, close, choose.

## Properties

| Property | Default |
| --- | --- |
| `Items` | `[]` |
| `Outer` | `[]` |
| `Value` | `''` |
| `Button` | `'lb'` |
| `Key` | `'KeyQ'` |
| `Slow` | `0.15` |
| `Label` | `''` |

## Events

- `open`: The wheel opened.
- `close`: The wheel closed.
- `choose`: An item was chosen: {Value, Ring (inner or outer), Item}.

## Methods

- `Shown()`
- `Close(choose)`

## Example

```example
<div class="elemenx-text small muted">A GameWheel lives inside a Scene: hold LB on a pad (or Q) to open it, the time of the game slows; the right stick points at a weapon of the inner ring, the left one at a spell of the outer ring, the mouse at either; let go to choose.</div>
<pre class="elemenx-code">&lt;Scene ...&gt;
	&lt;GameWheel [items]="Weapons" [outer]="Spells" [value]="Weapon" (choose)="Chosen" /&gt;
&lt;/Scene&gt;</pre>
```

## Tests

- [opens while LB is held, the time slowed and the pad taken from the scene; a stick points, letting go chooses](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js#L93) — `libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js`
- [opens while its key is held and the mouse points: nearer the middle the inner ring, farther the outer; a press chooses](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js#L148) — `libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js`
- [goes as fast as TimeScale says: half the time at 0.5, none at 0](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js#L198) — `libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js`
- [takes the pads from the page while a hero is under them, and keeps its layers within it](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js#L232) — `libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js`
