const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createSupport } = require('../www/coffee-support.js');

function setup(overrides = {}) {
  const history = [];
  let purchases = 0;
  const plugin = {
    getCoffee: async () => ({ price: 'KES 100.00' }),
    buyCoffee: async () => { purchases++; },
    ...overrides
  };
  return { controller: createSupport(plugin, { render: s => history.push(s) }), history, purchases: () => purchases };
}

test('uses the Play price, requires a tap and never treats opening checkout as payment', async () => {
  const t = setup();
  await t.controller.load();
  assert.equal(t.purchases(), 0);
  assert.match(t.history.at(-1).label, /KES 100/);
  await t.controller.buy();
  assert.equal(t.purchases(), 1);
  assert.equal(t.history.at(-1).disabled, true);
  assert.doesNotMatch(t.history.at(-1).message, /Thank you/);
  await t.controller.buy();
  assert.equal(t.purchases(), 1);
});

test('cancelling leaves the user free to play and permits another attempt', async () => {
  const t = setup(); await t.controller.load(); await t.controller.buy();
  t.controller.status({ state: 'cancelled' });
  assert.match(t.history.at(-1).message, /free/);
  assert.equal(t.history.at(-1).disabled, false);
  await t.controller.buy(); assert.equal(t.purchases(), 2);
});

test('pending and consumption retries prevent a duplicate payment until confirmed', async () => {
  const t = setup(); await t.controller.load();
  for (const state of ['pending', 'processing']) {
    t.controller.status({ state });
    await t.controller.buy();
    assert.equal(t.purchases(), 0);
    assert.equal(t.history.at(-1).disabled, true);
    assert.doesNotMatch(t.history.at(-1).message, /Thank you/);
  }
  t.controller.status({ state: 'purchased' });
  assert.match(t.history.at(-1).message, /Thank you/);
  await t.controller.buy(); assert.equal(t.purchases(), 1);
});

test('offline and failed checkout never report success or block free games', async () => {
  const offline = setup({ getCoffee: async () => { throw Error('offline'); } });
  await offline.controller.load(); await offline.controller.buy();
  assert.equal(offline.purchases(), 0);
  assert.match(offline.history.at(-1).message, /free/);
  const failed = setup({ buyCoffee: async () => { throw Error('unavailable'); } });
  await failed.controller.load(); await failed.controller.buy();
  assert.equal(failed.history.at(-1).disabled, false);
  assert.doesNotMatch(failed.history.at(-1).message, /Thank you/);
});
