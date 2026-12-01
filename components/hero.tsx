"use client"

import Image from "next/image"

import { useLanguage } from "./language-provider"

export default function Hero() {
  const {
    t,
  } =
    useLanguage()

  return (
    <section
      id="home"
      className="w-full bg-[#B8D8D8] pt-20 dark:bg-[#004E64]"
    >

      <div className="container mx-auto px-4 py-16 md:py-24">

        <div className="grid items-center gap-8 md:grid-cols-2">

          <div
            className="flex max-w-xl flex-col space-y-6"
          >

            <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
              Clover Digital
            </p>

            <h1 className="text-4xl font-bold leading-tight text-gray-800 dark:text-white md:text-5xl">
              {t(
                "slogan"
              )}
            </h1>

            <p className="text-base leading-relaxed text-gray-700 dark:text-gray-300">
              {t(
                "hero-description"
              )}
            </p>

            <div className="pt-4">

              <a
                href="#cotizador"
                className="inline-block rounded-md bg-gray-900 px-8 py-3 font-medium text-white transition-[color,background-color,transform] hover:bg-black md:hover:scale-105 active:scale-95 motion-reduce:transform-none motion-reduce:transition-none"
              >
                {t(
                  "hero-cta"
                )}
              </a>

            </div>

          </div>

          <div className="flex justify-center">

            <div className="relative h-[400px] w-full md:h-[500px]">

              <Image
                src="https://i.postimg.cc/T1ztnRNc/Default.jpg"
                alt={t(
                  "hero-image-alt"
                )}
                fill
                priority
                fetchPriority="high"
                quality={82}
                sizes="(max-width: 767px) 100vw, 50vw"
                className="object-contain"
              />

            </div>

          </div>

        </div>

      </div>

    </section>
  )
}