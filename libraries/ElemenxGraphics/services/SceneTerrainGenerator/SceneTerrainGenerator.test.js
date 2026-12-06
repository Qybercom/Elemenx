import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

function square (x0, z0, x1, z1) {
	return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
}

function inside (polygon, x, z) {
	var within = false;
	var a;
	var b;

	for (a = 0, b = polygon.length - 1; a < polygon.length; b = a++) {
		if (polygon[a][1] > z !== polygon[b][1] > z && x < (polygon[b][0] - polygon[a][0]) * (z - polygon[a][1]) / (polygon[b][1] - polygon[a][1]) + polygon[a][0])
			within = !within;
	}

	return within;
}

function distance (line, x, z) {
	var best = Infinity;
	var a;

	for (a = 0; a + 1 < line.length; a++) {
		var dx = line[a + 1][0] - line[a][0];
		var dz = line[a + 1][1] - line[a][1];
		var t = Math.max(0, Math.min(1, ((x - line[a][0]) * dx + (z - line[a][1]) * dz) / (dx * dx + dz * dz || 1)));

		best = Math.min(best, Math.hypot(line[a][0] + dx * t - x, line[a][1] + dz * t - z));
	}

	return best;
}

/* The four corners of a lot, turned as it stands: its front, the side of +z of its model, to its street. */
function corners (lot) {
	var c = Math.cos(lot.Turn);
	var s = Math.sin(lot.Turn);

	return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (corner) {
		var x = corner[0] * lot.Width / 2;
		var z = corner[1] * lot.Depth / 2;

		return [lot.X + c * x + s * z, lot.Z + c * z - s * x];
	});
}

describe('Contract: the plan of a settlement of a sketch: its streets, its lots along them, its walls, gates and towers', function () {
	var terrain;

	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneTerrainGenerator', 'service:Noise', 'service:Workers']);

		terrain = Elemenx.Service('SceneTerrainGenerator');
	});

	function plan (item, others) {
		return terrain.SettlementPlan(Object.assign({ID: 'place'}, item), others || [], function (name) {
			return terrain.SettlementSizes[name] || null;
		});
	}

	/*
	 * Regression: laid out again for each ground made of the same sketch (the cells round a location, each job of a worker),
	 * gigabytes of garbage a minute. The same settlement among the same things near it: the very plan; another near it, another.
	 */
	it('makes the plan of the same settlement among the same things once, and again when what is near it is other', function () {
		var outline = square(380, 380, 620, 620);
		var first = plan({Kind: 'village', Points: outline});
		var road = {ID: 'road', Type: 'road', Points: [[380, 500], [620, 500]], Width: 8};
		var far = {ID: 'far', Type: 'road', Points: [[5000, 5000], [5200, 5000]], Width: 8};

		expect(plan({Kind: 'village', Points: outline})).toBe(first);
		expect(plan({Kind: 'village', Points: outline}, [far])).toBe(first);
		expect(plan({Kind: 'village', Points: outline}, [road])).not.toBe(first);
	});

	/* Regression: each job of a worker wrote its options out (a sketch is a megabyte) to find the field of them. */
	it('finds the field of the very options asked for again without writing them out', function () {
		var options = {Size: 300, Height: 20, Seed: 'field-of-options'};
		var field = terrain.Field('Flat', options);
		var stringify = JSON.stringify;
		var written = 0;

		JSON.stringify = function () {
			written++;

			return stringify.apply(JSON, arguments);
		};

		try {
			expect(terrain.Field('Flat', options)).toBe(field);
		}
		finally {
			JSON.stringify = stringify;
		}

		expect(written).toBe(0);
	});

	it('lays a city of the grid layout on a grid along its longest side, none of its streets on its edge, its lots wholly inside, off the streets and each other, facing their street', function () {
		var outline = square(0, -120, 160, 30);
		var city = plan({Kind: 'city', Layout: 'grid', Points: outline});
		var lines = city.Streets.map(function (street) {
			return street.Points;
		});

		expect(city.Streets.length).toBeGreaterThan(4);
		expect(city.Streets.every(function (street) {
			var a = street.Points[0];
			var b = street.Points[street.Points.length - 1];
			var middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

			return (Math.abs(a[0] - b[0]) < 1e-6 || Math.abs(a[1] - b[1]) < 1e-6) && inside(outline, middle[0], middle[1]) && distance(outline.concat([outline[0]]), middle[0], middle[1]) > street.Width;
		})).toBe(true);

		expect(city.Lots.length).toBeGreaterThan(15);

		city.Lots.forEach(function (lot) {
			expect(corners(lot).every(function (corner) {
				return inside(outline, corner[0], corner[1]);
			})).toBe(true);
			expect(city.Streets.every(function (street) {
				return distance(street.Points, lot.X, lot.Z) > street.Width / 2 + Math.min(lot.Width, lot.Depth) / 2;
			})).toBe(true);
			expect(city.Lots.every(function (other) {
				return other === lot || Math.hypot(other.X - lot.X, other.Z - lot.Z) > (Math.max(other.Width, other.Depth) + Math.max(lot.Width, lot.Depth)) * 0.42;
			})).toBe(true);

			/* Its front looks at the street nearest it. */
			var front = [lot.X + Math.sin(lot.Turn) * lot.Depth, lot.Z + Math.cos(lot.Turn) * lot.Depth];

			expect(Math.min.apply(null, lines.map(function (line) {
				return distance(line, front[0], front[1]);
			}))).toBeLessThan(Math.min.apply(null, lines.map(function (line) {
				return distance(line, lot.X, lot.Z);
			})));
		});

		/* Towers and business centres in its core only (the third of its reach, where their lot begins), the buildings of a city round it. */
		var reach = Math.hypot(80, 75);
		var core = city.Lots.filter(function (lot) {
			return terrain.SettlementKinds.city.Core[lot.Class];
		});

		expect(core.length).toBeGreaterThan(0);
		expect(core.every(function (lot) {
			return Math.hypot(lot.X - 80, lot.Z + 45) < reach * 0.35 + Math.hypot(lot.Width, lot.Depth) + 6;
		})).toBe(true);
		expect(city.Lots.filter(function (lot) {
			return Math.hypot(lot.X - 80, lot.Z + 45) > reach * 0.7;
		}).every(function (lot) {
			return terrain.SettlementKinds.city.Classes[lot.Class];
		})).toBe(true);
		/* A step of 39 metres would lay streets 2 metres off its edges: none of those. */
		expect(plan({Kind: 'city', Layout: 'grid', Points: outline, Block: 39}).Streets.every(function (street) {
			return street.Points.every(function (point) {
				return point[0] > 10 && point[0] < 150 || Math.abs(street.Points[0][0] - street.Points[1][0]) > 1e-6;
			});
		})).toBe(true);
		expect(city.Walls).toEqual([]);
		expect(city.Gates).toEqual([]);
	});

	it('gives a village a main street with lanes off it, takes the streets drawn in it instead, builds none on a square and those of a district in it', function () {
		var outline = square(-120, -100, -30, -20);
		var village = plan({Kind: 'village', Layout: 'main', Points: outline});
		var main = village.Streets[0];

		expect(main.Points[0][1]).toBeCloseTo(main.Points[1][1], 6);
		expect(village.Streets.length).toBeGreaterThan(2);
		expect(village.Streets.slice(1).every(function (lane) {
			return Math.abs(lane.Points[0][0] - lane.Points[1][0]) < 1e-6 && lane.Width < main.Width;
		})).toBe(true);
		expect(village.Lots.length).toBeGreaterThan(8);
		expect(village.Lots.every(function (lot) {
			return Object.keys(terrain.SettlementKinds.village.Classes).indexOf(lot.Class) >= 0;
		})).toBe(true);

		/* The same seed the same plan; another another. */
		expect(plan({Kind: 'village', Layout: 'main', Points: outline})).toEqual(village);
		expect(plan({Kind: 'village', Layout: 'main', Points: outline, Seed: 'other'}).Lots).not.toEqual(village.Lots);

		/* Its own streets, a square and a district of villas. */
		var drawn = [
			{ID: 's1', Type: 'street', Points: [[-110, -85], [-40, -85]], Width: 8},
			{ID: 's2', Type: 'street', Points: [[-110, -40], [-40, -40]]},
			{ID: 'q', Type: 'square', Points: square(-70, -55, -40, -25)},
			{ID: 'd', Type: 'district', Kind: 'noble', Points: square(-120, -100, -30, -62)}
		];
		var made = plan({Kind: 'village', Layout: 'main', Points: outline}, drawn);

		expect(made.Streets).toEqual([{Points: drawn[0].Points, Width: 8}, {Points: drawn[1].Points, Width: terrain.SettlementKinds.village.Street}]);
		expect(made.Lots.some(function (lot) {
			return inside(drawn[2].Points, lot.X, lot.Z);
		})).toBe(false);

		/* The class of a lot is of the place its street passes it: villas along the street in the district, the village along the other. */
		var villas = made.Lots.filter(function (lot) {
			return lot.Z < -62;
		});
		var others = made.Lots.filter(function (lot) {
			return lot.Z > -62;
		});

		expect(villas.length).toBeGreaterThan(1);
		expect(villas.every(function (lot) {
			return lot.District === 'noble' && lot.Class === 'villa';
		})).toBe(true);
		expect(others.length).toBeGreaterThan(2);
		expect(others.every(function (lot) {
			return lot.District === '' && terrain.SettlementKinds.village.Classes[lot.Class];
		})).toBe(true);
		expect(plan({Kind: 'village', Layout: 'main', Points: outline, Density: 0}).Lots).toEqual([]);
	});

	/* Regression: houses of a settlement stood on a road of the sketch through it (and on a river): lots keep off all its ways. */
	it('builds no lot of a settlement on a road, a street not its own or a river of the sketch through it', function () {
		var outline = square(-150, -150, 150, 150);
		var road = {Type: 'road', Points: [[-200, -40], [0, 10], [200, 60]], Width: 8};
		var river = {Type: 'river', Points: [[-60, -200], [-40, 0], [-70, 200]], Width: 14};
		var town = plan({Kind: 'town', Points: outline}, [road, river]);
		var free = plan({Kind: 'town', Points: outline});

		expect(town.Lots.length).toBeGreaterThan(20);
		expect(town.Lots.length).toBeLessThan(free.Lots.length);

		town.Lots.forEach(function (lot) {
			corners(lot).concat([[lot.X, lot.Z]]).forEach(function (point) {
				expect(distance(road.Points, point[0], point[1])).toBeGreaterThan(road.Width / 2 + 1);
				expect(distance(river.Points, point[0], point[1])).toBeGreaterThan(river.Width / 2 + 1);
			});
		});

		/* Without them, some stood there. */
		expect(free.Lots.some(function (lot) {
			return distance(road.Points, lot.X, lot.Z) < road.Width / 2 + 1;
		}) || free.Lots.some(function (lot) {
			return distance(river.Points, lot.X, lot.Z) < river.Width / 2 + 1;
		})).toBe(true);
	});

	it('walls a fort round, a tower at each corner, a gate on the wall where each street goes out, the way through it along the street', function () {
		var outline = square(-100, 60, -20, 140);
		var fort = plan({Kind: 'fort', Points: outline});
		var ring = outline.concat([outline[0]]);

		expect(fort.Walls).toEqual([ring]);
		expect(fort.Towers).toEqual(outline.map(function (point) {
			return {X: point[0], Z: point[1]};
		}));
		expect(fort.Gates.length).toBe(fort.Streets.length * 2);

		fort.Gates.forEach(function (gate) {
			var street = fort.Streets.filter(function (one) {
				return distance(one.Points, gate.X, gate.Z) < 6;
			})[0];
			var a = street.Points[0];
			var b = street.Points[street.Points.length - 1];

			expect(distance(ring, gate.X, gate.Z)).toBeLessThan(1e-6);
			expect(Math.abs(Math.sin(gate.Turn - Math.atan2(b[0] - a[0], b[1] - a[1])))).toBeLessThan(1e-6);
		});

		expect(plan({Kind: 'village', Points: outline, Walls: true}).Walls).toEqual([ring]);
		expect(plan({Kind: 'city', Points: [[0, 0], [10, 0]]}).Streets).toEqual([]);
	});

	function round (radius) {
		var made = [];
		var i;

		for (i = 0; i < 12; i++)
			made.push([Math.cos(i / 12 * Math.PI * 2) * radius * (1 + 0.1 * Math.sin(i * 2.3)), Math.sin(i / 12 * Math.PI * 2) * radius * (1 + 0.1 * Math.cos(i * 1.7))]);

		return made;
	}

	function straying (line) {
		var a = line[0];
		var b = line[line.length - 1];

		return Math.max.apply(null, line.map(function (point) {
			return distance([a, b], point[0], point[1]);
		}));
	}

	function wellPlaced (made, outline) {
		made.Lots.forEach(function (lot) {
			corners(lot).forEach(function (point) {
				expect(inside(outline, point[0], point[1])).toBe(true);
			});
			made.Streets.forEach(function (street) {
				var line = street.Closed ? street.Points.concat([street.Points[0]]) : street.Points;

				expect(distance(line, lot.X, lot.Z)).toBeGreaterThan(street.Width / 2 + Math.min(lot.Width, lot.Depth) / 2 - 0.01);
			});
		});
	}

	it('lays a village along a bent street of its own or along a road through it, on a hillside in terraces along the level', function () {
		var outline = round(180);
		var village = plan({Kind: 'village', Points: outline, Seed: 'v'});
		var main = village.Streets[0];

		/* Its kind's layout: a main street bent as a way across the country, lanes off it ending on it, houses along them. */
		expect(terrain.SettlementKinds.village.Layout).toBe('road');
		expect(straying(main.Points)).toBeGreaterThan(5);
		expect(village.Streets.length).toBeGreaterThan(4);

		village.Streets.slice(1).forEach(function (lane) {
			expect(distance(main.Points, lane.Points[0][0], lane.Points[0][1])).toBeLessThan(1);
			expect(lane.Width).toBeLessThan(main.Width);
		});

		expect(village.Lots.length).toBeGreaterThan(30);

		wellPlaced(village, outline);

		expect(plan({Kind: 'village', Points: outline, Seed: 'v'})).toEqual(village);

		/* A road of the sketch through it: no main street of its own, its houses on both sides of the road, its lanes off it. */
		var road = {Type: 'road', Points: [[-400, -80], [0, 20], [400, -30]], Width: 9};
		var along = plan({Kind: 'village', Points: outline, Seed: 'v'}, [road]);
		var lining = along.Lots.filter(function (lot) {
			return distance(road.Points, lot.X, lot.Z) < 20;
		});

		expect(along.Streets.every(function (lane) {
			return distance(road.Points, lane.Points[0][0], lane.Points[0][1]) < 1;
		})).toBe(true);
		expect(lining.filter(function (lot) {
			return lot.Z > 0;
		}).length).toBeGreaterThan(5);
		expect(lining.length).toBeGreaterThan(12);

		/* A hillside: streets along the level each side of the main one, short ways up and down between them. */
		var hill = plan({Kind: 'village', Points: outline, Seed: 'v', Slope: 0.1, Contour: 0.5});
		var level = hill.Streets.filter(function (street) {
			var a = street.Points[0];
			var b = street.Points[street.Points.length - 1];

			return Math.hypot(b[0] - a[0], b[1] - a[1]) > 100 && Math.abs(Math.sin(Math.atan2(b[1] - a[1], b[0] - a[0]) - 0.5)) < 0.35;
		});

		expect(level.length).toBe(3);
		expect(hill.Streets.length).toBeGreaterThan(5);

		wellPlaced(hill, outline);
	});

	it('lays a town about its old centre: a market square, streets out of it, a ring round the old town, a grid past it ending on the ring', function () {
		var outline = round(450);
		var town = plan({Kind: 'town', Points: outline, Seed: 't'});
		/* Its middle: the mean of its outline. */
		var mid = [0, 1].map(function (axis) {
			return outline.reduce(function (sum, point) {
				return sum + point[axis] / outline.length;
			}, 0);
		});
		var reach = Math.max.apply(null, outline.map(function (point) {
			return Math.hypot(point[0] - mid[0], point[1] - mid[1]);
		}));
		var old = reach * 0.4;
		var market = Math.max(12, reach * 0.08);
		var rings = town.Streets.filter(function (street) {
			return street.Closed;
		});
		var rays = town.Streets.filter(function (street) {
			return !street.Closed && Math.hypot(street.Points[0][0] - mid[0], street.Points[0][1] - mid[1]) < market + 1;
		});
		var grid = town.Streets.filter(function (street) {
			return street.Points.length === 2;
		});

		expect(terrain.SettlementKinds.town.Layout).toBe('radial');

		/* Round the market, round the old town, a crooked one inside it. */
		var ring = rings.filter(function (one) {
			return Math.abs(Math.hypot(one.Points[0][0] - mid[0], one.Points[0][1] - mid[1]) - old) < 2;
		})[0];

		expect(rings.length).toBe(3);
		expect(rings.filter(function (one) {
			return Math.abs(Math.hypot(one.Points[0][0] - mid[0], one.Points[0][1] - mid[1]) - market) < 0.5;
		}).length).toBe(1);

		ring.Points.forEach(function (point) {
			/* On its circle of 32 sides. */
			expect(Math.hypot(point[0] - mid[0], point[1] - mid[1])).toBeLessThan(old + 0.01);
			expect(Math.hypot(point[0] - mid[0], point[1] - mid[1])).toBeGreaterThan(old * Math.cos(Math.PI / 32) - 0.01);
		});

		expect(rays.length).toBe(6);
		expect(grid.length).toBeGreaterThan(20);

		/* Its grid past the ring, its streets that come to it ending on it. */
		grid.forEach(function (street) {
			street.Points.forEach(function (point) {
				var far = Math.hypot(point[0] - mid[0], point[1] - mid[1]);

				expect(far).toBeGreaterThan(old - 1.01);

				if (far < old + 2.5)
					expect(distance(ring.Points.concat([ring.Points[0]]), point[0], point[1])).toBeLessThan(2.5);
			});
		});

		/* No house on its market square. */
		expect(town.Lots.some(function (lot) {
			return Math.hypot(lot.X - mid[0], lot.Z - mid[1]) < market;
		})).toBe(false);
		expect(town.Lots.length).toBeGreaterThan(300);

		wellPlaced(town, outline);
	});

	it('lays a city in districts: avenues out of its middle and round it, a grid in its core, in each district a grid turned its own way', function () {
		var outline = round(900);
		var city = plan({Kind: 'city', Points: outline, Seed: 'c'});
		var avenues = city.Streets.filter(function (street) {
			return street.Road === 'avenue';
		});
		var turns = {};

		expect(terrain.SettlementKinds.city.Layout).toBe('districts');
		expect(avenues.filter(function (street) {
			return street.Closed;
		}).length).toBe(1);
		expect(avenues.filter(function (street) {
			return !street.Closed;
		}).length).toBe(3);
		expect(city.Streets.filter(function (street) {
			return street.Road === 'boulevard' && street.Closed;
		}).length).toBe(1);

		avenues.forEach(function (street) {
			expect(street.Width).toBe(26);
		});

		/* The ways its grids are turned (a quarter turn the same): the core and its districts, most of them their own way. */
		city.Streets.forEach(function (street) {
			if (street.Road || street.Points.length !== 2) return;

			var a = street.Points[0];
			var b = street.Points[1];
			var turn = (Math.atan2(b[1] - a[1], b[0] - a[0]) % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2);

			turns[Math.round(turn * 20)] = true;
		});

		expect(Object.keys(turns).length).toBeGreaterThan(5);
		expect(city.Lots.length).toBeGreaterThan(800);

		wellPlaced(city, outline);
	});
});

describe('Contract: the zones of a ground and where things may grow on it', function () {
	var terrain;

	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneTerrainGenerator', 'service:SceneBiomes']);

		terrain = Elemenx.Service('SceneTerrainGenerator');
	});

	/* Regression: a land of low hills (Height 22) was rock above 10 units, and no grass grew there: its zones were parts of its Height only. */
	it('begins rock and snow where Rock and Snow say, none of them with false, and paints a land of low hills all of grass', function () {
		var hills = terrain.Flat({Size: 400, Height: 22, Water: 0, Rock: false, Snow: false, Seed: 'hills'});
		var usual = terrain.Flat({Size: 400, Height: 22, Water: 0, Seed: 'hills'});
		var told = terrain.Flat({Size: 400, Height: 100, Rock: 0.6, Snow: 0.9, Seed: 'hills'});
		var grass = terrain.Paint(hills, 0, 0, 20, 0);

		expect(hills.Rock).toBe(Infinity);
		expect(hills.Snow).toBe(Infinity);
		expect(usual.Rock).toBeCloseTo(9.9, 5);
		expect(usual.Snow).toBeCloseTo(16.5, 5);
		expect(told.Rock).toBe(60);
		expect(told.Snow).toBe(90);
		expect(grass[1]).toBeGreaterThan(grass[0]);
		expect(terrain.Paint(usual, 0, 0, 12, 0)).toEqual([0.45, 0.42, 0.36]);
		expect(terrain.Paint(usual, 0, 0, 20, 0)).toEqual([0.93, 0.94, 0.96]);
		expect(terrain.Paint(told, 0, 0, 50, 0)).not.toEqual([0.45, 0.42, 0.36]);
		expect(terrain.Paint(told, 0, 0, 70, 0)).toEqual([0.45, 0.42, 0.36]);
		/* A steep slope is rock wherever it is. */
		expect(terrain.Paint(hills, 0, 0, 5, 0.5)).toEqual([0.42, 0.39, 0.35]);
	});

	/*
	 * A settlement on a hillside: its ground a terrace of 8% along the same way (Flat), a fifth of its hills kept (Relief),
	 * moved 12 m at most (Shift: on 40% its edges steeper than 8%, its middle not), eased into the land round it (Wide); past
	 * that the land as it was. Regression: its streets on the hillside cut it into steps of bare earth and walls.
	 */
	it('lays the ground of a settlement on a hillside as a gentle terrace, eased into the land round it', function () {
		function laid (rise) {
			var base = function (x, z) {
				return 100 + rise * x + 3 * Math.cos(z / 25);
			};
			var made = terrain.Sketched({Layers: [{ID: 'a', Items: [{ID: 'town', Type: 'settlement', Kind: 'village', Seed: 'terrace', Density: 0, Points: square(-60, -60, 60, 60)}]}]}, base, 'terrace');

			return {
				Base: base,
				Town: made.Items.filter(function (one) {
					return one.Item.ID === 'town';
				})[0],
				At: function (x, z) {
					return made.Height(x, z, base(x, z));
				}
			};
		}

		var gentle = laid(0.2);
		var steep = laid(0.4);

		expect(steep.Town.Plane.Gx).toBeCloseTo(0.4, 2);
		expect(steep.Town.Plane.Keep).toBeCloseTo(0.2, 2);
		expect(steep.Town.Plane.Wide).toBe(60);

		/* On 20%: across it 8%; its hills a fifth as high. */
		expect((gentle.At(30, 0) - gentle.At(-30, 0)) / 60).toBeCloseTo(0.08, 1);
		expect(Math.abs(gentle.At(0, 0) - (gentle.At(0, 25 * Math.PI / 2) + gentle.At(0, -25 * Math.PI / 2)) / 2)).toBeLessThan(3 * 0.2 + 0.3);

		/* On 40%: its middle 8%, never moved more than 12 m. */
		expect((steep.At(5, 0) - steep.At(-5, 0)) / 10).toBeCloseTo(0.08, 1);
		[-55, -30, 0, 30, 55].forEach(function (x) {
			expect(Math.abs(steep.At(x, 0) - steep.Base(x, 0))).toBeLessThan(12);
		});

		/* Eased out of its outline: by its edge moved as much as in it, 50 m out of it hardly at all (of a Wide of 60 m). */
		expect(Math.abs(steep.At(62, 0) - steep.Base(62, 0))).toBeGreaterThan(Math.abs(steep.At(58, 0) - steep.Base(58, 0)) * 0.9);
		expect(Math.abs(steep.At(110, 0) - steep.Base(110, 0))).toBeLessThan(Math.abs(steep.At(58, 0) - steep.Base(58, 0)) * 0.1);

		/* Past its terrace and the land round it, as it was. */
		expect(steep.At(130, 0)).toBeCloseTo(steep.Base(130, 0), 6);
		expect(steep.At(0, -130)).toBeCloseTo(steep.Base(0, -130), 6);
	});

	/*
	 * A street that leans (Leans of its points, Walls 1.5): on a hillside of 5% leaning as it, its ground as it was; on one
	 * of 60%, leaning 10% (its Fall: SceneRoads.Leaned), the cut by its edge 1.5 m of grass, the rest a step at its edge (its
	 * wall: SceneRoads.Walls), the ground going on with no other step. Regression: level across, a wall of bare earth cut
	 * into the hillside along it.
	 */
	it('leans the ground under a street as it leans across, a step at its edge for its wall past Walls', function () {
		function laid (rise, lean) {
			var base = function (x) {
				return 20 + rise * x;
			};

			return {Base: base, Made: terrain.Sketched({Layers: [{ID: 'a', Items: [{Type: 'road', Points: [[0, -100, 20], [0, 100, 20]], Width: 10, Shoulder: 2, Leans: [lean, lean], Walls: lean ? 1.5 : 0}]}]}, base, 'lean')};
		}

		function at (made, x) {
			return made.Made.Height(x, 0, made.Base(x));
		}

		var gentle = laid(0.05, 0.05);
		var steep = laid(0.6, 0.1);
		var level = laid(0.6, 0);
		var jump = 0;
		var x;

		/* On 5%: the ground as it was, across all the street. */
		expect(at(gentle, 3)).toBeCloseTo(20.15, 3);
		expect(at(gentle, -4)).toBeCloseTo(19.8, 3);

		/* On 60%: 10% across it; out of its edge the step of its wall (2.5 m cut, 1.5 of grass); past its bank as it was. */
		expect(at(steep, 4)).toBeCloseTo(20.4, 3);
		expect(at(steep, 5.02) - at(steep, 4.98)).toBeGreaterThan(0.9);
		expect(at(steep, 5.02) - at(steep, 4.98)).toBeLessThan(1.1);
		expect(at(steep, 9.5)).toBeCloseTo(steep.Base(9.5), 3);

		for (x = 5.05; x < 10; x += 0.05)
			jump = Math.max(jump, Math.abs(at(steep, x + 0.05) - at(steep, x)));

		expect(jump).toBeLessThan(0.1);

		/* Level across, no wall: a bank of grass as wide as the cut is deep. */
		expect(at(level, 4)).toBeCloseTo(20, 3);
		expect(at(level, 5.02) - at(level, 4.98)).toBeLessThan(0.05);
	});

	/*
	 * A road cut deep into the ground: its banks as wide as the cut is deep (2.5 m a metre, at most four times its Shoulder),
	 * gentle enough to be grass. Regression: a bank of its Shoulder alone however deep the cut, a wall of bare earth along a
	 * street on a hillside, a trench along a road through a hill.
	 */
	it('makes the banks of a road cut deep into the ground as wide as the cut is deep', function () {
		var options = {Size: 600, Height: 40, Water: 0, Seed: 'cut'};
		var plain = terrain.Flat(options);
		var points = [-250, -125, 0, 125, 250].map(function (x) {
			return [x, 0, plain.Height(x, 0) - 12];
		});
		var cut = terrain.Flat(Object.assign({}, options, {Sketch: {Layers: [{ID: 'a', Items: [{Type: 'road', Points: points, Width: 8}]}]}}));
		var steepest = 0;
		var z;

		/* On the road, its level (of its points, eased by those beside): deep under the ground; past its banks the ground as it was. */
		expect(cut.Height(0, 0)).toBeLessThan(plain.Height(0, 0) - 8);
		expect(cut.Height(0, 4 + 6 * 4 + 2)).toBeCloseTo(plain.Height(0, 4 + 6 * 4 + 2), 3);

		for (z = 4; z < 4 + 6 * 4; z += 0.5)
			steepest = Math.max(steepest, Math.abs(cut.Height(0, z + 0.5) - cut.Height(0, z)) / 0.5 - Math.abs(plain.Height(0, z + 0.5) - plain.Height(0, z)) / 0.5);

		expect(steepest).toBeLessThan(1);
	});

	/*
	 * What a ground is made of (SceneMaterials): the materials of its palettes and its sketch in slots, the weights of them at
	 * a point as its colors go (Paint into), and those of each corner of its squares (Materials: 12 a vertex).
	 */
	it('makes its ground of materials: slots of its palettes and sketch, their weights at a point and at each corner', function () {
		var field = terrain.Flat({Size: 400, Height: 100, Rock: 0.6, Snow: 0.9, Water: 0, Seed: 'stuff', Palette: {Materials: {Low: 'clay'}}, Sketch: {Layers: [{ID: 'a', Items: [{Type: 'beach', Points: [[-50, -50], [50, -50], [50, 50], [-50, 50]]}, {Type: 'road', Points: [[100, -150], [100, 150]], Width: 8, Material: 'cobbles'}]}]}});
		var stuff = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
		var geometry;
		var count;

		expect(field.Materials.slice(0, 7)).toEqual(['clay', 'soil', 'rock', 'sand', 'dirt', 'cobbles', 'snow']);

		/* Low and high, as their colors are: clay, soil; rock on a slope; cobbles on the road of the sketch; snow high. */
		terrain.Paint(field, -150, -150, 20, 0, stuff);

		expect(stuff[0] + stuff[1]).toBeCloseTo(1, 5);
		expect(stuff[0]).toBeGreaterThan(stuff[1]);

		stuff = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

		terrain.Paint(field, -150, -150, 30, 0.5, stuff);

		expect(stuff[2]).toBe(1);

		stuff = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

		terrain.Paint(field, -150, -150, 99, 0, stuff);

		expect(stuff[6]).toBe(1);

		stuff = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

		terrain.Paint(field, 100, 0, 30, 0, stuff);

		expect(stuff[5]).toBeGreaterThan(0.9);

		/* Its squares: 12 weights of each corner, the skirt too. */
		geometry = field.Chunk(0, 0, 100, 8);
		count = geometry.Positions.length / 3;

		expect(geometry.Materials.length).toBe(count * 12);
		expect(geometry.Materials.slice(0, 12).reduce(function (sum, value) {
			return sum + value;
		}, 0)).toBeCloseTo(1, 5);
	});

	/*
	 * Regression: a hillside had teeth of white and brown, a triangle each, down it: a corner was snow or rock or grass by
	 * a line of its height or its slope, so the next corner, a little higher or steeper, was all of another; and a ground
	 * of many materials had no slot left for its snow, which was so its color alone.
	 */
	it('goes from grass to rock to snow over a band of height and of slope, and has a slot for the snow of a ground of many materials', function () {
		var field = terrain.Flat({Size: 400, Height: 100, Rock: 0.6, Snow: 0.9, Water: 0, Seed: 'band'});
		var many = terrain.Flat({Size: 400, Height: 100, Water: 0, Seed: 'many', Sketch: {Layers: [{ID: 'a', Items: ['beach', 'road', 'street', 'river', 'swamp', 'floodplain', 'canyon'].map(function (type, index) {
			return {Type: type, Points: [[-150 + index * 40, -150], [-150 + index * 40, 150]], Width: 6, Material: ['sand', 'dirt', 'paving', 'gravel', 'clay', 'grassy', 'cobbles'][index]};
		})}]}});

		function weights (x, y, slope) {
			var stuff = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

			terrain.Paint(field, x, 0, y, slope, stuff);

			return stuff;
		}

		/* A metre higher, a little steeper: the weights move a little, not from one material to the next. */
		[0, 37, 120].forEach(function (x) {
			var y;

			for (y = 80; y < 100; y++)
				expect(Math.abs(weights(x, y + 1, 0)[field.MaterialSlot.snow] - weights(x, y, 0)[field.MaterialSlot.snow])).toBeLessThan(0.3);

			for (y = 50; y < 70; y++)
				expect(Math.abs(weights(x, y + 1, 0)[field.MaterialSlot.rock] - weights(x, y, 0)[field.MaterialSlot.rock])).toBeLessThan(0.3);
		});

		expect(Math.abs(weights(0, 20, 0.34)[field.MaterialSlot.rock] - weights(0, 20, 0.3)[field.MaterialSlot.rock])).toBeLessThan(0.3);
		expect(weights(0, 20, 0.1)[field.MaterialSlot.rock]).toBe(0);
		expect(weights(0, 20, 0.5)[field.MaterialSlot.rock]).toBe(1);

		/* Snow still has a slot after the seven of a sketch. */
		expect(many.Materials.length).toBeGreaterThan(8);
		expect(many.Materials).toContain('snow');
		expect(many.Materials).toContain('cobbles');
	});

	/* Regression: grass grew on the roads, which the ground under them made level: nothing kept them bare. */
	it('keeps bare what is within the reach of a line and inside an area, softly at their edge, free farther', function () {
		var side = 101;
		var free = terrain.Free(100, side, [{Points: [[-50, 0], [50, 0]], Reach: 4}], [[[20, 20], [40, 20], [40, 40], [20, 40]]], 2);

		function at (x, z) {
			return free[Math.round(z + 50) * side + Math.round(x + 50)];
		}

		expect(free.length).toBe(side * side);
		expect(at(0, 0)).toBe(0);
		expect(at(-30, 3)).toBe(0);
		expect(at(10, 5)).toBe(128);
		expect(at(10, 10)).toBe(255);
		expect(at(30, 30)).toBe(0);
		expect(at(10, 30)).toBe(255);
		expect(terrain.Free(10, 11, [], []).every(function (value) {
			return value === 255;
		})).toBe(true);
	});
	/* A ground of a noise of its own: any of the Noise Service, the same in a worker, and the hills of Scale and Ridges without one. */
	it('raises its hills of the noise its options give, the same in a worker, and the same as ever without one', async function () {
		var spec = {Type: 'worley', Seed: 'dunes', Scale: 120, Cell: {Return: 'f1'}, Fractal: 'fbm', Octaves: 3};
		var plain = terrain.Flat({Size: 600, Height: 40, Water: 0, Seed: 'g'});
		var noisy = terrain.Flat({Size: 600, Height: 40, Water: 0, Seed: 'g', Noise: spec});
		var sampler = Elemenx.Service('Noise').Make(spec);
		var pool = terrain.Work();
		var piece;
		var here;

		expect(noisy.Height(30, -40)).not.toBe(plain.Height(30, -40));
		expect(Math.sign(noisy.Height(30, -40) - noisy.Height(-120, 90))).toBe(Math.sign(sampler.At(30, 0, -40) - sampler.At(-120, 0, 90)));

		piece = await new Promise(function (done, failed) {
			pool.Run('SceneTerrainGenerator', 'Piece', ['Flat', {Size: 600, Height: 40, Water: 0, Seed: 'g', Noise: spec}, null, [10, -20, 50, 8]], function (error, result) {
				if (error) failed(error);
				else done(result);
			});
		});

		here = noisy.Chunk(10, -20, 50, 8);

		expect(Array.from(piece.Positions)).toEqual(Array.from(new Float32Array(here.Positions)));
	});

	it('raises the very same hills of the library graph of its relief, in a worker too, and tells the climate of a point', async function () {
		var options = {Size: 800, Height: 50, Water: 0.3, Scale: 150, Ridges: 0.6, Seed: 'relief'};
		var plain = terrain.Flat(options);
		var graph = terrain.LibraryRelief(options);
		var drawn = terrain.Flat(Object.assign({Relief: graph}, options));
		var steep = terrain.Flat({Size: 800, Height: 50, Water: 0.3, Scale: 150, Seed: 'relief', Relief: terrain.LibraryRelief(Object.assign({}, options, {Ridges: 1}))});
		var pool = terrain.Work();
		var i;
		var x;
		var z;
		var climate;
		var piece;

		expect(typeof drawn.Options.ReliefSource).toBe('string');

		for (i = 0; i < 300; i++) {
			x = Math.sin(i * 12.9898) * 400;
			z = Math.cos(i * 78.233) * 400;
			climate = drawn.Climate(x, z);

			expect(drawn.Height(x, z)).toBe(plain.Height(x, z));
			expect(climate).toEqual(plain.Climate(x, z));
			expect(climate.Moisture).toBeGreaterThanOrEqual(0);
			expect(climate.Temperature).toBeLessThanOrEqual(1);
		}

		/* Its parameters are the graph's where the options tell none: more folds of mountains, other heights. */
		expect([0, 1, 2, 3, 4, 5, 6, 7].some(function (k) {
			return steep.Height(k * 90 - 360, k * 40) !== plain.Height(k * 90 - 360, k * 40);
		})).toBe(true);

		/* The higher, the colder. */
		var spots = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map(function (k) {
			return [Math.sin(k * 3.7) * 380, Math.cos(k * 5.1) * 380];
		}).sort(function (a, b) {
			return plain.Height(a[0], a[1]) - plain.Height(b[0], b[1]);
		});

		expect(plain.Climate(spots[19][0], spots[19][1]).Temperature).toBeLessThan(plain.Climate(spots[0][0], spots[0][1]).Temperature);

		piece = await new Promise(function (done, failed) {
			pool.Run('SceneTerrainGenerator', 'Piece', ['Flat', drawn.Options, null, [40, -60, 80, 8]], function (error, result) {
				if (error) failed(error);
				else done(result);
			});
		});

		expect(Array.from(piece.Positions)).toEqual(Array.from(new Float32Array(plain.Chunk(40, -60, 80, 8).Positions)));
	});

	it('lays its lands by their climate and height, softly where they meet, the same in a worker', async function () {
		var options = {Size: 1600, Height: 80, Water: 0.3, Seed: 'lands', Biomes: ['temperate', 'taiga', 'tundra', 'desert', 'savanna', 'swamp']};
		var field = terrain.Flat(options);
		var names = {};
		var mixed = false;
		var red = [1, 0, 0];
		var piece;
		var here;
		var i;

		for (i = 0; i < 400; i++) {
			var x = Math.sin(i * 12.9898) * 780;
			var z = Math.cos(i * 78.233) * 780;
			var lands = field.Biome(x, z);
			var weather = field.Climate(x, z);
			var part = field.Height(x, z) / field.Top;
			var sum = lands.List.reduce(function (total, land) {
				return total + land.Weight;
			}, 0);

			expect(lands.Gap).toBe(false);
			expect(sum).toBeCloseTo(1, 9);

			names[lands.List[0].Name] = true;
			mixed = mixed || lands.List.length > 1;

			/* What holds a point most is of its climate. */
			if (lands.List[0].Weight === 1) {
				if (lands.List[0].Name === 'tundra')
					expect(weather.Temperature).toBeLessThanOrEqual(0.24);

				if (lands.List[0].Name === 'desert')
					expect(weather.Moisture).toBeLessThanOrEqual(0.35);

				if (lands.List[0].Name === 'swamp')
					expect(part).toBeLessThanOrEqual(0.14);
			}
		}

		expect(Object.keys(names).length).toBeGreaterThan(1);
		expect(mixed).toBe(true);

		/* Its colors are those of its lands (the 5 by 5 points of its top; the skirt under its edges is darker). */
		expect(terrain.Flat(Object.assign({}, options, {BiomeList: null, Biomes: [{Biome: 'red', Ground: {Low: red, High: red, Sand: red, Deep: red, Rock: red, Snow: red, Road: red}, Climate: {}}]})).Chunk(0, 0, 40, 4).Colors.every(function (value, index) {
			return index % 3 !== 0 || index >= 25 * 3 || value > 0.99;
		})).toBe(true);

		piece = await new Promise(function (done, failed) {
			terrain.Work().Run('SceneTerrainGenerator', 'Piece', ['Flat', field.Options, null, [100, 200, 120, 8]], function (error, result) {
				if (error) failed(error);
				else done(result);
			});
		});

		here = field.Chunk(100, 200, 120, 8);

		expect(Array.from(piece.Colors)).toEqual(Array.from(new Float32Array(here.Colors)));
	});

	/*
	 * Rainforest, semidesert and steppe take the place of others where they hold (Over): the wet tropics a dark forest, a
	 * dry temperate land a steppe, a warm half-dry one a semidesert; the usual six alone as they were, none of the nine bare.
	 */
	it('lays a rainforest, a semidesert and a steppe in place of others where they hold, the usual six as they were', function () {
		var nine = terrain.Biomes({Biomes: ['temperate', 'taiga', 'tundra', 'desert', 'savanna', 'swamp', 'rainforest', 'semidesert', 'steppe']});
		var six = terrain.Biomes({Biomes: ['temperate', 'taiga', 'tundra', 'desert', 'savanna', 'swamp']});
		var field = terrain.Flat({Size: 1600, Height: 80, Water: 0.3, Seed: 'lands', Biomes: ['temperate', 'taiga', 'tundra', 'desert', 'savanna', 'swamp', 'rainforest', 'semidesert', 'steppe']});

		expect(terrain.BiomeOf(nine, 0.2, 0.85, 0.85).List[0].Name).toBe('rainforest');
		expect(terrain.BiomeOf(nine, 0.2, 0.12, 0.52).List[0].Name).toBe('steppe');
		expect(terrain.BiomeOf(nine, 0.2, 0.25, 0.8).List[0].Name).toBe('semidesert');

		expect(terrain.BiomeOf(six, 0.2, 0.85, 0.85).List[0].Name).not.toBe('rainforest');
		expect(terrain.BiomeOf(six, 0.2, 0.12, 0.52).List[0].Name).toBe('temperate');
		expect(terrain.BiomeOf(six, 0.2, 0.25, 0.8).List[0].Name).toBe('desert');

		expect(Elemenx.Service('SceneBiomes').Check(['temperate', 'taiga', 'tundra', 'desert', 'savanna', 'swamp', 'rainforest', 'semidesert', 'steppe'], field).Gap).toBe(0);
	});

	/*
	 * Regression: BiomeOf made lists, objects and closures of each point (forEach), two kilobytes of each texel of the picture
	 * of a square; of loops now, it must give the very lands and weights it gave.
	 */
	it('gives the very lands and weights of a point it gave before it was made of loops', function () {
		var nine = terrain.Biomes({Biomes: ['temperate', 'taiga', 'tundra', 'desert', 'savanna', 'swamp', 'rainforest', 'semidesert', 'steppe']});
		var h;
		var m;
		var t;

		function before (list, height, moisture, temperature) {
			var soft = {Height: 0.03, Moisture: 0.04, Temperature: 0.04};
			var values = {Height: height, Moisture: moisture, Temperature: temperature};
			var found = [];
			var nearest = null;
			var reach = -Infinity;

			function depth (range, key) {
				var low = range && range[0] !== null && range[0] !== undefined ? Number(range[0]) : -Infinity;
				var high = range && range[1] !== null && range[1] !== undefined ? Number(range[1]) : Infinity;

				return Math.min(values[key] - low, high - values[key]) / soft[key];
			}

			list.forEach(function (biome) {
				var weight = 0;
				var near = -Infinity;

				biome.Climate.forEach(function (envelope) {
					var deepest = Infinity;
					var part = 1;

					['Height', 'Moisture', 'Temperature'].forEach(function (key) {
						var d = depth(envelope[key], key);

						deepest = Math.min(deepest, d);
						part *= Math.max(0, Math.min(1, d + 0.5));
					});

					weight = Math.max(weight, part);
					near = Math.max(near, deepest);
				});

				if (weight > 0)
					found.push({Name: biome.Name, Ground: biome.Ground, Weight: weight});

				if (near > reach) {
					reach = near;
					nearest = biome;
				}
			});

			if (!found.length)
				return {List: nearest ? [{Name: nearest.Name, Ground: nearest.Ground, Weight: 1}] : [], Gap: true};

			list.forEach(function (biome) {
				var over = biome.Over;
				var holds = found.filter(function (one) {
					return one.Name === biome.Name;
				})[0];
				if (!holds || !Array.isArray(over)) return;

				found.forEach(function (one) {
					if (over.indexOf(one.Name) >= 0)
						one.Weight *= 1 - Math.min(1, holds.Weight);
				});
			});

			found = found.filter(function (one) {
				return one.Weight > 1e-6;
			});

			var sum = found.reduce(function (total, one) {
				return total + one.Weight;
			}, 0);

			found.forEach(function (biome) {
				biome.Weight /= sum;
			});

			return {List: found.sort(function (a, b) {
				return b.Weight - a.Weight;
			}), Gap: false};
		}

		for (h = -0.2; h <= 1.2; h += 0.0731) {
			for (m = -0.05; m <= 1.05; m += 0.0317) {
				for (t = -0.05; t <= 1.05; t += 0.0293)
					expect(terrain.BiomeOf(nine, h, m, t)).toEqual(before(nine, h, m, t));
			}
		}
	});

	it('tells where lands by their climate leave heights and climates of a ground bare, and lands it never has', function () {
		var biomes = Elemenx.Service('SceneBiomes');
		var field = terrain.Flat({Size: 1600, Height: 80, Water: 0.3, Seed: 'lands'});
		var whole = biomes.Check(['temperate', 'taiga', 'tundra', 'desert', 'savanna', 'swamp'], field);
		var holed = biomes.Check([{Biome: 'warm', Climate: {Temperature: [0.5, null]}}, {Biome: 'peaks', Climate: {Height: [3, null]}}, {Biome: 'none', Climate: {Moisture: [0.6, 0.4]}}], field);
		var types = holed.Problems.map(function (problem) {
			return problem.Type;
		});
		var gap = holed.Problems.find(function (problem) {
			return problem.Type === 'gap';
		});

		expect(whole.Problems).toEqual([]);
		expect(whole.Gap).toBe(0);
		expect(Object.keys(whole.Share).reduce(function (sum, name) {
			return sum + whole.Share[name];
		}, 0)).toBeCloseTo(1, 6);
		expect(whole.Heights.swamp[0]).toBeLessThan(0.15);

		expect(types).toContain('range');
		expect(types).toContain('gap');
		expect(types).toContain('unreachable');
		expect(types).toContain('uncovered');
		expect(gap.Temperature[0]).toBeLessThan(0.5);
		expect(holed.Gap).toBeGreaterThan(0);

		/* With no ground: the climates alone, each band of heights of a ground. */
		expect(biomes.Check(['tundra', 'desert']).Problems.some(function (problem) {
			return problem.Type === 'gap';
		})).toBe(true);
	});
});

describe('Contract: the volume of a ground: tunnels, caves and overhangs cut out of it and grown on it', function () {
	var terrain;

	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneTerrainGenerator', 'service:Noise']);

		terrain = Elemenx.Service('SceneTerrainGenerator');
	});

	/* The edges of a geometry no triangle goes back along, away from its rim: holes in it. */
	function holes (geometry, half) {
		var edges = {};
		var count = 0;
		var i;

		for (i = 0; i < geometry.Indices.length; i += 3) {
			[[0, 1], [1, 2], [2, 0]].forEach(function (pair) {
				edges[geometry.Indices[i + pair[0]] + ':' + geometry.Indices[i + pair[1]]] = true;
			});
		}

		Object.keys(edges).forEach(function (key) {
			var ends = key.split(':');
			var x = geometry.Positions[ends[0] * 3];
			var z = geometry.Positions[ends[0] * 3 + 2];
			if (!edges[ends[1] + ':' + ends[0]] && Math.abs(x) < half - 1 && Math.abs(z) < half - 1)
				count++;
		});

		return count;
	}

	it('cuts a tunnel through a hill, its floor level, the rest of the ground its heights as ever', function () {
		var options = {Size: 400, Height: 40, Water: 0, Seed: 'hill', Scale: 90};
		var plain = terrain.Flat(options);
		var field = terrain.Flat(Object.assign({}, options, {Carves: [{Type: 'tunnel', Points: [[-60, 0, 6], [60, 0, 6]], Radius: 4, Flat: 0.5}]}));
		var piece = field.Chunk(0, 0, 32, 16);

		expect(plain.Height(0, 0)).toBeGreaterThan(11);
		expect(field.Density(0, 6, 0)).toBeLessThan(0);
		expect(field.Density(0, plain.Height(0, 0) - 1, 0)).toBeGreaterThan(0);
		/* Its floor: 0.7 of its radius under its axis, level. */
		expect(field.Density(0, 2.5, 0)).toBeGreaterThan(0);
		expect(field.Density(0, 3.6, 0)).toBeLessThan(0);
		expect(field.Density(30, 3.6, 0)).toBeLessThan(0);
		expect(field.Height(150, 150)).toBe(plain.Height(150, 150));
		expect(field.Chunk(150, 150, 32, 16).Volume).toBeUndefined();

		/* The square over it is made of its volume: more than a surface, and no hole in it. */
		expect(piece.Volume).toBe(true);
		expect(piece.Positions.length).toBeGreaterThan(plain.Chunk(0, 0, 32, 16).Positions.length);
		expect(holes(piece, 16)).toBe(0);
		expect(piece.Positions.some(function (value, index) {
			return index % 3 === 1 && value < 4 && value > 2.5;
		})).toBe(true);
	});

	/*
	 * Regression: the light of the sky a point of a tunnel saw was of five rays up within its square: deep in the rock by the
	 * edge of a square it was all of it, the next square dark, and the floor of its mouth had the grass of the hill. The
	 * daylight goes in from where the sky is over it, less a cell after another, the same in every square.
	 */
	it('lets the daylight into a tunnel from its mouths alone, the same in every square, and its floor under the rock is rock', function () {
		var options = {Size: 400, Height: 40, Water: 0, Seed: 'hill', Scale: 90};
		var field = terrain.Flat(Object.assign({}, options, {Carves: [{Type: 'tunnel', Points: [[-60, 0, 3], [60, 0, 3]], Radius: 3, Flat: 0.5}]}));
		var holed = terrain.Flat(Object.assign({}, options, {Carves: [{Type: 'tunnel', Points: [[-60, 0, 6], [60, 0, 6]], Radius: 4, Flat: 0.5}]}));
		var a = terrain.Daylight(field, -16, -16, 0, 0, 0);
		var b = terrain.Daylight(field, 0, -16, 16, 0, 0);
		var outside = terrain.Daylight(field, 100, 100, 116, 116, 0);
		var piece = field.Chunk(0, 0, 32, 32);
		/* The grass of low and of high ground. */
		var grass = [field.Materials.indexOf(terrain.GroundMaterials.Low), field.Materials.indexOf(terrain.GroundMaterials.High)].filter(function (slot) {
			return slot >= 0;
		});
		var deep = [];
		var floors = 0;
		var y;

		/* Deep in it under the hill: none; out under the sky: all; the same point the same of either square. */
		expect(a.At(0, 2.5, 0)).toBeLessThan(0.05);
		expect(outside.At(108, field.Height(108, 108) + 1, 108)).toBe(1);

		for (y = 1.5; y < 6; y += 1.5)
			expect(Math.abs(a.At(-0.5, y, -1) - b.At(-0.5, y, -1))).toBeLessThan(1e-6);

		/* A tunnel near under the hill, its roof broken through at x -13: the sky seen there, less and less along it. */
		expect(terrain.Daylight(holed, -16, -16, 0, 0, 0).At(-13, 7, 0)).toBeGreaterThan(0.5);
		expect(terrain.Daylight(holed, -16, -16, 0, 0, 0).At(0, 4.5, 0)).toBeLessThan(0.5);

		/* Its vertices deep in it see no sky, its floor there has no grass. */
		piece.UVs.forEach(function (value, index) {
			if (index % 2 === 1 && piece.Positions[(index - 1) / 2 * 3 + 1] < 4)
				deep.push(value);
		});

		expect(deep.length).toBeGreaterThan(10);
		expect(Math.max.apply(null, deep)).toBeLessThan(0.05);
		expect(grass.length).toBeGreaterThan(0);

		piece.Positions.forEach(function (value, index) {
			if (index % 3 !== 1 || value > 2.5 || value < 0.5) return;

			floors++;

			grass.forEach(function (slot) {
				expect(piece.Materials[Math.floor(index / 3) * 12 + slot] || 0).toBe(0);
			});
		});

		expect(floors).toBeGreaterThan(10);
	});

	it('cuts the caves, halls and overhangs a sketch draws in its volume, and changes no height by them', function () {
		var options = {Size: 400, Height: 40, Water: 0, Seed: 'hill', Scale: 90};
		var plain = terrain.Flat(options);
		var sketch = {Layers: [{ID: 'under', Items: [
			{ID: 'way', Type: 'cave', Points: [[-40, 0], [0, 0], [30, 20]], Width: 6, Depth: 7, Mouth: 0},
			{ID: 'room', Type: 'hall', At: [60, -40], Radius: 6, Depth: 12},
			{ID: 'jut', Type: 'overhang', At: [-100, 100], Radius: 40, Amount: 5}
		]}]};
		var carves = terrain.SketchCarves(sketch, plain.Height, 'hill');
		var field = terrain.Flat(Object.assign({}, options, {Sketch: sketch}));

		expect(carves.map(function (carve) {
			return carve.Type;
		})).toEqual(['passages', 'sphere', 'overhangs']);
		expect(carves[0].Nodes.length).toBe(3);
		expect(carves[0].Ways.length).toBe(2);
		expect(carves[1].At[1]).toBeCloseTo(plain.Height(60, -40) - 12, 6);

		/* Hollow 7 m under the ground along the way and in the middle of the hall; the ground over them as it was. */
		expect(field.Density(0, plain.Height(0, 0) - 7, 0)).toBeLessThan(0);
		expect(field.Density(60, plain.Height(60, -40) - 12, -40)).toBeLessThan(0);
		expect(field.Density(150, plain.Height(150, 150) - 3, 150)).toBeGreaterThan(0);
		expect(field.Volume.Ground(0, 0)).toBeCloseTo(plain.Height(0, 0), 6);

		/* One hidden: not cut. */
		sketch.Layers[0].Items[1].Visible = false;

		expect(terrain.SketchCarves(sketch, plain.Height, 'hill').length).toBe(2);
	});

	/*
	 * Regression: the tunnel of a wide road was round bores side by side, and the ground between them stood inside the box of
	 * its lining. A tunnel of a Width is a box round its axis: as wide and as high as told, its floor and vault level, its
	 * corners round, nothing left across it.
	 */
	it('cuts a tunnel of a Width as a box round its axis, level floor and vault, round corners, nothing left across it', function () {
		var options = {Size: 400, Height: 40, Water: 0, Seed: 'hill', Scale: 90};
		var field = terrain.Flat(Object.assign({}, options, {Carves: [{Type: 'tunnel', Points: [[-60, 0, 6], [60, 0, 6]], Width: 30, Height: 8, Corner: 1.5}]}));

		/* Across all of its width at the height of its axis, where round bores left ground between them. */
		[-14, -7, 0, 7, 14].forEach(function (z) {
			expect(field.Density(0, 6, z)).toBeLessThan(0);
		});

		/* Its floor and its vault: 4 m under and over its axis, level. */
		expect(field.Density(0, 2.2, 0)).toBeLessThan(0);
		expect(field.Density(0, 1.8, 0)).toBeGreaterThan(0);
		expect(field.Density(0, 9.8, 0)).toBeLessThan(0);
		expect(field.Density(0, 10.2, 10)).toBeGreaterThan(0);
		expect(field.Density(0, 6, 15.4)).toBeGreaterThan(0);

		/* Its corner round: by the wall, low, still cut; in the very corner, ground. */
		expect(field.Density(0, 3, 14)).toBeLessThan(0);
		expect(field.Density(0, 2.05, 14.95)).toBeGreaterThan(0);

		/* The squares by it of the volume, far from it of heights. */
		expect(field.Volume.Touches(-10, 12, 10, 20)).toBe(true);
		expect(field.Volume.Touches(-10, 60, 10, 80)).toBe(false);
	});

	/*
	 * Forks under the ground had no form: a tunnel was one line, caves a noise. Passages are a graph: ways from node to node,
	 * a hall where they part, the kind of each node by its ways, the points of a way on a straight grade between its nodes.
	 */
	it('makes a graph of passages: its nodes by their ways, a hall at a fork, its ways from node to node on their grade', function () {
		var graph = terrain.Passages({Radius: 2, Flat: 0.5, Depth: 10, Nodes: [{ID: 'mouth', At: [-80, 0], Depth: 1}, {ID: 'fork', At: [0, 0]}, {ID: 'hall', At: [60, 40], Radius: 9}, {ID: 'well', At: [60, -40, -30]}], Ways: [{From: 'mouth', To: 'fork', Points: [[-40, 0]]}, {From: 'fork', To: 'hall'}, {From: 'fork', To: 'well', Radius: 3}, {From: 'fork', To: 'nowhere'}]}, function () {
			return 20;
		});
		var kinds = {};

		graph.Nodes.forEach(function (node) {
			kinds[node.ID] = [node.Kind, +node.Hall.toFixed(2), +node.At[1].toFixed(2)];
		});

		expect(graph.Ways.length).toBe(3);
		/* The fork: a hall half again its widest way (3); the hall told; the ends none. */
		expect(kinds).toEqual({mouth: ['end', 0, 19], fork: ['fork', 4.5, 10], hall: ['end', 9, 10], well: ['end', 0, -30]});
		/* A point of no height halfway: halfway down from the mouth to the fork. */
		expect(graph.Ways[0].Points.map(function (point) {
			return +point[1].toFixed(3);
		})).toEqual([19, 14.5, 10]);
		/* Its floor at the floor of its ways: the widest, 0.7 of a radius of 3 under its middle. */
		expect(graph.Nodes[1].Floor).toBeCloseTo(10 - 3 * 0.7, 6);
	});

	it('finds the shortest way through a graph of passages, and none to a node no way reaches', function () {
		var graph = terrain.Passages({Nodes: [{ID: 'a', At: [0, 0, 0]}, {ID: 'b', At: [100, 0, 0]}, {ID: 'c', At: [50, 10, 0]}, {ID: 'd', At: [50, 300, 0]}, {ID: 'lone', At: [0, 500, 0]}], Ways: [{ID: 'long', From: 'a', To: 'd'}, {From: 'd', To: 'b'}, {ID: 'one', From: 'a', To: 'c'}, {ID: 'two', From: 'b', To: 'c'}]});
		var route = terrain.PassageRoute(graph, 'a', 'b');

		expect(route.Nodes).toEqual(['a', 'c', 'b']);
		expect(route.Ways).toEqual(['one', 'two']);
		expect(route.Length).toBeCloseTo(2 * Math.hypot(50, 10), 6);
		expect(route.Points).toEqual([[0, 0, 0], [50, 0, 10], [100, 0, 0]]);
		expect(terrain.PassageRoute(graph, 'a', 'lone')).toBe(null);
		expect(terrain.PassageRoute(graph, 'a', 'missing')).toBe(null);
	});

	/*
	 * The volume of a fork: each way a bore with its floor level, a hall where they part joined to them with no edge, its
	 * floor the floor of the ways; rough walls of a natural cave, none by the floor, so it stays walkable.
	 */
	it('cuts the ways and the hall of a fork of passages, joined, their floors level and walkable, rough walls or smooth', function () {
		var options = {Size: 400, Height: 40, Water: 0, Seed: 'hill', Scale: 90};
		var carve = {Type: 'passages', Radius: 2.5, Nodes: [{ID: 'w', At: [-60, 0, -4]}, {ID: 'f', At: [0, 0, -4]}, {ID: 'n', At: [40, 40, -4]}, {ID: 's', At: [40, -40, -4]}], Ways: [{From: 'w', To: 'f'}, {From: 'f', To: 'n'}, {From: 'f', To: 's'}]};
		var field = terrain.Flat(Object.assign({}, options, {Carves: [carve]}));
		var rough = terrain.Flat(Object.assign({}, options, {Carves: [Object.assign({}, carve, {Rough: 0.8, Seed: 'cave'})]}));
		var floor = -4 - 2.5 * 0.7;
		var hall = field.Volume.Carves[0].Halls[0];
		var walk = terrain.Underground(field, {});

		expect(hall.Radius).toBeCloseTo(2.5 * 1.5, 6);
		/* In the ways, in the hall, and in between where they meet. */
		[[-30, 0], [20, 20], [20, -20], [0, 0], [-3, 0], [2, 2]].forEach(function (point) {
			expect(field.Density(point[0], -4, point[1])).toBeLessThan(0);
			expect(field.Density(point[0], floor + 0.3, point[1])).toBeLessThan(0);
			expect(field.Density(point[0], floor - 0.3, point[1])).toBeGreaterThan(0);
		});

		/* Out of them, rock. */
		expect(field.Density(0, -4, 12)).toBeGreaterThan(0);
		expect(field.Density(-30, -4, 6)).toBeGreaterThan(0);
		/* Walked: the floor under a walker in the hall, the same as in a way. */
		expect(walk.Height(0, 0, -4)).toBeCloseTo(floor, 0);
		expect(walk.Height(-30, 0, -4)).toBeCloseTo(floor, 0);

		/* Rough: the walls move, the floor does not. */
		var moved = 0;

		[-50, -40, -30, -20, -10].forEach(function (x) {
			[1.6, 2.2, 2.8].forEach(function (z) {
				if (Math.abs(rough.Density(x, -3.5, z) - field.Density(x, -3.5, z)) > 0.05)
					moved++;
			});

			expect(rough.Density(x, floor + 0.2, 0)).toBeCloseTo(field.Density(x, floor + 0.2, 0), 6);
		});

		expect(moved).toBeGreaterThan(5);
		expect(field.Volume.Touches(-10, -10, 10, 10)).toBe(true);
		expect(field.Volume.Touches(-150, 100, -120, 140)).toBe(false);
	});

	/*
	 * Regression: a tunnel made each square in the box of all of it of the volume, though far from most, and the points
	 * of such a square where nothing is cut were off the heights: beside a square of heights, a step.
	 */
	it('makes of the volume only the squares near a tunnel, and puts the points of one where nothing is cut on the heights', function () {
		var options = {Size: 400, Height: 40, Water: 0, Seed: 'hill', Scale: 90};
		var field = terrain.Flat(Object.assign({}, options, {Carves: [{Type: 'tunnel', Points: [[-60, 0, 6], [60, 0, 6], [60, 120, 6]], Radius: 4}]}));
		var piece = field.Chunk(0, 20, 32, 16);
		var worst = 0;
		var i;

		/* In the box of the tunnel, far from its axis: of heights; across its axis or by it: of the volume. */
		expect(field.Volume.Touches(-40, 80, -20, 100)).toBe(false);
		expect(field.Chunk(-30, 90, 20, 16).Volume).toBeUndefined();
		expect(field.Volume.Touches(-10, -10, 10, 10)).toBe(true);
		expect(field.Volume.Touches(50, 50, 70, 70)).toBe(true);
		expect(field.Volume.Touches(-10, 4.2, 10, 20)).toBe(true);
		expect(piece.Volume).toBe(true);

		/*
		 * Regression: how far a square was from a piece of its axis made its corners, two functions and a list at each
		 * call, near a gigabyte a minute of a worker in a landing. Of numbers alone now, it tells each square as it did
		 * (within the box of the tunnel: by its axis alone).
		 */
		function squareNearBefore (x0, z0, x1, z1, a, b) {
			var corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
			var dx = b[0] - a[0];
			var dz = b[2] - a[2];
			var length = dx * dx + dz * dz || 1;

			function out (x, z) {
				return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
			}

			function crosses (p, q) {
				var d1 = (q[0] - p[0]) * (a[2] - p[1]) - (q[1] - p[1]) * (a[0] - p[0]);
				var d2 = (q[0] - p[0]) * (b[2] - p[1]) - (q[1] - p[1]) * (b[0] - p[0]);
				var d3 = dx * (p[1] - a[2]) - dz * (p[0] - a[0]);
				var d4 = dx * (q[1] - a[2]) - dz * (q[0] - a[0]);

				return d1 * d2 <= 0 && d3 * d4 <= 0;
			}

			if (!out(a[0], a[2]) || !out(b[0], b[2]) || corners.some(function (corner, index) {
				return crosses(corner, corners[(index + 1) % 4]);
			})) return 0;

			return Math.min(out(a[0], a[2]), out(b[0], b[2]), Math.min.apply(Math, corners.map(function (corner) {
				var t = Math.max(0, Math.min(1, ((corner[0] - a[0]) * dx + (corner[1] - a[2]) * dz) / length));

				return Math.hypot(a[0] + dx * t - corner[0], a[2] + dz * t - corner[1]);
			})));
		}

		var carve = field.Volume.Carves[0];
		var axis = carve.Points;
		var reach = (carve.Width > 0 ? Math.hypot(carve.Width, carve.Height) / 2 : carve.Radius) + 0.5;

		for (i = 0; i < 3000; i++) {
			var x0 = -58 + Math.abs(Math.sin(i * 12.9898)) * 100;
			var z0 = 2 + Math.abs(Math.sin(i * 78.233)) * 100;
			var x1 = Math.min(58, x0 + 0.5 + Math.abs(Math.cos(i * 4.1414)) * 16);
			var z1 = Math.min(118, z0 + 0.5 + Math.abs(Math.cos(i * 9.731)) * 16);

			expect(field.Volume.Touches(x0, z0, x1, z1)).toBe(axis.some(function (point, index) {
				return squareNearBefore(x0, z0, x1, z1, point, axis[index + 1] || point) <= reach;
			}));
		}

		/*
		 * Its skirt, two cells under its edges, left out. On its heights before anything is cut: those the place of floors
		 * gives near a cut are found by steps.
		 */
		for (i = 0; i < piece.Positions.length; i += 3) {
			var off = Math.abs(piece.Positions[i + 1] - field.Volume.Ground(piece.Positions[i], piece.Positions[i + 2] + 20));
			if (piece.Positions[i + 2] + 20 > 12 && piece.Normals[i + 1] > 0.5 && off < 1)
				worst = Math.max(worst, off);
		}

		expect(worst).toBeLessThan(1e-4);
	});

	it('makes natural caves of ways and halls under the ground in their band, and rock jutting out of steep slopes', function () {
		var options = {Size: 400, Height: 40, Water: 0, Seed: 'deep', Scale: 90};
		var plain = terrain.Flat(options);
		var field = terrain.Flat(Object.assign({}, options, {Carves: [{Type: 'caves', Center: [0, 0], Radius: 80, Top: 4, Bottom: 30, Scale: 20}, {Type: 'overhangs', Amount: 8, Slope: 0.2}]}));
		var hollow = 0;
		var under = 0;
		var x;
		var z;
		var y;

		for (x = -60; x <= 60; x += 6) {
			for (z = -60; z <= 60; z += 6) {
				for (y = -20; y <= 40; y += 3) {
					var depth = plain.Height(x, z) - y;

					if (depth > 6 && depth < 28) {
						under++;

						if (field.Density(x, y, z) < 0)
							hollow++;
					}

					/* Nothing cut out of the band above the caves. */
					if (depth > 0.5 && depth < 3 && field.Slope(x, z) < 0.05)
						expect(field.Density(x, y, z)).toBeGreaterThan(0);
				}
			}
		}

		expect(hollow / under).toBeGreaterThan(0.02);
		expect(hollow / under).toBeLessThan(0.6);
		expect(holes(field.Chunk(0, 0, 32, 16), 16)).toBe(0);
		expect(terrain.Flat(Object.assign({}, options, {Carves: [{Type: 'caves', Center: [0, 0], Radius: 80}]})).Volume.Touches(150, 150, 170, 170)).toBe(false);
	});

	it('tells each point of a square of a volume how much of the sky it sees: a tunnel under rock little, the ground over it all', function () {
		var options = {Size: 400, Height: 40, Water: 0, Seed: 'hill', Scale: 90};
		var field = terrain.Flat(Object.assign({}, options, {Carves: [{Type: 'tunnel', Points: [[-60, 0, 2], [60, 0, 2]], Radius: 3}]}));
		var piece = field.Chunk(0, 0, 32, 16);
		var inside = [];
		var over = [];
		var i;

		for (i = 0; i < piece.Positions.length / 3; i++) {
			var x = piece.Positions[i * 3];
			var y = piece.Positions[i * 3 + 1];
			var z = piece.Positions[i * 3 + 2];

			if (Math.abs(z) < 2.5 && Math.abs(x) < 12 && y < 4) inside.push(piece.UVs[i * 2 + 1]);
			else if (Math.abs(y - field.Height(x, z)) < 0.5 && Math.abs(z) > 8) over.push(piece.UVs[i * 2 + 1]);
		}

		expect(inside.length).toBeGreaterThan(10);
		expect(Math.max.apply(Math, inside)).toBeLessThan(0.25);
		expect(Math.min.apply(Math, over)).toBeGreaterThan(0.75);
		expect(terrain.Flat(options).Chunk(150, 150, 32, 16).UVs.filter(function (value, index) {
			return index % 2 === 1 && value !== 1;
		})).toEqual([]);
	});

	it('makes a square of a volume in a worker as in the page', async function () {
		var options = {Size: 300, Height: 30, Water: 0, Seed: 'work', Carves: [{Type: 'sphere', At: [5, 10, 5], Radius: 6}]};
		var here = terrain.Flat(options).Chunk(0, 0, 32, 16);
		var piece = await new Promise(function (done, failed) {
			terrain.Work().Run('SceneTerrainGenerator', 'Piece', ['Flat', options, null, [0, 0, 32, 16]], function (error, result) {
				if (error) failed(error);
				else done(result);
			});
		});

		expect(Array.from(piece.Positions)).toEqual(Array.from(new Float32Array(here.Positions)));
		expect(Array.from(piece.Indices)).toEqual(here.Indices);
	});
});

describe('Regression: the numbers of a flat map told once', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneTerrainGenerator', 'service:SceneWorld', 'service:Blueprints', 'service:Noise', 'service:Math', 'service:Random', 'service:Workers']);
	});

	/* Size 1000, Height 60, Water 0.35, Scale 180, Ridges 0.4 and the radius of a tunnel were told again in each place. */
	it('starts Flat, LibraryRelief and the blocks of SceneWorld from FlatOf and TunnelRadius', function () {
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var flat = terrain.FlatOf({});
		var blueprints = Elemenx.Service('Blueprints');
		var relief = terrain.LibraryRelief({});
		var field = terrain.Flat({});

		function defaults (type) {
			var made = {};

			blueprints.NodeOf(type).Properties.forEach(function (property) {
				made[property.Key] = property.Value;
			});

			return made;
		}

		Elemenx.Service('SceneWorld').Steps();

		expect(flat).toEqual({Seed: 'ground', Size: 1000, Height: 60, Water: 0.35, Scale: 180, Ridges: 0.4});
		expect(terrain.FlatOf({Height: 0, Water: 0, Ridges: 0}).Height).toBe(0);
		expect(field.Size).toBe(flat.Size);
		expect(field.Top).toBe(flat.Height);
		expect(relief.parameters.map(function (parameter) {
			return parameter.value;
		})).toEqual([flat.Scale, flat.Ridges, flat.Water, flat.Height].concat(relief.parameters.slice(4).map(function (parameter) {
			return parameter.value;
		})));
		expect(defaults('Ground')).toMatchObject({Size: flat.Size, Height: flat.Height, Water: flat.Water, Seed: flat.Seed});
		expect(defaults('Relief')).toMatchObject({Scale: flat.Scale, Ridges: flat.Ridges});
		expect(defaults('Tunnel').Radius).toBe(terrain.TunnelRadius);
		expect(terrain.TunnelRadius).toBe(2.5);
	});

	/*
	 * Regression: a square of a globe beside a coarser one met it in a step (its own heights between the points of the
	 * other), a wall of its skirt across the land. Each point of its edges tells where it goes to lie on the edge of a square
	 * one level coarser (Materials 2-4) and two (5-7): moved so, its points are on the very edge of the other.
	 */
	it('tells where each point of the edge of a square of a globe goes to lie on the edge of a coarser square beside', function () {
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var field = terrain.Sphere({Planet: {Seed: 'stitch', Ocean: 0.2}});
		var cells = 32;
		var side = cells + 1;
		var coarse = terrain.SpherePatch(field, 0, 0, 0, 1, cells);
		var fine = terrain.SpherePatch(field, 0, 0.75, 0.25, 0.5, cells);
		var finer = terrain.SpherePatch(field, 0, 0.625, 0.125, 0.25, cells);
		var apart = 0;
		var t;

		function point (made, index, morph) {
			var p = made.Geometry.Positions;
			var m = made.Geometry.Materials;

			return [0, 1, 2].map(function (k) {
				return made.Center[k] + p[index * 3 + k] + (morph ? m[index * 12 + morph + k] : 0);
			});
		}

		function distance (a, b) {
			return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
		}

		/* Its first column (u = 0.5) on the last of the coarse one (u = 0.5): its point t is the coarse row 16 + t / 2. */
		for (t = 1; t < cells; t++) {
			var row = 16 + t / 2;
			var a = point(coarse, Math.floor(row) * side + cells);
			var b = point(coarse, Math.ceil(row) * side + cells);
			var on = [0, 1, 2].map(function (k) {
				return (a[k] + b[k]) / 2;
			});

			apart = Math.max(apart, distance(point(fine, t * side), on));

			expect(distance(point(fine, t * side, 2), on)).toBeLessThan(1e-7);
		}

		/* Unmoved, its points between those of the coarse one are off its edge: a step. */
		expect(apart).toBeGreaterThan(1e-6);

		/* Two levels finer (u = 0.5 too, v from 0 to 0.25): its point t is the coarse row 16 + t / 4. */
		for (t = 1; t < cells; t++) {
			var at = 16 + t / 4;
			var c = point(coarse, Math.floor(at) * side + cells);
			var d = point(coarse, Math.ceil(at) * side + cells);
			var share = at - Math.floor(at);
			var along = [0, 1, 2].map(function (k) {
				return c[k] + (d[k] - c[k]) * share;
			});

			expect(distance(point(finer, t * side, 5), along)).toBeLessThan(1e-7);
		}

		/* Three levels finer (v from 0 to 0.125): its point t is the coarse row 16 + t / 8. */
		var finest = terrain.SpherePatch(field, 0, 0.5625, 0.0625, 0.125, cells);

		for (t = 1; t < cells; t++) {
			var row8 = 16 + t / 8;
			var e = point(coarse, Math.floor(row8) * side + cells);
			var f = point(coarse, Math.ceil(row8) * side + cells);
			var part = row8 - Math.floor(row8);

			expect(distance(point(finest, t * side, 8), [0, 1, 2].map(function (k) {
				return e[k] + (f[k] - e[k]) * part;
			}))).toBeLessThan(1e-7);
		}

		/* Its points inside move nowhere. */
		expect(Array.from(fine.Geometry.Materials.slice((5 * side + 5) * 12 + 2, (5 * side + 5) * 12 + 11))).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
	});

	/*
	 * Regression: the lists of a square of a globe grew a number at a time, a list of each of its points kept to its end:
	 * old to a worker's heap by then, some 0.2 GB a landing in Orbit. Lists of their size, filled in place, all of them.
	 */
	it('makes a square of a globe in lists of their size, each filled', function () {
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var field = terrain.Sphere({Planet: {Seed: 'stitch', Ocean: 0.2}});
		var cells = 8;
		var count = (cells + 1) * (cells + 1) + cells * 4;
		var made = terrain.SpherePatch(field, 1, 0.2, -0.1, 0.1, cells).Geometry;
		var last = Math.max.apply(null, Array.from(made.Indices));

		expect(made.Positions instanceof Float64Array).toBe(true);
		expect(made.Indices instanceof Uint32Array).toBe(true);
		expect(made.Positions.length).toBe(count * 3);
		expect(made.Normals.length).toBe(count * 3);
		expect(made.UVs.length).toBe(count * 2);
		expect(made.Colors.length).toBe(count * 3);
		expect(made.Materials.length).toBe(count * 12);
		expect(made.Indices.length).toBe(cells * cells * 6 + cells * 4 * 12);
		/* Its skirt the last of its points, each of its normals of a length 1. */
		expect(last).toBe(count - 1);
		expect(Math.hypot(made.Normals[(count - 1) * 3], made.Normals[(count - 1) * 3 + 1], made.Normals[(count - 1) * 3 + 2])).toBeCloseTo(1, 6);
	});
});

describe('Regression: a way over a river, on its bridge', function () {
	var terrain;

	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneTerrainGenerator', 'service:Noise', 'service:Workers']);

		terrain = Elemenx.Service('SceneTerrainGenerator');
	});

	/* The ground of the strategy demo: a river across all of it. */
	function river () {
		return terrain.Flat({Size: 320, Height: 18, Water: 0.12, Scale: 260, Ridges: 0.15, Seed: 'world', Sketch: {Layers: [{ID: 'bases', Name: 'bases', Visible: true, Strength: 1, Items: [
			{ID: 'river', Type: 'river', Strength: 1, Points: [[-20, -160, 1], [6, -90, 0.9], [-6, -20, 0.8], [10, 50, 0.7], [-4, 160, 0.6]], Width: 12, Depth: 1.8, Bank: 10}
		]}]}});
	}

	/* A deck over the water at z -14, from x -30 to 20: 2 m up, at its ends on the banks as high as they are. */
	var ground = null;

	function bridge (x, z) {
		return Math.abs(z + 14) < 2.5 && Math.abs(x + 5) < 25 ? Math.max(2, ground(x, z)) : null;
	}

	it('walks the deck of a bridge over the water, and only there', function () {
		var field = river();

		ground = field.Height;

		expect(field.Height(-6, -14)).toBeLessThan(0);
		expect(field.Walkable(-6, -14, {})).toBe(false);
		expect(field.Walkable(-6, -14, {Over: bridge})).toBe(true);
		expect(field.Walkable(-6, -40, {Over: bridge})).toBe(false);
		expect(field.Walkable(-6, -14, {Over: bridge, Blocked: function () {
			return true;
		}})).toBe(false);
	});

	/*
	 * Regression: a walker knew no bridge; sent over the river it looked for a way over all the map, each point of it made
	 * three times over, and the page held.
	 */
	it('finds the way over the bridge, and gives up on none soon', function () {
		var field = river();
		var height = ground = field.Height;
		var calls = 0;
		var way;
		var crossed;

		field.Height = function (x, z, y) {
			calls++;

			return height(x, z, y);
		};

		expect(field.Path({X: -60, Z: -26}, {X: 70, Z: 40}, {Step: 2})).toBe(null);
		/* Each point of the grid once: it was 670 000 of the ground made. */
		expect(calls).toBeLessThan(200000);

		calls = 0;
		way = field.Path({X: -60, Z: -26}, {X: 70, Z: 40}, {Step: 2, Over: bridge});

		expect(way).not.toBe(null);
		expect(calls).toBeLessThan(60000);

		/*
		 * Over the water between its points only on the deck, and onto it from its ends: never a step up from the bank under
		 * it (Regression: down the bank, and up 5 m onto the deck from the water).
		 */
		crossed = way.some(function (point, index) {
			var next = way[index + 1];
			var count;
			var before;
			var at;

			if (!next)
				return false;

			count = Math.ceil(Math.hypot(next.X - point.X, next.Z - point.Z));

			for (at = 0; at <= count; at++) {
				var x = point.X + (next.X - point.X) * at / count;
				var z = point.Z + (next.Z - point.Z) * at / count;
				var floor = bridge(x, z) === null ? Math.max(0, height(x, z)) : bridge(x, z);

				if (height(x, z) < 0 && bridge(x, z) === null) return true;
				if (before !== undefined && Math.abs(floor - before) > 1.2) return true;

				before = floor;
			}

			return false;
		});

		expect(crossed).toBe(false);
	});
});

describe('Contract: the heights of a ground by wasm (Compute), the very ones of js', function () {
	var terrain;

	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneTerrainGenerator', 'service:Noise', 'service:Workers', 'service:Blueprints']);

		terrain = Elemenx.Service('SceneTerrainGenerator');
	});

	/*
	 * A square of a ground (Chunk, by Mesh) has its heights, those of its normals and, of a graph of relief, its moisture
	 * and warmth made at once by wasm (Prefetch): the same numbers to the bit as js alone (Compute: js), of the noise of the
	 * ground (the library relief, its height) and of a graph of its own.
	 */
	it('makes a square of the very same numbers by wasm as by js, of its noise and of a graph of relief', function () {
		[{Size: 2000, Height: 60, Seed: 'compute'}, {Size: 2000, Height: 60, Seed: 'compute', Relief: terrain.LibraryRelief({Size: 2000, Height: 60, Seed: 'compute'})}].forEach(function (options) {
			var js = terrain.Flat(Object.assign({Compute: 'js'}, options));
			var wasm = terrain.Flat(Object.assign({}, options));
			var a = js.Chunk(150, -80, 200, 32);
			var b = wasm.Chunk(150, -80, 200, 32);

			expect(js.Options.ReliefWasm).toBeUndefined();
			expect(typeof wasm.Options.ReliefWasm).toBe('string');

			['Positions', 'Normals', 'Colors', 'Materials'].forEach(function (key) {
				expect(Array.from(b[key])).toEqual(Array.from(a[key]));
			});
		});
	});

	/* One point a call by the wasm of its relief too (no Prefetch): the very height and climate of js, of its noise and of a graph. */
	it('gives a height and a climate of a point by its wasm, the very ones of js', function () {
		[{Size: 2000, Height: 60, Seed: 'single'}, {Size: 2000, Height: 60, Seed: 'single', Relief: terrain.LibraryRelief({Size: 2000, Height: 60, Seed: 'single'})}].forEach(function (options) {
			var js = terrain.Flat(Object.assign({Compute: 'js'}, options));
			var wasm = terrain.Flat(Object.assign({}, options));
			var i;

			for (i = 0; i < 300; i++) {
				var x = Math.sin(i * 1.3) * 900;
				var z = Math.cos(i * 0.7) * 900;

				expect(wasm.Height(x, z)).toBe(js.Height(x, z));
				expect(wasm.Climate(x, z)).toEqual(js.Climate(x, z));
			}
		});
	});

	/* Regression: the height of each type of a sketch was written out in code; it is the graph of its type now (blueprints/sketch). */
	it('raises the ground of a sketch by the graph of the type of each item, and by another graph of that type made for it', function () {
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var blueprints = Elemenx.Service('Blueprints');
		var options = {Size: 300, Height: 20, Water: 0, Scale: 120, Seed: 'graphs', Compute: 'js', Sketch: {Layers: [{ID: 'l', Visible: true, Strength: 1, Items: [{ID: 'm', Type: 'mountain', At: [0, 0], Radius: 60, Height: 40, Ridged: 0}]}]}};
		var plain = terrain.Flat(Object.assign({}, options, {Sketch: null}));
		var raised = terrain.Flat(JSON.parse(JSON.stringify(options)));
		var library = Elemenx.Resources('Blueprints', 'ElemenxGraphics/sketch/mountain');
		var own = JSON.parse(JSON.stringify(library));
		var told;

		expect(terrain.SketchRun('mountain').Inputs).toEqual(expect.arrayContaining(['X', 'Z', 'H', 'S', 'O', 'CX', 'CZ', 'Radius', 'Height', 'Ridged']));
		expect(raised.Height(0, 0) - plain.Height(0, 0)).toBeCloseTo(40, 6);
		expect(raised.Height(30, 0) - plain.Height(30, 0)).toBeCloseTo(40 * Math.pow(0.5, 1.2), 6);

		/* The same type, of a graph of its own: the middle twice as high. */
		own.blocks.filter(function (one) {
			return one.type === 'Formula' && /Height \* pow/.test(one.properties[0].value);
		})[0].properties[0].value = 'H + 2 * Height * S';

		terrain.SketchMake('mountain', own);

		told = terrain.Flat(JSON.parse(JSON.stringify(options)));

		try {
			expect(told.Height(10, 0) - plain.Height(10, 0)).toBeCloseTo(80, 6);
		}
		finally {
			terrain.SketchMake('mountain', library);
		}

		expect(terrain.Flat(JSON.parse(JSON.stringify(options))).Height(0, 0)).toBe(raised.Height(0, 0));
	});

	/* Regression: the shape of each carve of a volume was written out in code; it is the graph of its type now (blueprints/carve). */
	it('cuts a volume by the graph of each carve, and by another graph of a carve made for it', function () {
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var library = Elemenx.Resources('Blueprints', 'ElemenxGraphics/carve/sphere');
		var own = JSON.parse(JSON.stringify(library));
		var options = {Size: 200, Height: 20, Water: 0, Scale: 100, Seed: 'carves', Compute: 'js', Carves: [{Type: 'sphere', At: [0, 2, 0], Radius: 6}]};
		var made = terrain.Flat(JSON.parse(JSON.stringify(options)));
		var bigger;

		expect(terrain.CarveRun('sphere').Keys).toEqual(['Density']);
		expect(made.Density(0, 2, 0)).toBe(-6);
		expect(made.Density(3, 2, 0)).toBe(-3);

		/* A ball of its own: twice as wide. */
		own.blocks.filter(function (one) {
			return one.type === 'Formula';
		})[0].properties[0].value = 'sqrt((X - CX) * (X - CX) + (Y - CY) * (Y - CY) + (Z - CZ) * (Z - CZ)) - Radius * 2';

		terrain.CarveMake('sphere', own);

		try {
			bigger = terrain.Flat(JSON.parse(JSON.stringify(options)));

			expect(bigger.Density(5, 2, 0)).toBe(-7);
		}
		finally {
			terrain.CarveMake('sphere', library);
		}

		expect(terrain.Flat(JSON.parse(JSON.stringify(options))).Density(3, 2, 0)).toBe(-3);
	});

	it('makes a ground of graphs of its own (Graphs, as a world gives them) by them, every other ground by the library\'s, the same in a worker', async function () {
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var mountain = JSON.parse(JSON.stringify(Elemenx.Resources('Blueprints', 'ElemenxGraphics/sketch/mountain')));
		var sphere = JSON.parse(JSON.stringify(Elemenx.Resources('Blueprints', 'ElemenxGraphics/carve/sphere')));
		var options = {Size: 300, Height: 20, Water: 0, Scale: 120, Seed: 'own-graphs', Compute: 'js', Sketch: {Layers: [{ID: 'l', Visible: true, Strength: 1, Items: [{ID: 'm', Type: 'mountain', At: [0, 0], Radius: 60, Height: 40, Ridged: 0}]}]}, Carves: [{Type: 'sphere', At: [100, 2, 100], Radius: 6}]};
		var plain = terrain.Flat(Object.assign({}, options, {Sketch: null, Carves: null}));
		var library;
		var own;
		var here;
		var there;

		mountain.blocks.filter(function (one) {
			return one.type === 'Formula' && /Height \* pow/.test(one.properties[0].value);
		})[0].properties[0].value = 'H + 2 * Height * S';
		sphere.blocks.filter(function (one) {
			return one.type === 'Formula';
		})[0].properties[0].value = 'sqrt((X - CX) * (X - CX) + (Y - CY) * (Y - CY) + (Z - CZ) * (Z - CZ)) - Radius * 2';

		own = terrain.Flat(Object.assign({}, options, {Graphs: {'sketch/mountain': mountain, 'carve/sphere': sphere, 'planet/relief': {}}}));
		library = terrain.Flat(JSON.parse(JSON.stringify(options)));

		expect(own.Height(10, 0) - plain.Height(10, 0)).toBeCloseTo(80, 6);
		expect(own.Density(105, 2, 100)).toBe(-7);
		expect(library.Height(0, 0) - plain.Height(0, 0)).toBeCloseTo(40, 6);
		expect(library.Density(103, 2, 100)).toBe(-3);
		expect(terrain.GraphCodeOf({'sketch/mountain': mountain, 'planet/relief': {}})['planet/relief']).toBe(undefined);

		/* In a worker: the code of its graphs made here, sent with its options. */
		options = Object.assign({}, options, {Graphs: {'sketch/mountain': mountain}});
		here = terrain.Flat(options).Chunk(0, 0, 32, 16);
		there = await new Promise(function (done, failed) {
			terrain.Work().Run('SceneTerrainGenerator', 'Piece', ['Flat', options, null, [0, 0, 32, 16]], function (error, result) {
				if (error) failed(error);
				else done(result);
			});
		});

		expect(Array.from(there.Positions)).toEqual(Array.from(new Float32Array(here.Positions)));
		expect(options.GraphCode['sketch/mountain'].Source).toBeTruthy();
	}, 60000);

	it('reads the heights it made at once and makes any other as before', function () {
		var field = terrain.Flat({Size: 2000, Height: 60, Seed: 'compute'});
		var plain = terrain.Flat({Size: 2000, Height: 60, Seed: 'compute', Compute: 'js'});

		field.Prefetch(10, 20, 5, 4);

		expect(field.Height(10 + 3 * 5, 20 + 2 * 5)).toBe(plain.Height(25, 30));
		expect(field.Height(11.5, 20.25)).toBe(plain.Height(11.5, 20.25));
		expect(field.Normal(15, 25)).toEqual(plain.Normal(15, 25));

		field.Prefetch(null);

		expect(field.Height(25, 30)).toBe(plain.Height(25, 30));
	});
	/*
	 * The levels of a ground agree (the geomorph of a Scene): a square of a level gone all the way to the one over it (each
	 * vertex by its Morph) is that square's ground to a hair, on its triangles as it cuts them; its even vertices are its very
	 * points (Morph 0). So a square gives way to its parts and back with no step. Regression: the squares of a level came over
	 * those of the level before at once, the ground jumping by as much as their grids were apart.
	 */
	it('makes each square of a level go to the ground of the level over it by its Morphs, to a hair', function () {
		var field = terrain.Flat({Size: 2000, Height: 300, Water: 0, Seed: 'levels', Compute: 'js'});
		var extent = 400;
		var parent = terrain.Mesh(field, 0, 0, extent, 32);
		var side = 33;
		var step = extent / 32;
		var worst = 0;
		var odd = 0;

		/* The ground of the square over at x, z: of the triangle of its cell there (cut from the corner up the row and down the column). */
		function over (x, z) {
			var u = (x + extent / 2) / step;
			var v = (z + extent / 2) / step;
			var c = Math.min(31, Math.floor(u));
			var r = Math.min(31, Math.floor(v));
			var fu = u - c;
			var fv = v - r;

			function at (cc, rr) {
				return parent.Positions[(rr * side + cc) * 3 + 1];
			}

			if (fu + fv <= 1)
				return at(c, r) + (at(c + 1, r) - at(c, r)) * fu + (at(c, r + 1) - at(c, r)) * fv;

			return at(c + 1, r + 1) + (at(c, r + 1) - at(c + 1, r + 1)) * (1 - fu) + (at(c + 1, r) - at(c + 1, r + 1)) * (1 - fv);
		}

		[[-100, -100], [100, -100], [-100, 100], [100, 100]].forEach(function (middle) {
			var child = terrain.Mesh(field, middle[0], middle[1], extent / 2, 32);
			var i;

			expect(child.Morphs.length).toBe(child.Positions.length / 3);

			for (i = 0; i < side * side; i++) {
				var x = child.Positions[i * 3] + middle[0];
				var z = child.Positions[i * 3 + 2] + middle[1];

				worst = Math.max(worst, Math.abs(child.Positions[i * 3 + 1] + child.Morphs[i] - over(x, z)));

				if (Math.abs(child.Morphs[i]) > 1e-3)
					odd++;
			}
		});

		expect(worst).toBeLessThan(1e-3);
		/* Of hills, its own points between those of the square over it are not on its ground: they go to it. */
		expect(odd).toBeGreaterThan(100);
	});
});

describe('Contract: SceneTerrainGenerator.InsertEdited, the ground under a model laid in as it is changed by hand', function () {
	var terrain;

	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneTerrainGenerator', 'service:SceneLocations']);

		terrain = Elemenx.Service('SceneTerrainGenerator');
	});

	/* A grid of 5 by 5 over 20 m each way (a cell 10 m), all at 4. */
	function grid () {
		return {Side: 5, Radius: 20, Heights: new Array(25).fill(4)};
	}

	it('raises, lowers and smooths its heights along a line, by (1 - (d / Radius)^2)^2, the grid given as it was', function () {
		var given = grid();
		var raised = terrain.InsertEdited(given, [{Mode: 'raise', Points: [[0, 0]], Radius: 15, Amount: 3}]);
		var lowered = terrain.InsertEdited(given, [{Mode: 'lower', Points: [[-20, 0], [20, 0]], Radius: 5}]);
		var smoothed;

		/* At its line Amount, 10 m off (9/9 of 15 squared: 4/9) a part, past Radius none. */
		expect(raised.Heights[12]).toBeCloseTo(7, 5);
		expect(raised.Heights[13]).toBeCloseTo(4 + 3 * Math.pow(1 - 100 / 225, 2), 5);
		expect(raised.Heights[14]).toBe(4);
		expect(given.Heights[12]).toBe(4);
		/* Along a line, 2 m of no Amount told. */
		expect(lowered.Heights[10]).toBeCloseTo(2, 5);
		expect(lowered.Heights[14]).toBeCloseTo(2, 5);
		expect(lowered.Heights[7]).toBe(4);
		expect(lowered.Radius).toBe(20);

		/* Smooth: toward the mean of the four beside it. */
		given.Heights[12] = 8;
		smoothed = terrain.InsertEdited(given, [{Mode: 'smooth', Points: [[0, 0]], Radius: 5, Amount: 1}]);

		expect(smoothed.Heights[12]).toBeCloseTo(4, 5);
		expect(smoothed.Heights[13]).toBe(4);
		/* Of no edits, or of hide and show alone, the grid itself. */
		expect(terrain.InsertEdited(given, [])).toBe(given);
		expect(terrain.InsertEdited(given, [{Mode: 'hide', Points: [[0, 0]]}]).Heights).toEqual(given.Heights);
		expect(terrain.InsertEdited(null, [{Mode: 'raise', Points: [[0, 0]]}])).toBe(null);
	});

	it('tells what the last of hide and show over a point says, and how much an edit reaches a point', function () {
		var edits = [{Mode: 'hide', Points: [[0, 0], [10, 0]], Radius: 4}, {Mode: 'raise', Points: [[30, 0]], Radius: 4}, {Mode: 'show', Points: [[10, 0]], Radius: 2}];

		expect(terrain.Hidden(edits, 5, 1)).toBe(1);
		expect(terrain.Hidden(edits, 10, 0)).toBe(0);
		expect(terrain.Hidden(edits, 30, 0)).toBe(-1);
		expect(terrain.Hidden([], 0, 0)).toBe(-1);
		expect(terrain.InsertWeight([[0, 0], [10, 0]], 4, 5, 2)).toBeCloseTo(Math.pow(1 - 4 / 16, 2), 5);
		expect(terrain.InsertWeight([[0, 0]], 4, 4, 0)).toBe(0);
	});

	/*
	 * Round a model laid in (its Band) the snow is held on steeper ground (look Steady): the ground eased down to a low edge
	 * of it stays white. Regression: a dark patch of rock on the snow where the ground went down to the low pass of Blood Gulch.
	 */
	it('holds the snow on steeper ground round a model laid in, of the Steady of its look', function () {
		var field = terrain.Field('Flat', {Size: 600, Height: 4, Water: 0, Scale: 300, Ridges: 0, Seed: 'steady', Sketch: {Layers: [Elemenx.Service('SceneLocations').Insert({Model: 'boulder', Extent: [40, 40]}, 2)]}});
		var plain = {Top: 8000, Rock: 3600, Snow: 6000};
		var held = terrain.Painted(plain, 0, 0, 7000, 0.4, {Steady: 1}, {});
		var slid = terrain.Painted(plain, 0, 0, 7000, 0.4, null, {});
		var level = terrain.Painted(plain, 0, 0, 7000, 0, null, {});

		/* Within it 1, at 60 m of its edge (half of its Band) a half, past its Band none. */
		expect(field.Sketch.Look(0, 0).Steady).toBe(1);
		expect(field.Sketch.Look(80, 0).Steady).toBeCloseTo(0.5, 2);
		expect(field.Sketch.Look(200, 0)).toBe(null);

		/* White as on level ground where it is held, the grey of rock where it is not. */
		expect(held[0]).toBeCloseTo(level[0], 3);
		expect(slid[0]).toBeLessThan(held[0] - 0.3);
		/* Of no hold the very colours as before (its weights still one in all). */
		expect(terrain.Painted(plain, 0, 0, 7000, 0.4, {Steady: 0}, {})).toEqual(slid);

		/* Regression: the low cover of a land (the snow of a tundra, under the snow of the height) is held too, its weights with it. */
		var tundra = {Low: [0.9, 0.92, 0.95], High: [0.9, 0.92, 0.95], Materials: {Low: 'snow', High: 'snow'}};
		var slots = {Top: 8000, Rock: 3600, Snow: 6000, MaterialSlot: {rock: 0, snow: 1}};
		var into = [0, 0];
		var bare = [0, 0];

		terrain.Painted(slots, 0, 0, 790, 0.38, {Steady: 0.98}, tundra, into, 1);
		terrain.Painted(slots, 0, 0, 790, 0.38, null, tundra, bare, 1);

		expect(into[1]).toBeGreaterThan(0.95);
		expect(bare[0]).toBeGreaterThan(0.6);
	});

	it('tells how green the top of a model laid in is at a point of the field, of its Plants: eased between cells, turned as it is', function () {
		/* 3 by 3 cells over 20 m: 255 in the middle of the first row (z -10 of the model), 0 elsewhere. */
		var plants = {Side: 3, Radius: 10, Cover: btoa(String.fromCharCode(0, 255, 0, 0, 0, 0, 0, 0, 0)), Turn: 0};

		expect(terrain.InsertCover(plants, 0, -10)).toBeCloseTo(1, 5);
		expect(terrain.InsertCover(plants, 0, -5)).toBeCloseTo(0.5, 5);
		expect(terrain.InsertCover(plants, 5, -10)).toBeCloseTo(0.5, 5);
		expect(terrain.InsertCover(plants, 0, 10)).toBe(0);
		/* Off its grid, and of none: 0. */
		expect(terrain.InsertCover(plants, 0, -11)).toBe(0);
		expect(terrain.InsertCover(null, 0, 0)).toBe(0);
		/* Turned by 90 degrees (as a Facing, InsertGrid: the point (10, 0) of the model at (0, -10)): (0, -10) of it at (-10, 0). */
		expect(terrain.InsertCover(Object.assign({}, plants, {Turn: Math.PI / 2}), -10, 0)).toBeCloseTo(1, 5);
		expect(terrain.InsertCover(Object.assign({}, plants, {Turn: Math.PI / 2}), 0, -10)).toBeCloseTo(0, 5);
	});
});
