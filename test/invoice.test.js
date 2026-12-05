'use strict';

var assert = require('node:assert/strict');
var test = require('node:test');
var database = require('../data/db.json');
var invoice = require('../lib/invoice');

function figuresFor(id) {
  return invoice.computeInvoiceFigures(database.orders.find(function (order) {
    return order.id === id;
  }));
}

test('invoice totals match checkout for all recorded orders', function () {
  database.orders.forEach(function (order) {
    var figures = invoice.computeInvoiceFigures(order);
    assert.equal(figures.subtotal, order.subtotal, 'subtotal for #' + order.id);
    assert.equal(figures.discount, order.discount, 'discount for #' + order.id);
    assert.equal(figures.tax, order.tax, 'GST for #' + order.id);
    assert.equal(figures.total, order.total, 'total for #' + order.id);
  });
});

test('SAVE10 discount is based on subtotal before GST', function () {
  var figures = figuresFor(1002);
  assert.equal(figures.discount, 102);
  assert.equal(figures.tax, 45.9);
  assert.equal(figures.total, 963.9);
});

test('percentage coupon applies the configured maximum discount', function () {
  var figures = figuresFor(1004);
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 104.5);
  assert.equal(figures.total, 2194.5);
});

test('invoice lines use item HSN rates', function () {
  var lowRateOrder = database.orders.find(function (order) { return order.id === 1001; });
  var figures = invoice.computeInvoiceFigures(lowRateOrder);
  assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }), [18, 5]);
  assert.equal(figures.tax, 66.9);

  var mixedRateOrder = database.orders.find(function (order) { return order.id === 1007; });
  figures = invoice.computeInvoiceFigures(mixedRateOrder);
  assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }), [12, 5]);
  assert.equal(figures.tax, 127);
});

test('invoice handles empty items and invalid coupons without charging GST', function () {
  var figures = invoice.computeInvoiceFigures({ items: [], coupon: 'NOT_A_COUPON' });
  assert.equal(figures.subtotal, 0);
  assert.equal(figures.discount, 0);
  assert.equal(figures.tax, 0);
  assert.equal(figures.total, 0);
  assert.deepEqual(figures.rows, []);
});

test('explicit zero GST rate is preserved', function () {
  var figures = invoice.computeInvoiceFigures({
    items: [{ name: 'Exempt item', price: 100, qty: 1, gstRate: 0 }]
  });
  assert.equal(figures.rows[0].gstPercent, 0);
  assert.equal(figures.tax, 0);
  assert.equal(figures.total, 100);
});
