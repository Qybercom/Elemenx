<!-- generated -->
# SceneFill

What grows in an area of a ground, set by hand (the Fill of a model laid in, Scene: Fills, Refill): the grass (how thick, how tall, its colour), how many bushes and how many trees, each 1 as many as by default. Value: the Fill as it grows ({Grass {Density, Height, Color}, Bushes {Density}, Trees {Density}}, Fills); Given: it is told its own (Back then gives it up). change: {Fill} the Fill told, at each value let go of; null with Back. Vertical: one under the other (a panel at the side), else in a row (a group of a Ribbon). Label names it for screen readers. The Ribbon of the Game demo and the WorldEditor have it.

## Properties

| Property | Default |
| --- | --- |
| `Value` | `null` |
| `Given` | `false` |
| `Vertical` | `false` |
| `Disabled` | `false` |
| `Label` | `''` |

## Events

- `change`: A value was let go of: {Fill} the Fill told, null with Back.

## Tests

- [shows the Fill as it grows and tells the whole Fill with a value let go of; Back, of a Fill of its own, tells null](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/components/SceneFill/SceneFill.test.js#L44) — `libraries/ElemenxGraphics/components/SceneFill/SceneFill.test.js`
