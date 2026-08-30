import { ArrowRight, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { Link } from "react-router-dom";

function HeroSection() {
  return (
    <section className="relative min-h-[720px] overflow-hidden bg-neutral-950">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(180,130,60,0.3),transparent_38%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(0,0,0,0.92),rgba(0,0,0,0.45))]" />

      <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border border-amber-400/20" />
      <div className="absolute -right-16 -top-16 h-72 w-72 rounded-full border border-amber-400/20" />

      <div className="relative mx-auto grid min-h-[720px] max-w-7xl items-center gap-16 px-6 py-20 lg:grid-cols-2 lg:px-8">
        <div className="max-w-2xl">
          <div className="mb-6 inline-flex items-center gap-2 border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-xs tracking-[0.22em] text-amber-300">
            <Sparkles size={15} />
            THE SIGNATURE COLLECTION
          </div>

          <h1 className="font-serif text-5xl leading-[1.08] text-white sm:text-6xl lg:text-7xl">
            Timeless fashion,
            <span className="mt-2 block italic text-amber-300">
              thoughtfully crafted.
            </span>
          </h1>

          <p className="mt-7 max-w-xl text-base leading-8 text-neutral-300 sm:text-lg">
            Discover distinguished fashion for women, men and children,
            designed for celebrations, modern lifestyles and unforgettable
            moments.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              to="/collections"
              className="inline-flex items-center gap-3 bg-white px-7 py-4 text-sm font-semibold tracking-wide text-neutral-950 transition hover:bg-amber-100"
            >
              Explore Collection
              <ArrowRight size={18} />
            </Link>

            <Link
              to="/new-arrivals"
              className="border border-white/40 px-7 py-4 text-sm font-semibold tracking-wide text-white transition hover:border-white hover:bg-white/10"
            >
              View New Arrivals
            </Link>
          </div>

          <div className="mt-12 grid max-w-2xl gap-5 border-t border-white/15 pt-8 sm:grid-cols-3">
            <div className="flex items-center gap-3 text-neutral-300">
              <Truck className="text-amber-300" size={20} />
              <div>
                <p className="text-xs font-semibold text-white">Free Shipping</p>
                <p className="mt-1 text-[11px]">Above ₹4,999</p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-neutral-300">
              <ShieldCheck className="text-amber-300" size={20} />
              <div>
                <p className="text-xs font-semibold text-white">
                  Secure Payment
                </p>
                <p className="mt-1 text-[11px]">Protected checkout</p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-neutral-300">
              <Sparkles className="text-amber-300" size={20} />
              <div>
                <p className="text-xs font-semibold text-white">
                  Luxury Quality
                </p>
                <p className="mt-1 text-[11px]">Premium craftsmanship</p>
              </div>
            </div>
          </div>
        </div>

        <div className="hidden justify-center lg:flex">
          <div className="relative h-[520px] w-[390px] border border-amber-400/30 p-5">
            <div className="flex h-full items-center justify-center bg-gradient-to-br from-stone-700 via-neutral-900 to-black">
              <div className="text-center">
                <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full border border-amber-300/30">
                  <span className="font-serif text-8xl text-amber-300/40">É</span>
                </div>

                <p className="mt-8 text-xs tracking-[0.35em] text-amber-300">
                CAMPAIGN 2026
                </p>

                <p className="mt-3 text-sm text-neutral-400">
                  Luxury product photography will be added here
                </p>
              </div>
            </div>

            <div className="absolute -bottom-5 -left-5 h-24 w-24 border-b border-l border-amber-400/50" />
            <div className="absolute -right-5 -top-5 h-24 w-24 border-r border-t border-amber-400/50" />
          </div>
        </div>
      </div>
    </section>
  );
}

export default HeroSection;