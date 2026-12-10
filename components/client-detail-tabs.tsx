"use client"
import { useState, type ReactNode } from "react"
import { UserRound, FolderOpen, Wallet, Eye, GraduationCap, ArchiveRestore, Monitor } from "lucide-react"
const tabs = [{id:"general",label:"General",Icon:UserRound},{id:"productions",label:"Producciones",Icon:FolderOpen},{id:"finance",label:"Finanzas",Icon:Wallet},{id:"activity",label:"Actividad",Icon:Eye},{id:"portal",label:"Portal",Icon:Monitor},{id:"academy",label:"Academy",Icon:GraduationCap},{id:"recovery",label:"Recuperaciones",Icon:ArchiveRestore}] as const
type Tab = typeof tabs[number]["id"]
export default function ClientDetailTabs({general,productions,finance,activity,portal,academy,recovery}:Record<Tab,ReactNode>) {
  const [active,setActive] = useState<Tab>("general")
  const panels = {general,productions,finance,activity,portal,academy,recovery}
  return <div className="mt-5 min-w-0"><nav aria-label="Secciones del cliente" className="grid grid-cols-2 gap-2 rounded-2xl border border-gray-200 bg-white p-2 dark:border-white/10 dark:bg-[#06222c] sm:grid-cols-3 xl:grid-cols-7">{tabs.map(({id,label,Icon})=><button key={id} type="button" onClick={()=>setActive(id)} aria-pressed={active===id} className={"flex min-w-0 min-h-11 items-center gap-2 rounded-xl px-2 py-2 text-xs font-semibold sm:text-sm "+(active===id?"bg-[#0e5c6e] text-white":"text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10")}><Icon className="h-4 w-4 shrink-0"/><span>{label}</span></button>)}</nav><div className="min-w-0">{panels[active]}</div></div>
}
