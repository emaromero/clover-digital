"use client"
import { createContext, useContext, useState, type ReactNode } from "react"
import { ClipboardList, FolderOpen, Wallet, Eye, History } from "lucide-react"

type Tab = "general" | "material" | "finance" | "activity" | "history"
const Context = createContext<Tab | null>(null)
export function useProductionTab() { return useContext(Context) }

const tabs = [
  {id:"general", label:"General", Icon:ClipboardList},
  {id:"material", label:"Material", Icon:FolderOpen},
  {id:"finance", label:"Finanzas", Icon:Wallet},
  {id:"activity", label:"Actividad", Icon:Eye},
  {id:"history", label:"Historial", Icon:History},
] as const

export default function ProductionDetailTabs({editor, general, finance, activity, history}: {editor:ReactNode; general:ReactNode; finance:ReactNode; activity:ReactNode; history:ReactNode}) {
  const [tab,setTab] = useState<Tab>("general")
  return <Context.Provider value={tab}>
    <div className="space-y-4">
      <nav aria-label="Secciones de la producción" className="flex flex-wrap gap-2 rounded-2xl border border-gray-200 bg-white p-2 dark:border-white/10 dark:bg-[#06222c]">
        {tabs.map(({id,label,Icon}) => <button key={id} type="button" aria-pressed={tab===id} onClick={()=>setTab(id)} className={"flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold "+(tab===id?"bg-[#0e5c6e] text-white":"text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10")}><Icon className="h-4 w-4"/>{label}</button>)}
      </nav>
      <div hidden={tab!=="general" && tab!=="material"}>{editor}</div>
      <div hidden={tab!=="general"}>{general}</div>
      <div hidden={tab!=="finance"}>{finance}</div>
      <div hidden={tab!=="activity"}>{activity}</div>
      <div hidden={tab!=="history"}>{history}</div>
    </div>
  </Context.Provider>
}
