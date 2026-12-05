'use strict';

var assert = require('node:assert/strict');
var test = require('node:test');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function makeProduct(stock, reserved) {
  return {
    id: 7,
    sku: 'TEST-007',
    name: 'Test item',
    hsn: '1006',
    price: 100,
    stock: stock,
    reserved: reserved
  };
}

function makeOrderDb() {
  var product = makeProduct(6, 2);
  return {
    products: [product],
    orders: [{
      id: 42,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 200,
      items: [{
        id: product.id,
        sku: product.sku,
        name: product.name,
        hsn: product.hsn,
        price: product.price,
        qty: 2
      }]
    }]
  };
}

test('CURRENT BEHAVIOUR: inventory.check permits buying exactly the last sellable unit', function () {
  var products = [makeProduct(1, 0)];
  var result = inventory.check(products, [{ id: 7, qty: 1 }]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantities above sellable stock', function () {
  var products = [makeProduct(1, 0)];
  var result = inventory.check(products, [{ id: 7, qty: 2 }]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /out of stock/);
});

test('CURRENT BEHAVIOUR: inventory.check allows a zero quantity when stock is available', function () {
  var products = [makeProduct(1, 0)];
  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check permits one free unit when stock is four and reserved is three', function () {
  var products = [makeProduct(4, 3)];
  var result = inventory.check(products, [{ id: 7, qty: 1 }]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending reserved order restores stock and preserves reservations', function () {
  var db = makeOrderDb();
  var product = db.products[0];
  var before = { stock: product.stock, reserved: product.reserved };

  inventory.reserve(db.products, db.orders[0].items);
  var afterReserve = { stock: product.stock, reserved: product.reserved };
  var result = orders.cancel(db, 42, 'test cancellation');
  var afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(before, { stock: 6, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 6, reserved: 2 });
});

test('inventory.check permits exactly the remaining sellable quantity', function () {
  var oneAvailable = [makeProduct(1, 0)];
  assert.deepEqual(inventory.check(oneAvailable, [{ id: 7, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(oneAvailable, [{ id: 7, qty: 2 }]).ok, false);

  var oneAvailableAfterReservation = [makeProduct(4, 3)];
  assert.deepEqual(
    inventory.check(oneAvailableAfterReservation, [{ id: 7, qty: 1 }]),
    { ok: true }
  );
});

test('cancelling restores reserved order stock exactly once', function () {
  var db = makeOrderDb();
  var product = db.products[0];
  var before = { stock: product.stock, reserved: product.reserved };

  inventory.reserve(db.products, db.orders[0].items);
  var afterReserve = { stock: product.stock, reserved: product.reserved };
  var firstCancel = orders.cancel(db, 42, 'test cancellation');
  var afterCancel = { stock: product.stock, reserved: product.reserved };
  var secondCancel = orders.cancel(db, 42, 'duplicate cancellation');
  var afterSecondCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(before, { stock: 6, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.equal(firstCancel.ok, true);
  assert.deepEqual(afterCancel, { stock: 6, reserved: 2 });
  assert.equal(secondCancel.ok, false);
  assert.deepEqual(afterSecondCancel, { stock: 6, reserved: 2 });
});
