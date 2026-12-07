<!-- generated -->
# SceneCreatures

Живые существа любого вида, собранные из графа типа `creature`: человек, лошадь, кентавр, шестиногая лошадь, трёхногий ходок, паук, змея, осьминог. Граф задаёт **план тела**, по плану строятся скелет и формы, из форм — одна кожа (как у SceneMannequin: surface nets и сглаживание). Результат — ассет в форме Gltf, Scene рисует его, привязывает кожу к костям и проигрывает клипы, как у модели из файла. Подробное устройство описано в `docs/CREATURES.md`.

**Цепочка** — линия костей:
- `Kind`: trunk, neck, head, arm, leg, wing, tail, tentacle, fin, ear, horn, finger, toe;
- откуда растёт: `Parent`, `At` (0–1 вдоль родителя), `Place` (сбоку, вверх, вперёд — в радиусах родителя);
- куда идёт: `Direction`, длины костей `Lengths`, радиусы в суставах `Radii`;
- изгибы: `Bends` (вниз, в градусах на каждую кость), `Sways` (вбок: так изгибается змея);
- сплюснутость `Flat` и окончание `End`: hand, paw, hoof, foot, claw, fin или ball.

Цепочки корпуса (trunk, neck, head) сливаются между собой, остальные — конечности: каждая сливается только с корпусом, но не с соседней конечностью.

**Конечности задаются группами, а не парами.** Group(chains, group, count, at, till, fan) и блок BodyAttach раскладывают одну конечность вместе со всем, что из неё растёт:
- `single` — одна, например третья нога или хвост;
- `pair` — левая и правая, зеркально; с `Count` получается ряд пар: три пары дают шестиногую лошадь;
- `ring` — N по кругу родителя: щупальца, ноги трёхногого;
- `row` — N вдоль родителя.

`Fan` разворачивает ряд веером: задние назад, передние вперёд, как ноги паука. Кадр каждой цепочки переносится от родителя, поэтому отражённая или повёрнутая конечность остаётся той же конечностью вместе с пальцами и когтями.

Блоки графа: BodyChain, BodyAttach, BodyJoin, Humanoid (человек с опциями SceneMannequin) и Creature (конец: размер, детализация, цвет кожи и глаз). Готовые существа библиотеки лежат в `ElemenxGraphics/creature/<имя>`: human, horse, hexapod-horse, tripod, spider, snake, octopus. Define(name, graph, parameters) регистрирует модель в SceneModels, она собирается при первом запросе.

## Методы

- `Plan(graph, parameters)`
- `Group(chains, group, count, at, till, fan)`
- `Skeleton(plan)`
- `Shapes(plan, skeleton)`
- `Asset(plan)`
- `Height(plan)`
- `Define(name, graph, parameters)`

## Пример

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

## Тесты

- [lays a limb out as a pair, a ring or a row, its copies named and its parts with it](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L19) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [builds a skeleton of a plan: a pair mirrored, a ring round its parent, any number of legs](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L41) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [bends a limb down and sways a body to its side](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L84) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [runs the graphs of the library: a horse of six legs, a spider of eight, an octopus of a ring of eight](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L96) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [makes a creature an asset: a closed skin on the ground, weighted to its bones, its eyes](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L118) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [leaves the blocks of models theirs: a model of Join still made](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L151) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
- [makes a person through the graph as SceneMannequin does](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js#L157) — `libraries/ElemenxGraphics/services/SceneCreatures/SceneCreatures.test.js`
