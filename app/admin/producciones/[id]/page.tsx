import Link from "next/link"
import { notFound, redirect } from "next/navigation"

import { createClient } from "@/lib/supabase/server"
import { formatPortalActivity } from "@/lib/portal-activity"

import ProductionDetailTabs from "@/components/production-detail-tabs"
import EditProductionForm from "@/components/edit-production-form"
import ProductionFinancePanel from "@/components/production-finance-panel"
import RewardProductionClassification from "@/components/reward-production-classification"
import ProductionParticipantsManager from "@/components/production-participants-manager"
import ProductionTagsManager from "@/components/production-tags-manager"

interface PageProps {
  params: Promise<{
    id: string
  }>
}

export default async function AdminProductionPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/ingresar")
  }

  const { data: roleData } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle()

  if (roleData?.role !== "admin") {
    redirect("/cuenta")
  }

  const { data: production } = await supabase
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
      estimated_delivery_at,
      delivered_at,
      available_until,
      notes,
      invoice_status,
      invoice_number,
      invoice_date,
      created_at,
      updated_at
    `)
    .eq("id", id)
    .maybeSingle()

  if (!production) {
    notFound()
  }

  const { data: profiles } = await supabase
    .from("profiles")
    .select(`
      id,
      full_name,
      email
    `)
    .order("full_name", { ascending: true })

  const clients = profiles || []

  const { data: participantRows } = await supabase
    .from("production_users")
    .select("user_id")
    .eq("production_id", production.id)

  const participantIds = participantRows?.map((row) => row.user_id) || []

  if (production.user_id && !participantIds.includes(production.user_id)) {
    participantIds.unshift(production.user_id)
  }

  const orderedParticipantIds = production.user_id
    ? [
        production.user_id,
        ...participantIds.filter((userId) => userId !== production.user_id),
      ]
    : participantIds

  const { data: files } = await supabase
    .from("production_files")
    .select(`
      id,
      production_id,
      label,
      file_type,
      url,
      expires_at,
      created_at
    `)
    .eq("production_id", production.id)
    .order("created_at", { ascending: true })

  const { data: payments } = await supabase
    .from("production_payments")
    .select(`
      id,
      production_id,
      amount,
      paid_at,
      payment_method,
      notes,
      created_at
    `)
    .eq("production_id", production.id)
    .order("paid_at", { ascending: false })

  const { data: tags } = await supabase
    .from("tags")
    .select(`
      id,
      name
    `)
    .eq("scope", "production")
    .order("name", { ascending: true })

  const { data: productionTagRows } = await supabase
    .from("production_tags")
    .select("tag_id")
    .eq("production_id", production.id)

  const { data: activityRows, error: activityError } = await supabase
    .rpc("admin_production_activity", { p_production_id: production.id })

  // Accesos por enlace: se registran en tablas independientes
  // de la actividad del portal y solo se consultan en administración.
  const { data: sharedActivity, error: sharedActivityError } =
    await supabase.rpc("admin_shared_production_activity", {
      p_production_id: production.id,
    })

  const clientById = new Map(clients.map((client) => [client.id, client]))
  const activityByUser = new Map<string, {
    last_viewed_at: string | null
    last_clicked_at: string | null
    view_count: number
    click_count: number
  }>()

  if (Array.isArray(activityRows)) {
    for (const row of activityRows) {
      activityByUser.set(row.user_id, row)
    }
  }

  const activityUserIds = [
    ...new Set([...orderedParticipantIds, ...activityByUser.keys()]),
  ]

  const statusLabels: Record<string,string> = { confirmed:"Confirmada", completed:"Realizada", editing:"En edición", delivered:"Entregada", archived:"Archivada", cancelled:"Cancelada" }
  const milestones = [
    { label:"Producción creada", date:production.created_at },
    { label:"Fecha programada de producción", date:production.production_date },
    { label:"Entrega registrada", date:production.delivered_at },
    { label:"Última actualización", date:production.updated_at },
  ].filter(item => item.date)
  return (
    <main className="min-h-screen bg-[#f5fafa] text-gray-900 dark:bg-[#001219] dark:text-white">
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:py-10">
        <Link href="/admin/producciones" className="text-sm font-semibold text-[#0e5c6e] dark:text-teal-300">← Volver a producciones</Link>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-widest text-[#0e5c6e] dark:text-teal-300">Producción</p><h1 className="mt-2 break-words text-3xl font-bold md:text-4xl">{production.property_name || "Sin nombre"}</h1><p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{production.property_address || "Sin dirección"}</p></div>
          <span className="rounded-full bg-[#e6f3f3] px-3 py-2 text-sm font-semibold text-[#005f73] dark:bg-[#103b46] dark:text-teal-200">{statusLabels[production.status] || production.status}</span>
        </header>
        <ProductionDetailTabs
          editor={<EditProductionForm production={production} initialFiles={files || []} embedded />}
          general={<div className="grid gap-4 xl:grid-cols-2">        <ProductionParticipantsManager
          productionId={production.id}
          clients={clients}
          initialUserIds={orderedParticipantIds}
          initialPrimaryUserId={production.user_id}
          pendingClientName={production.client_name}
          pendingClientEmail={production.client_email}
        />

        <ProductionTagsManager
          productionId={production.id}
          tags={tags || []}
          initialTagIds={(productionTagRows || []).map((item) => item.tag_id)}
        />
</div>}
          finance={<div className="space-y-4">        <RewardProductionClassification
          productionId={production.id}
          productionAmount={production.total_amount}
          hasOwner={Boolean(production.user_id)}
        />

        <ProductionFinancePanel
          productionId={production.id}
          totalAmount={production.total_amount}
          initialInvoiceStatus={production.invoice_status}
          initialInvoiceNumber={production.invoice_number}
          initialInvoiceDate={production.invoice_date}
          initialPayments={payments || []}
        />
</div>}
          activity={<div>        <section className="mb-6 rounded-3xl border border-gray-200/70 bg-white p-5 dark:border-white/10 dark:bg-[#06222c] sm:p-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Actividad de la producción
          </h2>

          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            Los clics registran la apertura del enlace desde el portal. La visualización o descarga en el servicio externo no se registra.
          </p>

          {activityError ? (
            <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">
              No se pudo cargar la actividad.
            </p>
          ) : activityUserIds.length === 0 ? (
            <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">
              Todavía no hay clientes vinculados ni actividad registrada.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-gray-200 dark:divide-white/10">
              {activityUserIds.map((userId) => {
                const client = clientById.get(userId)
                const activity = activityByUser.get(userId)

                return (
                  <li key={userId} className="grid gap-2 py-3 sm:grid-cols-3 sm:gap-4">
                    <Link
                      href={`/admin/clientes/${userId}`}
                      className="min-w-0 break-words font-semibold text-[#0e5c6e] hover:underline dark:text-teal-300"
                    >
                      {client?.full_name || client?.email || "Cliente"}
                    </Link>

                    <div className="text-sm text-gray-700 dark:text-gray-200">
                      <span className="block font-medium">
                        Última vista {activity?.view_count ? `(${activity.view_count})` : ""}
                      </span>
                      {formatPortalActivity(activity?.last_viewed_at)}
                    </div>

                    <div className="text-sm text-gray-700 dark:text-gray-200">
                      <span className="block font-medium">
                        Último clic en material {activity?.click_count ? `(${activity.click_count})` : ""}
                      </span>
                      {formatPortalActivity(activity?.last_clicked_at)}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="mb-6 rounded-3xl border border-gray-200/70 bg-white p-5 dark:border-white/10 dark:bg-[#06222c] sm:p-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Accesos por enlaces compartidos
          </h2>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            Registro privado para administración. Los titulares no pueden consultar estas visitas.
          </p>

          {sharedActivityError ? (
            <p className="mt-4 text-sm text-red-600">
              No se pudo consultar la actividad de enlaces compartidos.
            </p>
          ) : !sharedActivity?.length ? (
            <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
              Todavía no se registraron visitas mediante enlaces compartidos.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-gray-100 dark:divide-white/10">
              {sharedActivity.map((access: {
                user_id: string
                user_name: string | null
                user_email: string | null
                first_access_at: string | null
                last_viewed_at: string | null
                view_count: number
                last_clicked_at: string | null
                click_count: number
              }) => (
                <div key={access.user_id} className="grid gap-3 py-4 sm:grid-cols-3">
                  <div className="min-w-0 text-sm">
                    <Link
                      href={`/admin/clientes/${access.user_id}`}
                      className="font-semibold text-[#0e5c6e] hover:underline"
                    >
                      {access.user_name || access.user_email || "Colega"}
                    </Link>
                    {access.user_name && access.user_email && (
                      <p className="mt-1 break-all text-xs text-gray-500">
                        {access.user_email}
                      </p>
                    )}
                  </div>
                  <div className="text-sm text-gray-700 dark:text-gray-200">
                    <span className="block font-medium">
                      Última visita ({access.view_count || 0})
                    </span>
                    {formatPortalActivity(access.last_viewed_at)}
                  </div>
                  <div className="text-sm text-gray-700 dark:text-gray-200">
                    <span className="block font-medium">
                      Último clic ({access.click_count || 0})
                    </span>
                    {formatPortalActivity(access.last_clicked_at)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

</div>}
          history={<section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#06222c]"><h2 className="text-xl font-bold">Fechas registradas</h2><p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Datos disponibles de la producción. No representan un historial completo de cambios de estado.</p><ul className="mt-4 divide-y divide-gray-200 dark:divide-white/10">{milestones.map(item => <li key={item.label} className="flex flex-wrap justify-between gap-2 py-4 text-sm"><strong>{item.label}</strong><span>{formatPortalActivity(item.date)}</span></li>)}</ul></section>}
        />
      </div>
    </main>
  )
}
