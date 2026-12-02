import Link from "next/link"
import ClientPortalNavigation from "@/components/client-portal-navigation"
import { redirect } from "next/navigation"
import { ArrowLeft, ChevronDown, Coins, Gift } from "lucide-react"
import CloverCoins from "@/components/clover-coins"
import CloverInvita from "@/components/clover-invita"
import { createClient } from "@/lib/supabase/server"

export const metadata = {
  title: "Mis beneficios | Clover Digital",
  robots: { index: false, follow: false },
}

export default async function RewardsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/ingresar?next=%2Frewards")

  return (
    <main className="min-h-screen bg-[#f4f9f9] pb-[calc(6rem+env(safe-area-inset-bottom))] dark:bg-[#001219] md:pb-8">
      <ClientPortalNavigation active="benefits" />
      <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
        <Link
          href="/cuenta"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#0A9396] transition hover:opacity-75"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Volver a mi cuenta
        </Link>

        <header className="mb-6 mt-7">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0A9396]">Clover Digital · Cuenta</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-950 dark:text-white sm:text-4xl">
            Mis beneficios
          </h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            Tus recompensas y recomendaciones, en un solo lugar.
          </p>
        </header>

        <div className="space-y-3">
          <details open className="group overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-[#06222c]">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 sm:px-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef8f8] text-[#0A9396] dark:bg-[#0a343d]">
                <Coins className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-gray-900 dark:text-white">Clover Coins</span>
                <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
                  Canjeá tus Coins por descuentos en producciones.
                </span>
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-50 text-gray-500 transition group-open:rotate-180 dark:bg-white/5 dark:text-gray-300">
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </span>
            </summary>
            <div className="border-t border-gray-100 px-3 pb-4 dark:border-white/10 sm:px-4">
              <CloverCoins />
            </div>
          </details>

          <details className="group overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-[#06222c]">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 sm:px-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef8f8] text-[#0A9396] dark:bg-[#0a343d]">
                <Gift className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-gray-900 dark:text-white">Clover Invita</span>
                <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
                  15% para tu invitado · $10.000 de crédito para vos.
                </span>
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-50 text-gray-500 transition group-open:rotate-180 dark:bg-white/5 dark:text-gray-300">
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </span>
            </summary>
            <div className="border-t border-gray-100 px-4 pb-5 dark:border-white/10 sm:px-5">
              <CloverInvita />
            </div>
          </details>
        </div>
      </div>
    </main>
  )
}
