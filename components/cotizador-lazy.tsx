"use client"

import { useEffect, useRef, useState, type ComponentType } from "react"
import { useLanguage } from "./language-provider"

export default function CotizadorLazy() {
  const anchor = useRef<HTMLDivElement>(null)
  const [Component, setComponent] = useState<ComponentType | null>(null)
  const [failed, setFailed] = useState(false)
  const pending = useRef(false)
  const { language } = useLanguage()

  function load() {
    if (pending.current) return
    pending.current = true
    setFailed(false)
    import("./cotizador")
      .then((module) => setComponent(() => module.default))
      .catch(() => {
        pending.current = false
        setFailed(true)
      })
  }

  useEffect(() => {
    const node = anchor.current
    if (!node) return

    const onHash = () => {
      if (window.location.hash === "#cotizador") load()
    }
    onHash()
    window.addEventListener("hashchange", onHash)

    const onClick = (event: MouseEvent) => {
      const target = event.target
      if (target instanceof Element && target.closest('a[href="#cotizador"]')) load()
    }
    document.addEventListener("click", onClick)

    let observer: IntersectionObserver | undefined
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          load()
          observer?.disconnect()
        }
      }, { rootMargin: "600px 0px" })
      observer.observe(node)
    } else {
      load()
    }

    return () => {
      observer?.disconnect()
      window.removeEventListener("hashchange", onHash)
      document.removeEventListener("click", onClick)
    }
  }, [])

  return (
    <div ref={anchor} style={{ minHeight: 600 }}>
      {Component ? <Component /> : (
        <section id="cotizador" className="scroll-mt-24 bg-white px-4 py-20 dark:bg-[#001219]">
          <div className="mx-auto max-w-5xl text-center">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white">
              {language === "es" ? "Cotizá tu producción" : "Get a quote"}
            </h2>
            <p className="mt-3 text-gray-600 dark:text-gray-300">
              {language === "es" ? "Personalizá los servicios de tu próxima producción." : "Customize your next production."}
            </p>
            <button type="button" onClick={load} className="mt-6 rounded-xl bg-[#0e5c6e] px-5 py-3 font-semibold text-white">
              {failed ? (language === "es" ? "Reintentar" : "Try again") : (language === "es" ? "Iniciar cotización" : "Start quote")}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
