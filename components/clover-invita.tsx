"use client"

import { useEffect, useState } from "react"
import { CheckCircle2, Copy, Gift, Loader2, Share2, UserPlus } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

type Referral = { id: string; status: string; linked_at: string; valid_until: string; credit_issued: boolean }
type Data = {
  enabled: boolean
  code: string | null
  credit_available_ars: number
  referrals: Referral[]
  my_invitation: { status: string } | null
}

const money = (value: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value)

export default function CloverInvita() {
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [input, setInput] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const reload = async () => {
    const { data: result, error: rpcError } = await createClient().rpc("invita_my_dashboard")
    if (rpcError) throw new Error(rpcError.message)
    setData(result as Data)
  }

  useEffect(() => {
    let active = true

    const fetchDashboard = async () => {
      try {
        const { data: result, error: rpcError } = await createClient().rpc("invita_my_dashboard")
        if (rpcError) throw new Error(rpcError.message)
        if (active) setData(result as Data)
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "No se pudo consultar Clover Invita.")
      } finally {
        if (active) setLoading(false)
      }
    }

    const params = new URLSearchParams(window.location.search)
    const invite = params.get("invite")
    if (invite) setInput(invite.toUpperCase())

    void fetchDashboard()
    return () => {
      active = false
    }
  }, [])

  const getCode = async () => {
    setWorking(true)
    setMessage("")
    setError("")
    try {
      const { data: result, error: rpcError } = await createClient().rpc("invita_my_code")
      if (rpcError) throw new Error(rpcError.message)
      if (!(result as { enabled?: boolean }).enabled) throw new Error("Clover Invita todavía no está habilitado.")
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo generar el código.")
    } finally {
      setWorking(false)
    }
  }

  const claim = async () => {
    setWorking(true)
    setMessage("")
    setError("")
    try {
      const { error: rpcError } = await createClient().rpc("invita_claim", {
        p_code: input.trim().toUpperCase(),
      })
      if (rpcError) throw new Error(rpcError.message)
      setMessage("¡Listo! La invitación quedó vinculada.")
      setInput("")
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo vincular el código.")
    } finally {
      setWorking(false)
    }
  }

  const copyCode = async () => {
    if (!data?.code) return
    setMessage("")
    setError("")
    try {
      await navigator.clipboard.writeText(data.code)
      setMessage("Código copiado.")
    } catch {
      setError("No se pudo copiar el código.")
    }
  }

  const shareInvitation = async () => {
    if (!data?.code) return
    setMessage("")
    setError("")

    const inviteUrl = "https://www.cloverdigital.com.ar/rewards?invite=" + encodeURIComponent(data.code)
    const invitation = [
      "¡Te invito a conocer Clover Digital!",
      "Tenés 15% OFF en tu primera producción.",
      "",
      "Entrá desde este enlace: " + inviteUrl,
      "Tu código se va a completar automáticamente. En la sección «¿Te invitaron a Clover?» solo tenés que tocar «Vincular» antes de tu primera contratación.",
      "",
      "Si necesitás ingresarlo manualmente, mi código es: " + data.code,
    ].join("\n")

    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "Invitación a Clover Digital", text: invitation })
      } else {
        await navigator.clipboard.writeText(invitation)
        setMessage("Invitación completa copiada. Ya podés compartirla.")
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return
      setError(err instanceof Error ? err.message : "No se pudo compartir la invitación.")
    }
  }

  if (loading) {
    return (
      <div className="space-y-3 py-5" aria-label="Cargando Clover Invita">
        <div className="h-20 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />
        <div className="h-28 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />
      </div>
    )
  }

  return (
    <section className="space-y-5 pt-5">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[#eef8f8] p-4 dark:bg-[#0a343d]">
          <p className="text-xs font-medium text-[#39777b] dark:text-[#a9d8d9]">Para tu invitado</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-[#075c68] dark:text-white">15% OFF</p>
          <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">En su primera producción</p>
        </div>
        <div className="rounded-2xl bg-[#f2f5f8] p-4 dark:bg-white/5">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-300">Para vos</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">$10.000</p>
          <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">De crédito para la próxima</p>
        </div>
      </div>

      <p className="text-xs leading-5 text-gray-500 dark:text-gray-400">
        El crédito se acredita cuando la primera producción de tu invitado se entrega y se cobra. Descuento máximo: $15.000.
      </p>

      {!data?.enabled ? (
        <div className="rounded-2xl border border-dashed border-gray-200 p-4 text-sm text-gray-600 dark:border-white/10 dark:text-gray-300">
          <p className="font-semibold text-gray-900 dark:text-white">Muy pronto</p>
          <p className="mt-1">Vas a poder generar tu código y compartir tus invitaciones desde acá.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-gray-200/80 p-4 dark:border-white/10">
              <p className="text-xs text-gray-500 dark:text-gray-400">Crédito disponible</p>
              <p className="mt-1 text-xl font-bold text-gray-900 dark:text-white">
                {money(Number(data.credit_available_ars) || 0)}
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200/80 p-4 dark:border-white/10">
              <p className="text-xs text-gray-500 dark:text-gray-400">Invitaciones</p>
              <p className="mt-1 text-xl font-bold text-gray-900 dark:text-white">
                {data.referrals?.length ?? 0}
              </p>
            </div>
          </div>

          {data.code ? (
            <div className="rounded-2xl border border-[#b9dfe0] bg-white p-4 dark:border-[#28545b] dark:bg-[#06222c]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Tu código personal</p>
                  <p className="mt-1 break-all font-mono text-lg font-bold tracking-wide text-gray-900 dark:text-white">
                    {data.code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyCode()}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-gray-200 px-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/5"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copiar código
                </button>
              </div>

              <button
                type="button"
                onClick={() => void shareInvitation()}
                className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0e5c6e] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0a4d5c] disabled:opacity-50"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                Compartir invitación completa
              </button>
              <p className="mt-2 text-center text-xs leading-5 text-gray-500 dark:text-gray-400">
                Incluye tu enlace, tu código y cómo vincularlo.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-gray-200 p-4 dark:border-white/10">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Generá tu código personal para empezar a invitar.
              </p>
              <button
                type="button"
                onClick={() => void getCode()}
                disabled={working}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0e5c6e] px-4 text-sm font-semibold text-white disabled:opacity-50"
              >
                {working ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
                Generar mi código
              </button>
            </div>
          )}

          <div className="rounded-2xl bg-gray-50 p-4 dark:bg-white/5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#0A9396] dark:bg-white/10">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">¿Te invitaron a Clover?</h3>
                <p className="mt-1 text-xs leading-5 text-gray-500 dark:text-gray-400">
                  Ingresá el código que te compartieron antes de tu primera contratación.
                </p>
              </div>
            </div>

            {data.my_invitation ? (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-3 text-sm font-medium text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                Ya tenés una invitación vinculada.
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  id="invita-code"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  maxLength={32}
                  disabled={working}
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/10 dark:border-white/10 dark:bg-[#001219] dark:text-white"
                  placeholder="Código de invitación"
                  aria-label="Código de invitación"
                />
                <button
                  type="button"
                  onClick={() => void claim()}
                  disabled={working || input.trim().length < 6 || Boolean(data.my_invitation)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#0A9396]/30 bg-white px-4 text-sm font-semibold text-[#087f83] transition hover:bg-[#effafa] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-transparent dark:text-[#72c9ca] dark:hover:bg-white/5"
                >
                  {working ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Vincular código
                </button>
              </div>
            )}
          </div>

          {!!data.referrals?.length && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Tus invitaciones</h3>
                <span className="text-xs text-gray-500 dark:text-gray-400">{data.referrals.length} en total</span>
              </div>
              <div className="divide-y divide-gray-100 rounded-2xl border border-gray-200/80 px-4 dark:divide-white/10 dark:border-white/10">
                {data.referrals.map((referral) => (
                  <div key={referral.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {new Date(referral.linked_at).toLocaleDateString("es-AR")}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Invitación enviada</p>
                    </div>
                    <span className={
                      "shrink-0 rounded-full px-3 py-1 text-xs font-semibold " +
                      (referral.credit_issued
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300")
                    }>
                      {referral.credit_issued ? "Crédito generado" : referral.status === "linked" ? "Pendiente" : referral.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs leading-5 text-gray-500 dark:text-gray-400">
            Invitación válida por 90 días. El crédito dura 6 meses y cubre hasta el 25% de una producción; no se combina con Coins.
          </p>
        </>
      )}

      {message && (
        <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </p>
      )}
    </section>
  )
}
