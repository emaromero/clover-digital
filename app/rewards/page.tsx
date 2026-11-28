import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft, Coins, Gift, LockKeyhole } from "lucide-react"
import CloverCoins from "@/components/clover-coins"
import { createClient } from "@/lib/supabase/server"
import CloverInvita from "@/components/clover-invita"

export const metadata = {
  title: "Mis beneficios | Clover Digital",
  robots: { index: false, follow: false },
}

export default async function RewardsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/ingresar?next=%2Frewards")

  return (
    <main className="min-h-screen bg-[#f5fafa] px-4 py-8 dark:bg-[#001219] sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Link href="/cuenta" className="inline-flex items-center gap-2 text-sm font-semibold text-[#0A9396] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Volver a mi cuenta
        </Link>

        <div className="mt-6 rounded-3xl border border-gray-200/70 bg-white p-6 dark:border-white/10 dark:bg-[#06222c] sm:p-9">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0A9396]">Clover Digital</p>
          <h1 className="mt-2 text-2xl font-bold text-gray-900 dark:text-white sm:text-3xl">
            Mis beneficios
          </h1>
          <p className="mt-2 text-sm leading-6 text-gray-500 dark:text-gray-300">
            Tus recomendaciones y recompensas en un solo lugar.
          </p>

          {process.env.CLOVER_COINS_TEST_UI === "true" ? <CloverCoins /> : (
          <section className="mt-7 rounded-2xl border border-gray-200 p-5 dark:border-white/10" aria-labelledby="coins-title">
            <div className="flex items-start gap-3">
              <Coins className="mt-0.5 h-6 w-6 shrink-0 text-[#0A9396]" aria-hidden="true" />
              <div>
                <h2 id="coins-title" className="font-semibold text-gray-900 dark:text-white">Clover Coins</h2>
                <p className="mt-1 text-sm leading-6 text-gray-600 dark:text-gray-300">
                  Estamos preparando la acumulación automática por tus producciones.
                  Los Coins todavía no están habilitados ni se pueden canjear.
                </p>
              </div>
              <LockKeyhole className="ml-auto h-4 w-4 shrink-0 text-gray-400" aria-label="Próximamente" />
            </div>
          </section>
          )}

          <details className="mt-4 rounded-2xl border border-gray-200 p-5 dark:border-white/10">
            <summary className="flex cursor-pointer list-none items-center gap-3 font-semibold text-gray-900 dark:text-white">
              <Gift className="h-5 w-5 text-[#0A9396]" aria-hidden="true" />
              Clover Invita
              <span className="ml-auto text-xs font-medium text-[#0A9396]">Ver beneficios</span>
            </summary>
            <div className="mt-3">
              <CloverInvita />
            </div>
          </details>
        </div>
      </div>
    </main>
  )
}
