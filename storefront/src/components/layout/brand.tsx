import Link from "next/link";
import { EmpireMark } from "@/components/ui/icons";
import { SITE } from "@/lib/site";

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link href="/" aria-label={SITE.name} className="inline-flex shrink-0 items-center gap-1.5 rounded-md">
      <EmpireMark className={`size-9 sm:size-11 ${inverse ? "text-jade-500" : "text-jade-700"}`} />
      <span dir="ltr" className={`pb-1 text-[1.65rem] leading-none font-extrabold tracking-[-0.062em] sm:text-[2rem] ${inverse ? "text-white" : "text-jade-900"}`}>
        {SITE.name}
      </span>
    </Link>
  );
}
