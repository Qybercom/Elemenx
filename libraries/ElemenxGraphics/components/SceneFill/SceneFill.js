/*
 * What grows in an area of a ground, set by hand (the Fill of a model laid in, Scene: Fills, Refill): the grass (how thick,
 * how tall, its colour), how many bushes and how many trees, each 1 as many as by default. Value: the Fill as it grows
 * ({Grass {Density, Height, Color}, Bushes {Density}, Trees {Density}}, Fills); Given: it is told its own (Back then
 * gives it up). change: {Fill} the Fill told, at each value let go of; null with Back. Vertical: one under the other (a
 * panel at the side), else in a row (a group of a Ribbon). Label names it for screen readers. The Ribbon of the Game demo
 * and the WorldEditor have it.
 */
Elemenx.Component('SceneFill', {
	$TemplateURL: 'SceneFill.html',
	$StyleURL: 'SceneFill.css',
	$Meta: {
		Group: 'game',
		Icon: 'tree',
		Description: 'What grows in an area of a ground, set by hand: the grass, how many bushes and trees.',
		Events: {
			change: 'A value was let go of: {Fill} the Fill told, null with Back.'
		},
		Props: {
			Value: {Schema: {Grass: 'object', Bushes: 'object', Trees: 'object'}, Description: 'The Fill as it grows: {Grass {Density, Height, Color}, Bushes {Density}, Trees {Density}}.'},
			Given: 'The area is told a Fill of its own: Back gives it up.',
			Vertical: 'One under the other (a panel at the side), else in a row.',
			Disabled: 'Turns it off.',
			Label: 'The name of it for screen readers.'
		},
		Sample: {Value: {Grass: {Density: 1, Height: 0.45, Color: '#8f9d4c'}, Bushes: {Density: 1}, Trees: {Density: 1}}, Given: false}
	},
	Value: null,
	Given: false,
	Vertical: false,
	Disabled: false,
	Label: '',

	/* A part of the Value (Grass, Bushes, Trees): its key, or the default. */
	Part: function (part, key, given) {
		var value = this.Value && this.Value[part];
		var found = value ? value[key] : undefined;

		return found === undefined || found === null || found === '' ? given : found;
	},

	/* A value let go of: the whole Fill told with it (what is not set kept as it grows). */
	Set: function (part, key, value) {
		var fill = JSON.parse(JSON.stringify(this.Value || {}));

		fill[part] = Object.assign({}, fill[part] || {});
		fill[part][key] = key === 'Color' ? String(value) : Number(value);

		this.$Emit('change', {Fill: fill});
	},

	Back: function () {
		this.$Emit('change', {Fill: null});
	}
});
