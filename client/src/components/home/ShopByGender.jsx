import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

const categories = [
  {
    name: "Women",
    subtitle: "Refined elegance",
    path: "/women",
    gradient: "from-rose-950 via-stone-900 to-neutral-950",
  },
  {
    name: "Men",
    subtitle: "Modern sophistication",
    path: "/men",
    gradient: "from-slate-900 via-neutral-800 to-black",
  },
  {
    name: "Kids",
    subtitle: "Joyful luxury",
    path: "/kids",
    gradient: "from-amber-900 via-stone-800 to-neutral-950",
  },
];

function ShopByGender() {
  return (
    <section className="bg-stone-50 px-6 py-24 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs tracking-[0.3em] text-amber-700">
              CURATED FOR EVERYONE
            </p>

            <h2 className="mt-4 font-serif text-4xl text-neutral-950 sm:text-5xl">
              Shop by collection
            </h2>
          </div>

          <p className="max-w-md text-sm leading-7 text-neutral-600">
            Explore carefully selected pieces created for different ages,
            occasions and personal styles.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {categories.map((category, index) => (
            <Link
              key={category.name}
              to={category.path}
              className={`group relative min-h-[440px] overflow-hidden bg-gradient-to-br ${category.gradient}`}
            >
              <div className="absolute inset-0 bg-black/10 transition duration-500 group-hover:bg-black/25" />

              <div className="absolute -right-16 top-10 h-52 w-52 rounded-full border border-white/10 transition duration-700 group-hover:scale-125" />
              <div className="absolute -right-6 top-20 h-36 w-36 rounded-full border border-white/10 transition duration-700 group-hover:scale-110" />

              <div className="absolute left-8 top-8 text-xs tracking-[0.25em] text-white/50">
                0{index + 1}
              </div>

              <div className="absolute bottom-0 left-0 right-0 p-8">
                <p className="text-xs tracking-[0.25em] text-amber-300">
                  {category.subtitle}
                </p>

                <div className="mt-3 flex items-end justify-between">
                  <h3 className="font-serif text-5xl text-white">
                    {category.name}
                  </h3>

                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/30 text-white transition duration-300 group-hover:bg-white group-hover:text-black">
                    <ArrowUpRight size={21} />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export default ShopByGender;