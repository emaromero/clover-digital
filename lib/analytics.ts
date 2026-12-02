"use client"

type EventParams = Record<string, string | number | boolean>
declare global {
  interface Window {
    gtag?: (command: "event", eventName: string, parameters?: EventParams) => void
  }
}

const pending: { name: string; params: EventParams }[] = []
let listening = false

function flush() {
  if (typeof window.gtag !== "function") return
  const gtag = window.gtag
  while (pending.length) {
    const event = pending.shift()!
    gtag("event", event.name, event.params)
  }
  window.removeEventListener("clover:analytics-ready", flush)
  listening = false
}

export function trackEvent(eventName: string, parameters: EventParams = {}) {
  if (typeof window === "undefined") return
  if (typeof window.gtag === "function") {
    flush()
    window.gtag("event", eventName, parameters)
    return
  }
  if (pending.length < 100) pending.push({ name: eventName, params: { ...parameters } })
  if (!listening) {
    listening = true
    window.addEventListener("clover:analytics-ready", flush)
  }
}
