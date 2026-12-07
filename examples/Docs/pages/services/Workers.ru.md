<!-- generated -->
# Workers

Работа сервисов библиотеки вне главного потока: worker'ы, собранные из исходного кода их методов. Pool(name, services, size, options) — worker'ы с этим именем, один раз; Most — наибольшее число worker'ов пула (4), какой бы ни была его величина. Пул с options {Share} может иметь в Share раз больше (Pool(name, services, size, {Share: 2})) — тот, чьей работы страница ждёт больше всего. Сначала работу получают столько worker'ов, сколько было бы без Share; остальные создаются и подключаются по одному, когда каждый из работающих занят хотя бы двумя задачами (первая задача worker'а — самая дорогая: он строит то, что потом держит).

Worker'ы страницы общие для пулов. Если worker не смог загрузить исходный код какого-то пула, в странице дальше работает только этот пул (Inline() у него true); остальные пулы того же worker'а продолжают работать в нём.

Очередь: задачи всех пулов ждут на стороне страницы, каждому worker'у одновременно отдаётся не больше Ahead задач (2: одна в работе, одна следующая). Run(service, method, args, callback, options) принимает options: Urgent — задача уходит раньше всех несрочных; Order — число, у задач одного пула меньшее уходит раньше (насколько далеко то, что она делает); Stale() — если к моменту отправки вернула true, задача выбрасывается, её callback не вызывается. При прочих равных первым обслуживается пул, который дольше всех не получал worker'а, — пул с сотнями задач не задерживает остальные. Задача видит то, что расшарено (Share) на момент отправки, а не на момент вызова Run.

## Методы

- `Source(owner, names)`
- `Members(owner)`
- `Pool(name, services, size, options)`

## Тесты

- [Workers runs the methods of Services in workers made of their source, and in the page when it cannot](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L5990) — `tests/regression/library-scene.test.js`
- [shares data with every worker once: the runs that follow read it, and the next share takes its place](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L50) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [gives back what a job made with its typed lists moved, a long list of numbers walked by its places](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L80) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [sends a worker of Share made later what was shared before it, and keeps none of it once all are made](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L122) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [makes a pool of no more workers than Most, whatever its size](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L158) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [keeps all the pools of a page within Total workers, and a Service one in a worker for all the pools it carries](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L230) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [runs in the page only the pool whose source a worker cannot load, the others of its workers going on](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L295) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [gives a worker two jobs at most, the others waiting in the page: urgent, by turns of the pools, by Order; stale ones dropped](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L349) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [runs a method in the page with its Service as this when there is no worker](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L428) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [carries a Service told whole: every method of it and the data of its list Carried, not the caches it fills](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L454) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
