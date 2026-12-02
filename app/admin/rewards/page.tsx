import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import CloverCoins from "@/components/clover-coins"
import { createClient } from "@/lib/supabase/server"
import CloverInvitaAdmin from "@/components/clover-invita-admin"

export const metadata = {
  title: "Administración de beneficios | Clover Digital",
  robots: { index: false, follow: false },
}

export default async function AdminRewardsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/ingresar")
  const { data: role } = await supabase
    .from("user_roles").select("role").eq("user_id", user.id).maybeSingle()
  if (role?.role !== "admin") redirect("/cuenta")

  return (
    <main className="min-h-screen bg-[#f5fafa] px-4 py-8 dark:bg-[#001219] sm:py-12">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-[#0A9396] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Volver a administración
        </Link>
        <div className="mt-6 rounded-2xl border border-gray-200/70 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-[#06222c] sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0A9396]">Solo administración</p>
          <h1 className="mt-2 text-2xl font-bold text-gray-900 dark:text-white sm:text-3xl">Beneficios Clover</h1>
          <p className="mt-2 text-sm leading-6 text-gray-500 dark:text-gray-300">
            Gestioná las recomendaciones de tus clientes sin operaciones técnicas adicionales.
          </p>

          <details open className="mt-4 rounded-2xl border border-gray-200 p-4 dark:border-white/10"><summary className="cursor-pointer font-semibold text-gray-900 dark:text-white">Clover Coins · Administración</summary><div className="mt-3"><CloverCoins admin /></div></details>

          <details className="mt-4 rounded-2xl border border-gray-200 p-4 dark:border-white/10">
            <summary className="cursor-pointer font-semibold text-gray-900 dark:text-white">
              Clover Invita · Administración
            </summary>
            <div className="mt-3">
              <CloverInvitaAdmin />
            </div>
          </details>
        </div>
      </div>
    </main>
  )
}
