import Link from "next/link"
import { redirect } from "next/navigation"
import { ArchiveRestore, ArrowRight, CalendarDays, Camera, CheckCircle2, CircleDollarSign, Clapperboard, GraduationCap, Plus, ReceiptText, Search, Users, Wallet } from "lucide-react"
import { createClient } from "@/lib/supabase/server"

const currency = (value: number) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value)
const months = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"]
const panel = "rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#06222c] sm:p-5"
const muted = "text-sm text-gray-600 dark:text-gray-300"
const dateKey = (value: string | null | undefined) => {
  if (!value) return ""
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date)
  const part = (type: string) => parts.find(p => p.type === type)?.value || ""
  return [part("year"), part("month"), part("day")].join("-")
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ month?: string; year?: string }> }) {
  const supabase =
    await createClient()

  const {
    data: { user },
  } =
    await supabase.auth.getUser()

  if (!user) {
    redirect("/ingresar")
  }

  const { data: roleData } =
    await supabase
      .from("user_roles")
      .select("role")
      .eq(
        "user_id",
        user.id
      )
      .maybeSingle()

  if (
    roleData?.role !== "admin"
  ) {
    redirect("/cuenta")
  }


  const params = await searchParams
  const now = dateKey(new Date().toISOString())
  const [currentYear, currentMonth] = now.split("-").map(Number)
  const month = Number.isInteger(Number(params.month)) && Number(params.month) >= 1 && Number(params.month) <= 12 ? Number(params.month) : currentMonth
  const year = Number.isInteger(Number(params.year)) && Number(params.year) >= 2020 && Number(params.year) <= 2100 ? Number(params.year) : currentYear
  const period = year + "-" + String(month).padStart(2, "0")
  const query = "?month=" + month + "&year=" + year
  const [productionResult, paymentResult, recoveryResult, profileResult, enrollmentResult] = await Promise.all([
    supabase.from("productions").select("id,user_id,client_name,property_name,property_address,production_date,status,total_amount,invoice_status").neq("status", "cancelled"),
    supabase.from("production_payments").select("production_id,amount,paid_at"),
    supabase.from("recovery_requests").select("id", { count: "exact", head: true }).in("status", ["pending", "reviewing"]),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("status", "active"),
  ])
  const productionOK = !productionResult.error
  const paymentOK = !paymentResult.error
  const financeOK = productionOK && paymentOK
  const productions = productionResult.data || []
  const payments = paymentResult.data || []
  const monthRows = productions.filter(p => dateKey(p.production_date).startsWith(period + "-"))
  const paidById = new Map<string, number>()
  for (const p of payments) paidById.set(p.production_id, (paidById.get(p.production_id) || 0) + Number(p.amount || 0))
  const balance = (p: typeof productions[number]) => Math.max(0, Number(p.total_amount || 0) - (paidById.get(p.id) || 0))
  const produced = monthRows.reduce((sum, p) => sum + Number(p.total_amount || 0), 0)
  const collected = payments.filter(p => dateKey(p.paid_at).startsWith(period + "-")).reduce((sum, p) => sum + Number(p.amount || 0), 0)
  const pending = monthRows.reduce((sum, p) => sum + balance(p), 0)
  const periodPending = monthRows.filter(p => balance(p) > 0)
  const pendingDelivery = productions.filter(p => p.status === "editing" || p.status === "completed")
  const pendingInvoices = monthRows.filter(p => p.invoice_status === "pending")
  const upcoming = productions.filter(p => p.status === "confirmed" && dateKey(p.production_date) >= now).sort((a,b) => dateKey(a.production_date).localeCompare(dateKey(b.production_date)))
  const editing = monthRows.filter(p => p.status === "editing").length
  const delivered = monthRows.filter(p => p.status === "delivered" || p.status === "archived").length
  const display = (ok: boolean, value: number) => ok ? String(value) : "—"
  const money = (ok: boolean, value: number) => ok ? currency(value) : "—"
  const stats = [
    { label: "Producciones del mes", value: display(productionOK, monthRows.length), Icon: Camera, href: "/admin/producciones" + query },
    { label: "Próximas sesiones", value: display(productionOK, upcoming.length), Icon: CalendarDays, href: "/admin/producciones?status=confirmed" },
    { label: "En edición", value: display(productionOK, editing), Icon: Clapperboard, href: "/admin/producciones" + query + "&status=editing" },
    { label: "Entregadas o archivadas", value: display(productionOK, delivered), Icon: CheckCircle2, href: "/admin/producciones" + query },
  ]
  const actions = [
    { label: "Nueva producción", Icon: Plus, href: "/admin/producciones/nueva" },
    { label: "Buscar cliente", Icon: Search, href: "/admin/clientes" },
    { label: "Gestionar cobros", Icon: Wallet, href: "/admin/finanzas" + query },
    { label: "Ver recuperaciones", Icon: ArchiveRestore, href: "/admin/recuperaciones" },
  ]
  const alerts = [
    { label: "Producciones por editar o entregar · histórico", value: display(productionOK, pendingDelivery.length), Icon: Clapperboard, href: "/admin/producciones" },
    { label: "Producciones con saldo pendiente · período", value: display(financeOK, periodPending.length), Icon: CircleDollarSign, href: "/admin/finanzas" + query + "&filter=pending_balance" },
    { label: "Facturas pendientes · período", value: display(productionOK, pendingInvoices.length), Icon: ReceiptText, href: "/admin/finanzas" + query + "&filter=invoice_pending" },
    { label: "Recuperaciones pendientes o en revisión", value: display(!recoveryResult.error, recoveryResult.count || 0), Icon: ArchiveRestore, href: "/admin/recuperaciones" },
  ]
  const failed = [productionResult, paymentResult, recoveryResult, profileResult, enrollmentResult].some(r => r.error)
  const years = Array.from(new Set([year, currentYear, ...productions.map(p => Number(dateKey(p.production_date).slice(0,4))).filter(y => y >= 2020 && y <= 2100)])).sort((a,b) => b-a)

  return (
    <main className="min-h-screen bg-[#f5fafa] text-gray-900 dark:bg-[#001219] dark:text-white">
      <div className="mx-auto max-w-7xl space-y-7 px-4 py-6 sm:px-6 lg:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-widest text-[#0e5c6e] dark:text-[#72c5d4]">Clover Digital</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">Resumen general</h1><p className={"mt-2 " + muted}>Tu operación, tus cobros y tus pendientes en un solo lugar.</p></div>
          <form action="/admin" method="get" className="flex flex-wrap items-end gap-2">
            <label className="text-xs font-medium">Mes<select name="month" defaultValue={month} className="mt-1 block min-h-11 rounded-xl border border-gray-300 bg-white px-2 text-sm dark:border-white/20 dark:bg-[#06222c]">{months.map((name,i) => <option key={name} value={i+1}>{name}</option>)}</select></label>
            <label className="text-xs font-medium">Año<select name="year" defaultValue={year} className="mt-1 block min-h-11 rounded-xl border border-gray-300 bg-white px-2 text-sm dark:border-white/20 dark:bg-[#06222c]">{years.map(y => <option key={y}>{y}</option>)}</select></label>
            <button type="submit" className="min-h-11 rounded-xl bg-[#0e5c6e] px-4 text-sm font-semibold text-white">Ver</button>
          </form>
        </div>
        {failed && <p role="alert" className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">Algunos indicadores no pudieron cargarse. Los datos no disponibles se muestran con un guion.</p>}
        <section aria-label="Operaciones" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {stats.map(({label,value,Icon,href}) => <Link key={label} href={href} className={panel + " min-w-0 hover:border-[#0e5c6e]"}><Icon className="mb-3 h-5 w-5 text-[#0e5c6e] dark:text-[#72c5d4]" /><p className={muted}>{label}</p><p className="mt-1 text-2xl font-bold sm:text-3xl">{value}</p></Link>)}
        </section>
        <section className="space-y-3"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">Finanzas · {months[month-1]}</h2><Link href={"/admin/finanzas" + query} className="flex items-center gap-1 text-sm font-semibold text-[#0e5c6e] dark:text-[#72c5d4]">Ver finanzas <ArrowRight className="h-4 w-4" /></Link></div>
          <div className="grid gap-3 sm:grid-cols-3">
            {([{label:"Valor de producciones",value:money(productionOK,produced),note:"Producciones del período, sin canceladas",color:""},{label:"Cobrado en el mes",value:money(paymentOK,collected),note:"Por fecha de pago, incluso trabajos anteriores",color:"text-emerald-700 dark:text-emerald-300"},{label:"Saldo de producciones del mes",value:money(financeOK,pending),note:"Descuenta todos los pagos registrados por producción",color:"text-amber-700 dark:text-amber-300"}]).map(item => <div key={item.label} className={panel}><p className={muted}>{item.label}</p><p className={"my-2 break-words text-2xl font-bold " + item.color}>{item.value}</p><p className="text-xs text-gray-600 dark:text-gray-300">{item.note}</p></div>)}
          </div>
        </section>
        <section className="space-y-3"><h2 className="text-xl font-bold">Accesos rápidos</h2><div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{actions.map(({label,Icon,href}) => <Link key={label} href={href} className={panel + " flex items-center gap-2 hover:border-[#0e5c6e]"}><Icon className="h-5 w-5 shrink-0 text-[#0e5c6e] dark:text-[#72c5d4]" /><span className="text-sm font-semibold">{label}</span></Link>)}</div></section>
        <div className="grid gap-5 xl:grid-cols-2">
          <section className={panel}><h2 className="mb-3 text-lg font-bold">Requieren atención</h2><div className="divide-y divide-gray-200 dark:divide-white/10">{alerts.map(({label,value,Icon,href}) => <Link key={label} href={href} className="flex items-center gap-3 py-4"><Icon className="h-5 w-5 shrink-0 text-[#0e5c6e] dark:text-[#72c5d4]" /><span className="flex-1 text-sm">{label}</span><strong className={value !== "0" && value !== "—" ? "text-amber-700 dark:text-amber-300" : ""}>{value}</strong><ArrowRight className="h-4 w-4 shrink-0 text-gray-500" /></Link>)}</div></section>
          <section className={panel}><div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Próximas sesiones</h2><Link href="/admin/producciones?status=confirmed" className="text-sm font-semibold text-[#0e5c6e] dark:text-[#72c5d4]">Ver todas</Link></div>{!productionOK ? <p className={muted}>No se pudieron cargar las sesiones.</p> : upcoming.length === 0 ? <p className={muted}>No hay próximas sesiones confirmadas.</p> : <div className="divide-y divide-gray-200 dark:divide-white/10">{upcoming.slice(0,5).map(p => <Link key={p.id} href={"/admin/producciones/" + p.id} className="flex items-center gap-3 py-4"><div className="shrink-0 rounded-xl bg-[#e6f3f3] px-3 py-2 text-center text-[#005f73] dark:bg-[#103b46] dark:text-[#b8d8d8]"><p className="text-lg font-bold">{dateKey(p.production_date).slice(8,10)}</p><p className="text-xs">{months[Number(dateKey(p.production_date).slice(5,7))-1]?.slice(0,3)}</p></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{p.property_name || p.property_address || "Producción"}</p><p className={"truncate " + muted}>{p.client_name || p.property_address || "Ver detalle"}</p></div><ArrowRight className="h-4 w-4 shrink-0" /></Link>)}</div>}</section>
        </div>
        <section className="grid gap-3 sm:grid-cols-2"><Link href="/admin/clientes" className={panel + " flex items-center gap-3"}><Users className="h-6 w-6 text-[#0e5c6e] dark:text-[#72c5d4]" /><div className="flex-1"><h2 className="font-semibold">Usuarios registrados</h2><p className={muted}>{display(!profileResult.error,profileResult.count || 0)} perfiles</p></div><ArrowRight className="h-4 w-4" /></Link><Link href="/admin/academy" className={panel + " flex items-center gap-3"}><GraduationCap className="h-6 w-6 text-[#0e5c6e] dark:text-[#72c5d4]" /><div className="flex-1"><h2 className="font-semibold">Clover Academy</h2><p className={muted}>{display(!enrollmentResult.error,enrollmentResult.count || 0)} inscripciones activas</p></div><ArrowRight className="h-4 w-4" /></Link></section>
      </div>
    </main>
  )
}
