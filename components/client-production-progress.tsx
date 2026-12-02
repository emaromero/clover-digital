import { CheckCircle2, Circle, Clock3 } from "lucide-react"
export default function ClientProductionProgress({status,archived}:{status:string;archived:boolean}) {
  const steps=["Sesión confirmada","Producción realizada","En edición","Entrega"]
  if(status==="cancelled") return <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">Esta producción fue cancelada.</p>
  const index=["confirmed","completed","editing","delivered"].indexOf(status)
  if(archived||status==="archived") return <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">Producción archivada. Consultá las opciones de recuperación de material.</p>
  if(index<0)return null
  return <section aria-label="Estado de la producción" className="mt-5 rounded-2xl border border-gray-200 p-4 dark:border-white/10"><h2 className="text-sm font-semibold">Seguimiento de tu producción</h2><ol className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{steps.map((label,i)=>{const done=i<index||i===index&&status!=="editing";const current=i===index;const Icon=done?CheckCircle2:current?Clock3:Circle;return <li key={label} aria-current={current?"step":undefined} className={"flex items-start gap-2 rounded-xl p-2 text-xs font-medium "+(current?"bg-[#e6f3f3] text-[#005f73] dark:bg-[#103b46] dark:text-teal-200":"text-gray-600 dark:text-gray-300")}><Icon className={"h-5 w-5 shrink-0 "+(done||current?"text-[#0e5c6e] dark:text-teal-300":"text-gray-400")}/><span>{label}{current&&<span className="mt-1 block text-[10px]">Estado actual</span>}</span></li>})}</ol></section>
}
