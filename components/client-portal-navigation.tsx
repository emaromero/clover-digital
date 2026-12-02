import Link from "next/link"
import { House, FolderOpen, Gift, UserRound } from "lucide-react"

export default function ClientPortalNavigation({active}: {active:"home"|"productions"|"benefits"|"profile"}) {
  const items = [{id:"home",label:"Inicio",href:"/cuenta",Icon:House},{id:"productions",label:"Producciones",href:"/cuenta?view=producciones#producciones",Icon:FolderOpen},{id:"benefits",label:"Beneficios",href:"/rewards",Icon:Gift},{id:"profile",label:"Perfil",href:"/cuenta/perfil",Icon:UserRound}] as const
  return <nav aria-label="Navegación del portal" className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-white/10 dark:bg-[#001219] md:sticky md:top-0 md:bottom-auto md:border-b md:border-t-0 md:pb-0"><div className="mx-auto grid max-w-3xl grid-cols-4 gap-1 px-2 py-2">{items.map(({id,label,href,Icon})=><Link key={id} href={href} aria-current={active===id?"page":undefined} className={"flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium sm:text-xs md:flex-row md:gap-2 md:text-sm "+(active===id?"bg-[#e6f3f3] text-[#005f73] dark:bg-[#103b46] dark:text-teal-200":"text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5")}><Icon className="h-5 w-5 shrink-0" aria-hidden="true"/><span>{label}</span></Link>)}</div></nav>
}
