/*
 * The roads of a Scene: an object of kind road (the trait Road: Type of the SceneRoads Service, Points [[x, z] or [x, z, y]]
 * through which it goes, Closed, Width, Height over its line; Bridges and Tunnels [[from, to]] in metres along it, or
 * Structures: true to find them where it goes Clear metres over the ground or Cover under it (none shorter than Shortest,
 * 12 m); Follow: false, not along the ground between its points; Grade: how steep it may climb (else by its type); Elevated [[from, to, height]]: on
 * a viaduct there; Viaducts: false, no viaduct in place of a bank higher than Bank (8 m); Barriers; Along: lines of
 * things beside it) is drawn as its model, and the ground is made level under it, cut where it goes through a hill and
 * filled where it crosses a hollow: a point with no height of its own takes the one of the ground there, and the road goes
 * smoothly between them. A bridge stands on piers over the ground as it is, a tunnel goes under it between its portals,
 * through a hole cut in the ground (Carves of tunnel: RoadsCarves of the engine, SceneRoads.Carves), lit by lamps along its vault.
 * Roads that cross or end on one another meet at a junction, found by itself, or an object of kind junction (the trait
 * Junction: Radius, Surface, Form: ring for a roundabout, else found by its arms; diamond, cloverleaf, trumpet, roundabout, stack or none: the interchange there;
 * Closed: the barriers of a level crossing down; Under: under the ground, of roads in their tunnels) at its X and Y; the roads come to its level
 * and their paint stops at it. An object of kind
 * barrier (the trait Barrier: Type (guardrail, wall, jersey, tyres, fence), Height, Color, Step) stands along the road its Road names (Side, Gap, From, To) or on
 * Points of its own (Closed), apart from any road.
 * SurfaceAt(x, z) tells what is under a point, a road, a junction or the ground: {Road (its ID, empty on the ground),
 * Strip, Surface, Height, Grip, Drag}; Roads() gives the roads as SceneRoads makes them, Junctions() the junctions, for
 * what follows them (a car, a train, a walker on a path), Interchanges() the interchanges ({ID, Form, X, Z, Roads, Ramps}: their
 * ramps are roads of the network, drawn by objects of their own); BarrierHit(x, z, fromX, fromZ) whether a point went through a
 * barrier of a road.
 * The streets of the settlements of its sketch (their plans, SceneTerrainGenerator.SettlementPlan) are roads too, made with
 * the ground at once: a city or a town has streets, a village country roads, a hamlet gravel, a fort alleys, as wide as the
 * plan has them, a street drawn in the sketch of the type its Road tells (avenue, boulevard...); each is drawn by an
 * object of kind road of its own (street-<settlement>-<n>), none for a settlement of Roads false.
 */
Elemenx.Trait('SceneRoadNetwork', {
	RoadsStart: function () {
		var self = this;
		var scene = this.Scene();
		var engine = this.Engine();
		var roads = this.$Service('SceneRoads');
		var models = this.$Service('SceneModels');
		var terrain = this.$Service('SceneTerrainGenerator');
		var random = this.$Service('Random');
		var state = {Key: '', Made: [], Free: [], Junctions: [], Interchanges: [], Sketch: null, Given: null, Names: {}, Version: 0, Streets: [], StreetsOf: null, StreetIDs: {}, Ramps: [], RampIDs: {}, Carried: ''};
		var streetTypes = {city: 'street', town: 'street', village: 'country', hamlet: 'gravel', fort: 'alley'};

		/* The streets of the settlements of a sketch as specs of roads; they come of the sketch alone, so the same sketch gives the same ones. */
		function streetsOf (sketch) {
			var made;

			if (state.StreetsOf === sketch) return state.Streets;

			made = streetsMade(sketch);
			state.StreetsOf = sketch;
			state.Streets = made;
			state.StreetIDs = {};

			made.forEach(function (street) {
				state.StreetIDs[street.ID] = true;
			});

			return made;
		}

		/* The same, of the sketch alone: the network of the scene as it was. */
		function streetsMade (sketch) {
			var items = [];
			var made = [];

			(sketch && sketch.Layers || []).forEach(function (layer) {
				if (layer.Visible !== false && layer.Visible !== 'false')
					items = items.concat(layer.Items || []);
			});

			items.forEach(function (item) {
				if (item.Type !== 'settlement' || item.Visible === false || item.Roads === false || item.Roads === 'false' || !item.Points || item.Points.length < 3) return;

				terrain.SettlementPlan(item, items, function (name) {
					return terrain.SettlementSizes[name] || null;
				}).Streets.forEach(function (street, index) {
					if (street.Points && street.Points.length > 1)
						made.push({ID: 'street-' + item.ID + '-' + index, Type: street.Road || streetTypes[item.Kind] || 'street', Width: Number(street.Width) || 0, Points: street.Points, Closed: !!street.Closed});
				});
			});

			return made;
		}

		/* The objects that draw the streets: one of each, added after the frame (and those of streets gone taken away). */
		function carry (streets) {
			var key = JSON.stringify(streets);
			if (state.Carried === key) return;

			state.Carried = key;

			window.setTimeout(function () {
				var wanted = {};

				streets.forEach(function (street) {
					wanted[street.ID] = true;

					if (!scene.Objects[street.ID])
						self.Add('road', Object.assign({Name: ''}, street));
				});

				(state.CarriedIDs || []).forEach(function (id) {
					if (!wanted[id] && scene.Objects[id])
						self.Remove(id);
				});

				state.CarriedIDs = Object.keys(wanted);
			}, 0);
		}

		function objects (list) {
			return (list || scene.Order || []).filter(function (object) {
				return object.Traits && object.Traits.Road && (object.Traits.Road.Points || []).length > 1 && !state.StreetIDs[object.ID] && !state.RampIDs[object.ID];
			});
		}

		function junctions (list) {
			return (list || scene.Order || []).filter(function (object) {
				return object.Traits && object.Traits.Junction;
			});
		}

		function barriers (list) {
			return (list || scene.Order || []).filter(function (object) {
				return object.Traits && object.Traits.Barrier && (object.Traits.Barrier.Road || (object.Traits.Barrier.Points || []).length > 1);
			});
		}

		/* The barrier of an object, as a road has it. */
		function barrier (object) {
			var given = object.Traits.Barrier;

			return {Side: given.Side, Kind: given.Type, Height: given.Height, Gap: given.Gap, From: given.From, To: given.To, Color: given.Color, Step: given.Step};
		}

		function spec (object) {
			var given = object.Traits.Road;

			return {ID: object.ID, Type: given.Type, Points: given.Points, Closed: given.Closed === true || given.Closed === 'true', Width: given.Width, Height: given.Height, Bridges: given.Bridges, Tunnels: given.Tunnels, Structures: given.Structures, Clear: given.Clear, Cover: given.Cover, Shortest: given.Shortest, Follow: given.Follow, Grade: given.Grade, Elevated: given.Elevated, Viaducts: given.Viaducts, Bank: given.Bank, Barriers: given.Barriers, Along: given.Along, Marks: given.Marks, Straight: given.Straight, Segments: given.Segments, Radii: given.Radii};
		}

		/* The specs of the roads of the objects of list (else of the scene) as Network takes them, with their barriers, then the streets. */
		function specsOf (found, list, streets) {
			var fences = barriers(list);

			return found.map(function (object) {
				var made = spec(object);

				made.Barriers = (made.Barriers || []).concat(fences.filter(function (fence) {
					return fence.Traits.Barrier.Road === object.ID;
				}).map(barrier));

				return made;
			}).concat(streets || []);
		}

		/* The junctions of the objects of list (else of the scene) as Network takes them. */
		function junctionSpecs (list) {
			return junctions(list).map(function (object) {
				return {ID: object.ID, X: Number(object.Values.X) || 0, Z: Number(object.Values.Y) || 0, Radius: object.Traits.Junction.Radius, Surface: object.Traits.Junction.Surface, Kind: object.Traits.Junction.Form, Closed: object.Traits.Junction.Closed, Under: object.Traits.Junction.Under};
			});
		}

		/*
		 * The network again: the roads, their junctions, a model of each road, and the layer of the sketch under them; of the
		 * objects of list (else those of the scene), into what holds them (else the network of the scene).
		 */
		function make (found, settings, sketch, key, streets, list, into, given) {
			into = into || state;

			/* A copy: a field adds to its options what it read (its relief, its lands), the settings of the ground kept as told. */
			var options = Object.assign({}, settings, sketch ? {Sketch: sketch} : {});
			/* Made only when it is asked: a network made in a worker (given) asks none of it in the page. */
			var field = null;
			var ground = function (x, z) {
				field = field || terrain.Flat(options);

				return Math.max(0, field.Height(x, z));
			};
			/* The ground as it is, under the sea too: the roads find the water they cross (a bridge over it). */
			var level = function (x, z) {
				field = field || terrain.Flat(options);

				return field.Height(x, z);
			};
			var pool = roads.Work();
			var fences = barriers(list);
			var network = given || roads.Network(specsOf(found, list, streets), junctionSpecs(list), {Height: level});
			var hash = random.Hash(key);
			/* The ground the workers lay its models on: of the scene, or of the ground about to come (not to take the place of the other). */
			var shared = into === state ? 'roads-ground' : 'roads-ahead';

			into.Made = network.Roads;
			into.Junctions = network.Junctions;
			into.Interchanges = network.Interchanges || [];
			into.Version++;

			/* The ramps of its interchanges: roads of the network, drawn by objects of their own as the streets are. */
			into.Ramps = network.Roads.filter(function (road) {
				return road.Ramp;
			}).map(function (road) {
				return {ID: road.ID, Type: 'ramp', Points: road.Points.filter(function (point, index) {
					return index % 10 === 0 || index === road.Points.length - 1;
				}).map(function (point) {
					return [point.X, point.Z, point.Y];
				})};
			});
			into.RampIDs = {};

			into.Ramps.forEach(function (one) {
				into.RampIDs[one.ID] = true;
			});

			/* A barrier of a line of its own: a model of its own. */
			into.Free = fences.filter(function (fence) {
				return !fence.Traits.Barrier.Road;
			}).map(function (fence) {
				var made = roads.FreeBarrier(Object.assign(barrier(fence), {ID: fence.ID, Points: fence.Traits.Barrier.Points, Smooth: fence.Traits.Barrier.Smooth, Closed: fence.Traits.Barrier.Closed === true || fence.Traits.Barrier.Closed === 'true'}), {Height: ground});
				var name = 'barrier:' + fence.ID + ':' + hash;
				if (!models.Has(name))
					models.Define(name, {URL: name, Asset: roads.Asset([made]), Fit: false, Type: 'prop'});

				into.Names[fence.ID] = name;

				return made;
			});

			/*
			 * A junction is drawn with the first road it holds. The model of each road is made in a worker (SceneRoads.AssetOf, the
			 * ground shared once): an empty one stands for it until it comes, and what stands still is gathered again then.
			 */
			if (!pool.Inline()) {
				terrain.ShareGround(pool, options);

				pool.Share(shared, options);
			}

			into.Made.forEach(function (road) {
				var name = 'road:' + road.ID + ':' + hash;
				var held = into.Junctions.filter(function (junction) {
					return junction.Roads[0] === road.ID;
				});

				into.Names[road.ID] = name;

				if (models.Has(name)) return;

				if (pool.Inline()) {
					models.Define(name, {URL: name, Asset: roads.Asset([road], {Height: ground, Junctions: held}), Fit: false, Type: 'prop'});

					return;
				}

				models.Define(name, {URL: name, Asset: roads.Asset([]), Fit: false, Type: 'prop'});

				pool.Run('SceneRoads', 'AssetOf', [[road], {Ground: shared, Junctions: held}], function (error, asset) {
					models.Define(name, {URL: name, Asset: error ? roads.Asset([road], {Height: ground, Junctions: held}) : asset, Fit: false, Type: 'prop'});

					engine.StillLater();
				});
			});

			into.Sketch = {Layers: (sketch && sketch.Layers || []).concat([{ID: 'roads', Name: 'roads', Visible: true, Strength: 1, Items: roads.Sketch(into.Made, into.Junctions).map(function (item, index) {
				/* A little under the road: its squares, coarser than it, never show through it. */
				return Object.assign(item, {ID: 'road-' + item.Road + '-' + index, Points: item.Points.map(function (point) {
					return item.Type === 'road' ? [point[0], point[1], point[2] - 0.05] : point;
				})}, item.Type === 'flatten' ? {Height: item.Height - 0.05} : {});
			})}])};
		}

		/*
		 * The sketch of a ground with the roads over it, a layer of their lines at the levels of the roads. The roads take their
		 * heights from the ground as it is without them, made again only when a road or the ground changes.
		 */
		/* What the tunnels of the roads cut out of the ground: carves of its volume. */
		engine.RoadsCarves = function () {
			var made;

			/* Made again with the roads; the very same list while what it holds is the same, so the ground is not made again for nothing. */
			if (state.CarvedOf !== state.Made) {
				state.CarvedOf = state.Made;
				made = roads.Carves(state.Made, state.Junctions);

				if (!state.Carved || JSON.stringify(made) !== JSON.stringify(state.Carved))
					state.Carved = made;
			}

			return state.Carved;
		};

		/*
		 * What the network is made of, as a text: the same text, the same network. None of what a field adds to the options it
		 * read (its lands, its relief made): Regression: the options of a ground read once had its lands in them, and the
		 * network made before it came (RoadsAhead) was never taken.
		 */
		function keyOf (settings, sketch, streets, found, list) {
			return JSON.stringify([settings, sketch, streets, found.map(function (object) {
				return [object.ID, object.Traits.Road];
			}), junctions(list).map(function (object) {
				return [object.ID, object.Values.X, object.Values.Y, object.Traits.Junction];
			}), barriers(list).map(function (object) {
				return [object.ID, object.Traits.Barrier];
			})], function (name, value) {
				return name === 'BiomeList' || name === 'ReliefSources' || name === 'ReliefWasm' || name === 'GraphCode' || name === 'ReliefKey' || name === 'ClimateKey' ? undefined : value;
			});
		}

		/*
		 * The roads of a ground about to come (Scene: PrefetchGround), of the objects its World makes (list, as the scene makes
		 * them): {Sketch (as RoadsSketch gives it once they are in the scene), Carves (as RoadsCarves)}, or null while its
		 * network is made in a worker (asked again later); the network of the scene as it was. When they come, RoadsSketch
		 * takes the network made here, not made again.
		 */
		engine.RoadsAhead = function (settings, sketch, list) {
			var streets = streetsMade(sketch);
			var found = objects(list);
			var pool = roads.Work();
			var options;
			var key;
			var into;

			if (!found.length && !barriers(list).length && !streets.length) return {Sketch: sketch, Carves: []};

			key = keyOf(settings, sketch, streets, found, list);
			into = state.Ahead && state.Ahead.Key === key ? state.Ahead : null;

			/* Its network made in a worker (SceneRoads.NetworkOf): null till it comes, asked once. */
			if (!into && !pool.Inline()) {
				if (state.Asking === key) return null;

				options = Object.assign({}, settings, sketch ? {Sketch: sketch} : {});
				state.Asking = key;

				terrain.ShareGround(pool, options);

				pool.Share('roads-ahead', options);
				pool.Run('SceneRoads', 'NetworkOf', [specsOf(found, list, streets), junctionSpecs(list), {Ground: 'roads-ahead'}], function (error, network) {
					var made = {Key: key, Names: {}, Version: 0};

					if (state.Asking !== key || scene.Gone) return;

					state.Asking = null;

					make(found, settings, sketch, key, streets, list, made, error ? null : network);

					made.Carves = roads.Carves(made.Made, made.Junctions);
					state.Ahead = made;
				});

				return null;
			}

			if (!into) {
				into = {Key: key, Names: {}, Version: 0};

				make(found, settings, sketch, key, streets, list, into);

				into.Carves = roads.Carves(into.Made, into.Junctions);
				state.Ahead = into;
			}

			return {Sketch: into.Made.length || into.Free.length ? into.Sketch : sketch, Carves: into.Carves};
		};

		engine.RoadsSketch = function (settings, sketch) {
			var found;
			var key;
			var streets;
			/* Every frame asks: nothing changed in the scene, nothing to look at. */
			var quick = scene.Version + ':' + JSON.stringify(settings);
			if (state.Quick === quick && state.Given === sketch)
				return state.Made.length || state.Free.length ? state.Sketch : sketch;

			state.Quick = quick;
			state.Given = sketch;
			streets = streetsOf(sketch);
			found = objects();

			if (!found.length && !barriers().length && !streets.length) {
				if (state.Made.length || state.Free.length)
					state.Version++;

				state.Made = [];
				state.Free = [];
				state.Junctions = [];
				state.Key = '';

				return sketch;
			}

			key = keyOf(settings, sketch, streets, found);

			/* Made before it came (RoadsAhead): taken as it is. */
			if (key !== state.Key && state.Ahead && state.Ahead.Key === key) {
				state.Key = key;

				['Made', 'Junctions', 'Interchanges', 'Ramps', 'RampIDs', 'Free', 'Sketch'].forEach(function (name) {
					state[name] = state.Ahead[name];
				});

				Object.assign(state.Names, state.Ahead.Names);

				state.Version++;
				state.Ahead = null;
			}

			if (key !== state.Key) {
				state.Key = key;

				make(found, settings, sketch, key, streets);
			}

			carry(streets.concat(state.Ramps));

			/* The model of a road or a barrier is its own: an object made again takes it again (a street, the object that draws it). */
			found.concat(barriers(), streets.concat(state.Ramps).map(function (street) {
				return scene.Objects[street.ID];
			}).filter(Boolean)).forEach(function (object) {
				object.Shape = state.Names[object.ID];
			});

			return state.Sketch;
		};

		/*
		 * The streets of the settlements of the cells of the ring round a location (Scene: Ring) within RingReach of the eye: of
		 * those the ground of the scene has none (its own it draws itself, over its outline too), each by the first cell that
		 * has it. The model of a settlement's streets is made in a worker on the ground of its cell (SceneRoads.NetworkAsset), and
		 * drawn in the frame of the scene by the Map of its cell: [{ID, Shape, World, Turn}] (Turn: a matrix), Key what they are.
		 * Regression: past the outline of a location a town was bare ground, no street in it.
		 */
		engine.RingStreets = function () {
			var ring = scene.Ring;
			var field = scene.Ground && scene.Ground.Field;
			var own = {};
			var drawn = [];

			if (!ring || !field || engine.RingTowns === false) return {Key: '', Streets: drawn};

			itemsOf(field.Options && field.Options.Sketch).forEach(function (item) {
				if (item.Type === 'settlement')
					own[item.ID] = true;
			});

			(ring.Drawn || []).forEach(function (one) {
				var cell = one.Cell;
				var eye;
				var made;

				if (!cell.Shown || !cell.Map || !cell.Field.Border || cell.Field.Whole) return;

				eye = cell.Map.Back(scene.Eye[0], scene.Eye[2]);

				if (cell.Field.Border.Distance(eye[0], eye[1]) > (engine.RingReach || 1000)) return;

				made = ringStreetsOf(cell);

				made.forEach(function (street) {
					var at = cell.Map.Point(0, 0);

					if (own[street.Settlement] || !models.Has(street.Shape)) return;

					own[street.Settlement] = true;

					drawn.push({ID: street.Shape, Shape: street.Shape, World: [at[0], 0, at[1]], Turn: self.$Service('Math').Rotation([0, 1, 0], cell.Map.Turn), Values: {}, Size: 1});
				});
			});

			return {Key: drawn.map(function (street) {
				return street.Shape + '@' + street.World.join(',') + ':' + street.Turn.join(',');
			}).join('|'), Streets: drawn};
		};

		/* The items of the layers of a sketch that are seen. */
		function itemsOf (sketch) {
			var items = [];

			(sketch && sketch.Layers || []).forEach(function (layer) {
				if (layer.Visible !== false && layer.Visible !== 'false')
					items = items.concat(layer.Items || []);
			});

			return items;
		}

		/*
		 * The streets of the settlements of a cell of the ring, a model of each asked of a worker once (an empty one till it
		 * comes): [{Settlement, Shape}], kept with the cell while its sketch is the same.
		 */
		function ringStreetsOf (cell) {
			var sketch = cell.Field.Options && cell.Field.Options.Sketch || null;
			var pool;
			var name;
			var shared = false;
			var made = [];

			if (cell.Streets && cell.Streets.Of === sketch) return cell.Streets.Made;

			name = 'roads-ring:' + random.Hash(JSON.stringify(sketch));

			itemsOf(sketch).forEach(function (item) {
				var specs = [];
				var shape;

				if (item.Type !== 'settlement' || item.Visible === false || item.Roads === false || item.Roads === 'false' || !item.Points || item.Points.length < 3) return;

				(cell.Field.Sketch && cell.Field.Sketch.Settlements ? cell.Field.Sketch.Settlements() : []).forEach(function (plan) {
					if (plan.ID !== item.ID) return;

					plan.Streets.forEach(function (street, index) {
						if (street.Points && street.Points.length > 1)
							specs.push({ID: 'street-' + item.ID + '-' + index, Type: street.Road || streetTypes[item.Kind] || 'street', Width: Number(street.Width) || 0, Points: street.Points, Closed: !!street.Closed});
					});
				});

				if (!specs.length) return;

				shape = 'ring-streets:' + item.ID + ':' + name;

				made.push({Settlement: item.ID, Shape: shape});

				if (models.Has(shape)) return;

				models.Define(shape, {URL: shape, Asset: roads.Asset([]), Fit: false, Type: 'prop'});

				pool = pool || roads.Work();

				if (pool.Inline()) {
					models.Define(shape, {URL: shape, Asset: roads.NetworkAsset(specs, {Ground: cell.Field.Options}), Fit: false, Type: 'prop'});

					return;
				}

				if (!shared) {
					shared = true;

					terrain.ShareGround(pool, cell.Field.Options);

					pool.Share(name, cell.Field.Options);
				}

				pool.Run('SceneRoads', 'NetworkAsset', [specs, {Ground: name}], function (error, asset) {
					if (error && window.console)
						window.console.warn('Elemenx Scene: the streets of ' + item.ID + ' are made here, not in a worker: ' + (error.message || error));

					models.Define(shape, {URL: shape, Asset: error || !asset ? roads.NetworkAsset(specs, {Ground: cell.Field.Options}) : asset, Fit: false, Type: 'prop'});

					engine.StillLater();
				});
			});

			cell.Streets = {Of: sketch, Name: name, Made: made};

			return made;
		}

		engine.Roads = function () {
			return state.Made;
		};

		engine.Junctions = function () {
			return state.Junctions;
		};

		engine.Interchanges = function () {
			return state.Interchanges;
		};

		/* hints: a list a caller keeps of where on each road it was (a car: its wheels), so only the points near are looked at. */
		engine.SurfaceAt = function (x, z, hints) {
			var under = roads.Under(state.Made, x, z, hints);
			var junction = under ? null : roads.JunctionAt(state.Junctions, x, z);
			var field = scene.Ground && scene.Ground.Field;
			var surface;

			if (under)
				return under;

			/* On its carriageway, or on a sidewalk round one of its corners (raised a kerb high, lowered at a zebra). */
			if (junction) {
				var on = roads.JunctionSurface(junction, x, z);

				surface = roads.Surface(on.Surface);

				return {Road: junction.ID, Strip: on.Strip, Surface: on.Surface, Height: junction.Y + (junction.Deck || 0) + on.Lift, Grip: surface.Grip, Drag: surface.Drag};
			}

			return {Road: '', Strip: '', Surface: 'ground', Height: field ? Math.max(0, field.Height(x, z)) : 0, Grip: 1, Drag: 0};
		};

		engine.BarrierHit = function (x, z, fromX, fromZ, hints) {
			return state.Made.length || state.Free.length ? roads.BarrierHit(state.Made.concat(state.Free), x, z, fromX, fromZ, hints) : null;
		};

		self.RoadsState = state;
	},

	/* What is under a point of the ground, a road, a junction or the ground: {Road, Strip, Surface, Height, Grip, Drag}. */
	SurfaceAt: function (x, z) {
		return this.Engine().SurfaceAt(x, z);
	},

	/* The roads of the scene as SceneRoads makes them: [{ID, Type, Width, Strips, Points, Spans, Barriers}]. */
	Roads: function () {
		return this.Engine().Roads();
	},

	/* The junctions of the roads of the scene: [{ID, X, Y, Z, Radius, Surface, Roads}]. */
	Junctions: function () {
		return this.Engine().Junctions();
	},

	/* The interchanges of the roads of the scene: [{ID, Form, X, Z, Roads, Ramps (the IDs of their ramps, roads too)}]. */
	Interchanges: function () {
		return this.Engine().Interchanges();
	}
});
