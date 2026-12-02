"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { ChartNoAxesCombined, Eye, Gift, ArchiveRestore, ArrowUpRight, CircleDollarSign, FolderOpen, GraduationCap, LayoutDashboard, Menu, Settings2, UserRound, Users, X } from "lucide-react"

const groups = [
  { title: "General", items: [{ name: "Inicio", href: "/admin", Icon: LayoutDashboard }] },
  { title: "Operaciones", items: [{ name: "Producciones", href: "/admin/producciones", Icon: FolderOpen }, { name: "Clientes", href: "/admin/clientes", Icon: Users }, { name: "Recuperaciones", href: "/admin/recuperaciones", Icon: ArchiveRestore }, { name: "Actividad", href: "/admin/actividad", Icon: Eye }] },
  { title: "Administración", items: [{ name: "Finanzas", href: "/admin/finanzas", Icon: CircleDollarSign }] },
  { title: "Fidelización", items: [{ name: "Beneficios Clover", href: "/admin/rewards", Icon: Gift }] },
  { title: "Crecimiento", items: [{ name: "Clover Academy", href: "/admin/academy", Icon: GraduationCap }, { name: "Estadísticas", href: "/admin/estadisticas", Icon: ChartNoAxesCombined }] },
  { title: "Sistema", items: [{ name: "Configuración", href: "/admin/configuracion", Icon: Settings2 }] },
]

export default function AdminNavigation() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    if (!open) return
    const handle = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }
    window.addEventListener("keydown", handle)
    return () => window.removeEventListener("keydown", handle)
  }, [open])
  const active = (href: string) => href === "/admin" ? pathname === href : pathname.startsWith(href + "/") || pathname === href || (href === "/admin/academy" && pathname.startsWith("/admin/alumnos/"))
  const current = groups.flatMap(g => g.items).find(item => active(item.href))?.name || "Administración"
  return <>
    <header className="sticky top-0 z-40 flex min-h-16 items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 dark:border-white/10 dark:bg-[#001219] lg:hidden">
      <Link href="/admin" onClick={() => setOpen(false)} className="flex items-center gap-3">
        <span className="rounded-xl bg-[#0e5c6e] p-2 text-white"><LayoutDashboard className="h-5 w-5" /></span>
        <span><strong className="block text-sm text-gray-900 dark:text-white">Clover Admin</strong><span className="block text-xs text-gray-600 dark:text-gray-300">{current}</span></span>
      </Link>
      <button type="button" aria-label={open ? "Cerrar menú" : "Abrir menú"} aria-expanded={open} aria-controls="admin-sidebar" onClick={() => setOpen(!open)} className="rounded-xl border border-gray-300 p-3 text-gray-900 dark:border-white/20 dark:text-white">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
    </header>
    {open && <button type="button" aria-label="Cerrar navegación" onClick={() => setOpen(false)} className="fixed inset-0 top-16 z-40 bg-black/50 lg:hidden" />}
    <aside id="admin-sidebar" className={(open ? "flex" : "hidden") + " fixed bottom-0 left-0 top-16 z-50 w-72 max-w-[85vw] flex-col overflow-y-auto bg-[#001219] p-4 text-white lg:top-0 lg:flex lg:w-64"}>
      <Link href="/admin" onClick={() => setOpen(false)} className="mb-6 hidden items-center gap-3 rounded-xl px-2 py-3 lg:flex">
        <span className="rounded-xl bg-[#0e5c6e] p-3"><LayoutDashboard className="h-5 w-5" /></span>
        <span><strong className="block text-base">Clover Admin</strong><span className="text-xs text-[#b8d8d8]">Panel de gestión</span></span>
      </Link>
      <nav aria-label="Administración" className="flex-1 space-y-5">
        {groups.map(group => <div key={group.title}><p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#b8d8d8]">{group.title}</p><div className="space-y-1">{group.items.map(({name, href, Icon}) => <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active(href) ? "page" : undefined} className={"flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white " + (active(href) ? "bg-[#0e5c6e] text-white" : "text-gray-200 hover:bg-white/10")}><Icon className="h-5 w-5 shrink-0" />{name}</Link>)}</div></div>)}
      </nav>
      <div className="mt-6 space-y-1 border-t border-white/15 pt-4"><Link onClick={() => setOpen(false)} href="/cuenta" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-gray-200 hover:bg-white/10"><UserRound className="h-5 w-5" />Mi cuenta</Link><Link onClick={() => setOpen(false)} href="/" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-gray-200 hover:bg-white/10"><ArrowUpRight className="h-5 w-5" />Ver sitio</Link></div>
    </aside>
  </>
}
