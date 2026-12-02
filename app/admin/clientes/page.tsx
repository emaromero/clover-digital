import Link from "next/link"
import { redirect } from "next/navigation"

import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock3,
  Filter,
  FolderOpen,
  GraduationCap,
  Search,
  Settings2,
  Tag,
  UserRound,
  Users,
  X,
} from "lucide-react"

import { createClient } from "@/lib/supabase/server"

interface PageProps {
  searchParams: Promise<{
    q?: string
    office?: string
    tag?: string
    registration?: string
  }>
}

export default async function AdminClientesPage({
  searchParams,
}: PageProps) {
  const params =
    await searchParams

  const search =
    params.q
      ?.trim()
      .toLowerCase() ||
    ""

  const selectedOffice =
    params.office ||
    "all"

  const selectedTag =
    params.tag ||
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
    data: profiles,
    error: profilesError,
  } =
    await supabase
      .from("profiles")
      .select(`
        id,
        full_name,
        email,
        phone,
        avatar_url,
        office_id,
        created_at
      `)
      .order(
        "full_name",
        {
          ascending: true,
        }
      )

  const {
    data: offices,
  } =
    await supabase
      .from(
        "client_offices"
      )
      .select(`
        id,
        name
      `)
      .order(
        "name",
        {
          ascending: true,
        }
      )

  const {
    data: clientTags,
  } =
    await supabase
      .from("tags")
      .select(`
        id,
        name
      `)
      .eq(
        "scope",
        "client"
      )
      .order(
        "name",
        {
          ascending: true,
        }
      )

  const {
    data: profileTags,
  } =
    await supabase
      .from(
        "profile_tags"
      )
      .select(`
        user_id,
        tag_id
      `)

  const {
    data: productions,
    error: productionsError,
  } =
    await supabase
      .from("productions")
      .select(`
        id,
        user_id,
        client_name,
        client_email,
        property_name,
        status,
        production_date
      `)

  const {
    data: productionUsers,
    error: productionUsersError,
  } =
    await supabase
      .from(
        "production_users"
      )
      .select(`
        production_id,
        user_id
      `)

  const {
    data: enrollments,
    error: enrollmentsError,
  } =
    await supabase
      .from("enrollments")
      .select(`
        id,
        user_id,
        status
      `)

  const {
    data: recoveryRequests,
    error: recoveryError,
  } =
    await supabase
      .from(
        "recovery_requests"
      )
      .select(`
        id,
        user_id,
        status
      `)

  if (profilesError) {
    console.error(
      "Error cargando perfiles:",
      profilesError
    )
  }

  if (productionsError) {
    console.error(
      "Error cargando producciones:",
      productionsError
    )
  }

  if (productionUsersError) {
    console.error(
      "Error cargando participantes:",
      productionUsersError
    )
  }

  if (enrollmentsError) {
    console.error(
      "Error cargando inscripciones:",
      enrollmentsError
    )
  }

  if (recoveryError) {
    console.error(
      "Error cargando recuperaciones:",
      recoveryError
    )
  }

  const clients =
    profiles || []

  const allOffices =
    offices || []

  const allClientTags =
    clientTags || []

  const allProfileTags =
    profileTags || []

  const allProductions =
    productions || []

  const allProductionUsers =
    productionUsers || []

  const allEnrollments =
    enrollments || []

  const allRecoveries =
    recoveryRequests || []

  const officeMap =
    new Map(
      allOffices.map(
        (office) => [
          office.id,
          office.name,
        ]
      )
    )

  const tagMap =
    new Map(
      allClientTags.map(
        (tag) => [
          tag.id,
          tag.name,
        ]
      )
    )

  const tagIdsByUser =
    new Map<
      string,
      string[]
    >()

  for (
    const row of
    allProfileTags
  ) {
    const current =
      tagIdsByUser.get(
        row.user_id
      ) || []

    current.push(
      row.tag_id
    )

    tagIdsByUser.set(
      row.user_id,
      current
    )
  }

  const normalizeEmail = (
    email?: string | null
  ) =>
    typeof email ===
    "string"
      ? email
          .trim()
          .toLowerCase()
      : ""

  /*
   * PRODUCCIONES POR USUARIO
   */
  const productionIdsByUser =
    new Map<
      string,
      Set<string>
    >()

  for (
    const membership of
    allProductionUsers
  ) {
    const current =
      productionIdsByUser.get(
        membership.user_id
      ) ||
      new Set<string>()

    current.add(
      membership.production_id
    )

    productionIdsByUser.set(
      membership.user_id,
      current
    )
  }

  for (
    const production of
    allProductions
  ) {
    if (
      !production.user_id
    ) {
      continue
    }

    const current =
      productionIdsByUser.get(
        production.user_id
      ) ||
      new Set<string>()

    current.add(
      production.id
    )

    productionIdsByUser.set(
      production.user_id,
      current
    )
  }

  /*
   * CLIENTES REGISTRADOS
   */
  const registeredEmailMap =
    new Map(
      clients
        .filter(
          (client) =>
            Boolean(
              normalizeEmail(
                client.email
              )
            )
        )
        .map(
          (client) => [
            normalizeEmail(
              client.email
            ),
            client.id,
          ]
        )
    )

  /*
   * PENDIENTES DE REGISTRO
   */
  const participantCountByProduction =
    new Map<
      string,
      number
    >()

  for (
    const membership of
    allProductionUsers
  ) {
    participantCountByProduction.set(
      membership.production_id,
      (
        participantCountByProduction.get(
          membership.production_id
        ) || 0
      ) + 1
    )
  }

  const pendingMap =
    new Map<
      string,
      {
        name: string
        email: string
        productions:
          typeof allProductions
      }
    >()

  for (
    const production of
    allProductions
  ) {
    const participantCount =
      participantCountByProduction.get(
        production.id
      ) || 0

    if (
      participantCount >
      0
    ) {
      continue
    }

    const email =
      normalizeEmail(
        production.client_email
      )

    if (!email) {
      continue
    }

    if (
      registeredEmailMap.has(
        email
      )
    ) {
      continue
    }

    const existing =
      pendingMap.get(
        email
      )

    if (existing) {
      existing.productions.push(
        production
      )

      if (
        existing.name ===
          "Sin nombre" &&
        production.client_name
      ) {
        existing.name =
          production.client_name
      }

      continue
    }

    pendingMap.set(
      email,
      {
        name:
          production.client_name ||
          "Sin nombre",

        email,

        productions: [
          production,
        ],
      }
    )
  }

  const allPendingClients =
    Array.from(
      pendingMap.values()
    ).sort(
      (
        a,
        b
      ) =>
        a.name.localeCompare(
          b.name,
          "es"
        )
    )

  const filteredClients =
    clients.filter(
      (client) => {
        const clientTagIds =
          tagIdsByUser.get(
            client.id
          ) || []

        const officeName =
          client.office_id
            ? officeMap.get(
                client.office_id
              ) ||
              ""
            : ""

        const tagNames =
          clientTagIds
            .map(
              (tagId) =>
                tagMap.get(
                  tagId
                ) || ""
            )
            .join(" ")

        const searchableText =
          [
            client.full_name ||
              "",
            client.email ||
              "",
            client.phone ||
              "",
            officeName,
            tagNames,
          ]
            .join(" ")
            .toLowerCase()

        const matchesSearch =
          !search ||
          searchableText.includes(
            search
          )

        const matchesOffice =
          selectedOffice ===
            "all" ||
          client.office_id ===
            selectedOffice

        const matchesTag =
          selectedTag ===
            "all" ||
          clientTagIds.includes(
            selectedTag
          )

        return (
          matchesSearch &&
          matchesOffice &&
          matchesTag
        )
      }
    )

  /*
   * Pendientes no tienen todavía oficina/tags.
   * Solo los mostramos con búsqueda general
   * cuando no hay filtros de clasificación.
   */
  const filteredPendingClients =
    selectedOffice ===
      "all" &&
    selectedTag ===
      "all"
      ? allPendingClients.filter(
          (client) => {
            if (!search) {
              return true
            }

            const text =
              `${client.name} ${client.email}`
                .toLowerCase()

            return text.includes(
              search
            )
          }
        )
      : []

  const formatDate = (
    value?: string | null
  ) => {
    if (!value) {
      return "-"
    }

    const date =
      new Date(value)

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {
      return "-"
    }

    try {
      return new Intl.DateTimeFormat(
        "es-AR",
        {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        }
      ).format(date)
    } catch {
      return "-"
    }
  }

  const getLastProduction =
    (
      items:
        typeof allProductions
    ) => {
      const validItems =
        items.filter(
          (item) => {
            if (
              !item.production_date
            ) {
              return false
            }

            const date =
              new Date(
                item.production_date
              )

            return !Number.isNaN(
              date.getTime()
            )
          }
        )

      validItems.sort(
        (
          a,
          b
        ) =>
          new Date(
            b.production_date!
          ).getTime() -
          new Date(
            a.production_date!
          ).getTime()
      )

      return validItems[0]
    }

  const totalClients =
    clients.length +
    allPendingClients.length

  const activeEnrollmentsCount =
    allEnrollments.filter(
      (item) =>
        item.status ===
        "active"
    ).length

  const hasFilters =
    Boolean(
      search
    ) ||
    selectedOffice !==
      "all" ||
    selectedTag !==
      "all"

  const registration = params.registration === "pending" ? "pending" : params.registration === "registered" ? "registered" : "all"
  const link = (changes: Record<string,string>) => "/admin/clientes?" + new URLSearchParams({q:params.q || "",office:selectedOffice,tag:selectedTag,registration,...changes}).toString()
  const panel = "rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#06222c]"
  const field = "min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm dark:border-white/20 dark:bg-[#001219]"
  const muted = "text-sm text-gray-600 dark:text-gray-300"
  const metrics = [
    {label:"Total de clientes",value:totalClients,Icon:Users,filter:"all"},
    {label:"Registrados",value:clients.length,Icon:CheckCircle2,filter:"registered"},
    {label:"Sin cuenta",value:allPendingClients.length,Icon:Clock3,filter:"pending"},
  ]
  const directory = filteredClients.map(client => {
    const email = normalizeEmail(client.email)
    const ids = productionIdsByUser.get(client.id) || new Set<string>()
    const productions = allProductions.filter(p => ids.has(p.id) || (!p.user_id && email && normalizeEmail(p.client_email)===email))
    return {client, productions, last:getLastProduction(productions), office:client.office_id?officeMap.get(client.office_id):null, tags:(tagIdsByUser.get(client.id)||[]).map(id=>tagMap.get(id)).filter(Boolean), academy:allEnrollments.some(p=>p.user_id===client.id&&p.status==="active"), recoveries:allRecoveries.filter(p=>p.user_id===client.id&&(p.status==="pending"||p.status==="reviewing")).length}
  })
  const failed = profilesError || productionsError || productionUsersError || enrollmentsError || recoveryError
  return <main className="min-h-screen bg-[#f5fafa] text-gray-900 dark:bg-[#001219] dark:text-white">
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-10">
      <Link href="/admin" className="text-sm font-semibold text-[#0e5c6e] dark:text-teal-300">← Resumen general</Link>
      <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-widest text-[#0e5c6e] dark:text-teal-300">Operaciones</p><h1 className="mt-2 text-3xl font-bold md:text-4xl">Clientes</h1><p className={"mt-1 "+muted}>Directorio, producciones y relación comercial.</p></div><Link href="/admin/configuracion" className="flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 px-4 text-sm font-semibold text-[#0e5c6e] dark:border-white/20 dark:text-teal-300"><Settings2 className="h-4 w-4"/>Oficinas y etiquetas</Link></header>
      {failed && <p role="alert" className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">No se pudo cargar toda la información. Algunos resultados pueden estar incompletos.</p>}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">{metrics.map(({label,value,Icon,filter})=><Link key={filter} href={link({registration:filter})} aria-current={registration===filter?"true":undefined} className={panel+" min-w-0 !p-3 "+(registration===filter?"ring-2 ring-[#0e5c6e]":"")}><Icon className="mb-2 h-5 w-5 text-[#0e5c6e] dark:text-teal-300"/><p className="text-xs text-gray-600 dark:text-gray-300 sm:text-sm">{label}</p><p className="mt-1 text-2xl font-bold">{failed?"—":value}</p></Link>)}</div>
      <form method="get" action="/admin/clientes" className={panel+" space-y-3"}>
        <input type="hidden" name="registration" value={registration}/>
        <label className="block text-xs font-semibold">Buscar<input name="q" defaultValue={params.q||""} placeholder="Nombre, email, teléfono u oficina" className={field+" mt-1"}/></label>
        <details open={selectedOffice!=="all"||selectedTag!=="all"}><summary className="cursor-pointer text-sm font-semibold">Filtros de oficina y etiquetas</summary><div className="mt-3 grid grid-cols-2 gap-2"><label className="text-xs font-semibold">Oficina<select name="office" defaultValue={selectedOffice} className={field+" mt-1"}><option value="all">Todas</option>{allOffices.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label><label className="text-xs font-semibold">Etiqueta<select name="tag" defaultValue={selectedTag} className={field+" mt-1"}><option value="all">Todas</option>{allClientTags.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label></div></details>
        <div className="flex gap-2"><button type="submit" className="flex min-h-11 items-center gap-2 rounded-xl bg-[#0e5c6e] px-4 text-sm font-semibold text-white"><Search className="h-4 w-4"/>Buscar</button><Link href="/admin/clientes" className="flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 px-4 text-sm dark:border-white/20"><X className="h-4 w-4"/>Limpiar</Link></div>
      </form>
      {registration!=="pending"&&<section className="space-y-3"><div className="flex items-center justify-between"><h2 className="text-lg font-bold">Clientes registrados</h2><p className={muted}>{directory.length} resultados</p></div>{directory.length===0?<p className={panel+" "+muted}>No encontramos clientes para estos filtros.</p>:<div className="grid gap-3 xl:grid-cols-2">{directory.map(({client,productions,last,office,tags,academy,recoveries})=><article key={client.id} className={panel+" space-y-3"}><div className="flex items-start gap-3">{client.avatar_url?<img src={client.avatar_url} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-full object-cover"/>:<span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e6f3f3] text-[#0e5c6e] dark:bg-[#103b46] dark:text-teal-300"><UserRound className="h-5 w-5"/></span>}<div className="min-w-0 flex-1"><h3 className="break-words font-bold">{client.full_name||"Sin nombre"}</h3>{client.email&&<p className={"break-all "+muted}>{client.email}</p>}{office&&<p className="mt-1 text-xs font-medium"><Building2 className="mr-1 inline h-4 w-4"/>{office}</p>}</div></div><div className="grid grid-cols-2 gap-2 border-t border-gray-200 pt-3 dark:border-white/10"><div><p className="text-xs text-gray-600 dark:text-gray-300">Producciones</p><p className="font-bold">{productionsError||productionUsersError?"—":productions.length}</p></div><div><p className="text-xs text-gray-600 dark:text-gray-300">Última producción</p><p className="text-sm font-semibold">{formatDate(last?.production_date)}</p></div></div>{(tags.length>0||academy||recoveries>0)&&<div className="flex flex-wrap gap-1.5">{tags.map(t=><span key={t} className="rounded-full bg-[#e6f3f3] px-2 py-1 text-xs text-[#005f73] dark:bg-[#103b46] dark:text-teal-200">{t}</span>)}{academy&&<span className="rounded-full bg-[#e6f3f3] px-2 py-1 text-xs text-[#005f73] dark:bg-[#103b46] dark:text-teal-200">Academy</span>}{recoveries>0&&<span className="rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">{recoveries} recuperaciones pendientes</span>}</div>}<Link href={"/admin/clientes/"+client.id} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-300 text-sm font-semibold text-[#0e5c6e] dark:border-white/20 dark:text-teal-300">Ver cliente <ArrowRight className="h-4 w-4"/></Link></article>)}</div>}</section>}
      {registration!=="registered"&&<section className="space-y-3"><div className="flex items-center justify-between"><h2 className="text-lg font-bold">Pendientes de registro</h2><p className={muted}>{filteredPendingClients.length}</p></div><p className={muted}>Clientes con producciones cargadas que todavía no tienen cuenta.</p>{filteredPendingClients.length===0?<p className={panel+" "+muted}>No hay resultados para estos filtros.</p>:<div className="grid gap-3 xl:grid-cols-2">{filteredPendingClients.map(client=><article key={client.email} className={panel+" space-y-2"}><h3 className="break-words font-bold">{client.name}</h3><p className={"break-all "+muted}>{client.email}</p><p className={muted}>{client.productions.length} producciones · Última: {formatDate(getLastProduction(client.productions)?.production_date)}</p><Link href={"/admin/producciones?q="+encodeURIComponent(client.email)} className="flex min-h-11 items-center gap-2 text-sm font-semibold text-[#0e5c6e] dark:text-teal-300">Ver producciones <ArrowRight className="h-4 w-4"/></Link></article>)}</div>}</section>}
      <Link href="/admin/academy" className={panel+" flex items-center gap-3"}><GraduationCap className="h-5 w-5 text-[#0e5c6e] dark:text-teal-300"/><div className="flex-1"><p className="font-semibold">Clover Academy</p><p className={muted}>{enrollmentsError?"—":activeEnrollmentsCount} inscripciones activas</p></div><ArrowRight className="h-4 w-4"/></Link>
    </div>
  </main>
}
