'use strict';

var assert = require('node:assert/strict');
var test = require('node:test');
var dates = require('../lib/dates');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

function makeOrders() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022', customer: 'March' },
      { id: 1004, date: '30/01/2022', customer: 'January' },
      { id: 1001, date: '28/12/2021', customer: 'December' }
    ]
  };
}

function makeLedger() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts mixed dates newest first by calendar date', function () {
  var result = orders.list(makeOrders());
  assert.deepEqual(result.map(function (order) { return order.id; }), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: orders.list from picker filter compares calendar dates', function () {
  var result = orders.list(makeOrders(), { from: '2022-02-01' });
  assert.deepEqual(result.map(function (order) { return order.id; }), [1008]);
});

test('CURRENT BEHAVIOUR: orders.list to picker filter includes dates through the boundary', function () {
  var result = orders.list(makeOrders(), { to: '2022-02-01' });
  assert.deepEqual(result.map(function (order) { return order.id; }), [1004, 1001]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey returns sortable ISO keys', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey(null), '');
  assert.equal(dates.getFiscalYear('15/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-03-15'), 'FY21-22');
  assert.equal(dates.getFiscalYear('15/04/2022'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric settlement updates Meera balance correctly', function () {
  var db = makeLedger();
  var result = ledger.recordSettlement(db, 1, 500, 'upi', '');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: numeric-string settlement updates balance as a number', function () {
  var db = makeLedger();
  var result = ledger.recordSettlement(db, 1, '500', 'upi', '');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without changing the customer', function () {
  [0, -1].forEach(function (amount) {
    var db = makeLedger();
    var result = ledger.recordSettlement(db, 1, amount, 'upi', '');
    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  });
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without ledger mutation', function () {
  var db = makeLedger();
  var result = ledger.recordSettlement(db, 1, 'abc', 'upi', '');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders.list sorts and filters mixed dates by calendar date', function () {
  var db = makeOrders();
  assert.deepEqual(
    orders.list(db).map(function (order) { return order.id; }),
    [1008, 1004, 1001]
  );
  assert.deepEqual(
    orders.list(db, { from: '2022-02-01' }).map(function (order) { return order.id; }),
    [1008]
  );
  assert.deepEqual(
    orders.list(db, { to: '2022-02-01' }).map(function (order) { return order.id; }),
    [1004, 1001]
  );
});

test('settlements coerce numeric strings and reject invalid amounts', function () {
  var db = makeLedger();
  var result = ledger.recordSettlement(db, 1, '500', 'upi', '');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);

  [0, -1, 'abc'].forEach(function (amount) {
    var invalidDb = makeLedger();
    var invalidResult = ledger.recordSettlement(invalidDb, 1, amount, 'upi', '');
    assert.equal(invalidResult.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.customers[0].balance, 1232.01);
    assert.equal(invalidDb.settlements.length, 0);
  });
});
