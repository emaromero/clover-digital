import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import test from "node:test"
import ts from "typescript"

// La prueba transpila un módulo puro; no requiere Supabase ni credenciales.
const content=readFileSync(resolve("lib/rewards/coins.ts"),"utf8")
const js=ts.transpileModule(content,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const { coinsForPayment,availablePackages,isEligiblePayment,planReservation }=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"))

test("ARS 70.000 genera 70 Coins",()=>assert.equal(coinsForPayment(70000),70))
test("ARS 75.500 genera 75,5 Coins",()=>assert.equal(coinsForPayment(75500),75.5))
test("Pago parcial de 40.000 + 50.000 genera 90 Coins",()=>assert.equal(coinsForPayment(40000)+coinsForPayment(50000),90))
test("ARS 75.500,01 genera 75,50001 Coins",()=>assert.equal(coinsForPayment(75500.01),75.50001))
test("Un pago negativo no acredita",()=>assert.throws(()=>coinsForPayment(-1000)))
test("Un pago 0 genera 0 Coins",()=>assert.equal(coinsForPayment(0),0))
test("Un pago no numérico se rechaza",()=>assert.throws(()=>coinsForPayment(NaN)))
test("Producción $70.000 admite $10.000 y $15.000, no $25.000",()=>{
  assert.deepEqual(availablePackages(500,70000,false).map(x=>x.discountArs),[10000,15000])
})
test("200 Coins solo permiten el primer paquete",()=>{
  assert.deepEqual(availablePackages(200,70000,false).map(x=>x.discountArs),[10000])
})
test("Un presupuesto de $30.000 no admite descuento de $10.000",()=>{
  assert.deepEqual(availablePackages(500,30000,false),[])
})
test("Un presupuesto de $40.000 admite exactamente $10.000",()=>{
  assert.deepEqual(availablePackages(200,40000,false).map(x=>x.discountArs),[10000])
})
test("Invita u otro canje impiden combinar",()=>{
  assert.deepEqual(availablePackages(500,200000,true),[])
})
test("Pagos registrados antes de activación no acreditan",()=>{
  assert.equal(isEligiblePayment("2026-11-27T22:00:00Z","2026-12-01T03:00:00Z"),false)
})
test("Pagos registrados después de activación acreditan",()=>{
  assert.equal(isEligiblePayment("2026-12-01T03:00:00Z","2026-12-01T03:00:00Z"),true)
})
test("Reserva consume primero lote que vence antes",()=>{
  assert.deepEqual(planReservation([
    {id:"new",availableCoins:150,expiresAt:"2027-08-01T00:00:00Z"},
    {id:"old",availableCoins:100,expiresAt:"2027-01-01T00:00:00Z"},
  ],200,"2026-12-01T00:00:00Z"),[{lotId:"old",coins:100},{lotId:"new",coins:100}])
})
test("No se puede reservar lote vencido",()=>{
  assert.equal(planReservation([{id:"old",availableCoins:300,expiresAt:"2026-11-01T00:00:00Z"}],200,"2026-12-01T00:00:00Z"),null)
})
test("No se puede reservar saldo insuficiente",()=>{
  assert.equal(planReservation([{id:"a",availableCoins:199.99,expiresAt:"2027-01-01T00:00:00Z"}],200,"2026-12-01T00:00:00Z"),null)
})
