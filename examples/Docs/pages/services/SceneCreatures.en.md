<!-- generated -->
# SceneCreatures

SceneCreatures: living things of any kind made of a graph of the kind creature (Blueprints): a person, a horse, a centaur, a horse of six legs, a walker of three, a spider, a snake. The graph gives a plan of the body, the plan a skeleton, the skeleton and the plan the shapes, the shapes a skin (SceneMannequin: surface nets, smoothed); the result an asset as Gltf gives one, drawn, skinned and played by a Scene as any model of a file. docs/CREATURES.md tells it all.

- Plan(graph, parameters): runs a graph of a creature (an object, its JSON, or the name of one of the resources, ElemenxGraphics/creature/<name>): {Size, Detail, Ground, Chains}. A chain is a line of bones: {ID, Kind (trunk, neck, head, arm, leg, wing, tail, tentacle, fin, ear, horn, finger, toe), Parent (the ID of the chain it grows from, none for a root), At (where along it, 0 to 1), Place ([side, up, forward] from that point, in radii of the parent there), Start (a root: where it starts, metres), Direction ([x, y, z]: its way at rest; +Y up, +Z forward, +X its left), Lengths (of its bones, metres), Radii (at its joints, one more than its bones), Bends (degrees each bone turns from the one before, round its side, down), Sways (degrees each turns to its left, round its up), Flat (its depth against its width), End (none, ball, hand, paw, hoof, foot, claw, fin: what it ends in), Eyes ({Size, Place}: a head's), Mirror, Spin (what Group gave it)}; or {Humanoid: options of SceneMannequin}.
- Group(chains, group, count, at, till, fan): a limb (its chains: the first its root, the others grown from it) laid out: single (as it is), pair (left and right, mirrored: the copies named Left, Right), ring (count round its parent, its Spin), row (count along its parent from at to till); fan: degrees a row (or the pairs of a row) fans out, the hindmost turned back by half of it, the foremost forward; what the Attach block does.
- Skeleton(plan): its bones at rest [{Name (<ID><index>, <ID>End), Parent, At, Chain, Kind}] and Chains (each its joints, its frames and radii).
- Shapes(plan, skeleton): its shapes as SceneMannequin has them: a loft along each bone (its radii round it an ellipse of Flat), its end, its eyes; a limb melts into the trunk, not into another limb.
- Asset(plan): the creature as Gltf gives one (a person of the options of Humanoid as SceneMannequin.Asset gives it), standing on the ground (its lowest point at 0, Ground false: as made).
- Height(plan): how tall it stands (of its joints and radii): its Size when the plan names none (Size 0).
- Define(name, graph, parameters): a model of SceneModels of that name, made when it is first asked for.

Its blocks, named Body... apart from those of models (a Chain and a Join of the same name took their place): BodyChain (a chain of its properties; Parts: what grows from it, of no parent of its own), BodyAttach (a limb laid out on a chain To: Group, Count, At, Till, Fan, Place), BodyJoin (chains of many blocks as one list), Humanoid (a person of the options of SceneMannequin) and Creature (the end: Size, Detail, Ground, Color, Eyes). The library's creatures (ElemenxGraphics/creature/<name>): human, horse, hexapod-horse, tripod, spider, snake, octopus. The same functions run in Node: they read no page.

## Methods

- `Plan(graph, parameters)`
- `Group(chains, group, count, at, till, fan)`
- `Skeleton(plan)`
- `Shapes(plan, skeleton)`
- `Asset(plan)`
- `Height(plan)`
- `Define(name, graph, parameters)`

## Example

```example
<pre class="elemenx-code" style="white-space: pre-wrap;">{{Text}}</pre>
<script>
({
	Text: '',

	$OnCreate: function () {
		var creatures = this.$Service('SceneCreatures');
		var leg = {ID: 'Leg', Kind: 'leg', Lengths: [0.4, 0.4], Radii: [0.06, 0.04, 0.03], Direction: [0, -1, 0], End: 'hoof'};
		var laid = creatures.Group([leg], 'pair', 3, 0.1, 0.9);

		this.Text = 'Three pairs of one leg: ' + laid.map(function (chain) {
			return chain.ID;
		}).join(', ') + '\n\n' + ['hexapod-horse', 'spider', 'octopus', 'tripod'].map(function (name) {
			var plan = creatures.Plan('ElemenxGraphics/creature/' + name);

			return name + ': ' + plan.Chains.length + ' chains, ' + creatures.Skeleton(plan).Bones.length + ' bones';
		}).join('\n') + '\n\nIn a scene: SceneCreatures.Define(\'spider\', \'ElemenxGraphics/creature/spider\'), then <SceneObject Kind="unit" Model="spider" />';
	}
})
</script>
```

## Tests

- [lays a limb out as a pair, a ring or a row, its copies named and its parts with it](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L19) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [builds a skeleton of a plan: a pair mirrored, a ring round its parent, any number of legs](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L41) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [bends a limb down and sways a body to its side](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L84) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [runs the graphs of the library: a horse of six legs, a spider of eight, an octopus of a ring of eight](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L96) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [makes a creature an asset: a closed skin on the ground, weighted to its bones, its eyes](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L118) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [leaves the blocks of models theirs: a model of Join still made](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L151) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [makes a person through the graph as SceneMannequin does](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L157) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
