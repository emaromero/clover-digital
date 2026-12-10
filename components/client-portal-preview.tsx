import Link from "next/link"
import { ArrowUpRight, Coins, CreditCard, Gift, Wallet } from "lucide-react"

type Production = {
  id: string
  user_id: string | null
  property_name: string
  property_address: string | null
  production_date: string | null
  status: string
  services: string[] | null
  total_amount: number | null
  delivered_at: string | null
  available_until: string | null
}

type Payment = {
  id: string
  production_id: string
  amount: number
  paid_at: string
  payment_method: string
}

type CoinRequest = {
  id: string
  label: string
  status: string
  coins: number
  discount: number
  budget: number
  created_at?: string
  reviewed_at?: string | null
}

type CoinEvent = {
  id: number
  label: string
  delta: number
  date: string
  expires: string | null
}

type CoinDashboard = {
  enabled: boolean
  available?: number
  reserved?: number
  requests?: CoinRequest[]
  events?: CoinEvent[]
}

type Props = {
  clientId: string
  clientName: string
  productions: Production[]
  payments: Payment[]
  coins: CoinDashboard | null
  coinsError?: string | null
}

const statusLabels: Record<string, string> = {
  confirmed: "Confirmada",
  completed: "Realizada",
  editing: "En edición",
  delivered: "Entregada",
  archived: "Archivada",
  cancelled: "Cancelada",
}

const requestLabels: Record<string, string> = {
  pending: "Pendiente",
  approved: "Aprobada",
  rejected: "Rechazada",
}

const money = (value: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(value)

const coinsNumber = (value: number) =>
  new Intl.NumberFormat("es-AR", { maximumFractionDigits: 5 }).format(value)

const date = (value?: string | null) => {
  if (!value) return "—"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return "—"
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(parsed)
}

export default function ClientPortalPreview({
  clientId,
  clientName,
  productions,
  payments,
  coins,
  coinsError,
}: Props) {
  const active = productions.filter((p) =>
    ["confirmed", "completed", "editing"].includes(p.status)
  )
  const now = Date.now()
  const delivered = productions.filter((p) =>
    p.status === "delivered" && (!p.available_until || new Date(p.available_until).getTime() > now)
  )
  const collected = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const ownedProductions = productions.filter((p) => p.user_id === clientId)
  const paidForOwned = payments
    .filter((payment) => ownedProductions.some((p) => p.id === payment.production_id))
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const totalOwned = ownedProductions.reduce((sum, p) => sum + Number(p.total_amount || 0), 0)
  const pendingOwned = Math.max(totalOwned - paidForOwned, 0)

  const card = "rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#06222c]"
  const muted = "text-sm text-gray-500 dark:text-gray-400"

  return (
    <section className="mt-6 space-y-5">
      <div className="rounded-2xl border border-[#b7dddd] bg-[#eef8f8] p-4 dark:border-[#28545b] dark:bg-[#0a343d]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#0e5c6e] dark:text-teal-200">
              Portal Clover · Vista administrativa
            </p>
            <h2 className="mt-1 text-xl font-bold text-gray-950 dark:text-white">
              Así se ve la cuenta de {clientName}
            </h2>
          </div>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#0e5c6e] dark:bg-white/10 dark:text-teal-200">
            Solo lectura
          </span>
        </div>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
          Datos reales del cliente. Esta vista no inicia sesión como él ni permite realizar operaciones.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className={card}>
          <p className={muted}>Producciones</p>
          <p className="mt-1 text-2xl font-bold text-gray-950 dark:text-white">{productions.length}</p>
        </div>
        <div className={card}>
          <p className={muted}>En curso</p>
          <p className="mt-1 text-2xl font-bold text-gray-950 dark:text-white">{active.length}</p>
        </div>
        <div className={card}>
          <p className={muted}>Entregadas disponibles</p>
          <p className="mt-1 text-2xl font-bold text-gray-950 dark:text-white">{delivered.length}</p>
        </div>
        <div className={card}>
          <p className={muted}>Clover Coins</p>
          <p className="mt-1 text-2xl font-bold text-[#0e5c6e] dark:text-teal-300">
            {coins?.enabled ? coinsNumber(Number(coins.available || 0)) : "—"}
          </p>
        </div>
      </div>

      <section className={card}>
        <div className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-[#0A9396]" />
          <h3 className="font-bold text-gray-950 dark:text-white">Mis producciones</h3>
        </div>
        {productions.length === 0 ? (
          <p className={muted + " mt-3"}>Todavía no hay producciones vinculadas.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {productions.map((production) => {
              const isOwner = production.user_id === clientId
              const productionPayments = isOwner
                ? payments.filter((payment) => payment.production_id === production.id)
                : []
              const paid = productionPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
              const total = Number(production.total_amount || 0)
              const pending = Math.max(total - paid, 0)
              const hasAmount = isOwner && total > 0
              const expiredDelivery = production.status === "delivered" && Boolean(production.available_until) && new Date(production.available_until!).getTime() <= now
              const visibleStatus = expiredDelivery ? "Archivada" : (statusLabels[production.status] || production.status)

              return (
                <article key={production.id} className="rounded-xl border border-gray-200 p-4 dark:border-white/10">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="break-words font-semibold text-gray-950 dark:text-white">
                        {production.property_name || production.property_address || "Producción"}
                      </h4>
                      {production.property_address && (
                        <p className={muted + " mt-1"}>{production.property_address}</p>
                      )}
                      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                        {date(production.production_date)}
                        {production.services?.length ? " · " + production.services.join(" · ") : ""}
                      </p>
                    </div>
                    <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700 dark:bg-white/10 dark:text-gray-200">
                      {visibleStatus}
                    </span>
                  </div>
                  {hasAmount && (
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-gray-100 pt-3 text-sm dark:border-white/10">
                      <span>Total: <strong>{money(total)}</strong></span>
                      <span className="text-emerald-700 dark:text-emerald-300">Abonado: <strong>{money(paid)}</strong></span>
                      {pending > 0 && <span className="text-amber-700 dark:text-amber-300">Pendiente: <strong>{money(pending)}</strong></span>}
                    </div>
                  )}
                  {production.status === "delivered" && (
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      {expiredDelivery
                        ? "El período de disponibilidad online finalizó."
                        : production.available_until
                          ? "Disponible hasta el " + date(production.available_until)
                          : production.delivered_at
                            ? "Entregada el " + date(production.delivered_at)
                            : "Producción entregada"}
                    </p>
                  )}
                  <Link
                    href={"/admin/producciones/" + production.id}
                    className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#0e5c6e] dark:text-teal-300"
                  >
                    Abrir producción en administración <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className={card}>
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-[#0A9396]" />
          <h3 className="font-bold text-gray-950 dark:text-white">Pagos de la cuenta</h3>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5">
            <p className={muted}>Total abonado en producciones vinculadas</p>
            <p className="mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-300">{money(collected)}</p>
          </div>
          <div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5">
            <p className={muted}>Saldo pendiente propio</p>
            <p className="mt-1 text-lg font-bold text-amber-700 dark:text-amber-300">{money(pendingOwned)}</p>
          </div>
        </div>
        {payments.length === 0 ? (
          <p className={muted + " mt-3"}>Sin pagos registrados.</p>
        ) : (
          <div className="mt-3 divide-y divide-gray-100 dark:divide-white/10">
            {[...payments].sort((a, b) => String(b.paid_at).localeCompare(String(a.paid_at))).map((payment) => {
              const production = productions.find((p) => p.id === payment.production_id)
              return (
                <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 dark:text-white">
                      {production?.property_name || "Producción"}
                    </p>
                    <p className={muted}>{date(payment.paid_at)} · {payment.payment_method || "Sin medio indicado"}</p>
                  </div>
                  <strong>{money(Number(payment.amount || 0))}</strong>
                </div>
              )
            })}
          </div>
        )}
        <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
          Los pagos de producciones compartidas se muestran en el historial administrativo, pero sus importes no se presentan como saldo personal del cliente.
        </p>
      </section>

      <section className={card}>
        <div className="flex items-center gap-2">
          <Coins className="h-5 w-5 text-[#0A9396]" />
          <h3 className="font-bold text-gray-950 dark:text-white">Clover Coins</h3>
        </div>
        {coinsError ? (
          <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">
            No se pudo consultar el saldo: {coinsError}
          </p>
        ) : !coins?.enabled ? (
          <p className={muted + " mt-3"}>Clover Coins no está habilitado actualmente.</p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5">
                <p className={muted}>Disponibles</p>
                <p className="mt-1 text-2xl font-bold">{coinsNumber(Number(coins.available || 0))}</p>
              </div>
              <div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5">
                <p className={muted}>Reservados</p>
                <p className="mt-1 text-2xl font-bold">{coinsNumber(Number(coins.reserved || 0))}</p>
              </div>
            </div>
            <p className={muted + " mt-3"}>
              1 Coin cada $1.000 abonados · vencimiento a los 12 meses · descuentos de hasta el 25% del presupuesto.
            </p>
            <h4 className="mt-5 text-sm font-semibold">Solicitudes de canje</h4>
            {!coins.requests?.length ? (
              <p className={muted + " mt-2"}>Todavía no hay solicitudes.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {coins.requests.map((request) => (
                  <div key={request.id} className="rounded-xl border border-gray-200 p-3 text-sm dark:border-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{request.label}</p>
                      <span className="rounded-full bg-gray-100 px-2 py-1 text-xs dark:bg-white/10">
                        {requestLabels[request.status] || request.status}
                      </span>
                    </div>
                    <p className="mt-1 text-gray-600 dark:text-gray-300">
                      {coinsNumber(Number(request.coins))} Coins · {money(Number(request.discount))}
                    </p>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Solicitada: {date(request.created_at)}{request.reviewed_at ? " · Revisada: " + date(request.reviewed_at) : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
            <h4 className="mt-5 text-sm font-semibold">Movimientos y vencimientos</h4>
            {!coins.events?.length ? (
              <p className={muted + " mt-2"}>Todavía no hay movimientos.</p>
            ) : (
              <div className="mt-2 divide-y divide-gray-100 dark:divide-white/10">
                {coins.events.map((event) => (
                  <div key={event.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                    <div>
                      <p className="font-medium">{event.label || "Producción"}</p>
                      <p className={muted}>{date(event.date)}{event.expires ? " · Vence " + date(event.expires) : ""}</p>
                    </div>
                    <strong className={event.delta > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-600"}>
                      {event.delta > 0 ? "+" : ""}{coinsNumber(Number(event.delta))} Coins
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <section className={card}>
        <div className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-[#0A9396]" />
          <h3 className="font-bold text-gray-950 dark:text-white">Clover Invita</h3>
        </div>
        <p className={muted + " mt-2"}>
          La gestión de invitaciones y créditos sigue disponible en el módulo administrativo de beneficios.
        </p>
        <Link href="/admin/rewards" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#0e5c6e] dark:text-teal-300">
          Abrir administración de beneficios <ArrowUpRight className="h-4 w-4" />
        </Link>
      </section>
    </section>
  )
}
