"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Coins } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"

type Production = { id: string; label: string; budget: number }
type Request = { id: string; label: string; client?: string; status: string; coins: number; discount: number; budget: number }
type Event = { id: number; label: string; delta: number; date: string; expires: string | null }
type Package = { coins: number; discount: number }
type Dashboard = { enabled: boolean; packages?: Package[]; available?: number; reserved?: number; productions?: Production[]; requests?: Request[]; events?: Event[] }
const money = (n: number) => new Intl.NumberFormat("es-AR", {style:"currency",currency:"ARS",maximumFractionDigits:2}).format(n)
const number = (n: number) => new Intl.NumberFormat("es-AR",{maximumFractionDigits:5}).format(n)
const date = (s: string) => new Date(s).toLocaleDateString("es-AR",{timeZone:"America/Argentina/Buenos_Aires"})
const statuses: Record<string,string> = {pending:"Pendiente",approved:"Aprobado",rejected:"Rechazado"}
const field = "w-full rounded-xl border border-gray-200 bg-transparent p-3 text-sm dark:border-white/10 dark:bg-[#001219]"
const button = "rounded-xl bg-[#0e5c6e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"

export default function CloverCoins({admin=false}:{admin?:boolean}) {
  const router = useRouter()
  const [data,setData] = useState<Dashboard|null>(null)
  const [error,setError] = useState("")
  const [message,setMessage] = useState("")
  const [loading,setLoading] = useState(true)
  const [busy,setBusy] = useState(false)
  const lock = useRef(false)
  const [production,setProduction] = useState("")
  const [selected,setSelected] = useState(400)
  const load = useCallback(async () => {
    const {data:result,error:rpcError} = await createClient().rpc(admin?"clover_coin_admin_dashboard":"clover_coin_dashboard")
    if (rpcError) throw new Error(rpcError.message)
    setData(result as Dashboard)
  },[admin])
  useEffect(() => {
    void load().catch(e=>setError(e instanceof Error?e.message:"No se pudieron cargar los Coins.")).finally(()=>setLoading(false))
  },[load])
  const p = data?.productions?.find(x=>x.id===production)
  const packages = data?.packages ?? []
  const pack = packages.find(x=>x.coins===selected) ?? packages[0]
  const eligible = !!data?.enabled && !!p && !!pack && Number(data.available||0)>=pack.coins && pack.discount<=Math.round(p.budget*25)/100
  const act = async (request?:Request,approve?:boolean) => {
    if(lock.current || (admin?!request||request.status!=="pending"||(approve&&!data?.enabled):!eligible||!pack)) return
    const prompt = admin && request ? (approve?"Aplicar "+money(request.discount)+" a "+request.label+"?":"Rechazar y liberar los Coins de "+request.label+"?") : "Reservar "+pack!.coins+" Coins para solicitar "+money(pack!.discount)+" de descuento?"
    if(!window.confirm(prompt)) return
    lock.current=true; setBusy(true); setError(""); setMessage("")
    try {
      const {error:rpcError} = admin && request
        ? await createClient().rpc("clover_coin_admin_decide",{p_request_id:request.id,p_approve:approve===true})
        : await createClient().rpc("clover_coin_request",{p_production_id:production,p_coins:pack!.coins})
      if(rpcError) throw new Error(rpcError.message)
      setMessage(admin?(approve?"Descuento aplicado.":"Solicitud rechazada."):"Solicitud enviada. Los Coins quedaron reservados.")
      setProduction("")
      router.refresh()
      try { await load() } catch { setData(null); setError("Movimiento realizado, pero no se pudo actualizar la vista. Recargá la página.") }
    } catch(e) { setError(e instanceof Error?e.message:"No se pudo realizar la operación.") }
    finally { lock.current=false; setBusy(false) }
  }
  return <section className="mt-6 space-y-4 rounded-2xl border border-gray-200 p-5 text-gray-900 dark:border-white/10 dark:text-white">
    <h2 className="flex items-center gap-2 font-semibold"><Coins className="h-6 w-6 text-[#0A9396]"/>Clover Coins</h2>
    {loading && <p className="text-sm">Cargando Coins...</p>}
    {error && <p role="alert" className="break-words text-sm text-red-600">{error}</p>}
    {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
    {!loading && data && !data.enabled && <p className="text-sm">Próximamente: acumulación automática y canjes de Clover Coins.</p>}
    {data && data.enabled && !admin && <>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-gray-50 p-4 dark:bg-white/5"><p className="text-xs">Disponibles</p><p className="text-2xl font-bold">{number(data.available||0)}</p></div>
        <div className="rounded-xl bg-gray-50 p-4 dark:bg-white/5"><p className="text-xs">Reservados</p><p className="text-2xl font-bold">{number(data.reserved||0)}</p></div>
      </div>
      <p className="text-sm">Acumulás 1 Coin cada $1.000 abonados. Los Coins vencen a los 12 meses. Descuento máximo: 25% del presupuesto.</p>
      <label className="block text-sm">Producción confirmada<select className={field} value={production} disabled={busy} onChange={e=>setProduction(e.target.value)}><option value="">Seleccioná una producción</option>{(data.productions||[]).map(x=><option key={x.id} value={x.id}>{x.label} · {money(x.budget)}</option>)}</select></label>
      <label className="block text-sm">Canje<select className={field} value={pack?.coins ?? ""} disabled={busy||!pack} onChange={e=>setSelected(Number(e.target.value))}>{!packages.length&&<option value="">Canjes temporalmente no disponibles</option>}{packages.map(x=><option key={x.coins} value={x.coins}>{x.coins} Coins · {money(x.discount)}</option>)}</select></label>
      {p && pack && <p className="text-sm">{eligible?"Importe estimado tras aprobación: "+money(p.budget-pack.discount):"Saldo insuficiente o descuento superior al 25%."}</p>}
      {!packages.length&&<p className="text-sm">Estamos actualizando los valores de canje. Tus Coins acumulados siguen disponibles.</p>}
      <button className={button} disabled={!eligible||busy} onClick={()=>void act()}>Solicitar canje</button>
    </>}
    {data && (admin||data.enabled) && <div className="space-y-2"><h3 className="font-semibold">Solicitudes</h3>
      {!data.requests?.length && <p className="text-sm text-gray-500">Todavía no hay solicitudes.</p>}
      {data.requests?.map(r=><div key={r.id} className="rounded-xl border border-gray-200 p-3 text-sm dark:border-white/10">
        <p className="font-semibold">{r.label} {admin&&r.client?"· "+r.client:""}</p>
        <p>{statuses[r.status]||r.status} · {number(r.coins)} Coins · {money(r.discount)}</p>
        <p>Original: {money(r.budget)}{r.status==="approved"?" · Neto al aprobar: "+money(r.budget-r.discount):""}</p>
        {admin&&r.status==="pending"&&<div className="mt-2 flex gap-2"><button className={button} disabled={busy||!data.enabled} onClick={()=>void act(r,true)}>Aprobar</button><button className={field+" max-w-28"} disabled={busy} onClick={()=>void act(r,false)}>Rechazar</button></div>}
      </div>)}
    </div>}
    {data?.enabled&&!admin&&<details><summary className="cursor-pointer font-semibold">Historial de pagos y vencimientos (últimos 100)</summary>{!data.events?.length&&<p className="mt-2 text-sm">Sin movimientos.</p>}{data.events?.map(e=><div key={e.id} className="mt-2 border-b border-gray-200 pb-2 text-sm dark:border-white/10"><p>{e.label||"Producción"} · {e.delta>0?"+":""}{number(e.delta)} Coins</p><p className="text-xs text-gray-500">{date(e.date)}{e.expires?" · Vence "+date(e.expires):""}</p></div>)}</details>}
    <button className="text-sm font-semibold text-[#0A9396]" disabled={busy||loading} onClick={()=>{setError("");void load().catch(e=>setError(e instanceof Error?e.message:String(e)))}}>Actualizar</button>
  </section>
}
