
import { AnimatePresence, motion } from "framer-motion";

import { useCategories } from "@/features/categories";

import MenuColumn from "./MenuColumn";
import FeaturedColumn from "./FeaturedColumn";
import ShopMoreColumn from "./ShopMoreColumn";

interface CategoryMegaMenuProps {
  open: boolean;
  onClose: () => void;
}

export default function CategoryMegaMenu({
  open,
  onClose,
}: CategoryMegaMenuProps) {
  const {
    data: categories = [],
    isLoading,
  } = useCategories();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          onMouseEnter={() => {}}
          onMouseLeave={onClose}
          className="
            absolute
            left-1/2
            top-full
            z-50
            mt-0
            w-[calc(100vw-32px)]
            max-w-[980px]
            -translate-x-1/2
          "
        >
          <div
            className="
              w-full
              overflow-hidden
              rounded-3xl
              border
              border-neutral-200
              bg-white
              shadow-[0_25px_60px_rgba(0,0,0,0.12)]
            "
          >
            <div
              className="
                grid
                grid-cols-3
                gap-4
                p-5
                sm:gap-6
                sm:p-6
                lg:gap-8
                lg:p-8
                xl:gap-10
                xl:p-10
              "
            >
              <MenuColumn
                categories={categories}
                loading={isLoading}
                onClose={onClose}
              />

              <FeaturedColumn onClose={onClose} />

              <ShopMoreColumn />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
