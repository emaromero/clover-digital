import Link from "next/link"
import { redirect } from "next/navigation"

import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Camera,
  Clapperboard,
  CheckCircle2,
  Filter,
  FolderOpen,
  Plus,
  Search,
  UserRound,
  Users,
  X,
} from "lucide-react"

import { createClient } from "@/lib/supabase/server"

interface PageProps {
  searchParams: Promise<{
    q?: string
    status?: string
    month?: string
    year?: string
    view?: string
  }>
}

const STATUS_LABELS: Record<string, string> = {
  confirmed: "Confirmada",
  completed: "Realizada",
  editing: "En edición",
  delivered: "Entregada",
  archived: "Archivada",
  cancelled: "Cancelada",
}

const STATUS_CLASSES: Record<string, string> = {
  confirmed:
    "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",

  completed:
    "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300",

  editing:
    "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",

  delivered:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",

  archived:
    "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-300",

  cancelled:
    "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300",
}

const MONTHS = [
  { value: "1", label: "Enero" },
  { value: "2", label: "Febrero" },
  { value: "3", label: "Marzo" },
  { value: "4", label: "Abril" },
  { value: "5", label: "Mayo" },
  { value: "6", label: "Junio" },
  { value: "7", label: "Julio" },
  { value: "8", label: "Agosto" },
  { value: "9", label: "Septiembre" },
  { value: "10", label: "Octubre" },
  { value: "11", label: "Noviembre" },
  { value: "12", label: "Diciembre" },
]

export default async function AdminProduccionesPage({
  searchParams,
}: PageProps) {
  const params =
    await searchParams

  const search =
    params.q
      ?.trim()
      .toLowerCase() ||
    ""

  const selectedStatus =
    params.status ||
    "all"

  const selectedMonth =
    params.month ||
    "all"

  const selectedYear =
    params.year ||
    "all"

  const supabase =
    await createClient()

  const {
    data: { user },
  } =
    await supabase.auth.getUser()

  if (!user) {
    redirect("/ingresar")
  }

  const {
    data: roleData,
  } =
    await supabase
      .from("user_roles")
      .select("role")
      .eq(
        "user_id",
        user.id
      )
      .maybeSingle()

  if (
    roleData?.role !==
    "admin"
  ) {
    redirect("/cuenta")
  }

  const {
    data: productions,
    error:
      productionsError,
  } =
    await supabase
      .from("productions")
      .select(`
        id,
        user_id,
        client_name,
        client_email,
        property_name,
        property_address,
        production_date,
        status,
        services,
        total_amount,
        created_at
      `)
      .order(
        "production_date",
        {
          ascending: false,
          nullsFirst: false,
        }
      )

  if (
    productionsError
  ) {
    console.error(
      "Error cargando producciones:",
      productionsError
    )
  }

  const {
    data: profiles,
    error:
      profilesError,
  } =
    await supabase
      .from("profiles")
      .select(`
        id,
        full_name,
        email,
        avatar_url
      `)

  if (
    profilesError
  ) {
    console.error(
      "Error cargando perfiles:",
      profilesError
    )
  }

  const {
    data:
      productionUsers,
    error:
      productionUsersError,
  } =
    await supabase
      .from(
        "production_users"
      )
      .select(`
        production_id,
        user_id
      `)

  if (
    productionUsersError
  ) {
    console.error(
      "Error cargando participantes:",
      productionUsersError
    )
  }

  const allProfiles =
    profiles || []

  const profileMap =
    new Map(
      allProfiles.map(
        (profile) => [
          profile.id,
          profile,
        ]
      )
    )

  const participantMap =
    new Map<
      string,
      string[]
    >()

  for (
    const row of
    productionUsers || []
  ) {
    const current =
      participantMap.get(
        row.production_id
      ) || []

    current.push(
      row.user_id
    )

    participantMap.set(
      row.production_id,
      current
    )
  }

  const getParticipants =
    (
      productionId: string
    ) => {
      const ids =
        participantMap.get(
          productionId
        ) || []

      return ids
        .map(
          (id) =>
            profileMap.get(id)
        )
        .filter(Boolean)
    }

  const allRows =
    productions || []

  const view = params.view === "compact" ? "compact" : "list"
  const localDate = (value?: string | null) => {
    if (!value) return ""
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ""
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone:"America/Argentina/Buenos_Aires", year:"numeric", month:"2-digit", day:"2-digit" }).formatToParts(date)
    return ["year","month","day"].map(type => parts.find(p => p.type===type)?.value || "").join("-")
  }
  const years = [...new Set(allRows.map(p => localDate(p.production_date).slice(0,4)).filter(Boolean))].sort((a,b)=>Number(b)-Number(a))
  const baseRows = allRows.filter(p => {
    const people = getParticipants(p.id).map(x => (x?.full_name || "") + " " + (x?.email || "")).join(" ")
    const haystack = [p.property_name,p.property_address,p.client_name,p.client_email,people].filter(Boolean).join(" ").toLowerCase()
    const date = localDate(p.production_date)
    return (!search || haystack.includes(search)) && (selectedMonth==="all" || Number(date.slice(5,7))===Number(selectedMonth)) && (selectedYear==="all" || date.slice(0,4)===selectedYear)
  })
  const rows = baseRows.filter(p => selectedStatus==="all" || p.status===selectedStatus)
  const {data:payments,error:paymentError} = await supabase.from("production_payments").select("production_id,amount")
  const paid = new Map<string,number>()
  for(const item of payments || []) paid.set(item.production_id,(paid.get(item.production_id)||0)+Number(item.amount||0))
  const money = (value:number|null|undefined) => value == null ? "—" : new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(Number(value))
  const formatDate = (value?:string|null) => localDate(value).split("-").reverse().join("/") || "A coordinar"
  const formatTime = (value?:string|null) => !value || !value.includes("T") || Number.isNaN(new Date(value).getTime()) ? "" : new Intl.DateTimeFormat("es-AR",{timeZone:"America/Argentina/Buenos_Aires",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(value))
  const link = (changes:Record<string,string>) => "/admin/producciones?" + new URLSearchParams({q:params.q || "",status:selectedStatus,month:selectedMonth,year:selectedYear,view,...changes}).toString()
  const panel = "rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#06222c]"
  const field = "min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm dark:border-white/20 dark:bg-[#001219]"
  const muted = "text-sm text-gray-600 dark:text-gray-300"
  const statusCards = [{id:"confirmed",label:"Confirmadas",Icon:CalendarDays},{id:"completed",label:"Realizadas",Icon:Camera},{id:"editing",label:"En edición",Icon:Clapperboard},{id:"delivered",label:"Entregadas",Icon:CheckCircle2}]
  return <main className="min-h-screen bg-[#f5fafa] text-gray-900 dark:bg-[#001219] dark:text-white">
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-10">
      <Link href="/admin" className="text-sm font-semibold text-[#0e5c6e] dark:text-teal-300">← Resumen general</Link>
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-widest text-[#0e5c6e] dark:text-teal-300">Operaciones</p><h1 className="mt-2 text-3xl font-bold md:text-4xl">Producciones</h1><p className={"mt-1 "+muted}>Gestioná tus sesiones, material y entregas.</p></div><Link href="/admin/producciones/nueva" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0e5c6e] px-4 text-sm font-semibold text-white sm:w-auto"><Plus className="h-5 w-5"/>Nueva producción</Link></header>
      {(productionsError || profilesError || productionUsersError || paymentError) && <p role="alert" className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">No se pudo cargar toda la información. Los saldos no disponibles se muestran con un guion.</p>}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{statusCards.map(({id,label,Icon})=><Link key={id} href={link({status:selectedStatus===id?"all":id})} aria-current={selectedStatus===id?"true":undefined} className={panel+" "+(selectedStatus===id?"ring-2 ring-[#0e5c6e]":"hover:border-[#0e5c6e]")}><Icon className="mb-2 h-5 w-5 text-[#0e5c6e] dark:text-teal-300"/><p className={muted}>{label}</p><p className="mt-1 text-2xl font-bold">{productionsError?"—":baseRows.filter(p=>p.status===id).length}</p></Link>)}</div>
      <details className={panel} open={Boolean(search || selectedStatus!=="all" || selectedMonth!=="all" || selectedYear!=="all")}><summary className="cursor-pointer text-sm font-semibold">Buscar y filtrar producciones</summary><form method="get" action="/admin/producciones" className="mt-4 space-y-3">
        <input type="hidden" name="view" value={view}/>
        <label className="block text-xs font-semibold">Buscar<input className={field+" mt-1"} name="q" defaultValue={params.q || ""} placeholder="Cliente, dirección o propiedad"/></label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><label className="text-xs font-semibold">Estado<select name="status" defaultValue={selectedStatus} className={field+" mt-1"}><option value="all">Todas</option>{Object.entries(STATUS_LABELS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label className="text-xs font-semibold">Mes<select name="month" defaultValue={selectedMonth} className={field+" mt-1"}><option value="all">Todos</option>{MONTHS.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}</select></label><label className="text-xs font-semibold">Año<select name="year" defaultValue={selectedYear} className={field+" mt-1"}><option value="all">Todos</option>{years.map(y=><option key={y}>{y}</option>)}</select></label></div>
        <div className="flex flex-wrap gap-2"><button type="submit" className="flex min-h-11 items-center gap-2 rounded-xl bg-[#0e5c6e] px-4 text-sm font-semibold text-white"><Filter className="h-4 w-4"/>Filtrar</button><Link href={"/admin/producciones?view="+view} className="flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 px-4 text-sm dark:border-white/20"><X className="h-4 w-4"/>Limpiar</Link></div>
      </form></details>
      <div className="flex flex-wrap items-center justify-between gap-2"><p className={muted}>{rows.length} producciones</p><div className="grid w-44 grid-cols-2 gap-1 rounded-xl border border-gray-200 bg-white p-1 dark:border-white/10 dark:bg-[#06222c]">{[{id:"list",label:"Lista"},{id:"compact",label:"Compacta"}].map(item=><Link key={item.id} href={link({view:item.id})} scroll={false} aria-current={view===item.id?"true":undefined} className={"!rounded-lg px-2 py-2 text-center text-xs font-medium sm:text-sm "+(view===item.id?"bg-[#0e5c6e] font-semibold text-white":"text-gray-600 dark:text-gray-300")}>{item.label}</Link>)}</div></div>
      {rows.length===0 ? <div className={panel+" py-10 text-center"}><FolderOpen className="mx-auto mb-3 h-7 w-7 text-[#0e5c6e]"/><p className="font-semibold">No encontramos producciones</p><p className={muted}>Probá cambiando los filtros.</p></div> : <div className={view==="compact"?"space-y-2":"grid gap-3 xl:grid-cols-2"}>{rows.map(p=>{
        const people=getParticipants(p.id)
        const pendingClient=people.length===0 && Boolean(p.client_email)
        const client=people.map(x=>x?.full_name||x?.email||"Cliente").join(" · ") || [p.client_name,p.client_email].filter(Boolean).join(" · ") || "Sin cliente asignado"
        const balance=Math.max(0,Number(p.total_amount||0)-(paid.get(p.id)||0))
        const financialAvailable=!paymentError && p.total_amount!=null && p.status!=="cancelled"
        const time=formatTime(p.production_date)
        return <article key={p.id} className={view==="compact"?"rounded-xl border border-gray-200 bg-white p-3 dark:border-white/10 dark:bg-[#06222c] space-y-1":" "+panel+" space-y-3"}><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><h2 className="break-words font-bold">{p.property_name||p.property_address||"Producción"}</h2>{view==="list"&&p.property_address&&<p className={"break-words "+muted}>{p.property_address}</p>}</div><span className={"rounded-full px-2.5 py-1 text-xs font-semibold "+(STATUS_CLASSES[p.status]||STATUS_CLASSES.archived)}>{STATUS_LABELS[p.status]||p.status}</span></div>
          <p className={"break-words "+muted}><UserRound className="mr-1 inline h-4 w-4"/>{client}{pendingClient&&<span className="ml-2 text-xs font-semibold text-amber-700 dark:text-amber-300">Pendiente de registro</span>}</p><p className={view==="compact"?"text-xs text-gray-600 dark:text-gray-300":muted}><CalendarDays className="mr-1 inline h-4 w-4"/>{formatDate(p.production_date)}{time?" · "+time+" hs":""}</p>
          {view==="list"&&<><p className={muted}>{p.services?.length?p.services.join(" · "):"Sin servicios"}</p><div className="grid grid-cols-2 gap-2 border-t border-gray-200 pt-3 dark:border-white/10"><div><p className="text-xs text-gray-600 dark:text-gray-300">Valor total</p><p className="font-bold">{money(p.total_amount)}</p></div><div><p className="text-xs text-gray-600 dark:text-gray-300">{financialAvailable&&balance===0?"Pagado":"Saldo pendiente"}</p><p className={"font-bold "+(financialAvailable?(balance===0?"text-emerald-700 dark:text-emerald-300":"text-amber-700 dark:text-amber-300"):"")}>{financialAvailable?money(balance===0?p.total_amount:balance):"—"}</p></div></div></>}
          <Link href={"/admin/producciones/"+p.id} className={view==="compact"?"inline-flex min-h-9 items-center gap-2 text-xs font-semibold text-[#0e5c6e] dark:text-teal-300":"flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-300 text-sm font-semibold text-[#0e5c6e] hover:border-[#0e5c6e] dark:border-white/20 dark:text-teal-300"}>Ver producción<ArrowRight className="h-4 w-4"/></Link></article>
      })}</div>}
    </div>
  </main>
}
