/*
 * CreaturesDemo (Graphics): Scene · SceneCreatures: the creatures of the library, each a graph of the kind creature
 * (blueprints/creature/<name>): a person, a horse, a horse of six legs (three pairs), a walker of three legs (a ring), a
 * spider (four pairs fanned out), a snake (its body swayed) and an octopus (a ring of eight). Open graph shows the graph of
 * the one chosen; a change of it makes it again at once.
 */
Elemenx.Component('CreaturesDemo', {
	$TemplateURL: 'CreaturesDemo.html',
	$Traits: ['SceneDemo'],
	CreaturesNames: ['human', 'horse', 'hexapod-horse', 'tripod', 'spider', 'snake', 'octopus'],
	CreaturesChosen: 'hexapod-horse',
	CreaturesNote: '',
	CreaturesGraph: null,
	CreaturesMade: 0,
	CreaturesList: function () {
		return this.CreaturesNames.map(function (name) {
			return {Value: name, Label: name};
		});
	},
	/* Where each stands: in a row along X, two metres apart (a snake and a spider take less). */
	CreaturesPlace: function (name) {
		return (this.CreaturesNames.indexOf(name) - 3) * 2.4;
	},
	CreaturesReady: function (scene) {
		var self = this;

		this.CreaturesScene = function () {
			return scene;
		};

		this.CreaturesNames.forEach(function (name) {
			self.CreaturesShow(name, 'ElemenxGraphics/creature/' + name);
		});

		this.CreaturesCamera();
	},
	/* A creature of a graph made a model and put in its place (again when its graph changes). */
	CreaturesShow: function (name, graph) {
		var self = this;
		var scene = this.CreaturesScene ? this.CreaturesScene() : null;
		var creatures = this.$Service('SceneCreatures');
		var plan;
		var model;

		if (!scene) return;

		try {
			plan = creatures.Plan(graph);
			this.CreaturesMade++;
			model = creatures.Define('creature-' + name + '-' + this.CreaturesMade, graph);
		}
		catch (error) {
			this.CreaturesNote = String(error.message || error);

			return;
		}

		this.$Service('SceneModels').Load(model, function (error) {
			if (!scene.$Element().isConnected) return;

			if (error) {
				self.CreaturesNote = String(error.message || error);

				return;
			}

			if (scene.Get(name))
				scene.Remove(name);

			scene.Add('unit', {ID: name, Name: name, Model: model, X: self.CreaturesPlace(name), Y: 0, Size: plan.Size || self.$Service('SceneCreatures').Height(plan), Facing: 90});

			if (name === self.CreaturesChosen)
				self.CreaturesTell(plan);
		});
	},
	/* What the chosen one is made of. */
	CreaturesTell: function (plan) {
		var counts = {};

		plan.Chains.forEach(function (chain) {
			counts[chain.Kind] = (counts[chain.Kind] || 0) + 1;
		});

		this.CreaturesNote = this.CreaturesChosen + ': ' + Object.keys(counts).map(function (kind) {
			return counts[kind] + ' ' + kind;
		}).join(', ');
	},
	CreaturesCamera: function () {
		var scene = this.CreaturesScene ? this.CreaturesScene() : null;
		var x = this.CreaturesPlace(this.CreaturesChosen);

		if (!scene) return;

		if (scene.Get('view'))
			scene.Remove('view');

		scene.Add('camera', {ID: 'view', X: x + 2.2, Y: -3.4, Lift: 1.4, Target: this.CreaturesChosen, Focal: 35});
		scene.UseCamera('view');
	},
	CreaturesPicked: function (value) {
		this.CreaturesChosen = String(value && value.detail !== undefined ? value.detail : value);

		this.CreaturesTell(this.$Service('SceneCreatures').Plan('ElemenxGraphics/creature/' + this.CreaturesChosen));
		this.CreaturesCamera();

		if (this.CreaturesGraph)
			this.CreaturesGraphOpened();
	},
	CreaturesGraphOpened: function () {
		this.CreaturesGraph = JSON.parse(JSON.stringify(Elemenx.Resources('Blueprints', 'ElemenxGraphics/creature/' + this.CreaturesChosen)));
	},
	CreaturesGraphClosed: function () {
		this.CreaturesGraph = null;
	},
	/* The graph changed: the creature made again of it, in its place. */
	CreaturesGraphChanged: function (value) {
		var graph = value && value.detail !== undefined ? value.detail : value;
		if (!graph) return;

		this.CreaturesShow(this.CreaturesChosen, typeof graph === 'string' ? JSON.parse(graph) : graph);
	}
});
