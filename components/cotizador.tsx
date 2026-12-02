"use client"

import { useRef, useState, type ReactNode } from "react"

import { ArrowLeft, ArrowRight, Check, CheckCircle2, MapPin, Clock, UserRound, Sparkles, MessageCircle, Building2, House, Warehouse } from "lucide-react"

import { useLanguage } from "./language-provider"
import { trackEvent } from "@/lib/analytics"

const WHATSAPP =
  "5491164473603"

const PRECIOS_TIPOS = [
  [
    70000,
    70000,
    90000,
  ],
  [
    90000,
    90000,
    115000,
  ],
  [
    115000,
    115000,
    140000,
  ],
]

const DRONE_ESTANDAR =
  90000

const DRONE_INTEGRAL =
  130000

const REEL_HABLADO =
  45000

const VIDEO_VERTICAL =
  30000

const VIATICO_BASE =
  20000

const ENTREGA_36 =
  15000

const ENTREGA_24 =
  20000

type ExtraId =
  | "drone_standard"
  | "drone_integral"
  | "reel"
  | "vert"

type ZonaId =
  | "dentro"
  | "fuera"

type EntregaId =
  | "72"
  | "36"
  | "24"

type HoraId =
  | "manana"
  | "mediodia"
  | "tarde"

const COPY = {
  es: {
    title:
      "Cotizá tu producción",

    intro:
      "Armá tu producción en pocos pasos, conocé el valor estimado y enviá tu solicitud por WhatsApp.",

    step:
      "Paso",

    next:
      "Continuar",

    back:
      "Volver",

    typeTitle:
      "Tipo de propiedad",

    typeSubtitle:
      "Elegí la opción que más se parezca a la propiedad que vamos a fotografiar.",

    selectProperty:
      "Elegí el tipo de propiedad para continuar.",

    tipos: [
      {
        n:
          "Propiedad estándar",

        d:
          "Departamentos y PH de tamaño habitual, sin grandes exteriores ni múltiples amenities.",
      },
      {
        n:
          "Propiedad ampliada",

        d:
          "Departamentos grandes, PH y casas con más espacios, terrazas, jardines o sectores adicionales.",
      },
      {
        n:
          "Propiedad grande",

        d:
          "Casas de gran cobertura, múltiples ambientes, exteriores amplios, pileta, quincho o varias plantas.",
      },
    ],

    packageTitle:
      "Elegí un paquete",

    packageSubtitle:
      "Todos los paquetes incluyen fotografía HDR. Si solo necesitás contenido adicional, podés continuar sin elegir paquete.",

    chooseProperty:
      "Elegí primero el tipo de propiedad",

    paquetes: [
      {
        n:
          "Esenciales",

        d:
          "Fotos HDR + video recorrido para portal",
      },
      {
        n:
          "Redes sociales",

        d:
          "Fotos HDR + video vertical para redes",
      },
      {
        n:
          "Completo",

        d:
          "Fotos HDR + video vertical + video recorrido para portal",
      },
    ],

    extrasTitle:
      "Contenido adicional",

    extrasSubtitle:
      "Podés sumar contenido al paquete o contratar determinados servicios de forma independiente.",

    extras: [
      {
        id:
          "drone_standard" as ExtraId,

        n:
          "Drone estándar",

        d:
          "Fotografía aérea + clips de video aéreo de una propiedad.",
      },
      {
        id:
          "drone_integral" as ExtraId,

        n:
          "Producción aérea integral",

        d:
          "Cobertura aérea ampliada de propiedad, terreno, amenities, accesos y entorno.",
      },
      {
        id:
          "reel" as ExtraId,

        n:
          "Reel hablado",

        d:
          "Grabación vertical con micrófono + edición + subtítulos. Máximo 60 segundos.",
      },
      {
        id:
          "vert" as ExtraId,

        n:
          "Video vertical para RRSS",

        d:
          "Grabación + edición de video vertical. Máximo 60 segundos.",
      },
    ],

    specialNote:
      "Desarrollos inmobiliarios, proyectos en pozo y producciones de gran escala se cotizan aparte.",

    droneNote:
      "Las producciones con drone están sujetas a condiciones climáticas, restricciones del espacio aéreo y autorización de la locación cuando corresponda.",

    selectService:
      "Elegí al menos un paquete o servicio adicional para continuar.",

    zoneTitle:
      "Ubicación y entrega",

    zoneSubtitle:
      "Indicá dónde está la propiedad y cuándo necesitás recibir el material.",

    zoneLabel:
      "Ubicación de la propiedad",

    zoneInside:
      "CABA y Corredor Norte",

    zoneInsideDesc:
      "Zona base · sin costo adicional",

    zoneOutside:
  "Fuera de nuestra zona de cobertura",

    zoneOutsideDesc:
      "Viáticos desde $20.000",

    zoneWarning:
      "El adicional de $20.000 es el viático mínimo. El importe final se confirma según distancia, tiempo de traslado y logística de la producción.",

    selectZone:
      "Elegí la ubicación para continuar.",

    deliveryLabel:
      "Plazo de entrega",

    deliverySubtitle:
      "Las entregas prioritarias están sujetas a disponibilidad.",

    delivery72:
      "Estándar",

    delivery72Desc:
      "Hasta 72 hs hábiles",

    delivery36:
      "Prioritaria",

    delivery36Desc:
      "Hasta 36 hs",

    delivery24:
      "Express",

    delivery24Desc:
      "Hasta 24 hs",

    noExtra:
      "Sin costo adicional",

    dataTitle:
      "Tus datos",

    dataSubtitle:
      "Completá los datos para enviar la solicitud.",

    name:
      "Nombre y apellido",

    company:
      "Inmobiliaria o empresa",

    address:
      "Dirección de la propiedad",

    date:
      "Fecha preferida",

    time:
      "Franja horaria preferida",

    horas: {
      manana:
        "Mañana",

      mediodia:
        "Mediodía",

      tarde:
        "Tarde",
    },

    summary:
      "Resumen de tu producción",

    estimatedTotal:
      "Total estimado",

    request:
      "Solicitar reserva",

    included:
      "Sin cargo",

    travelSummary:
      "Viáticos por zona extendida",

    standardDeliverySummary:
      "Entrega estándar · hasta 72 hs hábiles",

    priorityDeliverySummary:
      "Entrega prioritaria · hasta 36 hs",

    expressDeliverySummary:
      "Entrega express · hasta 24 hs",

    whatsappHello:
      "¡Hola Clover Digital! Quiero solicitar una reserva.",

    whatsappTotal:
      "Total estimado",

    whatsappName:
      "Nombre",

    whatsappCompany:
      "Empresa",

    whatsappAddress:
      "Dirección",

    whatsappZone:
      "Zona",

    whatsappDate:
      "Fecha preferida",

    whatsappTime:
      "Horario preferido",

    whatsappDelivery:
      "Entrega",

    toCoordinate:
      "a coordinar",

    travelWhatsappNote:
      "Importante: el viático indicado es el mínimo. El importe final queda sujeto a confirmación según distancia, tiempo de traslado y logística.",
  },

  en: {
    title:
      "Get a quote",

    intro:
      "Build your production in a few steps, see the estimated price and send your request via WhatsApp.",

    step:
      "Step",

    next:
      "Continue",

    back:
      "Back",

    typeTitle:
      "Property type",

    typeSubtitle:
      "Choose the option that best matches the property.",

    selectProperty:
      "Choose the property type to continue.",

    tipos: [
      {
        n:
          "Standard property",

        d:
          "Apartments and PH units of standard size, without large outdoor areas or multiple amenities.",
      },
      {
        n:
          "Expanded property",

        d:
          "Large apartments, PH units and houses with terraces, gardens or additional areas.",
      },
      {
        n:
          "Large property",

        d:
          "Large houses with multiple rooms, extensive outdoor areas, pool, barbecue area or several floors.",
      },
    ],

    packageTitle:
      "Choose a package",

    packageSubtitle:
      "All packages include HDR photography. If you only need additional content, you can continue without a package.",

    chooseProperty:
      "Choose the property type first",

    paquetes: [
      {
        n:
          "Essentials",

        d:
          "HDR photos + walkthrough video for real estate portals",
      },
      {
        n:
          "Social media",

        d:
          "HDR photos + vertical video for social media",
      },
      {
        n:
          "Complete",

        d:
          "HDR photos + vertical video + walkthrough video",
      },
    ],

    extrasTitle:
      "Additional content",

    extrasSubtitle:
      "Add content to a package or book selected services separately.",

    extras: [
      {
        id:
          "drone_standard" as ExtraId,

        n:
          "Standard drone",

        d:
          "Aerial photography + aerial video clips for one property.",
      },
      {
        id:
          "drone_integral" as ExtraId,

        n:
          "Full aerial production",

        d:
          "Extended aerial coverage of the property, lot, amenities, access points and surroundings.",
      },
      {
        id:
          "reel" as ExtraId,

        n:
          "Talking reel",

        d:
          "Vertical recording with microphone + editing + subtitles. Maximum 60 seconds.",
      },
      {
        id:
          "vert" as ExtraId,

        n:
          "Vertical social media video",

        d:
          "Vertical video recording + editing. Maximum 60 seconds.",
      },
    ],

    specialNote:
      "Real estate developments, off-plan projects and large-scale productions are quoted separately.",

    droneNote:
      "Drone productions are subject to weather conditions, airspace restrictions and location authorization when required.",

    selectService:
      "Choose at least one package or additional service to continue.",

    zoneTitle:
      "Location and delivery",

    zoneSubtitle:
      "Tell us where the property is located and when you need the content.",

    zoneLabel:
      "Property location",

    zoneInside:
      "CABA and North Corridor",

    zoneInsideDesc:
      "Base service area · no additional charge",

    zoneOutside:
  "Outside our service area",

    zoneOutsideDesc:
      "Travel fee from ARS 20,000",

    zoneWarning:
      "ARS 20,000 is the minimum travel fee. Final pricing is confirmed according to distance, travel time and production logistics.",

    selectZone:
      "Choose the location to continue.",

    deliveryLabel:
      "Delivery time",

    deliverySubtitle:
      "Priority delivery is subject to availability.",

    delivery72:
      "Standard",

    delivery72Desc:
      "Within 72 business hours",

    delivery36:
      "Priority",

    delivery36Desc:
      "Within 36 hours",

    delivery24:
      "Express",

    delivery24Desc:
      "Within 24 hours",

    noExtra:
      "No additional charge",

    dataTitle:
      "Your information",

    dataSubtitle:
      "Complete your information to send the request.",

    name:
      "Full name",

    company:
      "Real estate agency or company",

    address:
      "Property address",

    date:
      "Preferred date",

    time:
      "Preferred time",

    horas: {
      manana:
        "Morning",

      mediodia:
        "Midday",

      tarde:
        "Afternoon",
    },

    summary:
      "Production summary",

    estimatedTotal:
      "Estimated total",

    request:
      "Request booking",

    included:
      "Included",

    travelSummary:
      "Extended-area travel fee",

    standardDeliverySummary:
      "Standard delivery · within 72 business hours",

    priorityDeliverySummary:
      "Priority delivery · within 36 hours",

    expressDeliverySummary:
      "Express delivery · within 24 hours",

    whatsappHello:
      "Hi Clover Digital! I'd like to request a booking.",

    whatsappTotal:
      "Estimated total",

    whatsappName:
      "Name",

    whatsappCompany:
      "Company",

    whatsappAddress:
      "Address",

    whatsappZone:
      "Area",

    whatsappDate:
      "Preferred date",

    whatsappTime:
      "Preferred time",

    whatsappDelivery:
      "Delivery",

    toCoordinate:
      "to be arranged",

    travelWhatsappNote:
      "Important: the displayed travel fee is the minimum. Final pricing is subject to confirmation depending on distance, travel time and logistics.",
  },
}


const money = (n: number) => "$" + n.toLocaleString("es-AR")
const prices: Record<ExtraId, number> = { drone_standard: DRONE_ESTANDAR, drone_integral: DRONE_INTEGRAL, reel: REEL_HABLADO, vert: VIDEO_VERTICAL }
const deliveryPrices: Record<EntregaId, number> = { "72": 0, "36": ENTREGA_36, "24": ENTREGA_24 }
const field = "mt-1 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0e5c6e] dark:border-gray-600 dark:bg-[#001219] dark:text-white"
const primary = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0e5c6e] px-5 py-3 font-semibold text-white hover:bg-[#004e64] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0e5c6e] disabled:opacity-50"
const muted = "text-sm text-gray-600 dark:text-gray-300"
const panel = "rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-600 dark:bg-[#06222c] md:p-6"

function Option({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-pressed={selected} onClick={onClick} className={"flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0e5c6e] " + (selected ? "border-[#0e5c6e] bg-[#edf7f7] dark:border-[#72c5d4] dark:bg-[#103b46]" : "border-gray-200 bg-white hover:border-[#0e5c6e] dark:border-gray-600 dark:bg-[#06222c]")}>
    <span className="min-w-0 flex-1">{children}</span>
    <span aria-hidden="true" className={"mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border " + (selected ? "border-[#0e5c6e] bg-[#0e5c6e] text-white dark:border-[#72c5d4]" : "border-gray-500")}>{selected && <Check className="h-3.5 w-3.5" />}</span>
  </button>
}

export default function Cotizador() {
  const { language } = useLanguage()
  const c = COPY[language]
  const es = language === "es"
  const tr = (a: string, b: string) => es ? a : b
  const topRef = useRef<HTMLDivElement>(null)
  const started = useRef(false)
  const [step, setStep] = useState(1)
  const [tipo, setTipo] = useState<number | null>(null)
  const [paq, setPaq] = useState<number | null>(null)
  const [extras, setExtras] = useState<ExtraId[]>([])
  const [zona, setZona] = useState<ZonaId | null>(null)
  const [entrega, setEntrega] = useState<EntregaId>("72")
  const [hora, setHora] = useState<HoraId | null>(null)
  const [f, setF] = useState({ nombre: "", empresa: "", dir: "", fecha: "", nota: "" })
  const [warning, setWarning] = useState("")
  const [undo, setUndo] = useState<{ paq: number | null; extras: ExtraId[]; entrega: EntregaId; kind: string; delta: number } | null>(null)
  const [details, setDetails] = useState(false)
  const packagePrice = tipo !== null && paq !== null ? PRECIOS_TIPOS[tipo][paq] : 0
  const subtotal = packagePrice + extras.reduce((sum, id) => sum + prices[id], 0)
  const total = subtotal + (zona === "fuera" ? VIATICO_BASE : 0) + (subtotal ? deliveryPrices[entrega] : 0)
  const zoneText = zona === "dentro" ? c.zoneInside : zona === "fuera" ? c.zoneOutside : c.toCoordinate
  const deliveryText = entrega === "72" ? c.standardDeliverySummary : entrega === "36" ? c.priorityDeliverySummary : c.expressDeliverySummary
  const hourText = hora ? c.horas[hora] : c.toCoordinate
  const rows: [string, number][] = [
    ...(paq !== null && tipo !== null ? [[c.paquetes[paq].n + " · " + c.paquetes[paq].d, packagePrice] as [string, number]] : []),
    ...c.extras.filter(x => extras.includes(x.id)).map(x => [x.n, prices[x.id]] as [string, number]),
    ...(zona ? [[zona === "fuera" ? c.travelSummary : c.zoneInside, zona === "fuera" ? VIATICO_BASE : 0] as [string, number]] : []),
    ...(subtotal ? [[deliveryText, deliveryPrices[entrega]] as [string, number]] : []),
  ]
  const steps = [c.typeTitle, tr("Paquetes y adicionales", "Packages and extras"), c.zoneTitle, c.dataTitle]
  const icons = [Building2, House, Warehouse]
  const deliveries = [
    { id: "72" as EntregaId, n: c.delivery72, d: c.delivery72Desc },
    { id: "36" as EntregaId, n: c.delivery36, d: c.delivery36Desc },
    { id: "24" as EntregaId, n: c.delivery24, d: c.delivery24Desc },
  ]
  const today = new Date()
  const minDate = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-")
  const dateText = f.fecha ? f.fecha.split("-").reverse().join("/") : c.toCoordinate

  function start() {
    if (!started.current) {
      started.current = true
      trackEvent("quote_start", { version: "2" })
    }
  }
  function selectType(i: number) {
    start()
    if (tipo !== i) { setTipo(i); setPaq(null); setUndo(null) }
    setWarning("")
    trackEvent("quote_property_select", { property_type: i + 1 })
  }
  function choosePackage(i: number) {
    setPaq(paq === i ? null : i)
    setUndo(null)
    setWarning("")
    trackEvent("quote_package_select", { package_id: paq === i ? "none" : ["essentials", "social", "complete"][i] })
  }
  function toggleExtra(id: ExtraId) {
    setExtras(old => old.includes(id) ? old.filter(x => x !== id) : [...old.filter(x => !(id === "drone_standard" && x === "drone_integral") && !(id === "drone_integral" && x === "drone_standard")), id])
    setUndo(null)
    setWarning("")
    trackEvent("quote_extra_toggle", { extra_id: id, selected: !extras.includes(id) })
  }
  function navigate(n: number) {
    setWarning("")
    setStep(n)
    setDetails(false)
    if (n < 5) setUndo(null)
    requestAnimationFrame(() => {
      topRef.current?.scrollIntoView({ block: "start", behavior: "instant" })
      topRef.current?.focus({ preventScroll: true })
    })
  }
  function next() {
    if (step === 1 && tipo === null) return setWarning(c.selectProperty)
    if (step === 2 && !subtotal) return setWarning(c.selectService)
    if (step === 3 && !zona) return setWarning(c.selectZone)
    if (step === 4 && (!f.nombre.trim() || !f.dir.trim())) return setWarning(tr("Completá tu nombre y la dirección de la propiedad.", "Enter your name and the property address."))
    if (step === 4 && f.fecha && f.fecha < minDate) return setWarning(tr("Elegí una fecha de hoy en adelante.", "Choose today or a future date."))
    trackEvent("quote_step_complete", { step_number: step, value: total, currency: "ARS" })
    if (step === 4) trackEvent("quote_complete", { value: total, currency: "ARS", package_id: paq === null ? "none" : ["essentials", "social", "complete"][paq] })
    navigate(step + 1)
  }

  const recommendation = (() => {
    if (tipo !== null && (paq === 0 || paq === 1) && !(paq === 0 && extras.includes("vert"))) {
      const delta = PRECIOS_TIPOS[tipo][2] - PRECIOS_TIPOS[tipo][paq]
      return { kind: "complete", delta, title: tr("Una propiedad. Todos tus canales.", "One property. Every channel."), description: paq === 0 ? tr("Sumá un video vertical para redes sociales y accedé al paquete Completo.", "Add a vertical social video with the Complete package.") : tr("Sumá un video recorrido para portales y accedé al paquete Completo.", "Add a walkthrough video with the Complete package.") }
    }
    if (extras.includes("drone_standard")) return { kind: "drone_integral", delta: DRONE_INTEGRAL - DRONE_ESTANDAR, title: tr("Ampliá la mirada aérea", "Expand your aerial coverage"), description: c.extras[1].d }
    if (paq === 2 && !extras.includes("drone_integral") && !extras.includes("drone_standard")) return { kind: "drone_standard", delta: DRONE_ESTANDAR, title: tr("Mostrá la propiedad desde el aire", "Show the property from above"), description: c.extras[0].d }
    if (entrega === "72") return { kind: "priority", delta: ENTREGA_36, title: tr("Recibí tu material antes", "Receive your content sooner"), description: tr("Entrega prioritaria hasta 36 hs, sujeta a disponibilidad.", "Priority delivery within 36 hours, subject to availability.") }
    return null
  })()

  function applyRecommendation() {
    if (!recommendation) return
    const { kind, delta } = recommendation
    setUndo({ paq, extras, entrega, kind, delta })
    if (kind === "complete") setPaq(2)
    else if (kind === "drone_integral") setExtras(old => [...old.filter(x => x !== "drone_standard"), "drone_integral"])
    else if (kind === "drone_standard") setExtras(old => [...old, "drone_standard"])
    else if (kind === "priority") setEntrega("36")
    trackEvent("quote_upgrade_accept", { upgrade_type: kind, value: delta, currency: "ARS", placement: step === 5 ? "final" : "packages" })
  }
  function removeRecommendation() {
    if (!undo) return
    setPaq(undo.paq); setExtras(undo.extras); setEntrega(undo.entrega)
    trackEvent("quote_upgrade_remove", { upgrade_type: undo.kind, value: undo.delta, currency: "ARS" })
    setUndo(null)
  }
  function send() {
    if (!subtotal || tipo === null || !zona || !f.nombre.trim() || !f.dir.trim()) return
    const message = [c.whatsappHello, "", c.whatsappName + ": " + f.nombre.trim(), c.whatsappCompany + ": " + (f.empresa.trim() || "-"), c.whatsappAddress + ": " + f.dir.trim(), c.whatsappDate + ": " + dateText, c.whatsappTime + ": " + hourText, "", c.tipos[tipo].n, ...rows.map(([label, amount]) => "• " + label + ": " + (amount ? money(amount) : c.included)), c.whatsappZone + ": " + zoneText, "", c.whatsappTotal + ": " + money(total), ...(f.nota.trim() ? [tr("Observaciones", "Notes") + ": " + f.nota.trim()] : []), ...(zona === "fuera" ? [c.travelWhatsappNote] : [])].join("\n")
    const data = { value: total, currency: "ARS", services: extras.length + (paq !== null ? 1 : 0), zone: zona, delivery: entrega, drone_type: extras.includes("drone_integral") ? "integral" : extras.includes("drone_standard") ? "standard" : "none", package_id: paq === null ? "none" : ["essentials", "social", "complete"][paq] }
    trackEvent("quote_request", data)
    window.open("https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(message), "_blank", "noopener,noreferrer")
  }

  const summary = <div className={panel + " space-y-3"}>
    <h3 className="font-semibold">{c.summary}</h3>
    {tipo !== null && <p className={muted}>{c.tipos[tipo].n}</p>}
    {rows.map(([label, amount], i) => <div key={i} className="flex items-start justify-between gap-3 text-sm"><span className="min-w-0">{label}</span><strong className="shrink-0">{amount ? money(amount) : c.included}</strong></div>)}
    <div className="border-t border-gray-200 pt-3 dark:border-gray-600"><p className={muted}>{c.estimatedTotal}</p><p className="text-3xl font-bold text-[#0e5c6e] dark:text-[#72c5d4]" aria-live="polite">{money(total)}</p></div>
    {zona === "fuera" && <p className={muted}>{c.zoneWarning}</p>}
  </div>

  return (
    <section id="cotizador" className="scroll-mt-24 bg-white px-4 pb-28 pt-16 text-gray-900 dark:bg-[#001219] dark:text-white md:pb-20 md:pt-24">
      <div ref={topRef} tabIndex={-1} className="mx-auto max-w-6xl scroll-mt-24 outline-none">
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-widest text-[#0e5c6e] dark:text-[#72c5d4]">CLOVER DIGITAL</p>
          <h2 className="mt-2 text-3xl font-bold md:text-4xl">{c.title}</h2>
          <p className={"mt-3 " + muted}>{c.intro}</p>
        </div>
        <div className="mx-auto mb-5 max-w-3xl">
          <div className="flex justify-between text-sm font-medium"><span>{step === 5 ? tr("Cotización lista", "Quote ready") : c.step + " " + step + "/4"}</span><span>{Math.min(step, 4) * 25}%</span></div>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {steps.map((label, i) => <button key={i} type="button" disabled={i + 1 >= step} onClick={() => navigate(i + 1)} aria-current={step === i + 1 ? "step" : undefined} className="min-w-0 text-left"><span className={"block h-2 rounded-full " + (i < step ? "bg-[#0e5c6e] dark:bg-[#72c5d4]" : "bg-gray-200 dark:bg-gray-700")} /><span className="mt-2 hidden text-xs text-gray-600 dark:text-gray-300 sm:block">{label}</span></button>)}
          </div>
        </div>
        {step < 5 && <div className="sticky top-20 z-30 mb-4 flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm dark:border-gray-600 dark:bg-[#06222c] lg:hidden"><span className={muted}>{step === 1 ? tr("Producción desde", "Production from") : c.estimatedTotal}</span><strong className="text-xl text-[#0e5c6e] dark:text-[#72c5d4]" aria-live="polite">{step === 1 ? (tipo === null ? "—" : money(PRECIOS_TIPOS[tipo][0])) : money(total)}</strong></div>}
        <div className={"grid gap-5 " + (step < 5 ? "lg:grid-cols-[minmax(0,1fr)_320px]" : "mx-auto max-w-3xl")}>
          <div className="min-w-0 space-y-5 rounded-3xl border border-gray-200 bg-[#f8fbfb] p-4 dark:border-gray-600 dark:bg-[#06222c] md:p-8">
            {step === 1 && <>
              <h3 className="text-2xl font-bold">{c.typeTitle}</h3><p className={muted}>{c.typeSubtitle}</p>
              <div className="grid gap-3">{c.tipos.map((item, i) => { const Icon = icons[i]; return <Option key={i} selected={tipo === i} onClick={() => selectType(i)}><span className="flex items-center gap-2 font-semibold"><Icon className="h-5 w-5 text-[#0e5c6e] dark:text-[#72c5d4]" />{item.n}</span><span className={"mt-2 block " + muted}>{item.d}</span><span className="mt-3 block font-bold text-[#0e5c6e] dark:text-[#72c5d4]">{tr("Desde", "From")} {money(PRECIOS_TIPOS[i][0])}</span></Option> })}</div>
            </>}
            {step === 2 && tipo !== null && <>
              <h3 className="text-2xl font-bold">{tr("Personalizá tu producción", "Customize your production")}</h3><p className={muted}>{c.tipos[tipo].n} · {c.packageSubtitle}</p>
              <div className="grid gap-3">{c.paquetes.map((item, i) => <Option key={i} selected={paq === i} onClick={() => choosePackage(i)}>{i === 2 && <span className="mb-2 block text-xs font-semibold text-[#0e5c6e] dark:text-[#72c5d4]">{tr("Todos tus canales", "All your channels")}</span>}<span className="block text-lg font-bold">{item.n}</span><span className={"mt-1 block " + muted}>{item.d}</span><span className="mt-3 block text-xl font-bold text-[#0e5c6e] dark:text-[#72c5d4]">{money(PRECIOS_TIPOS[tipo][i])}</span></Option>)}</div>
              {recommendation?.kind === "complete" && !undo && <div className={panel + " space-y-2"}><p className="flex items-center gap-2 font-semibold"><Sparkles className="h-5 w-5" />{tr("Mejorá tu producción", "Upgrade your production")}</p><p className={muted}>{recommendation.description}</p><button type="button" className={primary} onClick={applyRecommendation}>{tr("Pasar al Completo", "Upgrade to Complete")} · +{money(recommendation.delta)}</button></div>}
              {undo?.kind === "complete" && <button type="button" className="text-sm font-semibold underline" onClick={removeRecommendation}>{tr("Deshacer mejora", "Undo upgrade")}</button>}
              <h3 className="text-xl font-bold">{c.extrasTitle}</h3><p className={muted}>{c.extrasSubtitle}</p>
              <div className="grid gap-3">{c.extras.map(item => <Option key={item.id} selected={extras.includes(item.id)} onClick={() => toggleExtra(item.id)}><span className="block font-semibold">{item.n}</span><span className={"mt-1 block " + muted}>{item.d}</span><span className="mt-2 block font-bold text-[#0e5c6e] dark:text-[#72c5d4]">+{money(prices[item.id])}</span></Option>)}</div>
              <p className={muted}>{c.specialNote}</p>
              {(extras.includes("drone_integral") || extras.includes("drone_standard")) && <p className={muted}>{c.droneNote}</p>}
            </>}
            {step === 3 && <>
              <h3 className="text-2xl font-bold">{c.zoneTitle}</h3>
              <details className={panel}><summary className="cursor-pointer font-semibold">{c.summary} · {money(subtotal)}</summary><p className={"mt-2 " + muted}>{tipo !== null && c.tipos[tipo].n} · {paq !== null && c.paquetes[paq].n} {extras.map(id => c.extras.find(x => x.id === id)?.n).join(" · ")}</p></details>
              <h4 className="flex items-center gap-2 font-semibold"><MapPin className="h-5 w-5" />{tr("¿Dónde está la propiedad?", "Where is the property?")}</h4>
              <Option selected={zona === "dentro"} onClick={() => {setZona("dentro"); setWarning("")}}><strong className="block">{c.zoneInside}</strong><span className={muted}>{c.zoneInsideDesc}</span></Option>
              <Option selected={zona === "fuera"} onClick={() => {setZona("fuera"); setWarning("")}}><strong className="block">{c.zoneOutside}</strong><span className={"block " + muted}>{tr("Ubicaciones fuera de CABA y Corredor Norte.", "Locations outside CABA and the North Corridor.")}</span><span className="mt-2 block font-semibold">{c.zoneOutsideDesc}</span></Option>
              {zona === "fuera" && <p className={muted}>{c.zoneWarning}</p>}
              <h4 className="flex items-center gap-2 font-semibold"><Clock className="h-5 w-5" />{c.deliveryLabel}</h4>
              {deliveries.map(d => <Option key={d.id} selected={entrega === d.id} onClick={() => setEntrega(d.id)}><strong className="block">{d.n}</strong><span className={"block " + muted}>{d.d}</span><span className="mt-2 block font-semibold">{deliveryPrices[d.id] ? "+" + money(deliveryPrices[d.id]) : c.included}</span></Option>)}
              <p className={muted}>{c.deliverySubtitle}</p>
            </>}
            {step === 4 && <>
              <h3 className="text-2xl font-bold">{tr("¡Ya casi estamos!", "Almost there!")}</h3><p className={muted}>{c.dataSubtitle}</p>
              <details className="lg:hidden"><summary className="cursor-pointer font-semibold">{c.summary}</summary><div className="mt-2">{summary}</div></details>
              <h4 className="flex items-center gap-2 font-semibold"><UserRound className="h-5 w-5" />{c.dataTitle}</h4>
              <form id="quote-details" className="grid gap-4" onSubmit={e => { e.preventDefault(); next() }}>
                <label className="text-sm font-medium">{c.name} *<input className={field} required autoComplete="name" maxLength={120} value={f.nombre} onChange={e => setF({...f, nombre: e.target.value})} /></label>
                <label className="text-sm font-medium">{c.company} ({tr("opcional", "optional")})<input className={field} autoComplete="organization" maxLength={120} value={f.empresa} onChange={e => setF({...f, empresa: e.target.value})} /></label>
                <h4 className="flex items-center gap-2 font-semibold"><MapPin className="h-5 w-5" />{tr("Datos de la propiedad", "Property details")}</h4>
                <label className="text-sm font-medium">{c.address} *<input className={field} required maxLength={250} value={f.dir} onChange={e => setF({...f, dir: e.target.value})} placeholder={tr("Calle, altura y localidad", "Street, number and city")} /></label>
                <label className="text-sm font-medium">{c.date} ({tr("opcional", "optional")})<input type="date" min={minDate} className={field} value={f.fecha} onChange={e => setF({...f, fecha: e.target.value})} /></label>
                <fieldset><legend className="mb-2 text-sm font-medium">{c.time}</legend><div className="grid grid-cols-2 gap-2">{([{id:"manana",label:c.horas.manana,range:"09–12 hs"},{id:"mediodia",label:c.horas.mediodia,range:"12–15 hs"},{id:"tarde",label:c.horas.tarde,range:"15–18 hs"},{id:null,label:tr("A coordinar","Flexible"),range:tr("Tengo flexibilidad","I am flexible")}] as {id:HoraId|null;label:string;range:string}[]).map(h => <Option key={h.id || "flex"} selected={hora === h.id} onClick={() => setHora(h.id)}><strong className="block text-sm">{h.label}</strong><span className="block text-xs text-gray-600 dark:text-gray-300">{h.range}</span></Option>)}</div></fieldset>
                <p className={muted}>{tr("Fecha y horario sujetos a disponibilidad.", "Date and time subject to availability.")}</p>
                <label className="text-sm font-medium">{tr("Observaciones (opcional)", "Notes (optional)")}<textarea className={field} rows={3} maxLength={600} value={f.nota} onChange={e => setF({...f, nota: e.target.value})} /></label>
              </form>
            </>}
            {step === 5 && <>
              <div className="space-y-2 text-center"><CheckCircle2 className="mx-auto h-14 w-14 text-[#0e5c6e] dark:text-[#72c5d4]" /><h3 className="text-2xl font-bold">{tr("¡Tu cotización está lista!", "Your quote is ready!")}</h3><p className={muted}>{f.nombre.trim().split(/\s+/)[0]}, {tr("estás a un paso de coordinar tu producción.", "you are one step away from scheduling your production.")}</p></div>
              <div className={panel + " space-y-2"}><h4 className="font-bold">{tr("Tu próxima producción", "Your next production")}</h4>{f.empresa.trim() && <p className={muted}>{f.empresa}</p>}<p className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 shrink-0" />{f.dir}</p><p className={muted}>{c.date}: {dateText} · {hourText}</p></div>
              {summary}
              {undo ? <div className={panel + " space-y-2"}><p className="flex items-center gap-2 font-bold"><CheckCircle2 className="h-5 w-5" />{tr("Mejora incorporada", "Upgrade added")}</p><p className={muted}>{tr("Tu presupuesto se actualizó automáticamente.", "Your quote has been updated automatically.")}</p><button type="button" onClick={removeRecommendation} className="text-sm font-semibold underline">{tr("Quitar mejora", "Remove upgrade")}</button></div> : recommendation && <div className={panel + " space-y-3 border-[#0e5c6e]"}><p className="flex items-center gap-2 text-sm font-semibold text-[#0e5c6e] dark:text-[#72c5d4]"><Sparkles className="h-5 w-5" />{tr("Recomendado para tu producción", "Recommended for your production")}</p><h4 className="text-lg font-bold">{recommendation.title}</h4><p className={muted}>{recommendation.description}</p><p className="text-2xl font-bold text-[#0e5c6e] dark:text-[#72c5d4]">+{money(recommendation.delta)}</p>{recommendation.kind === "complete" && paq === 0 && recommendation.delta < VIDEO_VERTICAL && <p className={muted}>{tr("Ahorrás", "Save")} {money(VIDEO_VERTICAL - recommendation.delta)} {tr("frente al video vertical por separado.", "compared with a separate vertical video.")}</p>}<button type="button" className={primary + " w-full"} onClick={applyRecommendation}>{recommendation.kind === "complete" ? tr("Mejorar al paquete Completo", "Upgrade to Complete") : tr("Incorporar mejora", "Add upgrade")}</button><p className={muted}>{tr("Opcional. Podés conservar tu selección actual.", "Optional. You can keep your current selection.")}</p></div>}
              <div className="space-y-2"><h4 className="font-semibold">{tr("¿Qué sucede ahora?", "What happens next?")}</h4><p className={muted}>{tr("1. Envianos tu solicitud por WhatsApp.", "1. Send your request via WhatsApp.")}</p><p className={muted}>{tr("2. Confirmamos disponibilidad y detalles.", "2. We confirm availability and details.")}</p><p className={muted}>{tr("3. Realizamos tu producción.", "3. We carry out your production.")}</p></div>
              <div className="border-t border-gray-200 pt-4 dark:border-gray-600"><p className={muted}>{c.estimatedTotal}</p><p className="mb-4 text-3xl font-bold text-[#0e5c6e] dark:text-[#72c5d4]" aria-live="polite">{money(total)}</p><button type="button" onClick={send} className={primary + " w-full"}><MessageCircle className="h-5 w-5" />{tr("Coordinar por WhatsApp", "Schedule via WhatsApp")}</button><p className={"mt-2 text-center " + muted}>{tr("Sin pago ni compromiso en esta instancia. Reserva sujeta a confirmación.", "No payment or commitment at this stage. Booking subject to confirmation.")}</p></div>
              <button type="button" onClick={() => setDetails(!details)} aria-expanded={details} className="text-sm font-semibold underline">{tr("Condiciones de la producción", "Production conditions")}</button>
              {details && <div className="space-y-2"><p className={muted}>{c.droneNote}</p><p className={muted}>{c.deliverySubtitle}</p>{zona === "fuera" && <p className={muted}>{c.zoneWarning}</p>}</div>}
              <button type="button" onClick={() => navigate(4)} className="flex items-center gap-2 text-sm font-semibold"><ArrowLeft className="h-4 w-4" />{tr("Modificar cotización", "Edit quote")}</button>
            </>}
            {warning && <p role="alert" className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{warning}</p>}
            {step < 5 && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4 dark:border-gray-600">{step > 1 ? <button type="button" onClick={() => navigate(step - 1)} className="flex min-h-12 items-center gap-2 text-sm font-semibold"><ArrowLeft className="h-4 w-4" />{c.back}</button> : <span />}{step === 4 ? <button type="submit" form="quote-details" className={primary}>{tr("Finalizar cotización", "Finish quote")}<ArrowRight className="h-4 w-4" /></button> : <button type="button" onClick={next} className={primary}>{c.next}<ArrowRight className="h-4 w-4" /></button>}</div>}
          </div>
          {step < 5 && <aside className="hidden h-fit lg:sticky lg:top-24 lg:block">{step === 1 ? <div className={panel}><p className={muted}>{tr("Producción desde", "Production from")}</p><p className="text-3xl font-bold text-[#0e5c6e] dark:text-[#72c5d4]">{tipo === null ? "—" : money(PRECIOS_TIPOS[tipo][0])}</p></div> : summary}</aside>}
        </div>
        <p className={"mt-4 text-center " + muted}>{tr("Sin compromiso de contratación.", "No booking commitment.")}</p>
      </div>
    </section>
  )
}
