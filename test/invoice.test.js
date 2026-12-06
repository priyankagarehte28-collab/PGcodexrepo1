'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// In-memory fixtures shaped like the checkout orders: unit price, quantity,
// HSN and explicit GST rate are all present on each line.
var orders = [
  {
    id: 1001,
    coupon: '',
    items: [
      { id: 'rice', name: 'Rice', price: 100, qty: 2, hsn: '1006', gstRate: 5 },
      { id: 'ghee', name: 'Ghee', price: 200, qty: 1, hsn: '0405', gstRate: 12 }
    ],
    expected: { subtotal: 400, discount: 0, tax: 34, cgst: 17, sgst: 17, total: 434 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 'dal', name: 'Dal', price: 300, qty: 2, hsn: '0713', gstRate: 5 },
      { id: 'ghee', name: 'Ghee', price: 300, qty: 1, hsn: '0405', gstRate: 12 }
    ],
    expected: { subtotal: 900, discount: 90, tax: 59.4, cgst: 29.7, sgst: 29.7, total: 869.4 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 'rice', name: 'Rice', price: 1120, qty: 2, hsn: '1006', gstRate: 5 }
    ],
    expected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { id: 'tea', name: 'Tea', price: 150, qty: 2, hsn: '0902', gstRate: 18 },
      { id: 'coffee', name: 'Coffee', price: 250, qty: 1, hsn: '0901', gstRate: 18 }
    ],
    expected: { subtotal: 550, discount: 0, tax: 99, cgst: 49.5, sgst: 49.5, total: 649 }
  }
];

orders.forEach(function (order) {
  test('CURRENT BEHAVIOUR: invoice figures for #' + order.id, function () {
    var actual = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total
    }, order.expected);
    assert.equal(actual.rows.length, order.items.length);
    assert.ok(checkout && typeof checkout.total === 'number');
  });
});

test('CORRECT BEHAVIOUR: invoice matches checkout on every sample order', function () {
  var expectedTotals = [
    { subtotal: 400, discount: 0, tax: 34, cgst: 17, sgst: 17, total: 434 },
    { subtotal: 900, discount: 90, tax: 59.4, cgst: 29.7, sgst: 29.7, total: 869.4 },
    { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    { subtotal: 550, discount: 0, tax: 99, cgst: 49.5, sgst: 49.5, total: 649 }
  ];

  orders.forEach(function (order, index) {
    var actual = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);
    var fields = ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'];
    fields.forEach(function (field) {
      assert.equal(actual[field], expectedTotals[index][field], order.id + ' invoice ' + field);
      assert.equal(checkout[field], expectedTotals[index][field], order.id + ' checkout ' + field);
    });
    assert.deepEqual(actual.rows.map(function (row) {
      return { hsn: row.hsn, gstPercent: row.gstPercent, lineTax: row.lineTax };
    }), checkout.lines.map(function (line) {
      return { hsn: line.hsn, gstPercent: line.gstPercent, lineTax: line.tax };
    }));
  });
});
