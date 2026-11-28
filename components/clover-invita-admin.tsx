"use client"

import { useEffect, useMemo, useState } from "react"
import { Gift, Loader2, RefreshCw, Search, ChevronDown, AlertTriangle, CheckCircle2 } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

type Referral = {
  id: string
  inviter: string
  invited: string
  status: string
  linked_at: string
  valid_until: string
  first_production_id: string | null
  credit_issued: boolean
}
type Overview = { enabled: boolean; referrals: Referral[]; discounts: number; credit_lots: number }
type Action = "discount" | "credit" | "spend" | "reverse" | "revoke"
type ClientOption = { id: string; full_name: string | null; email: string | null }
type ProductionOption = {
  id: string
  property_name: string | null
  property_address: string | null
  client_name: string | null
  production_date: string | null
  total_amount: number | null
  status: string | null
}
const money = (v: number) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(v)
const dateLabel = (value: string | null) => value
  ? new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(value))
  : "Sin fecha"

export default function CloverInvitaAdmin() {
  const [data, setData] = useState<Overview | null>(null)
  const [clients, setClients] = useState<ClientOption[]>([])
  const [productions, setProductions] = useState<ProductionOption[]>([])
  const [selected, setSelected] = useState("")
  const [production, setProduction] = useState("")
  const [owner, setOwner] = useState("")
  const [amount, setAmount] = useState("")
  const [kind, setKind] = useState<Action>("discount")
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [mode, setMode] = useState<"invites" | "spend">("invites")
  const [clientSearch, setClientSearch] = useState("")
  const [productionSearch, setProductionSearch] = useState("")
  const [checking, setChecking] = useState(true)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [confirm, setConfirm] = useState("")

  const load = async () => {
    const supabase = createClient()
    const [overviewResult, clientsResult, productionsResult] = await Promise.all([
      supabase.rpc("invita_admin_overview"),
      supabase.from("profiles").select("id, full_name, email").order("full_name", { ascending: true }).limit(500),
      supabase.from("productions").select("id, property_name, property_address, client_name, production_date, total_amount, status").order("production_date", { ascending: false, nullsFirst: false }).limit(500),
    ])
    if (overviewResult.error) throw new Error(overviewResult.error.message)
    if (clientsResult.error) throw new Error("No se pudo cargar la lista de clientes.")
    if (productionsResult.error) throw new Error("No se pudo cargar la lista de producciones.")
    setData(overviewResult.data as Overview)
    setClients((clientsResult.data || []) as ClientOption[])
    setProductions((productionsResult.data || []) as ProductionOption[])
  }

  useEffect(() => {
    let active = true
    const init = async () => {
      try {
        const supabase = createClient()
        const [overviewResult, clientsResult, productionsResult] = await Promise.all([
          supabase.rpc("invita_admin_overview"),
          supabase.from("profiles").select("id, full_name, email").order("full_name", { ascending: true }).limit(500),
          supabase.from("productions").select("id, property_name, property_address, client_name, production_date, total_amount, status").order("production_date", { ascending: false, nullsFirst: false }).limit(500),
        ])
        if (!active) return
        if (overviewResult.error) throw new Error(overviewResult.error.message)
        if (clientsResult.error) throw new Error("No se pudo cargar la lista de clientes.")
        if (productionsResult.error) throw new Error("No se pudo cargar la lista de producciones.")
        setData(overviewResult.data as Overview)
        setClients((clientsResult.data || []) as ClientOption[])
        setProductions((productionsResult.data || []) as ProductionOption[])
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "No se pudo cargar Clover Invita.")
      } finally {
        if (active) setChecking(false)
      }
    }
    void init()
    return () => { active = false }
  }, [])

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase()
    if (!q) return clients
    return clients.filter(c => `${c.full_name || ""} ${c.email || ""}`.toLowerCase().includes(q))
  }, [clients, clientSearch])

  const filteredProductions = useMemo(() => {
    const q = productionSearch.trim().toLowerCase()
    if (!q) return productions
    return productions.filter(p => `${p.property_name || ""} ${p.property_address || ""} ${p.client_name || ""}`.toLowerCase().includes(q))
  }, [productions, productionSearch])

  const selectedReferral = data?.referrals?.find(r => r.id === selected)
  const pendingReferrals = (data?.referrals || []).filter(r => !r.credit_issued)
  const creditedReferrals = (data?.referrals || []).filter(r => r.credit_issued)
  const selectedProduction = productions.find(p => p.id === production)
  const selectedClient = clients.find(c => c.id === owner)

  const resetConfirmation = () => { setConfirm(""); setMessage(""); setError("") }

  const act = async () => {
    if (!data?.enabled || confirm !== "CONFIRMAR") return
    setLoading(true)
    setError("")
    setMessage("")
    try {
      const rpc = kind === "discount" ? "invita_admin_apply_discount"
        : kind === "credit" ? "invita_admin_issue_credit"
        : kind === "spend" ? "invita_admin_spend_credit"
        : kind === "revoke" ? "invita_admin_revoke_credit"
        : "invita_admin_reverse_spend"
      const params = kind === "discount" ? { p_referral_id: selected, p_production_id: production }
        : kind === "credit" || kind === "revoke" ? { p_referral_id: selected }
        : kind === "spend" ? { p_user_id: owner, p_production_id: production, p_amount_ars: Number(amount) }
        : { p_production_id: production }

      if ((kind === "discount" || kind === "credit" || kind === "revoke") && !selected)
        throw new Error("Seleccioná un referido.")
      if ((kind === "discount" || kind === "spend" || kind === "reverse") && !production)
        throw new Error("Seleccioná una producción.")
      if (kind === "spend" && (!owner || !Number.isFinite(Number(amount)) || Number(amount) <= 0))
        throw new Error("Seleccioná el cliente e ingresá un importe válido.")

      const { error: rpcError } = await createClient().rpc(rpc, params)
      if (rpcError) throw new Error(rpcError.message)

      const success: Record<Action, string> = {
        discount: "Descuento aplicado correctamente.",
        credit: "Crédito de $10.000 acreditado correctamente.",
        spend: "Crédito aplicado a la producción correctamente.",
        reverse: "Uso de crédito revertido correctamente.",
        revoke: "Crédito no utilizado revocado correctamente.",
      }
      setMessage(success[kind])
      setConfirm("")
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo realizar la operación.")
    } finally {
      setLoading(false)
    }
  }

  const field = "mt-1 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 dark:border-white/10 dark:bg-[#001219] dark:text-white"
  const showReferral = kind === "discount" || kind === "credit" || kind === "revoke"
  const showProduction = kind === "discount" || kind === "spend" || kind === "reverse"
  const actionLabel: Record<Action, string> = {
    discount: "Aplicar 15% al recomendado",
    credit: "Acreditar $10.000 al recomendador",
    spend: "Usar crédito en futura producción",
    reverse: "Revertir uso antes del pago",
    revoke: "Revocar crédito no utilizado tras devolución",
  }

  return <section className="mt-8 rounded-2xl border border-gray-200 p-5 dark:border-white/10 sm:p-6">
    <div className="flex items-center gap-3"><Gift className="h-5 w-5 text-[#0A9396]"/><h2 className="text-lg font-bold text-gray-900 dark:text-white">Clover Invita · Administración</h2></div>
    <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Un lugar para ver las recomendaciones de tus clientes, aplicar descuentos y reconocer a quienes los invitan. Sin códigos técnicos.</p>
    {checking ? <p className="mt-4 text-sm text-gray-500">Cargando recomendaciones...</p> :
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-gray-50 p-4 dark:bg-white/5">
          <p className="text-xs text-gray-500">Recomendaciones a revisar</p>
          <p className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{pendingReferrals.length}</p>
        </div>
        <div className="rounded-xl bg-gray-50 p-4 dark:bg-white/5">
          <p className="text-xs text-gray-500">Recomendaciones premiadas</p>
          <p className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{creditedReferrals.length}</p>
        </div>
        <div className="rounded-xl bg-gray-50 p-4 dark:bg-white/5">
          <p className="text-xs text-gray-500">Estado de Invita</p>
          <p className={"mt-2 text-sm font-semibold " + (data?.enabled ? "text-emerald-700 dark:text-emerald-300" : "text-gray-500")}>{data?.enabled ? "Habilitado" : "Desactivado"}</p>
        </div>
      </div>}
    <button type="button" onClick={() => { setError(""); void load().catch(e => setError(e instanceof Error ? e.message : String(e))) }}
      className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-gray-200 px-3 text-sm dark:border-white/10">
      <RefreshCw className="h-4 w-4"/>Actualizar datos
    </button>

    <div className="mt-6 grid gap-3 sm:grid-cols-3">
      <div className="rounded-xl border border-gray-200 p-4 text-sm dark:border-white/10">
        <p className="font-semibold text-gray-900 dark:text-white">1. Alguien invita</p>
        <p className="mt-1 text-gray-500">La recomendación aparece acá cuando el nuevo cliente ingresa el código.</p>
      </div>
      <div className="rounded-xl border border-gray-200 p-4 text-sm dark:border-white/10">
        <p className="font-semibold text-gray-900 dark:text-white">2. Contrata con 15% OFF</p>
        <p className="mt-1 text-gray-500">Antes de cobrar, elegís la producción y aplicás el descuento.</p>
      </div>
      <div className="rounded-xl border border-gray-200 p-4 text-sm dark:border-white/10">
        <p className="font-semibold text-gray-900 dark:text-white">3. Se entrega y cobra</p>
        <p className="mt-1 text-gray-500">Acreditás $10.000 a quien recomendó, después de verificar el pago.</p>
      </div>
    </div>

    <div className="mt-7 flex flex-wrap gap-2 border-b border-gray-100 pb-4 dark:border-white/10">
      <button type="button" onClick={() => { setMode("invites"); setKind("discount"); resetConfirmation() }}
        className={"min-h-11 rounded-xl px-4 text-sm font-semibold " + (mode === "invites" ? "bg-[#0e5c6e] text-white" : "border border-gray-200 text-gray-700 dark:border-white/10 dark:text-white")}>
        Recomendaciones
      </button>
      <button type="button" onClick={() => { setMode("spend"); setKind("spend"); resetConfirmation() }}
        className={"min-h-11 rounded-xl px-4 text-sm font-semibold " + (mode === "spend" ? "bg-[#0e5c6e] text-white" : "border border-gray-200 text-gray-700 dark:border-white/10 dark:text-white")}>
        Usar crédito de un cliente
      </button>
    </div>

    {mode === "invites" && <div className="mt-5">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white">Recomendaciones recibidas</h3>
      {!data?.referrals?.length ? <div className="mt-3 rounded-xl border border-dashed border-gray-200 p-5 text-sm text-gray-500 dark:border-white/10">
        Todavía no hay recomendaciones. Cuando un cliente vincule un código, su invitación aparecerá acá. No tenés nada que hacer por ahora.
      </div> : <div className="mt-3 grid gap-3">
        {data.referrals.map(r => <div key={r.id} className={"rounded-xl border p-4 dark:border-white/10 " + (selected === r.id ? "border-[#0A9396]" : "border-gray-200")}>
          <p className="text-sm font-semibold text-gray-900 dark:text-white">{r.invited}</p>
          <p className="mt-1 text-sm text-gray-500">Recomendado por {r.inviter} · {dateLabel(r.linked_at)}</p>
          <p className="mt-2 text-xs font-medium text-gray-600 dark:text-gray-300">{r.credit_issued ? "Crédito de $10.000 acreditado" : "Pendiente de revisión"}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => {
              setSelected(r.id); setProduction(r.first_production_id || ""); setKind("discount"); resetConfirmation()
            }} className="min-h-10 rounded-lg bg-[#0e5c6e] px-3 text-sm font-semibold text-white">
              Aplicar descuento
            </button>
            {!r.credit_issued && <button type="button" onClick={() => {
              setSelected(r.id); setProduction(r.first_production_id || ""); setKind("credit"); resetConfirmation()
            }} className="min-h-10 rounded-lg border border-gray-200 px-3 text-sm font-semibold text-gray-800 dark:border-white/10 dark:text-white">
              Acreditar $10.000
            </button>}
          </div>
        </div>)}
      </div>}
    </div>}

    {(mode === "spend" || (mode === "invites" && selected)) && <div className="mt-7 rounded-2xl border border-gray-200 p-4 dark:border-white/10 sm:p-5">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white">
        {kind === "discount" ? "Aplicar descuento al nuevo cliente" :
          kind === "credit" ? "Premiar al cliente que recomendó" :
          kind === "spend" ? "Usar crédito en una nueva producción" :
          "Ajuste administrativo"}
      </h3>
      <p className="mt-2 text-sm leading-6 text-gray-500">
        {kind === "discount" ? "Elegí la primera producción del invitado. Se aplicará el 15% sobre el total original, con un máximo de $15.000. Solo antes de registrar pagos." :
          kind === "credit" ? "Verificá que la primera producción del invitado esté entregada y totalmente cobrada. Recién ahí acreditá los $10.000." :
          kind === "spend" ? "Elegí el cliente y su nueva producción. Podés usar hasta el 25% del valor de esa producción, siempre que tenga saldo disponible." :
          "Esta operación requiere una revisión administrativa especial."}
      </p>
      {kind === "discount" && selectedProduction && <div className="mt-3 rounded-xl bg-gray-50 p-3 text-sm dark:bg-white/5">
        <p className="text-gray-500">Estimación para esta producción (el servidor validará los importes)</p>
        <p className="mt-1 text-gray-900 dark:text-white">Original: {money(Number(selectedProduction.total_amount || 0))} · 15% OFF: {money(Math.min(15000, Math.round(Number(selectedProduction.total_amount || 0) * 0.15 * 100) / 100))}</p>
      </div>}
      {kind === "credit" && selectedReferral && <p className="mt-3 text-sm text-gray-700 dark:text-gray-300">
        Se acreditarán $10.000 al recomendador de <strong>{selectedReferral.invited}</strong>.
      </p>}
      {kind === "spend" && selectedProduction && <p className="mt-3 text-sm text-gray-700 dark:text-gray-300">Límite por producción (estimado): {money(Number(selectedProduction.total_amount || 0) * 0.25)}.</p>}
      {showReferral && <div className="mt-3">
        <label className="block text-sm text-gray-700 dark:text-gray-200">Referido</label>
        <select className={field} value={selected} onChange={e => { setSelected(e.target.value); resetConfirmation() }}>
          <option value="">Seleccioná un referido...</option>
          {(data?.referrals || []).map(r => <option key={r.id} value={r.id}>
            {r.invited} · Invitó: {r.inviter} · {r.status} · {dateLabel(r.linked_at)}
          </option>)}
        </select>
        {!data?.referrals?.length && <p className="mt-1 text-xs text-gray-500">Todavía no hay invitaciones registradas.</p>}
      </div>}

      {showProduction && <div className="mt-3">
        <label className="block text-sm text-gray-700 dark:text-gray-200">Producción</label>
        <div className="relative mt-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"/>
          <input value={productionSearch} onChange={e => setProductionSearch(e.target.value)}
            className={field + " pl-9"} placeholder="Buscar por propiedad, dirección o cliente"/>
        </div>
        <select className={field} value={production} onChange={e => { setProduction(e.target.value); resetConfirmation() }}>
          <option value="">Seleccioná una producción...</option>
          {filteredProductions.map(p => <option key={p.id} value={p.id}>
            {(p.property_name || p.property_address || "Propiedad sin nombre")}
            {p.client_name ? ` · ${p.client_name}` : ""}
            {` · ${dateLabel(p.production_date)} · ${money(Number(p.total_amount || 0))}`}
          </option>)}
        </select>
        {selectedProduction && <p className="mt-1 text-xs text-gray-500">Seleccionada: {selectedProduction.property_name || selectedProduction.property_address || "Producción"} · {selectedProduction.status || "Sin estado"}</p>}
      </div>}

      {kind === "spend" && <>
        <div className="mt-3">
          <label className="block text-sm text-gray-700 dark:text-gray-200">Cliente titular del crédito</label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"/>
            <input value={clientSearch} onChange={e => setClientSearch(e.target.value)}
              className={field + " pl-9"} placeholder="Buscar por nombre o email"/>
          </div>
          <select className={field} value={owner} onChange={e => { setOwner(e.target.value); resetConfirmation() }}>
            <option value="">Seleccioná un cliente...</option>
            {filteredClients.map(c => <option key={c.id} value={c.id}>{c.full_name || "Sin nombre"}{c.email ? ` · ${c.email}` : ""}</option>)}
          </select>
          {selectedClient && <p className="mt-1 text-xs text-gray-500">Titular seleccionado: {selectedClient.full_name || selectedClient.email}</p>}
        </div>
        <label className="mt-3 block text-sm text-gray-700 dark:text-gray-200">Crédito a utilizar (ARS)
          <input className={field} type="number" min={0.01} step={0.01} value={amount} onChange={e => { setAmount(e.target.value); resetConfirmation() }} placeholder={money(10000)}/>
        </label>
      </>}

      <div className="mt-5 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-100">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0"/>
        <p>Esta acción cambia importes o créditos reales. Revisá cliente, propiedad y cobros antes de confirmar. Si tenés dudas, no la ejecutes.</p>
      </div>
      <label className="mt-4 block text-sm font-medium text-gray-700 dark:text-gray-200">Escribí CONFIRMAR para realizar el movimiento
        <input className={field} value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="CONFIRMAR" autoComplete="off"/>
      </label>
      <button type="button" disabled={!data?.enabled || loading || confirm !== "CONFIRMAR"} onClick={() => void act()}
        className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0e5c6e] px-5 text-sm font-semibold text-white disabled:opacity-50">
        {loading ? <Loader2 className="h-4 w-4 animate-spin"/> : <Gift className="h-4 w-4"/>}Confirmar {kind === "discount" ? "descuento" : kind === "credit" ? "acreditación" : kind === "spend" ? "uso del crédito" : "ajuste"}
      </button>
      {!data?.enabled && <p className="mt-2 text-xs text-gray-500">Las operaciones están bloqueadas hasta el lanzamiento individual de Invita.</p>}
    </div>}
    <div className="mt-7 border-t border-gray-100 pt-5 dark:border-white/10">
      <button type="button" onClick={() => setAdvancedOpen(v => !v)}
        className="flex min-h-10 items-center gap-2 text-sm font-semibold text-gray-500 dark:text-gray-300">
        <ChevronDown className={"h-4 w-4 transition-transform " + (advancedOpen ? "rotate-180" : "")}/>
        Ajustes excepcionales (devoluciones y reversión)
      </button>
      {advancedOpen && <div className="mt-3 space-y-3 rounded-xl border border-amber-200 p-4 dark:border-amber-500/30">
        <p className="text-sm text-gray-600 dark:text-gray-300">Estas funciones son para corregir devoluciones o errores de cobranza. No se usan en una recomendación normal.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setMode("invites"); setKind("revoke"); resetConfirmation() }}
            className="min-h-10 rounded-lg border border-gray-200 px-3 text-sm dark:border-white/10">Revocar crédito sin usar</button>
          <button type="button" onClick={() => { setMode("spend"); setKind("reverse"); resetConfirmation() }}
            className="min-h-10 rounded-lg border border-gray-200 px-3 text-sm dark:border-white/10">Revertir uso de crédito</button>
        </div>
      </div>}
    </div>
    {message && <p role="status" className="mt-4 text-sm text-emerald-700">{message}</p>}
    {error && <p role="alert" className="mt-4 break-all text-sm text-red-600">{error}</p>}
  </section>
}
