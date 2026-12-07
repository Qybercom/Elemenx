# How a creature is made

A creature of any kind, a person, a horse, a centaur, a six-legged horse, a three-legged walker, a spider or a snake, is
one graph of the kind `creature` (Blueprints). The service `SceneCreatures` runs it: the graph gives a **plan of the
body**, the plan gives a skeleton, the skeleton and the plan give the shapes, the shapes a skin; the result is an asset as
Gltf gives one, drawn, skinned and played by a Scene as any model of a file. `SceneMannequin` is the plan of a person: its
options are those of the `Humanoid` block.

## The plan

A plan is `{Size, Chains}`. A chain is a line of bones, each the size and the shape of a part of the body:

| Field | What it is |
| --- | --- |
| `ID` | Its name; its bones are named `<ID><index>` (a person keeps the names of Mixamo) |
| `Kind` | trunk, neck, head, arm, leg, wing, tail, tentacle, fin, ear, horn, finger, toe: what the gaits, the roles and the editor know it as |
| `Parent`, `At` | The chain it grows from and where along it (0 its start, 1 its end); none: the root |
| `Place` | Where on that point it starts, in the frame of the parent: `[side, up, forward]` in parts of the parent's thickness |
| `Direction` | Its way at rest, in the frame of the creature: `[x, y, z]` (+Y up, +Z forward, +X its left) |
| `Bones` | `[{Length, Radius: [start, end], Flat (depth against width), Bend (degrees at rest, round its side axis)}]` |
| `End` | What it ends in: none, hand, paw, hoof, foot, claw, fin |
| `Side` | Left, Right or none (its name and its mirror) |

### Groups of limbs

Limbs are not pairs by default. A limb is made once and laid out by a group:

| Group | Gives |
| --- | --- |
| `single` | One, on the middle line (a third leg, a tail, a horn) |
| `pair` | Two, left and right, mirrored |
| `ring` | `Count` round the chain, evenly (tentacles, a starfish) |
| `row` | `Count` along the chain from `At` to `To` (the legs of a centipede, the three pairs of a six-legged horse are a `row` of pairs) |

A row of pairs is a pair laid out as a row: `Group: 'pair', Count: 3, At: 0.15, To: 0.85`.

## The shapes

Each bone is a loft from its start to its end: its radii at its ends, flattened by `Flat`, melted into the bone before it.
A chain melts into the chain it grows from only where they meet: a leg into the trunk, never into the other leg. The
skin is one surface of all of them (surface nets, Taubin smoothing), each corner weighted to the bones of the shapes nearest.
Profiles of real bodies (measured of reference models) take the place of the round ones where the plan names them.

## The graph

Blocks give chains and take them: `BodyChain` (a chain of any kind), `BodyAttach` (a group), `BodyJoin`, `Humanoid` (a person of the
options of `SceneMannequin`), and `Creature` at its end. A library of graphs gives the kinds ready made
(`ElemenxGraphics/creature/<name>`): human, horse, centaur, hexapod-horse, tripod, spider, snake...

## Phases

- A: the graph kind, the plan, its skeleton and shapes, the person through it (the same mannequin as before).
- B: the person as good as its reference: profiles measured on the subdivided reference, a layer of relief, generators of the hand, the face and the ear, hair of cards.
- C: CreatureEditor: the plan as a tree, sliders, a view, presets.
- D: four legs: paws, hooves, tails, muzzles, gaits for any number of legs, clips of files; horse, centaur, six-legged horse, wolf.
- E: birds, reptiles, fish, insects and spiders, snakes; scales, fur and feathers.
