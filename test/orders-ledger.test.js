'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function settlementDb() {
  return {
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    nextSettlementId: 1,
    settlements: []
  };
}

test('CORRECT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first by real date', () => {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('CORRECT BEHAVIOUR: orders.list applies YYYY-MM-DD date-picker filters to DD/MM/YYYY dates', () => {
  const result = orders.list(orderDb(), {
    from: '2022-01-01',
    to: '2022-03-31'
  });
  assert.deepEqual(result.map((order) => order.id), [1, 2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey rearranges ISO dates without validating or canonicalizing them', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 2022-13-40 '), '40/13/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: recordSettlement handles numeric amount 500 and yields Meera balance 732.01', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, 500, 'cash', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CORRECT BEHAVIOUR: recordSettlement treats string amount "500" as a number', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: recordSettlement rejects zero and negative amounts', () => {
  for (const amount of [0, -1]) {
    const result = ledger.recordSettlement(settlementDb(), 7, amount);
    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
  }
});

test('CORRECT BEHAVIOUR: recordSettlement rejects a non-numeric string without changing the ledger', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});
