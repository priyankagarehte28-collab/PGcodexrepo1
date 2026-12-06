const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('CORRECT BEHAVIOUR: check permits buying exactly the last sellable unit', () => {
  const products = [{ id: 1, name: 'Widget', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: check rejects quantities above sellable stock', () => {
  const products = [{ id: 1, name: 'Widget', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Widget is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: check accepts a zero quantity when stock is available', () => {
  const products = [{ id: 1, name: 'Widget', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('CORRECT BEHAVIOUR: check permits the one remaining unit after reservations', () => {
  const products = [{ id: 1, name: 'Widget', stock: 4, reserved: 3 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CORRECT BEHAVIOUR: cancelling a pending order restores stock once and preserves reservations', () => {
  const product = { id: 7, sku: 'SKU-7', name: 'Widget', hsn: '1234', price: 5, stock: 4, reserved: 1 };
  const db = {
    products: [product],
    orders: [],
    customers: [],
    nextOrderId: 1001
  };
  const lineItems = [{
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 2
  }];
  const before = { stock: product.stock, reserved: product.reserved };

  inventory.reserve(db.products, lineItems);
  const afterReserve = { stock: product.stock, reserved: product.reserved };
  const order = orders.add(db, {
    status: 'pending',
    items: lineItems,
    paymentMode: 'cash',
    total: 10
  });

  assert.deepEqual(orders.cancel(db, order.id, 'test cancellation'), { ok: true, order });
  const afterCancel = { stock: product.stock, reserved: product.reserved };
  assert.deepEqual([before, afterReserve, afterCancel], [
    { stock: 4, reserved: 1 },
    { stock: 2, reserved: 1 },
    { stock: 4, reserved: 1 }
  ]);

  assert.deepEqual(orders.cancel(db, order.id, 'duplicate cancellation'), {
    ok: false,
    error: 'Order #1001 is already cancelled'
  });
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, afterCancel);
});

test('CORRECT BEHAVIOUR: exact sellable quantity can be bought and cancellation restores it once', () => {
  const product = { id: 7, sku: 'SKU-7', name: 'Widget', hsn: '1234', price: 5, stock: 4, reserved: 3 };
  const db = {
    products: [product],
    orders: [],
    customers: [],
    nextOrderId: 1001
  };
  const lineItems = [{
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 1
  }];
  const before = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(inventory.check(db.products, lineItems), { ok: true });
  assert.equal(inventory.check(db.products, [{ ...lineItems[0], qty: 2 }]).ok, false);
  inventory.reserve(db.products, lineItems);
  const afterReserve = { stock: product.stock, reserved: product.reserved };
  const order = orders.add(db, {
    status: 'pending',
    items: lineItems,
    paymentMode: 'cash',
    total: 5
  });

  assert.equal(orders.cancel(db, order.id, 'test cancellation').ok, true);
  const afterCancel = { stock: product.stock, reserved: product.reserved };
  assert.deepEqual(orders.cancel(db, order.id, 'duplicate cancellation').ok, false);
  assert.deepEqual([before, afterReserve, afterCancel], [
    { stock: 4, reserved: 3 },
    { stock: 3, reserved: 3 },
    { stock: 4, reserved: 3 }
  ]);
});
