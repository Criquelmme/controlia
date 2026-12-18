import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, emptyShop, reserved, missing, outstanding, refunded, returned, today } from '../src/index.ts';
const at = '2026-10-23T02:00:00.000Z';
function setup(stock = 2) {
  let state = emptyShop();
  function run(kind,payload={},id=crypto.randomUUID()) { state=applyCommand(state,{kind,payload,id},at); return state; }
  run('client.save',{name:'Camila',phone:'+56912345678',notes:''});
  run('variant.create',{name:'Polera',size:'M',color:'Blanco',purchasePrice:15990,profitPercent:0,stock});
  run('cash.open',{});
  return { run, deliver(id, quantities) { const order=state.orders.find(o=>o.id===id); const lines=order.lines.map(l=>({variantId:l.variantId,quantity:quantities?.[l.variantId]??l.reserved})).filter(l=>l.quantity>0); return run('order.deliver',{orderId:id,lines}); }, get state(){return state;}, get v(){return state.variants[0].id;}, get c(){return state.clients[0].id;}, order(q=1, mode='now', method='cash') { run('order.create',{clientId:state.clients[0].id,lines:[{variantId:state.variants[0].id,quantity:q}],paymentMode:mode,method,dueDate:'2026-11-01'}); return state.orders.at(-1).id; } };
}
test('clients record their creation time without changing it when edited',()=>{const x=setup();assert.equal(x.state.clients[0].createdAt,at);x.run('client.save',{clientId:x.c,name:'Camila Actualizada',phone:'+56911111111',notes:''});assert.equal(x.state.clients[0].createdAt,at);assert.equal(x.state.clients[0].name,'Camila Actualizada');});
test('reservations never oversell and incomplete orders cannot be delivered',()=>{const x=setup(2); x.order(3); const second=x.order(2); assert.equal(reserved(x.state,x.v),2); assert.equal(missing(x.state.orders[0]),1); assert.equal(missing(x.state.orders[1]),2); assert.throws(()=>x.deliver(second),/producto/); assert.equal(x.state.variants[0].stock,2);});
test('one full delivery consumes stock once and leaves payment independent',()=>{const x=setup(4),id=x.order(2);x.deliver(id);assert.equal(x.state.variants[0].stock,2);assert.equal(reserved(x.state,x.v),0);assert.equal(x.state.orders[0].paidAt,undefined);assert.throws(()=>x.deliver(id),/entregado o cancelado/);assert.equal(x.state.variants[0].stock,2);});
test('cash and transfer, immediate and later, accept exactly one full payment',()=>{for(const mode of ['now','later'])for(const method of ['cash','transfer']){const x=setup(),id=x.order(1,mode,method);x.run('payment.record',{orderId:id,method,reference:'Comprobante'});assert.equal(x.state.orders[0].paymentMethod,method);assert.equal(x.state.orders[0].status,'pending');assert.throws(()=>x.run('payment.record',{orderId:id,method}),/ya tiene/);x.deliver(id);assert.ok(x.state.orders[0].paidAt);}});
test('rescheduling preserves history and never marks paid',()=>{const x=setup(),id=x.order();x.run('payment.reschedule',{orderId:id,dueDate:'2026-12-15'});assert.equal(x.state.orders[0].dueDate,'2026-12-15');assert.equal(x.state.orders[0].dueHistory.length,1);assert.equal(x.state.orders[0].paidAt,undefined);assert.throws(()=>x.run('payment.reschedule',{orderId:id,dueDate:'2026-02-30'}),/fecha/i);});
test('receive ordered missing garments in parts and reserve for originating order',()=>{const x=setup(0),id=x.order(3);x.run('supply.create',{orderId:id,variantId:x.v,quantity:3,eta:''});const supplyId=x.state.supplies[0].id;x.run('supply.receive',{supplyId,quantity:1});assert.equal(missing(x.state.orders[0]),2);assert.equal(outstanding(x.state,id,x.v),2);x.deliver(id);assert.equal(x.state.orders[0].lines[0].delivered,1);x.run('supply.receive',{supplyId,quantity:2});assert.equal(missing(x.state.orders[0]),0);assert.throws(()=>x.run('supply.receive',{supplyId,quantity:1}),/supera/);x.deliver(id);assert.equal(x.state.variants[0].stock,0);});
test('receiving supplies prefers the originating order over an older missing order',()=>{const x=setup(0);x.order(2);const id=x.order(2);x.run('supply.create',{orderId:id,variantId:x.v,quantity:2});x.run('supply.receive',{supplyId:x.state.supplies[0].id,quantity:2});assert.equal(missing(x.state.orders[0]),2);assert.equal(missing(x.state.orders[1]),0);assert.equal(reserved(x.state,x.v),2);});
test('stock adjustments protect reservations; positive entries allocate oldest first',()=>{const x=setup(1);x.order(3);x.order(2);assert.throws(()=>x.run('stock.adjust',{variantId:x.v,delta:-1,reason:'Pérdida'}),/reservad/);x.run('stock.adjust',{variantId:x.v,delta:3,reason:'Reposición'});assert.equal(missing(x.state.orders[0]),0);assert.equal(missing(x.state.orders[1]),1);assert.equal(x.state.movements.at(-1).delta,3);});
test('cancellation frees reservations and closes outstanding supplies',()=>{const x=setup(2),id=x.order(4);x.order(1);x.run('supply.create',{orderId:id,variantId:x.v,quantity:2});x.run('order.cancel',{orderId:id});assert.equal(x.state.supplies[0].cancelled,true);assert.equal(missing(x.state.orders[1]),0);assert.equal(x.state.variants[0].stock,2);assert.equal(reserved(x.state,x.v),1);assert.throws(()=>x.run('payment.record',{orderId:id,method:'cash'}),/cancelado/);});
test('paid and delivered orders cannot be cancelled',()=>{const x=setup(),id=x.order();x.run('payment.record',{orderId:id,method:'cash'});assert.throws(()=>x.run('order.cancel',{orderId:id}),/pagado/);x.deliver(id);assert.throws(()=>x.run('order.cancel',{orderId:id}),/pendiente/);});
test('retrying the same command is idempotent',()=>{const x=setup(0);const key=crypto.randomUUID();x.run('stock.adjust',{variantId:x.v,delta:5,reason:'Entrada'},key);x.run('stock.adjust',{variantId:x.v,delta:5,reason:'Entrada'},key);assert.equal(x.state.variants[0].stock,5);assert.equal(x.state.movements.length,1);});
test('sizes and colors have independent stock and snapshot prices',()=>{const x=setup(2);x.run('variant.create',{name:'Polera',size:'L',color:'Blanco',purchasePrice:17990,profitPercent:0,stock:4});const id=x.order(2);x.state.variants[0].price=99990;assert.equal(x.state.orders[0].total,31980);x.deliver(id);assert.equal(x.state.variants[0].stock,0);assert.equal(x.state.variants[1].stock,4);});
test('rejects negative stock, invalid quantities, unknown entities and duplicate variants',()=>{const x=setup();assert.throws(()=>x.run('variant.create',{name:'Polera',size:'M',color:'Blanco',purchasePrice:1,profitPercent:0,stock:0}),/Ya existe/);assert.throws(()=>x.order(0),/Cantidad/);assert.throws(()=>x.run('stock.adjust',{variantId:x.v,delta:-99,reason:'error'}));assert.throws(()=>x.run('order.create',{clientId:'missing',lines:[]}));assert.throws(()=>x.run('payment.record',{orderId:'missing',method:'cash'}));assert.throws(()=>x.run('unknown',{}));});
test('encargos cannot exceed the unassigned shortage, cancelled shipments cannot be received',()=>{const x=setup(0),id=x.order(2);x.run('supply.create',{orderId:id,variantId:x.v,quantity:2});assert.throws(()=>x.run('supply.create',{orderId:id,variantId:x.v,quantity:1}),/supera/);const supplyId=x.state.supplies[0].id;x.run('supply.cancel',{supplyId});assert.throws(()=>x.run('supply.receive',{supplyId,quantity:1}),/cancelado/);assert.equal(outstanding(x.state,id,x.v),0);});
test('Santiago date boundaries are independent from UTC',()=>{assert.equal(today(new Date(at)),'2026-10-22');const x=setup();x.order();assert.equal(x.state.orders[0].dueDate,'2026-10-22');});
test('business errors do not mutate the previous shop state',()=>{const x=setup(1);const before=JSON.stringify(x.state);assert.throws(()=>x.order(-1));assert.equal(JSON.stringify(x.state),before);});
test('partial deliveries consume only delivered stock and keep the remaining quantity reserved',()=>{const x=setup(4),id=x.order(3);x.deliver(id,{[x.v]:1});const order=x.state.orders[0];assert.equal(order.status,'pending');assert.equal(order.lines[0].delivered,1);assert.equal(order.lines[0].reserved,2);assert.equal(missing(order),0);assert.equal(x.state.variants[0].stock,3);assert.equal(order.deliveries.length,1);x.deliver(id,{[x.v]:2});assert.equal(x.state.orders[0].status,'delivered');assert.equal(x.state.variants[0].stock,1);assert.equal(x.state.orders[0].deliveries.length,2);});
test('delivery cannot exceed reserved units or include a duplicate line',()=>{const x=setup(1),id=x.order(2);assert.throws(()=>x.run('order.deliver',{orderId:id,lines:[{variantId:x.v,quantity:2}]}),/disponibles/);assert.throws(()=>x.run('order.deliver',{orderId:id,lines:[{variantId:x.v,quantity:1},{variantId:x.v,quantity:1}]}),/No repitas/);assert.equal(x.state.variants[0].stock,1);});
test('returns refund only delivered units, record method and date, and optionally restock',()=>{const x=setup(4),id=x.order(2);x.run('payment.record',{orderId:id,method:'cash'});x.deliver(id);x.run('refund.create',{orderId:id,lines:[{variantId:x.v,quantity:1,restock:true}],method:'transfer',reference:'R-1',reason:'Cambio de talla'});let order=x.state.orders[0];assert.equal(refunded(order),15990);assert.equal(returned(order,x.v),1);assert.equal(x.state.variants[0].stock,3);assert.equal(order.refunds[0].method,'transfer');assert.equal(order.refunds[0].at,at);x.run('refund.create',{orderId:id,lines:[{variantId:x.v,quantity:1,restock:false}],method:'cash',reason:'Prenda dañada'});order=x.state.orders[0];assert.equal(refunded(order),31980);assert.equal(x.state.variants[0].stock,3);assert.throws(()=>x.run('refund.create',{orderId:id,lines:[{variantId:x.v,quantity:1,restock:true}],method:'cash',reason:'Otra devolución'}),/entregadas/);});
test('returns require payment and cannot refund units that were not delivered',()=>{const x=setup(2),id=x.order(2);assert.throws(()=>x.run('refund.create',{orderId:id,lines:[{variantId:x.v,quantity:1,restock:true}],method:'cash',reason:'Devolución'}),/pagado/);x.run('payment.record',{orderId:id,method:'cash'});assert.throws(()=>x.run('refund.create',{orderId:id,lines:[{variantId:x.v,quantity:1,restock:true}],method:'cash',reason:'Devolución'}),/entregadas/);});
test('sale price is calculated from purchase price and profit percentage',()=>{const x=setup(0);x.run('variant.create',{name:'Chaqueta',size:'M',color:'Azul',purchasePrice:9999,profitPercent:12.5,stock:0});const variant=x.state.variants.at(-1);assert.equal(variant.price,11249);assert.equal(variant.purchasePrice,9999);assert.equal(variant.profitPercent,12.5);});
test('profit percentage accepts one decimal and rejects invalid or excessive prices',()=>{const x=setup(0);assert.throws(()=>x.run('variant.create',{name:'Pantalón',size:'M',color:'Negro',purchasePrice:10000,profitPercent:10.25,stock:0}),/hasta un decimal/);assert.throws(()=>x.run('variant.create',{name:'Pantalón',size:'M',color:'Negro',purchasePrice:1000000000,profitPercent:1,stock:0}),/Precio de venta/);});

test('SKU is assigned automatically and continues the sequence',()=>{
  let state=emptyShop();
  const run=(payload)=>{state=applyCommand(state,{kind:'variant.create',payload,id:crypto.randomUUID()},at);return state;};
  run({name:'Polera',purchasePrice:1000,profitPercent:0,stock:0});
  run({name:'Poleron',purchasePrice:1000,profitPercent:0,stock:0});
  run({name:'Gorra',purchasePrice:1000,profitPercent:0,stock:0,sku:'GOR-1'});
  assert.equal(state.variants[0].sku,'SKU-0001');
  assert.equal(state.variants[1].sku,'SKU-0002');
  assert.equal(state.variants[2].sku,'GOR-1');
  run({name:'Bufanda',purchasePrice:1000,profitPercent:0,stock:0});
  assert.equal(state.variants[3].sku,'SKU-0003');
});

test('direct sale price overrides the formula and logs price history',()=>{
  let state=emptyShop();
  const run=(kind,payload)=>{state=applyCommand(state,{kind,payload,id:crypto.randomUUID()},at);return state;};
  run('variant.create',{name:'Cable',purchasePrice:1000,profitPercent:0,stock:0});
  const id=state.variants[0].id;
  run('variant.save',{variantId:id,name:'Cable',priceSource:'direct',price:2500,purchasePrice:1000});
  assert.equal(state.variants[0].price,2500);
  assert.equal(state.priceChanges.length,1);
  assert.equal(state.priceChanges[0].items[0].fromPrice,1000);
  assert.equal(state.priceChanges[0].items[0].toPrice,2500);
  run('variant.save',{variantId:id,name:'Cable nuevo'});
  assert.equal(state.priceChanges.length,1);
});

test('rounding applies to the calculated sale price',()=>{
  let state=emptyShop();
  const run=(payload)=>{state=applyCommand(state,{kind:'variant.create',payload,id:crypto.randomUUID()},at);return state;};
  run({name:'A',purchasePrice:9999,profitPercent:30,rounding:'990',stock:0});
  run({name:'B',purchasePrice:9999,profitPercent:30,rounding:'none',stock:0});
  assert.equal(state.variants[0].price,12990);
  assert.equal(state.variants[1].price,12999);
});
