/*
 * SceneCreatures: living things of any kind made of a graph of the kind creature (Blueprints): a person, a horse, a
 * centaur, a horse of six legs, a walker of three, a spider, a snake. The graph gives a plan of the body, the plan a
 * skeleton, the skeleton and the plan the shapes, the shapes a skin (SceneMannequin: surface nets, smoothed); the result
 * an asset as Gltf gives one, drawn, skinned and played by a Scene as any model of a file. docs/CREATURES.md tells it all.
 * - Plan(graph, parameters): runs a graph of a creature (an object, its JSON, or the name of one of the resources,
 *   ElemenxGraphics/creature/<name>): {Size, Detail, Ground, Chains}. A chain is a line of bones: {ID, Kind (trunk, neck,
 *   head, arm, leg, wing, tail, tentacle, fin, ear, horn, finger, toe), Parent (the ID of the chain it grows from, none for
 *   a root), At (where along it, 0 to 1), Place ([side, up, forward] from that point, in radii of the parent there),
 *   Start (a root: where it starts, metres), Direction ([x, y, z]: its way at rest; +Y up, +Z forward, +X its left),
 *   Lengths (of its bones, metres), Radii (at its joints, one more than its bones), Bends (degrees each bone turns from
 *   the one before, round its side, down), Sways (degrees each turns to its left, round its up), Flat (its depth against its width), End (none, ball, hand, paw, hoof, foot, claw,
 *   fin: what it ends in), Eyes ({Size, Place}: a head's), Mirror, Spin (what Group gave it)}; or {Humanoid: options of
 *   SceneMannequin}.
 * - Group(chains, group, count, at, till, fan): a limb (its chains: the first its root, the others grown from it) laid out:
 *   single (as it is), pair (left and right, mirrored: the copies named Left, Right), ring (count round its parent, its
 *   Spin), row (count along its parent from at to till); fan: degrees a row (or the pairs of a row) fans out, the
 *   hindmost turned back by half of it, the foremost forward; what the Attach block does.
 * - Skeleton(plan): its bones at rest [{Name (<ID><index>, <ID>End), Parent, At, Chain, Kind}] and Chains (each its
 *   joints, its frames and radii).
 * - Shapes(plan, skeleton): its shapes as SceneMannequin has them: a loft along each bone (its radii round it an
 *   ellipse of Flat), its end, its eyes; a limb melts into the trunk, not into another limb.
 * - Asset(plan): the creature as Gltf gives one (a person of the options of Humanoid as SceneMannequin.Asset gives it),
 *   standing on the ground (its lowest point at 0, Ground false: as made).
 * - Height(plan): how tall it stands (of its joints and radii): its Size when the plan names none (Size 0).
 * - Define(name, graph, parameters): a model of SceneModels of that name, made when it is first asked for.
 * Its blocks, named Body... apart from those of models (a Chain and a Join of the same name took their place): BodyChain
 * (a chain of its properties; Parts: what grows from it, of no parent of its own), BodyAttach (a limb laid out on a
 * chain To: Group, Count, At, Till, Fan, Place), BodyJoin (chains of many blocks as one list), Humanoid (a person of the
 * options of SceneMannequin) and Creature (the end: Size, Detail, Ground, Color, Eyes). The library's creatures
 * (ElemenxGraphics/creature/<name>): human, horse, hexapod-horse, tripod, spider, snake, octopus.
 * The same functions run in Node: they read no page.
 */
Elemenx.Service('SceneCreatures', {
	$Meta: {
		Description: 'Living things of any kind made of graphs: a plan of the body, any number of limbs in pairs, rings or rows, a skeleton and a skin.',
		Methods: ['Plan(graph, parameters)', 'Group(chains, group, count, at, till, fan)', 'Skeleton(plan)', 'Shapes(plan, skeleton)', 'Asset(plan)', 'Height(plan)', 'Define(name, graph, parameters)']
	},

	$Provides: {
		Blueprints: {Graphs: ['creature'], Nodes: ['BodyChain', 'BodyAttach', 'BodyJoin', 'Humanoid', 'Creature']}
	},

	/* The kinds of chains of the trunk: they melt into one another; the others are limbs. */
	Trunk: ['trunk', 'neck', 'head'],

	$OnCreate: function () {
		this.Blocks();
	},

	Plan: function (graph, parameters) {
		var blueprints = this.$Service('Blueprints');
		var given = typeof graph === 'string' && !/^\s*\{/.test(graph) ? Elemenx.Resources('Blueprints', graph) : typeof graph === 'string' ? JSON.parse(graph) : graph;
		if (!given || !Array.isArray(given.blocks))
			throw new Error('Elemenx SceneCreatures: no graph of a creature ' + (typeof graph === 'string' ? graph : ''));

		return blueprints.Calling(function () {
			return blueprints.Compile(given).Make(parameters || {}, {});
		});
	},

	/* A chain of the fields given, its lists of numbers read of text ('0.4 0.38') where they are. */
	Chain: function (fields) {
		function list (value, fallback) {
			if (Array.isArray(value))
				return value.map(Number);

			if (typeof value === 'string' && value.trim()) {
				return value.trim().split(/[\s,]+/).map(Number);
			}

			return fallback;
		}

		var lengths = list(fields.Lengths, null);
		var count = lengths ? lengths.length : Math.max(1, Math.round(fields.Segments || 1));
		var radius = fields.Radius === undefined ? 0.05 : Number(fields.Radius);
		var tip = fields.Tip === undefined ? radius : Number(fields.Tip);
		var radii = list(fields.Radii, null);
		var k;

		if (!lengths) {
			lengths = [];

			for (k = 0; k < count; k++)
				lengths.push((fields.Length === undefined ? 0.5 : Number(fields.Length)) / count);
		}

		if (!radii || radii.length !== count + 1) {
			radii = [];

			for (k = 0; k <= count; k++)
				radii.push(radius + (tip - radius) * k / count);
		}

		return {
			ID: String(fields.ID || 'Chain'),
			Kind: String(fields.Kind || 'trunk'),
			Parent: fields.Parent || '',
			At: fields.At === undefined ? 0 : Number(fields.At),
			Place: list(fields.Place, [0, 0, 0]),
			Start: list(fields.Start, [0, 0, 0]),
			Direction: list(fields.Direction, [0, 0, 1]),
			Lengths: lengths,
			Radii: radii,
			Bends: list(fields.Bends, []),
			Sways: list(fields.Sways, []),
			Flat: fields.Flat === undefined ? 1 : Number(fields.Flat),
			End: String(fields.End || 'none'),
			Eyes: fields.Eyes || null,
			Mirror: !!fields.Mirror,
			Spin: Number(fields.Spin) || 0,
			Yaw: Number(fields.Yaw) || 0,
			Root: fields.Root || ''
		};
	},

	/*
	 * A limb laid out: its root grows from its parent, the rest of it from its root and from one another. Each copy
	 * renamed (Left, Right; 1, 2...), the links within it kept; pair mirrors the right, ring turns each round its parent,
	 * row moves each along it.
	 */
	Group: function (chains, group, count, at, till, fan) {
		var self = this;
		var list = (chains || []).map(function (chain) {
			return self.Chain(chain);
		});
		var inside = {};
		var copies = [];
		var n = Math.max(1, Math.round(count || 1));
		var k;

		/* Of a row: the first (the hindmost) turned back by half of fan, the last forward (the legs of a spider). */
		function yaw (index) {
			return n > 1 && fan ? -fan * (index / (n - 1) - 0.5) : 0;
		}

		list.forEach(function (chain) {
			inside[chain.ID] = true;
		});

		function copy (suffix, change) {
			return list.map(function (chain) {
				var made = self.Chain(chain);
				var root = !inside[chain.Parent];

				made.ID = chain.ID + suffix;

				if (!root)
					made.Parent = chain.Parent + suffix;

				made.Root = list[0].ID + suffix;

				change(made, root);

				return made;
			});
		}

		if (group === 'pair') {
			for (k = 0; k < (n > 1 ? n : 1); k++) {
				var where = n > 1 ? (at === undefined ? 0 : at) + ((till === undefined ? 1 : till) - (at === undefined ? 0 : at)) * k / (n - 1) : at;
				var number = n > 1 ? String(k + 1) : '';

				[['Left', false], ['Right', true]].forEach(function (side) {
					copies = copies.concat(copy(number + side[0], function (made, root) {
						made.Mirror = side[1] ? !made.Mirror : made.Mirror;
						made.Yaw += yaw(k);

						if (root && where !== undefined)
							made.At = where;
					}));
				});
			}

			return copies;
		}

		for (k = 0; k < n; k++) {
			copies = copies.concat(copy(n > 1 ? String(k + 1) : '', function (made, root) {
				if (group === 'ring')
					made.Spin += 360 * k / n;

				if (group === 'row')
					made.Yaw += yaw(k);

				if (root && group === 'row') made.At = (at === undefined ? 0 : at) + ((till === undefined ? 1 : till) - (at === undefined ? 0 : at)) * (n > 1 ? k / (n - 1) : 0.5);
				else if (root && at !== undefined) made.At = at;
			}));
		}

		return copies;
	},

	/* Vectors, by threes. */
	Vec: {
		Add: function (a, b, s) {
			return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
		},
		Dot: function (a, b) {
			return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
		},
		Cross: function (a, b) {
			return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
		},
		Unit: function (a) {
			var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;

			return [a[0] / l, a[1] / l, a[2] / l];
		},
		/* A vector turned round a unit axis (Rodrigues). */
		Turn: function (v, axis, degrees) {
			var a = degrees * Math.PI / 180;
			var c = Math.cos(a);
			var s = Math.sin(a);
			var cross = [axis[1] * v[2] - axis[2] * v[1], axis[2] * v[0] - axis[0] * v[2], axis[0] * v[1] - axis[1] * v[0]];
			var dot = axis[0] * v[0] + axis[1] * v[1] + axis[2] * v[2];

			return [v[0] * c + cross[0] * s + axis[0] * dot * (1 - c), v[1] * c + cross[1] * s + axis[1] * dot * (1 - c), v[2] * c + cross[2] * s + axis[2] * dot * (1 - c)];
		},
		/* Of the other side: X the other way. */
		Mirror: function (v) {
			return [-v[0], v[1], v[2]];
		}
	},

	/*
	 * The bones of a plan. Each chain its joints, from its start along its way, each bone turned by its bend round its
	 * side; its frame (F its up, S its left, U along it) carried from its parent's, so a mirrored or turned limb is
	 * the same limb mirrored or turned, all that grows from it with it.
	 */
	Skeleton: function (plan) {
		var v = this.Vec;
		var trunk = this.Trunk;
		var chains = this.Ordered(plan.Chains || []);
		var byID = {};
		var bones = [];

		chains.forEach(function (chain) {
			var parent = chain.Parent ? byID[chain.Parent] : null;
			var root = chain.Root && byID[chain.Root] && chain.Root !== chain.ID ? byID[chain.Root] : null;
			var start;
			var ref;
			var dir = v.Unit(chain.Direction);
			var spin = chain.Spin;
			var axis = null;
			var parentBone = -1;

			if (parent) {
				var where = parent.Point(chain.At);
				var place = chain.Place.slice();

				/* Of the other side: its side the other way (its parent's left is mirrored too, when its parent is). */
				if (chain.Mirror)
					place[0] = -place[0];

				/* A ring: its root turned round the parent there, its place with it. */
				if (spin && (!root || root === chain)) {
					var turned = v.Turn([place[0], place[1], 0], [0, 0, 1], spin);

					place[0] = turned[0];
					place[1] = turned[1];
				}

				start = v.Add(v.Add(v.Add(where.At, where.S, place[0] * where.R), where.F, place[1] * where.R), where.U, place[2] * where.R);
				ref = chain.Mirror && !parent.Mirror ? v.Mirror(where.F) : where.F;
				axis = where.U;
				parentBone = where.Bone;
			}
			else {
				start = chain.Start.slice();
				ref = Math.abs(dir[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
			}

			chain.SpinAxis = axis;

			/* Its way: turned as its row fans out, of the other side mirrored, turned with the ring it is of. */
			if (chain.Yaw)
				dir = v.Turn(dir, [0, 1, 0], chain.Yaw);

			if (chain.Mirror)
				dir = v.Mirror(dir);

			var spun = chain.Root && byID[chain.Root] ? byID[chain.Root] : chain;

			if (spin && spun.SpinAxis) {
				dir = v.Turn(dir, spun.SpinAxis, spin);

				if (spun === chain)
					ref = v.Turn(ref, spun.SpinAxis, spin);
			}

			var u = dir;

			/*
			 * A limb bends as a limb does, round a level axis: its up the up of the creature (of a limb that goes straight up
			 * or down, its forward), the same on each side and round a ring of them. Regression: the legs round an upright
			 * trunk bent back, its up being its forward.
			 */
			if (trunk.indexOf(chain.Kind) < 0)
				ref = Math.abs(u[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];

			var f = v.Unit(v.Add(ref, u, -v.Dot(ref, u)));
			if (!isFinite(f[0]) || Math.abs(v.Dot(ref, u)) > 0.999)
				f = v.Unit(v.Cross(u, Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));

			var joints = [start];
			var frames = [];
			var index = [];
			var k;

			for (k = 0; k < chain.Lengths.length; k++) {
				var s = v.Cross(f, u);
				var bend = chain.Bends[k] || 0;
				var sway = chain.Sways[k] || 0;

				/* A mirrored side turns round a mirrored axis: the same bend is the mirror of the bend. */
				if (bend) {
					u = v.Unit(v.Turn(u, s, bend));
					f = v.Unit(v.Turn(f, s, bend));
				}

				/* A sway turns it to its side, round its up (a snake): of the other side the other way. */
				if (sway)
					u = v.Unit(v.Turn(u, f, chain.Mirror ? -sway : sway));

				frames.push({U: u, F: f, S: v.Cross(f, u)});
				joints.push(v.Add(joints[k], u, chain.Lengths[k]));
			}

			/* Its bones: one at each joint but the last, an end at the last. */
			joints.forEach(function (joint, j) {
				var last = j === joints.length - 1;

				bones.push({Name: chain.ID + (last ? 'End' : j), Parent: j ? index[j - 1] : parentBone, At: joint, Chain: chain.ID, Kind: chain.Kind});
				index.push(bones.length - 1);
			});

			chain.Joints = joints;
			chain.Frames = frames;
			chain.Bones = index;
			chain.Length = chain.Lengths.reduce(function (a, b) {
				return a + b;
			}, 0);

			/* A point along it (0 its start, 1 its end): where, its frame there, its radius, its bone. */
			chain.Point = function (t) {
				var want = Math.max(0, Math.min(1, t)) * chain.Length;
				var run = 0;
				var b;

				for (b = 0; b < chain.Lengths.length - 1 && run + chain.Lengths[b] < want; b++)
					run += chain.Lengths[b];

				var part = chain.Lengths[b] ? (want - run) / chain.Lengths[b] : 0;
				var frame = chain.Frames[b];

				return {At: v.Add(chain.Joints[b], frame.U, want - run), U: frame.U, F: frame.F, S: frame.S, R: chain.Radii[b] + (chain.Radii[b + 1] - chain.Radii[b]) * part, Bone: chain.Bones[b]};
			};

			byID[chain.ID] = chain;
		});

		return {Bones: bones, Chains: chains, ByID: byID};
	},

	/* The chains of a plan as chains (their fields read), each after the one it grows from. */
	Ordered: function (list) {
		var self = this;
		var chains = list.map(function (chain) {
			return self.Chain(chain);
		});
		var done = {};
		var out = [];
		var left = chains.slice();
		var guard = 0;

		while (left.length && guard++ < 1000) {
			left = left.filter(function (chain) {
				if (chain.Parent && !done[chain.Parent] && chains.some(function (one) {
					return one.ID === chain.Parent;
				})) return true;

				if (chain.Parent && !done[chain.Parent])
					chain.Parent = '';

				done[chain.ID] = true;

				out.push(chain);

				return false;
			});
		}

		return out;
	},

	/* The limb a chain is of: the first chain of its line that is no part of the trunk ('' for the trunk). */
	LimbOf: function (chain, byID) {
		var at = chain;
		var limb = '';

		while (at) {
			if (this.Trunk.indexOf(at.Kind) < 0)
				limb = at.ID;

			at = at.Parent ? byID[at.Parent] : null;
		}

		return limb;
	},

	/* A loft from a joint to the next: its radii an ellipse of Flat, from r1 to r2, as SceneMannequin draws one. */
	Loft: function (from, to, frame, r1, r2, flat, bone) {
		var radii = [r1, r2].map(function (r) {
			var row = [];
			var k;

			for (k = 0; k < 16; k++) {
				var a = k / 16 * Math.PI * 2;
				var along = Math.cos(a) / (flat || 1);
				var across = Math.sin(a);

				row.push(r / Math.sqrt(along * along + across * across));
			}

			return row;
		});
		var length = Math.sqrt(Math.pow(to[0] - from[0], 2) + Math.pow(to[1] - from[1], 2) + Math.pow(to[2] - from[2], 2)) || 1e-6;

		return {Kind: 'loft', From: from, To: to, Length: length, U: frame.U, F: frame.F, S: frame.S, Radii: radii, T: [0, 1], Range: [0, 1], Mirror: false, Unit: 1, Most: Math.max(r1, r2) * Math.max(1, flat || 1), Bone: bone, Blend: Math.max(r1, r2) * 0.5};
	},

	Shapes: function (plan, skeleton) {
		var self = this;
		var v = this.Vec;
		var shapes = [];

		skeleton.Chains.forEach(function (chain) {
			var limb = self.LimbOf(chain, skeleton.ByID);
			var first = shapes.length;
			var k;

			for (k = 0; k < chain.Lengths.length; k++) {
				var loft = self.Loft(chain.Joints[k], chain.Joints[k + 1], chain.Frames[k], chain.Radii[k], chain.Radii[k + 1], chain.Flat, chain.Bones[k]);

				/*
				 * Its bones melt into one another a little, its first into what it grows from more; each round at its ends (a
				 * capsule): two meet in a ball of their radius, no seam. Regression: flat ends made a ring at each joint.
				 */
				loft.Melt = (chain.Radii[k] + chain.Radii[k + 1]) * (k ? 0.03 : 0.45);
				loft.Limb = limb;
				loft.Dome = true;
				loft.Even = chain.Flat !== 1;

				shapes.push(loft);
			}

			var tip = chain.Joints[chain.Joints.length - 1];
			var frame = chain.Frames[chain.Frames.length - 1];
			var r = chain.Radii[chain.Radii.length - 1];
			var bone = chain.Bones[chain.Bones.length - 2];
			var end = null;

			/* What it ends in, for now of simple shapes: the generators of the hand, the paw and the hoof come after. */
			if (chain.End === 'ball' || chain.End === 'paw') {
				end = {Kind: 'ellipsoid', At: v.Add(tip, frame.U, r * 0.6), Radii: [r * 1.4, r * 1.1, r * 1.6]};
			}
			else if (chain.End === 'foot' || chain.End === 'hand') {
				/* A foot forward and a little down, flat on the ground; a hand on along the limb, flat as a palm. */
				var way = chain.End === 'foot' ? v.Unit([frame.U[0] * 0.2, -0.25, 1]) : frame.U;
				var up = chain.End === 'foot' ? v.Unit(v.Add([0, 1, 0], way, -way[1])) : frame.F;

				end = self.Loft(tip, v.Add(tip, way, r * (chain.End === 'foot' ? 5 : 3.6)), {U: way, F: up, S: v.Cross(up, way)}, r * 1.05, r * 0.8, 0.45, bone);
				end.Dome = true;
			}
			else if (chain.End === 'hoof') {
				end = {Kind: 'cone', From: tip, To: v.Add(tip, frame.U, r * 1.6), R1: r * 1.05, R2: r * 1.35};
			}
			else if (chain.End === 'claw') {
				end = {Kind: 'cone', From: tip, To: v.Add(tip, frame.U, r * 3), R1: r * 0.8, R2: r * 0.05};
			}
			else if (chain.End === 'fin') {
				end = {Kind: 'ellipsoid', At: v.Add(tip, frame.U, r * 2), Radii: [Math.abs(frame.S[0]) > 0.5 ? r * 0.3 : r * 2.5, r * 2.5, Math.abs(frame.U[2]) > 0.5 ? r * 2.5 : r * 0.3]};
			}

			if (end) {
				end.Bone = bone;
				end.Limb = limb;
				end.Blend = end.Blend || r * 0.5;
				end.Melt = r * 0.35;

				shapes.push(end);
			}

			if (shapes.length > first && !limb)
				shapes[first].Melt = Math.max(shapes[first].Melt, (chain.Radii[0] || 0.05) * 0.5);
		});

		return shapes;
	},

	/* The eyes of the heads of a plan: [{At, R, Bone}], each a ball. */
	Eyes: function (skeleton) {
		var v = this.Vec;
		var eyes = [];

		skeleton.Chains.forEach(function (chain) {
			if (!chain.Eyes) return;

			var place = chain.Eyes.Place || [0.45, 0.35, 0.7];
			var where = chain.Point(chain.Eyes.Along === undefined ? 0.55 : chain.Eyes.Along);
			var size = chain.Eyes.Size || where.R * 0.22;

			[1, -1].forEach(function (side) {
				var at = v.Add(v.Add(v.Add(where.At, where.S, side * place[0] * where.R), where.F, place[1] * where.R), where.U, place[2] * where.R);

				eyes.push({At: at, R: size, Bone: where.Bone, Look: where.U});
			});
		});

		return eyes;
	},

	Asset: function (plan) {
		var mannequin = this.$Service('SceneMannequin');
		var person = (plan.Chains || []).filter(function (chain) {
			return chain.Humanoid;
		})[0];
		/* A person as it was: the mannequin of its options. */
		if (person)
			return mannequin.Asset(person.Humanoid);

		var skeleton = this.Skeleton(plan);
		var bones = skeleton.Bones;
		var shapes = this.Shapes(plan, skeleton);
		var size = 0;
		var thin = Infinity;

		bones.forEach(function (bone) {
			size = Math.max(size, Math.abs(bone.At[0]), Math.abs(bone.At[1]), Math.abs(bone.At[2]));
		});

		/* The cells of its skin: of its size, fine enough for its thinnest limb (its tips aside). */
		skeleton.Chains.forEach(function (chain) {
			chain.Radii.slice(0, -1).forEach(function (r) {
				thin = Math.min(thin, r);
			});
		});

		var detail = plan.Detail || Math.max(0.0015, Math.min(0.02, size * 0.008, thin * 0.7));
		var skin = mannequin.Skin(shapes, detail);
		var weighted = mannequin.Weights(shapes, skin.Positions, size);
		var eyes = this.Eyes(skeleton).map(function (eye) {
			var ball = mannequin.Ball(eye.At, eye.R, 24);
			var count = ball.Positions.length / 3;
			var i;

			ball.Joints = [];
			ball.Weights = [];

			for (i = 0; i < count; i++) {
				ball.Joints.push(eye.Bone, 0, 0, 0);
				ball.Weights.push(1, 0, 0, 0);
			}

			return ball;
		});
		var low = Infinity;
		var i;

		/* On the ground: its lowest point at 0, its bones with it. */
		for (i = 1; i < skin.Positions.length; i += 3)
			low = Math.min(low, skin.Positions[i]);

		var lift = plan.Ground === false || !isFinite(low) ? 0 : -low;

		for (i = 1; i < skin.Positions.length; i += 3)
			skin.Positions[i] += lift;

		eyes.forEach(function (ball) {
			for (i = 1; i < ball.Positions.length; i += 3)
				ball.Positions[i] += lift;
		});

		bones.forEach(function (bone) {
			bone.At = [bone.At[0], bone.At[1] + lift, bone.At[2]];
		});

		var nodes = bones.map(function (bone) {
			var parent = bone.Parent === -1 ? [0, 0, 0] : bones[bone.Parent].At;

			return {Name: bone.Name, Parent: bone.Parent, Children: [], Translation: [bone.At[0] - parent[0], bone.At[1] - parent[1], bone.At[2] - parent[2]], Rotation: [0, 0, 0, 1], Scale: [1, 1, 1], Mesh: -1, Skin: -1};
		});

		nodes.forEach(function (node, index) {
			if (node.Parent !== -1)
				nodes[node.Parent].Children.push(index);
		});

		nodes.push({Name: 'Body', Parent: -1, Children: [], Translation: [0, 0, 0], Rotation: [0, 0, 0, 1], Scale: [1, 1, 1], Mesh: 0, Skin: 0});

		var meshes = [[{Geometry: {Positions: new Float32Array(skin.Positions), Normals: new Float32Array(skin.Normals), UVs: new Float32Array(skin.Positions.length / 3 * 2), Colors: null, Indices: skin.Positions.length / 3 > 65535 ? new Uint32Array(skin.Indices) : new Uint16Array(skin.Indices), Joints: new Float32Array(weighted.Joints), Weights: new Float32Array(weighted.Weights)}, Material: 0}]];

		if (eyes.length) {
			nodes.push({Name: 'Eyes', Parent: -1, Children: [], Translation: [0, 0, 0], Rotation: [0, 0, 0, 1], Scale: [1, 1, 1], Mesh: 1, Skin: 0});
			meshes.push(mannequin.Joined(eyes).map(function (geometry, index) {
				return {Geometry: geometry, Material: 1 + index};
			}));
		}

		return {
			Nodes: nodes,
			Meshes: meshes,
			Materials: [mannequin.Material('Skin', mannequin.Color(plan.Color || '#b8a48c'), 0.68), mannequin.Material('Eyes', [0.92, 0.9, 0.86], 0.12), mannequin.Material('Iris', mannequin.Color(plan.Eyes || '#6a4a2a'), 0.1), mannequin.Material('Pupil', [0.02, 0.02, 0.025], 0.05)],
			Images: [],
			Skins: [{Joints: bones.map(function (bone, index) {
				return index;
			}), Inverse: new Float32Array([].concat.apply([], bones.map(function (bone) {
				return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -bone.At[0], -bone.At[1], -bone.At[2], 1];
			})))}],
			Animations: [],
			Motions: {},
			Lights: [],
			Scene: nodes.map(function (node, index) {
				return node.Parent === -1 ? index : -1;
			}).filter(function (index) {
				return index >= 0;
			})
		};
	},

	/* How tall a creature of a plan stands: of its joints and their radii (what a Scene sizes its model to). */
	Height: function (plan) {
		var low = Infinity;
		var high = -Infinity;

		this.Skeleton(plan).Chains.forEach(function (chain) {
			chain.Joints.forEach(function (joint, k) {
				low = Math.min(low, joint[1] - chain.Radii[k]);
				high = Math.max(high, joint[1] + chain.Radii[k]);
			});
		});

		return isFinite(high - low) ? high - low : 1;
	},

	Define: function (name, graph, parameters) {
		var self = this;
		var plan = this.Plan(graph, parameters);
		var person = (plan.Chains || []).filter(function (chain) {
			return chain.Humanoid;
		})[0];
		if (person)
			return this.$Service('SceneMannequin').Define(name, person.Humanoid);

		this.$Service('SceneModels').Define(name, {
			URL: 'creature:' + name,
			Group: 'creatures',
			Type: 'unit',
			Size: plan.Size || this.Height(plan),
			Generate: function (callback) {
				var asset;

				try {
					asset = self.Asset(plan);
				}
				catch (error) {
					callback(error, null);

					return;
				}

				callback(null, asset);
			}
		});

		return name;
	},

	/* The blocks of the graphs of creatures. */
	Blocks: function () {
		var self = this;
		var blueprints = this.$Service('Blueprints');
		var kinds = ['creature', 'generator'];
		var number = function (key, value) {
			return {Key: key, Type: 'number', Value: value};
		};
		var text = function (key, value) {
			return {Key: key, Type: 'text', Value: value};
		};

		function chains (value) {
			if (!value) return [];

			if (!Array.isArray(value)) return [value];

			return [].concat.apply([], value.map(chains));
		}

		blueprints.Graph('creature', {
			End: 'Creature',
			Uses: ['generator'],
			Compile: function (plan) {
				return {
					Make: function (parameters, inputs) {
						var run = {Outputs: {}, Parameters: parameters || {}, Inputs: inputs || {}, Memo: true, Graph: {parameters: this && this.Parameters || plan.Graph.parameters}};
						var end = plan.Order.filter(function (id) {
							return plan.Blocks[id].type === 'Creature' && plan.Blocks[id].enabled !== false;
						})[0];
						var made = end ? blueprints.Gather(plan, end, run, 0) : {};
						var properties = end ? blueprints.Properties(plan.Blocks[end]) : {};

						return {Size: Number(properties.Size) || 0, Detail: Number(properties.Detail) || 0, Ground: properties.Ground !== false, Color: properties.Color || '', Eyes: properties.Eyes || '', Chains: chains(made.Chains).concat(chains(made.More), chains(made.Others))};
					}
				};
			}
		});

		/* A chain: a trunk, a neck, a head, a leg, a tail..., of its numbers; Parts: what grows from it (Attach). */
		blueprints.Node('BodyChain', {Graphs: kinds, Group: 'creature',
			Properties: [text('ID', 'Trunk'), {Key: 'Kind', Type: 'select', Options: ['trunk', 'neck', 'head', 'arm', 'leg', 'wing', 'tail', 'tentacle', 'fin', 'ear', 'horn', 'finger', 'toe'], Value: 'trunk'}, number('Segments', 3), number('Length', 1), text('Lengths', ''), number('Radius', 0.15), number('Tip', 0.12), text('Radii', ''), text('Bends', ''), text('Sways', ''), number('Flat', 1), text('Direction', '0 0 1'), text('Start', '0 1 0'), number('At', 1), text('Place', '0 0 0'), {Key: 'End', Type: 'select', Options: ['none', 'ball', 'hand', 'paw', 'hoof', 'foot', 'claw', 'fin'], Value: 'none'}, number('Eyes', 0)],
			Inputs: [{Key: 'Parts', Type: 'any'}],
			Outputs: [{Key: 'Chains', Type: 'any'}],
			Compute: function (inputs, properties) {
				var made = self.Chain(properties);

				made.Eyes = Number(properties.Eyes) ? {Size: Number(properties.Eyes)} : null;

				/* What grows from it, of no parent of its own, grows from it. */
				return {Chains: [made].concat(chains(inputs.Parts).map(function (part) {
					var one = self.Chain(part);

					one.Eyes = part.Eyes || null;
					one.Humanoid = part.Humanoid;

					if (!one.Parent)
						one.Parent = made.ID;

					return one;
				}))};
			}
		});

		/* A limb laid out on its parent: once, a pair, a ring or a row (Group), at a place of it. */
		blueprints.Node('BodyAttach', {Graphs: kinds, Group: 'creature',
			Properties: [text('To', 'Trunk'), {Key: 'Group', Type: 'select', Options: ['single', 'pair', 'ring', 'row'], Value: 'pair'}, number('Count', 1), number('At', 0.5), number('Till', 1), number('Fan', 0), text('Place', '1 0 0')],
			Inputs: [{Key: 'Limb', Type: 'any'}],
			Outputs: [{Key: 'Chains', Type: 'any'}],
			Compute: function (inputs, properties) {
				var limb = chains(inputs.Limb).map(function (chain) {
					var one = self.Chain(chain);

					one.Eyes = chain.Eyes || null;

					return one;
				});
				if (!limb.length)
					return {Chains: []};

				limb[0].Parent = properties.To;
				limb[0].Place = self.Chain({Place: properties.Place}).Place;

				var laid = self.Group(limb, properties.Group, Number(properties.Count) || 1, Number(properties.At), Number(properties.Till), Number(properties.Fan) || 0);

				/* Only the roots grow from the parent: the rest of the limb from its own. */
				return {Chains: laid.map(function (chain) {
					var source = limb.filter(function (one) {
						return chain.ID.indexOf(one.ID) === 0;
					})[0];

					chain.Eyes = source ? source.Eyes : null;

					return chain;
				})};
			}
		});

		/* Chains of many blocks as one list. */
		blueprints.Node('BodyJoin', {Graphs: kinds, Group: 'creature',
			Inputs: ['A', 'B', 'C', 'D', 'E', 'F'].map(function (key) {
				return {Key: key, Type: 'any'};
			}),
			Outputs: [{Key: 'Chains', Type: 'any'}],
			Compute: function (inputs) {
				return {Chains: chains([inputs.A, inputs.B, inputs.C, inputs.D, inputs.E, inputs.F])};
			}
		});

		/* A person of the options of SceneMannequin. */
		blueprints.Node('Humanoid', {Graphs: kinds, Group: 'creature',
			Properties: [number('Height', 1.78), number('Sex', 0), number('Build', 0.5), number('Muscle', 0.5), {Key: 'Hair', Type: 'select', Options: ['', 'short', 'bob', 'none'], Value: ''}],
			Inputs: [],
			Outputs: [{Key: 'Chains', Type: 'any'}],
			Compute: function (inputs, properties) {
				var options = {Height: Number(properties.Height) || 1.78, Sex: Number(properties.Sex) || 0, Build: properties.Build === undefined ? 0.5 : Number(properties.Build), Muscle: properties.Muscle === undefined ? 0.5 : Number(properties.Muscle)};

				if (properties.Hair)
					options.Hair = properties.Hair;

				return {Chains: [{ID: 'Person', Kind: 'trunk', Humanoid: options}]};
			}
		});

		/* The end: the chains of the creature, its size (what a Scene scales it to), its color. */
		blueprints.Node('Creature', {Graphs: ['creature'], Group: 'creature',
			Properties: [number('Size', 0), number('Detail', 0), {Key: 'Ground', Type: 'bool', Value: true}, text('Color', '#b8a48c'), text('Eyes', '#6a4a2a')],
			Inputs: [{Key: 'Chains', Type: 'any'}, {Key: 'More', Type: 'any'}, {Key: 'Others', Type: 'any'}],
			Outputs: [],
			Compute: function (inputs) {
				return {Chains: chains(inputs.Chains).concat(chains(inputs.More), chains(inputs.Others))};
			}
		});
	}
});
