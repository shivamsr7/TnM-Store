interface HeroDotsProps {
  total: number;
  current: number;
  onSelect: (index: number) => void;
}

export default function HeroDots({
  total,
  current,
  onSelect,
}: HeroDotsProps) {
  if (total <= 1) return null;

  return (
    <div
      className="
        flex
        items-center
        justify-center
        gap-2.5
        py-4
      "
      aria-label="Banner navigation"
    >
      {Array.from({ length: total }).map(
        (_, index) => {
          const isActive =
            current === index;

          return (
            <button
              key={index}
              type="button"
              onClick={() =>
                onSelect(index)
              }
              aria-label={`Go to banner ${
                index + 1
              }`}
              aria-current={
                isActive
                  ? "true"
                  : undefined
              }
              className={`
                h-1
                rounded-full
                transition-all
                duration-300
                focus:outline-none
                focus-visible:ring-2
                focus-visible:ring-[#C8A44D]
                focus-visible:ring-offset-2
                ${
                  isActive
                    ? "w-9 bg-[#C8A44D]"
                    : "w-4 bg-neutral-300 hover:bg-neutral-400"
                }
              `}
            />
          );
        }
      )}
    </div>
  );
}