import Link from "next/link"
import ClientPortalNavigation from "@/components/client-portal-navigation"
import { Coins, Plus, Camera } from "lucide-react"
import { redirect } from "next/navigation"

import {
  Archive,
  ArrowRight,
  CheckCircle2,
  Clock3,
  FolderOpen,
  Gift,
  GraduationCap,
  CreditCard,
  ShieldCheck,
  UserRound,
} from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { PortalActivity } from "@/components/portal-activity"
import { formatArs, getOwnerPaymentTotals } from "@/lib/production-client-finance"

import LogoutButton from "@/components/logout-button"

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

export default async function CuentaPage({searchParams}: {searchParams: Promise<{view?:string;status?:string;q?:string}>}) {
  const params = await searchParams
  const showProductions = params.view === "producciones" || Boolean(params.status || params.q)
  const filter = ["active","delivered","archived","shared"].includes(params.status || "") ? params.status : "all"
  const search = (params.q || "").trim().toLowerCase()
  const supabase =
    await createClient()

  const {
    data: { user },
  } =
    await supabase.auth.getUser()

  if (!user) {
    redirect("/ingresar")
  }

  const metadataName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    "Usuario"

  const metadataAvatar =
    user.user_metadata?.avatar_url ||
    user.user_metadata?.picture ||
    null

  const {
    data: profile,
  } =
    await supabase
      .from("profiles")
      .select(`
        full_name,
        email,
        avatar_url,
        phone
      `)
      .eq(
        "id",
        user.id
      )
      .maybeSingle()

  const profileName =
    profile?.full_name ||
    metadataName

const profileAvatar =
  metadataAvatar ||
  profile?.avatar_url ||
  null

// Sincronizar la foto de Google con el perfil
if (
  metadataAvatar &&
  metadataAvatar !== profile?.avatar_url &&
  typeof metadataAvatar === "string" &&
  metadataAvatar.startsWith("https://")
) {
  await supabase
    .from("profiles")
    .update({
      avatar_url: metadataAvatar,
    })
    .eq("id", user.id)
}

  /*
   * PRODUCCIONES
   */
  const {
    data: productionMemberships,
  } =
    await supabase
      .from(
        "production_users"
      )
      .select(
        "production_id"
      )
      .eq(
        "user_id",
        user.id
      )

  const productionIds =
    productionMemberships?.map(
      (item) =>
        item.production_id
    ) || []

  let productions:
    {
      id: string
      property_name: string
      user_id: string | null
      property_address: string | null
      production_date: string | null
      status: string
      services: string[]
      total_amount: number | null
      estimated_delivery_at: string | null
      delivered_at: string | null
      available_until: string | null
      created_at: string
    }[] = []

  if (
    productionIds.length >
    0
  ) {
    const {
      data,
    } =
      await supabase
        .from("productions")
        .select(`
          id,
          user_id,
          property_name,
          property_address,
          production_date,
          status,
          services,
          total_amount,
          estimated_delivery_at,
          delivered_at,
          available_until,
          created_at
        `)
        .in(
          "id",
          productionIds
        )
        .order(
          "production_date",
          {
            ascending: false,
            nullsFirst: false,
          }
        )

    productions =
      data || []
  }

  const allProductions =
    productions

  // Accesos de solo lectura a producciones compartidas.
  // No forman parte de las producciones propias ni de sus estadísticas.
  const { data: sharedProductionRows, error: sharedProductionError } =
    await supabase.rpc("list_my_shared_productions")

  const sharedProductions = (sharedProductionRows || []) as {
    share_token: string
    property_name: string
    property_address: string | null
    expires_at: string
  }[]

  // Solo el agente titular puede consultar importes y cobros.
  const ownedProductionIds = allProductions
    .filter((production) => production.user_id === user.id)
    .map((production) => production.id)
  const ownerPaymentTotals = await getOwnerPaymentTotals(ownedProductionIds)

  const now =
    Date.now()

  const activeProductions =
    allProductions.filter(
      (production) =>
        production.status ===
          "confirmed" ||
        production.status ===
          "completed" ||
        production.status ===
          "editing"
    )

  const deliveredProductions =
    allProductions.filter(
      (production) => {
        if (
          production.status !==
          "delivered"
        ) {
          return false
        }

        if (
          production.available_until
        ) {
          return (
            new Date(
              production.available_until
            ).getTime() >
            now
          )
        }

        return true
      }
    )

  const archivedProductions =
    allProductions.filter(
      (production) => {
        if (
          production.status ===
            "archived" ||
          production.status ===
            "cancelled"
        ) {
          return true
        }

        if (
          production.status ===
            "delivered" &&
          production.available_until &&
          new Date(
            production.available_until
          ).getTime() <=
            now
        ) {
          return true
        }

        return false
      }
    )

  const totalProductions =
    allProductions.length

  /*
   * ACADEMY
   */
  const {
    data: enrollments,
  } =
    await supabase
      .from("enrollments")
      .select(`
        id,
        status,
        course_id,
        courses (
          id,
          title,
          slug,
          description
        )
      `)
      .eq(
        "user_id",
        user.id
      )
      .eq(
        "status",
        "active"
      )
      .order(
        "enrolled_at",
        {
          ascending: false,
        }
      )

  const activeEnrollments =
    enrollments || []

  /*
   * ADMIN
   */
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

  const isAdmin =
    roleData?.role ===
    "admin"

  // Clover Invita tiene su propia activación, independiente de Coins y Club.
  // Si la consulta falla, no se anuncia un beneficio que no podamos verificar.
  const { data: invitaData } = await supabase.rpc("invita_my_dashboard")
  const invitaEnabled = Boolean(
    invitaData && typeof invitaData === "object" &&
    !Array.isArray(invitaData) && "enabled" in invitaData &&
    invitaData.enabled === true
  )

  const formatDate = (
    date?: string | null
  ) => {
    if (!date) {
      return "A coordinar"
    }

    return new Intl.DateTimeFormat(
      "es-AR",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }
    ).format(
      new Date(date)
    )
  }

  const firstName =
    profileName
      .split(" ")[0]

  const ProductionCard = ({
    production,
    archived = false,
  }: {
    production:
      (typeof allProductions)[number]

    archived?: boolean
  }) => {
    const isOwner = production.user_id === user.id
    const amount = production.total_amount
    const paid = ownerPaymentTotals?.get(production.id) ?? 0
    const remaining = Math.max(0, Number(amount ?? 0) - paid)
    const paymentStatus = !ownerPaymentTotals
      ? "Pago por verificar"
      : paid <= 0
        ? "Pendiente de pago"
        : remaining > 0
          ? "Pago parcial"
          : "Pagado"

    return (
      <div className="flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center md:gap-5 md:px-6">

        <div className="min-w-0 flex-1">

          <div className="flex flex-wrap items-center gap-2">

            <h4 className="text-[15px] font-semibold text-gray-900 dark:text-white sm:text-base">
              {
                production.property_name
              }
            </h4>

            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold sm:text-xs ${
                STATUS_CLASSES[
                  production.status
                ] ||
                STATUS_CLASSES.archived
              }`}
            >
              {
                archived &&
                production.status ===
                  "delivered"
                  ? "Archivada"
                  : STATUS_LABELS[
                      production.status
                    ] ||
                    production.status
              }
            </span>

          </div>

          {production.property_address && (
            <p className="mt-1 break-words text-sm text-gray-600 dark:text-gray-300">
              {
                production.property_address
              }
            </p>
          )}

          <div className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-xs text-gray-400 sm:mt-3 sm:gap-x-5">

            {production.services
              ?.length >
              0 && (
              <span>
                {
                  production.services.join(
                    " · "
                  )
                }
              </span>
            )}

            <span>
              {formatDate(
                production.production_date
              )}
            </span>

          </div>

          {isOwner && amount !== null && Number(amount) > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-600 dark:text-gray-300 sm:text-sm">
              <CreditCard className="h-3.5 w-3.5 shrink-0 text-[#0A9396]" aria-hidden="true" />
              {paymentStatus === "Pagado" ? (
                <span>Abonada · {formatArs(Number(amount))}</span>
              ) : paymentStatus === "Pago parcial" ? (
                <span>
                  Valor {formatArs(Number(amount))} · Saldo pendiente {formatArs(remaining)}
                </span>
              ) : (
                <span>Valor {formatArs(Number(amount))} · {paymentStatus}</span>
              )}
            </div>
          )}

          {production.status ===
            "confirmed" &&
            production.estimated_delivery_at && (
              <p className="mt-2 text-xs text-blue-600 dark:text-blue-300 sm:mt-3">

                Entrega estimada:{" "}

                {formatDate(
                  production.estimated_delivery_at
                )}

              </p>
            )}

          {(production.status ===
            "completed" ||
            production.status ===
              "editing") &&
            production.estimated_delivery_at && (
              <p className="mt-2 text-xs text-amber-600 dark:text-amber-300 sm:mt-3">

                Entrega estimada:{" "}

                {formatDate(
                  production.estimated_delivery_at
                )}

              </p>
            )}

          {production.status ===
            "delivered" &&
            !archived &&
            production.available_until && (
              <p className="mt-2 text-xs font-medium text-emerald-600 dark:text-emerald-300 sm:mt-3">

                Disponible hasta el{" "}

                {formatDate(
                  production.available_until
                )}

              </p>
            )}

          {archived &&
            production.status !==
              "cancelled" && (
              <p className="mt-2 text-xs text-gray-400 sm:mt-3">
                El período de disponibilidad online finalizó.
              </p>
            )}

        </div>

        <div className="shrink-0">

          <Link
            href={`/producciones/${production.id}`}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0e5c6e] px-4 py-2 text-sm font-semibold text-white sm:w-auto"
          >
            {production.status === "delivered" && !archived ? "Ver material" : archived && production.status !== "cancelled" ? "Consultar producción" : "Ver producción"}

            <ArrowRight className="h-4 w-4" />
          </Link>

        </div>

      </div>
    )
  }

  const {data: coinData} = await supabase.rpc("clover_coin_dashboard")
  const coins = coinData && typeof coinData==="object" && !Array.isArray(coinData) && coinData.enabled===true && typeof coinData.available==="number" ? coinData.available : null
  const panel = "rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#06222c] sm:p-5"
  const muted = "text-sm text-gray-600 dark:text-gray-300"
  const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0e5c6e] px-4 py-3 text-sm font-semibold text-white"
  const match = (p:{property_name:string;property_address:string|null}) => !search || [p.property_name,p.property_address].filter(Boolean).join(" ").toLowerCase().includes(search)
  const groups = [{id:"active",title:"En curso",rows:activeProductions},{id:"delivered",title:"Entregadas",rows:deliveredProductions},{id:"archived",title:"Historial",rows:archivedProductions}]
  const latest = deliveredProductions[0] || activeProductions[0] || archivedProductions[0]
  const navLink = (status:string) => "/cuenta?"+new URLSearchParams({view:"producciones",status,q:params.q||""}).toString()+"#producciones"
  return <main className="min-h-screen bg-[#f5fafa] pb-[calc(6rem+env(safe-area-inset-bottom))] text-gray-900 dark:bg-[#001219] dark:text-white md:pb-8">
    <PortalActivity />
    <ClientPortalNavigation active={showProductions?"productions":"home"}/>
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">{profileAvatar?<img src={profileAvatar} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover"/>:<span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#e6f3f3] font-bold text-[#005f73] dark:bg-[#103b46] dark:text-teal-200">{profileName.charAt(0).toUpperCase()}</span>}<div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wider text-[#0e5c6e] dark:text-teal-300">Portal Clover</p><h1 className="break-words text-2xl font-bold sm:text-3xl">{showProductions?"Mis producciones":"¡Hola, "+firstName+"!"}</h1></div></div>
        {isAdmin&&<Link href="/admin" className="flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 px-3 text-sm font-semibold dark:border-white/20"><ShieldCheck className="h-4 w-4"/>Administrar</Link>}
      </header>
      {!showProductions&&<>
        <p className={muted}>Tu material, tus producciones y tus beneficios, en un solo lugar.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[{label:"Producciones",value:totalProductions,Icon:Camera,href:navLink("all")},{label:"Entregadas disponibles",value:deliveredProductions.length,Icon:FolderOpen,href:navLink("delivered")},{label:"En curso",value:activeProductions.length,Icon:Clock3,href:navLink("active")},{label:"Clover Coins",value:coins===null?"Ver":coins.toLocaleString("es-AR"),Icon:Coins,href:"/rewards"}].map(({label,value,Icon,href})=><Link key={label} href={href} className={panel}><Icon className="mb-2 h-5 w-5 text-[#0e5c6e] dark:text-teal-300"/><p className="text-xs text-gray-600 dark:text-gray-300">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></Link>)}</div>
        <section className="space-y-3"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">Producción destacada</h2><Link href={navLink("all")} className="text-sm font-semibold text-[#0e5c6e] dark:text-teal-300">Ver todas</Link></div>{latest?<div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-white/10 dark:bg-[#06222c]"><div className="flex items-center gap-3 bg-[#0e5c6e] p-4 text-white"><Camera className="h-7 w-7"/><span className="font-semibold">{latest.status==="delivered"&&!archivedProductions.includes(latest)?"Tu entrega está lista":"Tu producción"}</span></div><ProductionCard production={latest} archived={archivedProductions.includes(latest)}/></div>:<p className={panel+" "+muted}>Todavía no tenés producciones asignadas.</p>}</section>
        {sharedProductions.length>0&&<Link href={navLink("shared")} className={panel+" flex items-center justify-between gap-3"}><div><p className="font-semibold">Compartidas conmigo</p><p className={muted}>{sharedProductions.length} producciones compartidas</p></div><ArrowRight className="h-5 w-5"/></Link>}
        {sharedProductionError&&<p className={muted}>No se pudieron consultar las producciones compartidas.</p>}
        {invitaEnabled&&<section className={panel+" space-y-3"}><div className="flex items-center gap-2"><Gift className="h-5 w-5 text-[#0e5c6e] dark:text-teal-300"/><h2 className="font-bold">Clover Invita</h2></div><p className={muted}>Tu invitado obtiene un 15% OFF en su primera producción (hasta $15.000) y vos ganás $10.000 de crédito al completarse la contratación.</p><Link href="/rewards" className={primary}>Invitar a un colega <ArrowRight className="h-4 w-4"/></Link></section>}
        <section id="academy" className={panel+" flex flex-wrap items-center gap-3"}><GraduationCap className="h-6 w-6 text-[#0e5c6e] dark:text-teal-300"/><div className="min-w-0 flex-1"><h2 className="font-bold">Clover Academy</h2><p className={muted}>{activeEnrollments.length?activeEnrollments.length+" curso(s) activo(s)":"Tus cursos aparecerán cuando tengas acceso."}</p></div>{activeEnrollments.length>0&&<Link href="/academy" className="text-sm font-semibold text-[#0e5c6e] dark:text-teal-300">Ir a Academy</Link>}</section>
        <Link href="/#cotizador" className={primary+" w-full"}><Plus className="h-5 w-5"/>Solicitar una nueva producción</Link>
      </>}
      {showProductions&&<section id="producciones" className="scroll-mt-24 space-y-4">
        <form method="get" action="/cuenta#producciones" className="flex flex-wrap gap-2"><input type="hidden" name="view" value="producciones"/><input type="hidden" name="status" value={filter}/><input aria-label="Buscar producción" name="q" defaultValue={params.q||""} placeholder="Buscar propiedad o dirección" className="min-h-11 min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3 text-sm dark:border-white/20 dark:bg-[#06222c]"/><button className={primary}>Buscar</button></form>
        <div className="flex flex-wrap gap-2">{[{id:"all",title:"Todas"},{id:"active",title:"En curso"},{id:"delivered",title:"Entregadas"},{id:"archived",title:"Historial"},{id:"shared",title:"Compartidas"}].map(item=><Link key={item.id} href={navLink(item.id)} scroll={false} aria-current={filter===item.id?"true":undefined} className={"rounded-xl px-3 py-2 text-xs font-semibold "+(filter===item.id?"bg-[#0e5c6e] text-white":"border border-gray-300 dark:border-white/20")}>{item.title}</Link>)}</div>
        {groups.filter(g=>filter==="all"||g.id===filter).map(g=>{const rows=g.rows.filter(match);return <section key={g.id} className="space-y-2"><h2 className="text-lg font-bold">{g.title} <span className="text-sm font-normal text-gray-600 dark:text-gray-300">({rows.length})</span></h2>{rows.length===0?<p className={panel+" "+muted}>No hay producciones en esta sección.</p>:<div className="divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#06222c]">{rows.map(production=><ProductionCard key={production.id} production={production} archived={g.id==="archived"}/>)}</div>}</section>})}
        {(filter==="all"||filter==="shared")&&<section className="space-y-2"><h2 className="text-lg font-bold">Compartidas conmigo</h2>{sharedProductionError?<p className={muted}>No se pudieron consultar las producciones compartidas.</p>:sharedProductions.filter(match).length===0?<p className={panel+" "+muted}>No hay producciones compartidas para mostrar.</p>:sharedProductions.filter(match).map(shared=><article key={shared.share_token} className={panel+" space-y-2"}><h3 className="font-semibold">{shared.property_name}</h3><p className={muted}>{shared.property_address}</p><p className={muted}>Solo lectura · Disponible hasta {formatDate(shared.expires_at)}</p><Link href={"/compartida/"+shared.share_token} className={primary}>Abrir producción <ArrowRight className="h-4 w-4"/></Link></article>)}</section>}
      </section>}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4 dark:border-white/10"><Link href="/" className="text-xs font-medium text-[#0e5c6e] dark:text-teal-300">Volver a Clover Digital</Link><LogoutButton/></footer>
    </div>
  </main>
}
