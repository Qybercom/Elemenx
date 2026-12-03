<!-- generated -->
# SceneBiomes

Земли игры: Names(), Has(name), Get(name), Define(name, {Ground, Scatter, Grass}) — temperate, taiga, tundra, desert, savanna, swamp, alien, rainforest, semidesert и steppe; Village(field, {X, Y, Houses, Radius, Seed, Shapes, Graph}) выкладывает дома и дороги на ровном и сухом месте — граф раскладки blueprints/layout/village (LayoutBlueprints: Site, Houses, Out), Graph — свой. Работает и в Node.

У биомов есть Climate — где они лежат на земле с биомами по климату (Biomes у SceneTerrainGenerator.Flat): {Height, Moisture, Temperature} или список таких конвертов. Встроенные temperate, taiga, tundra, desert, savanna и swamp вместе покрывают весь климат без пробелов; у alien конверта нет. Биом с Over (список имён) занимает место этих биомов там, где лежит сам: их вес уменьшается на его вес. Так rainforest (тепло и влажность от 0,6: тёмный густой тропический лес) встаёт на место swamp, temperate и savanna, semidesert (тепло, влажность 0,15–0,33: светлая пятнистая земля, кусты и камни) — на место desert и savanna, steppe (умеренное тепло, влажность до 0,3: травянистая равнина) — на место temperate. Без них в списке прежняя шестёрка лежит как раньше; все девять — список биомов планеты по умолчанию.

Layers(biome, name) — земля биома, как она видна сверху: слои поверх её грунта. Возвращает {Ground (цвет Low её земли), Grass, Under, Crowns}; каждый слой — {Cover (какую долю земли он закрывает, от 0 до 1), Color (средний цвет; null, если цвет не известен), Height и Radius (средние высота и радиус кроны в метрах), Parts}. Часть — форма правила посева биома (камни, модели Type rock, и правила пещер Under не входят): {Rule (номер правила), Shape, Seed (зерно правила при посеве: land-<имя>-<номер>, если не задано своё), Cover, Patch, Clumps (как их берёт граф посева: где растёт), Share (доля формы среди форм правила), Fill (какую долю места, где растёт, закрывают кроны), Height, Radius, Color}; трава биома (Grass) — часть с формой grass. Часть попадает в слой по высоте: ниже 1 м — трава, ниже 8 м — подлесок, выше — кроны; поле Layer правила (grass, under, crowns) кладёт всё правило в свой слой. Вид SceneFlora высотой со свой вид (средняя высота, умноженная на средний Size правила), с кроной шириной Width и цветом листьев; другая модель — размером своей модели (Size SceneModels), без цвета. biome — биом или его имя (name — имя для зерна своего биома); null, если такого биома нет. Из этих слоёв собирается дальняя картинка леса.

Check(list, field) проверяет, как биомы покрывают землю и её высоты: range — пустой диапазон; gap — полоса высот, где для какого-то климата нет биома (Heights, Moisture, Temperature этого пробела); unreachable — биом, чьих высот на земле нет; unused — биом, которого на земле нет совсем; uncovered — доля земли без биома. Возвращает {Problems, Share (доля земли каждого биома), Gap, Heights (диапазон высот, где биом есть)}. Без field проверяется только климат по полосам высот.

У палитры биома может быть Materials — из какого материала SceneMaterials сделана каждая её часть (Sand, Low, High, Rock, Snow, Deep, Road). Встроенные: taiga — почва с мхом и гравий, tundra — снег и гравий, desert — песок, savanna — глина на возвышенностях, swamp — почва и глина; temperate — материалы земли по умолчанию (газон, почва, скала, песок).

Земли миров без жизни (без травы и лесов, только камни): scorched-plains и scorched-highlands — базальтовые равнины и светлые нагорья раскалённого мира (Венера); hydrocarbon-dunes и hydrocarbon-shores — оранжево-бурые дюны и тёмные влажные берега углеводородного мира (Титан); dust-plains и dust-highlands — красная пыль и тёмные нагорья (Марс); frozen-plains и frozen-ridges — ледяные равнины и гряды (Европа); barren-maria и barren-highlands — тёмные моря и светлые материки безвоздушного мира (Луна). Какие из них у тела, решает класс его мира (Envelope Habitat, resources/terrain/habitats); на живом мире — земные, как были.

## Методы

- `Names()`
- `Has(name)`
- `Get(name)`
- `Define(name, biome)`
- `Layers(biome, name)`
- `Check(list, field)`
- `Village(field, options)`

## Пример

```example
<pre class="elemenx-code" style="white-space: pre-wrap;">{{Text}}</pre>
<script>
({
	Text: '',

	$OnCreate: function () {
		var biomes = this.$Service('SceneBiomes');
		var field = this.$Service('SceneTerrainGenerator').Flat({Size: 400, Height: 30, Water: 0.3, Seed: 'docs'});
		var village = biomes.Village(field, {X: 20, Y: 20, Houses: 6, Seed: 'docs'});

		this.Text = 'Lands: ' + biomes.Names().join(', ') + '\n\nA village: ' + village.Objects.map(function (house) {
			return house.Kind + ' at ' + house.X + ', ' + house.Y;
		}).join('; ') + '\nRoads: ' + village.Roads.length;
	}
})
</script>
```

## Тесты

- [gives a land as layers over its ground: grass, undergrowth and crowns, by the heights of what grows on it](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneBiomes/SceneBiomes.test.js#L20) — `libraries/ElemenxGraphics/services/SceneBiomes/SceneBiomes.test.js`
- [reads the lands of their resources, in their order](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/blueprints.test.js#L1019) — `tests/regression/blueprints.test.js`
- [lays a village on a ground as the code did](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/layout-graphs.test.js#L81) — `tests/regression/layout-graphs.test.js`
- [makes the provider only as a name of it is wanted, in the Application that wants it](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-provides.test.js#L47) — `tests/regression/library-provides.test.js`
- [makes the providers for a list, and none for a name no one declares](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-provides.test.js#L62) — `tests/regression/library-provides.test.js`
- [draws the grounds of the cells round a location, one ground with its own, and going over the outline takes the one beside as it is](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene-landing.test.js#L765) — `tests/regression/library-scene-landing.test.js`
- [draws the far ground of a body of no air in depths of its own, lit and coloured as the location, no weather over it](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene-landing.test.js#L1232) — `tests/regression/library-scene-landing.test.js`
- [takes the air round an eye and the lands of a ground of the envelope of a body, the Earth as it was](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L1059) — `tests/regression/library-scene.test.js`
- [makes a whole land of one biome of its World, and a village with its roads that nothing grows on](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13241) — `tests/regression/library-scene.test.js`
- [lays out the same village of the same seed, on what is level and dry, moved there if it must](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L14537) — `tests/regression/library-scene.test.js`
- [takes the lands of an application](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L14570) — `tests/regression/library-scene.test.js`
- [gives the very numbers it gave, in a range too, the same in each Service that had its own](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Random/Random.test.js#L27) — `libraries/ElemenxCommon/services/Random/Random.test.js`

+3 ещё в тех же файлах
