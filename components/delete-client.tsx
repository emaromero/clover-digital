"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import { createClient } from "@/lib/supabase/client"

type Props = { id: string; name: string | null; email: string | null }

export default function DeleteClient({ id, name, email }: Props) {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const phrase = `ELIMINAR ${email || id} ${id.slice(0, 8)}`

  async function remove() {
    if (busy || input !== phrase) return
    setBusy(true)
    setError("")
    try {
      const result = await createClient().rpc("admin_delete_client", {
        target_id: id,
        confirmation: input,
      })
      if (result.error) throw result.error
      if (result.data === "deleted") {
        window.location.replace("/admin/clientes")
        return
      }
      setError(result.data === "linked"
        ? "Este cliente tiene producciones, enlaces, cursos o solicitudes de recuperación asociados. No se eliminó."
        : "Cuenta protegida o datos desactualizados. Revisá la ficha.")
    } catch {
      setError("No se pudo confirmar la eliminación. Verificá el listado de clientes antes de reintentar.")
    }
    setBusy(false)
    setInput("")
  }

  return (
    <div className="mt-8 border-t border-red-200 pt-6">
      <Dialog open={open} onOpenChange={(next) => {
        if (busy) return
        setInput("")
        setError("")
        setOpen(next)
      }}>
        <DialogTrigger asChild>
          <button type="button" className="inline-flex items-center gap-2 rounded-xl border border-red-300 px-5 py-3 text-sm font-semibold text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950">
            <Trash2 size={16} /> Eliminar cliente
          </button>
        </DialogTrigger>
        <DialogContent className="max-w-[min(92vw,30rem)]">
          <DialogHeader>
            <DialogTitle className="break-all">¿Eliminar a {name || email || id}?</DialogTitle>
            <DialogDescription>
              Se borrarán la ficha, los datos fiscales y la cuenta de acceso. Esta acción es irreversible.
            </DialogDescription>
          </DialogHeader>
          <label htmlFor="delete-confirmation" className="text-sm">
            Copiá y pegá esta frase para confirmar
          </label>
          <code className="select-all break-all rounded-lg bg-muted p-3 text-sm">{phrase}</code>
          <input id="delete-confirmation" autoComplete="off" spellCheck={false}
            className="min-w-0 rounded-lg border bg-transparent p-3 text-sm"
            value={input} disabled={busy} onChange={(e) => setInput(e.target.value)} />
          {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          <DialogFooter className="gap-2">
            <button type="button" disabled={busy} onClick={() => setOpen(false)} className="px-4 py-3 text-sm">Cancelar</button>
            <button type="button" disabled={busy || input !== phrase} onClick={remove}
              className="rounded-xl bg-red-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-40">
              {busy ? "Eliminando…" : "Eliminar definitivamente"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
