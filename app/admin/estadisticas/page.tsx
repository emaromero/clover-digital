import Link from "next/link"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { ArrowUpRight, ChartNoAxesCombined, Camera, Wallet } from "lucide-react"

export default async function AdminStatisticsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/ingresar")
  const {data:role} = await supabase.from("user_roles").select("role").eq("user_id",user.id).maybeSingle()
  if(role?.role!=="admin") redirect("/cuenta")
  return <main className="min-h-screen bg-[#f5fafa] px-4 py-6 text-gray-900 dark:bg-[#001219] dark:text-white sm:px-6 lg:py-10"><div className="mx-auto max-w-5xl space-y-5"><Link href="/admin" className="text-sm font-semibold text-[#0e5c6e] dark:text-teal-300">← Resumen general</Link><header><p className="text-xs font-semibold uppercase tracking-widest text-[#0e5c6e] dark:text-teal-300">Crecimiento</p><h1 className="mt-2 text-3xl font-bold">Estadísticas</h1><p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Accesos a indicadores operativos y comerciales disponibles.</p></header><div className="grid gap-3 sm:grid-cols-2">{[{label:"Producciones",description:"Consultar sesiones, estados y períodos.",href:"/admin/producciones",Icon:Camera},{label:"Finanzas",description:"Cobros, saldos y facturación por período.",href:"/admin/finanzas",Icon:Wallet},{label:"Google Analytics",description:"Consultar el embudo comercial en GA4. Requiere acceso a la cuenta de Analytics.",href:"https://analytics.google.com/",Icon:ChartNoAxesCombined}].map(({label,description,href,Icon})=><Link key={href} href={href} className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#06222c]"><div className="flex items-center justify-between"><Icon className="h-6 w-6 text-[#0e5c6e] dark:text-teal-300"/><ArrowUpRight className="h-4 w-4"/></div><h2 className="mt-3 font-bold">{label}</h2><p className="mt-2 text-sm text-gray-600 dark:text-gray-300">{description}</p></Link>)}</div></div></main>
}
