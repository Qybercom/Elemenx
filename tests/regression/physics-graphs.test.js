import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx } from '../setup.js';
import { Use } from '../library.js';

function hash (text) {
	var h = 5381;
	var i;

	for (i = 0; i < text.length; i++)
		h = (h * 33 + text.charCodeAt(i)) >>> 0;

	return h.toString(16) + ':' + text.length;
}

function flat () {
	return {Height: 0, Grip: 1, Drag: 0};
}

function bumpy (x, z) {
	return {Height: Math.sin(x * 0.3) * 0.2 + Math.cos(z * 0.17) * 0.3, Grip: 0.8 + 0.2 * Math.sin(x * 0.01), Drag: Math.abs(Math.sin(z * 0.05)) * 0.4};
}

function sea (x, z) {
	return {Height: Math.sin(x * 0.2 + z * 0.1) * 0.4};
}

function bed (x) {
	return x > 60 ? 1 : -3;
}

/* Cars of a gearbox automatic and manual, of a table of turns, of a steering that builds, of a simulator: each on a flat and a bumpy road. */
var cars = [{}, {Gears: [0.3, 0.45, 0.6, 0.75, 0.9, 1]}, {Gears: [0.3, 0.5, 0.7, 1], Shift: 'manual'}, {Turn: [[0, 40], [20, 30], [60, 12]], Assist: 0.8}, {Build: [0.3, 0.9], Downforce: 0.6, Grip: 1.3, Mass: 1200, Power: 600000}, {Assist: 0, Agility: 1.4, Rear: 0.9, Slide: 0.3, Ride: 1.6, AntiRoll: 90000}];

function carInput (i) {
	var t = i / 120;

	return {Gas: t < 6 ? true : t < 9 ? 0.4 : false, Brake: t > 9 && t < 11 ? true : t > 13 ? 0.7 : false, Steer: Math.sin(t * 0.9), Drift: t > 4 && t < 5, Hand: t > 7 && t < 7.4, Stop: t > 11.5 && t < 12, ShiftUp: i % 300 === 10, ShiftDown: i % 500 === 40};
}

function drive (setting, surface) {
	var physics = Elemenx.Service('Physics');
	var state = {X: 0, Z: 0, Heading: 0.3, Forward: 0, Aside: 0, Rate: 0, Steer: 0, Y: 0, Rise: 0, Pitch: 0, PitchSpeed: 0, Roll: 0, RollSpeed: 0, Spin: 0, Strokes: [0, 0, 0, 0]};
	var trace = [];
	var i;

	for (i = 0; i < 1800; i++) {
		physics.Car(state, carInput(i), surface, setting, 1 / 120);

		if (i % 15 === 0)
			trace.push(JSON.stringify(state));
	}

	return trace.join('\n');
}

function sail (setting) {
	var physics = Elemenx.Service('Physics');
	var state = {X: 0, Z: 0, Heading: 1.2, Forward: 0, Aside: 0, Rate: 0, Y: 0, Rise: 0, Pitch: 0, PitchSpeed: 0, Roll: 0, RollSpeed: 0};
	var trace = [];
	var i;
	var t;

	for (i = 0; i < 1800; i++) {
		t = i / 120;

		physics.Boat(state, {Gas: t < 5 ? 1 : t < 7 ? 0.5 : 0, Brake: t > 8 && t < 9 ? 1 : 0, Steer: Math.sin(t * 0.7), Stop: t > 10 && t < 11}, sea, bed, setting, 1 / 120);

		if (i % 15 === 0)
			trace.push(JSON.stringify(state));
	}

	return trace.join('\n');
}

function fly (setting) {
	var physics = Elemenx.Service('Physics');
	var state = {At: [0, 0, 0], Right: [1, 0, 0], Up: [0, 1, 0], Ahead: [0, 0, 1], Way: [0, 0, 0], Spin: [0, 0, 0], Throttle: 0};
	var trace = [];
	var i;
	var t;

	for (i = 0; i < 1800; i++) {
		t = i / 120;

		physics.Ship(state, {Pitch: Math.sin(t), Yaw: Math.cos(t * 0.6), Roll: t > 3 && t < 4 ? 1 : 0, Throttle: t < 4 ? 1 : t < 6 ? -0.5 : 0, Lift: t > 2 && t < 3 ? 1 : 0, Boost: t > 5 && t < 7, Stop: t > 10}, setting, 1 / 120);

		if (i % 15 === 0)
			trace.push(JSON.stringify(state));
	}

	return trace.join('\n');
}

/*
 * Regression: the physics of a car (its grip, steering, engine and gearbox, drag, tyres, springs), of a boat and of a ship
 * were code alone, each number of them there. They are graphs of physics of the library (ElemenxCommon/physics: car, boat,
 * ship), each stage a block and each number a property, and they move each thing as the code did, to the bit: the hashes are
 * of the code before them.
 */
describe('Regression: the physics of a car, a boat and a ship, graphs of the library', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:Physics', 'service:Blueprints', 'service:Math']);
	}, 60000);

	it('drives a car as the code did, on a flat road and a bumpy one, of each kind of car', function () {
		expect(cars.map(function (setting) {
			return hash(drive(Object.assign({}, setting), flat)) + ' ' + hash(drive(Object.assign({}, setting), bumpy));
		})).toEqual(GOLDEN.Cars);
	});

	it('sails a boat and flies a ship as the code did', function () {
		expect([{}, {Power: 9, Top: 22, Turn: 1.2, Length: 6, Width: 2.2, Draft: 0.5, Plane: 0.12, Lean: 0.2}].map(function (setting) {
			return hash(sail(setting));
		})).toEqual(GOLDEN.Boats);
		expect([{}, {Top: 3, Turn: 0.6, Roll: 1, Assist: 0.8, Boost: 4}].map(function (setting) {
			return hash(fly(setting));
		})).toEqual(GOLDEN.Ships);
	});

	it('drives a car by its own graph (PhysicsGraph): a number of a block changed changes how it drives', function () {
		var physics = Elemenx.Service('Physics');
		var own = JSON.parse(JSON.stringify(Elemenx.Resources('Blueprints', 'ElemenxCommon/physics/car')));
		var tyre = own.blocks.filter(function (block) {
			return block.type === 'CarTyre';
		})[0];

		expect(own.type).toBe('physics');
		expect(Elemenx.Service('Blueprints').Nodes('physics')).toEqual(expect.arrayContaining(['Moved', 'CarGrip', 'CarSteer', 'CarDrive', 'CarGearbox', 'CarDrag', 'CarTyre', 'CarTyres', 'CarMove', 'CarRide', 'BoatMotor', 'BoatRudder', 'BoatMove', 'BoatRide', 'ShipTurn', 'ShipThrottle', 'ShipThrust']));

		/* Its own graph as the library one: the same; a softer tyre: another way. */
		expect(drive({PhysicsGraph: JSON.parse(JSON.stringify(own))}, flat)).toBe(drive({}, flat));

		tyre.properties = [{key: 'Shape', value: 1.2}, {key: 'Stiffness', value: 0.8}];

		expect(drive({PhysicsGraph: own}, flat)).not.toBe(drive({}, flat));

		/* Made once for the same graph. */
		expect(physics.GraphCode(own, 'car')).toBe(physics.GraphCode(own, 'car'));
		expect(physics.GraphCode(null, 'boat')).toBe(physics.GraphCode('ElemenxCommon/physics/boat', 'boat'));

		expect(function () {
			physics.GraphCode(Elemenx.Service('Blueprints').Create('generator'), 'car');
		}).toThrow(/not a graph of physics/);
	});
});

var GOLDEN = {Cars: ['ff82f2ff:78430 4a60cd12:99104', 'adb6be2:84955 30676a4:106407', '62aa93c:85030 42bf4f3c:105851', '2890b61e:78291 ca22c185:99398', '795d6b20:77382 b87eb13b:99832', 'ad76af3f:78739 341373df:99439'], Boats: ['3cf25b0d:42545', '1039379d:42532'], Ships: ['f1eb2c5:50060', '6225b222:49532']};
