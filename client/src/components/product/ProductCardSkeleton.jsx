function ProductCardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="aspect-[3/4] bg-neutral-200" />

      <div className="pt-5">
        <div className="h-3 w-28 rounded bg-neutral-200" />

        <div className="mt-4 h-6 w-4/5 rounded bg-neutral-200" />

        <div className="mt-4 h-4 w-full rounded bg-neutral-200" />

        <div className="mt-2 h-4 w-3/4 rounded bg-neutral-200" />

        <div className="mt-5 h-5 w-32 rounded bg-neutral-200" />

        <div className="mt-5 flex justify-between border-t border-neutral-200 pt-4">
          <div className="h-6 w-24 rounded bg-neutral-200" />
          <div className="h-4 w-20 rounded bg-neutral-200" />
        </div>
      </div>
    </div>
  );
}

export default ProductCardSkeleton;