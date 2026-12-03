import { SparklesIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type BrandKey =
  | "openai"
  | "claude"
  | "gemini"
  | "grok"
  | "deepseek"
  | "cursor"
  | "kiro"
  | "perplexity"
  | "suno"
  | "qwen"
  | "other";

export function resolveBrandKey(input: { family?: string; name?: string; vendor?: string }): BrandKey {
  const hay = `${input.family ?? ""} ${input.name ?? ""} ${input.vendor ?? ""}`.toLowerCase();
  if (/chatgpt|openai|gpt-|codex|sora|o1|o3|o4/.test(hay)) return "openai";
  if (/claude|anthropic/.test(hay)) return "claude";
  if (/gemini|google/.test(hay)) return "gemini";
  if (/grok|xai/.test(hay)) return "grok";
  if (/deepseek/.test(hay)) return "deepseek";
  if (/cursor/.test(hay)) return "cursor";
  if (/kiro/.test(hay)) return "kiro";
  if (/perplexity/.test(hay)) return "perplexity";
  if (/suno/.test(hay)) return "suno";
  if (/qwen|通义|alibaba/.test(hay)) return "qwen";
  return "other";
}

const BADGE_STYLE: Record<BrandKey, string> = {
  openai: "bg-zinc-900/8 text-zinc-900 dark:bg-zinc-100/12 dark:text-zinc-100",
  claude: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
  gemini: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  grok: "bg-zinc-900/8 text-zinc-900 dark:bg-zinc-100/12 dark:text-zinc-100",
  deepseek: "bg-blue-600/12 text-blue-700 dark:text-blue-300",
  cursor: "bg-zinc-900/8 text-zinc-900 dark:bg-zinc-100/12 dark:text-zinc-100",
  kiro: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
  perplexity: "bg-teal-500/12 text-teal-700 dark:text-teal-300",
  suno: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  qwen: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
  other: "bg-muted text-muted-foreground",
};

export function BrandBadge({
  brand,
  size = "sm",
  className,
}: {
  brand: BrandKey;
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg",
        size === "xs" && "size-5 rounded-md",
        size === "sm" && "size-6.5 rounded-lg",
        size === "md" && "size-8 rounded-xl",
        BADGE_STYLE[brand],
        className,
      )}
    >
      <BrandIcon
        brand={brand}
        className={cn(
          size === "xs" && "size-3",
          size === "sm" && "size-3.5",
          size === "md" && "size-4.5",
        )}
      />
    </span>
  );
}

export function BrandIcon({ brand, className }: { brand: BrandKey; className?: string }) {
  const cls = cn("size-4 shrink-0", className);

  switch (brand) {
    case "openai":
      // Official OpenAI geometric knot
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={cls}>
          <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
        </svg>
      );

    case "claude":
      // Official Anthropic Claude starburst mark
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={cls}>
          <path d="M12 2.2c.46 0 .85.34.91.8l.72 5.38 4.2-3.45a.92.92 0 0 1 1.3.13.92.92 0 0 1-.12 1.29l-4.2 3.45 5.42.68a.92.92 0 0 1 .8.91.92.92 0 0 1-.8.92l-5.42.68 4.2 3.45a.92.92 0 0 1 .12 1.29.92.92 0 0 1-1.3.13l-4.2-3.45-.72 5.38a.92.92 0 0 1-.91.8.92.92 0 0 1-.91-.8l-.72-5.38-4.2 3.45a.92.92 0 0 1-1.3-.13.92.92 0 0 1 .12-1.29l4.2-3.45-5.42-.68a.92.92 0 0 1-.8-.92c0-.46.34-.85.8-.91l5.42-.68-4.2-3.45a.92.92 0 0 1-.12-1.29.92.92 0 0 1 1.3-.13l4.2 3.45.72-5.38a.92.92 0 0 1 .91-.8Z" />
        </svg>
      );

    case "gemini":
      // Official Google Gemini 4-point concave star
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={cls}>
          <path d="M12 1.5C12 7.3 16.7 12 22.5 12 16.7 12 12 16.7 12 22.5 12 16.7 7.3 12 1.5 12 7.3 12 12 7.3 12 1.5Z" />
        </svg>
      );

    case "grok":
      // Official xAI / Grok diagonal orbit slash
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cls}>
          <path d="M16.5 7.5A6.5 6.5 0 1 0 18 14" />
          <path d="M4.5 19.5 19.5 4.5" />
          <path d="M14.5 14.5 19 19" />
        </svg>
      );

    case "deepseek":
      // Stylized DeepSeek whale mark
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={cls}>
          <path d="M19.8 6.4c-.7 0-1.5.5-2.1 1.3-.5-.3-1.4-.6-2.5-.6-3.7 0-6.8 2.1-8.4 4.8-1-.3-2.3-.2-3.2.5-.4.3-.4.9 0 1.2.8.6 1.8.8 2.7.7.6 2.5 3.1 4.2 6.5 4.2 4.3 0 7.7-2.9 7.7-7.1 0-1.1-.2-2.1-.6-3 .5-.6.9-1.3.7-1.7-.2-.2-.5-.3-.8-.3Zm-6.8 8.3a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4Z" />
        </svg>
      );

    case "cursor":
      // Official Cursor isometric cube-pointer mark
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={cls}>
          <path d="M12 2 3.5 6.9v10.2L12 22l8.5-4.9V6.9L12 2Zm0 2.3 6.2 3.6-6.2 3.6-6.2-3.6L12 4.3Zm-6.5 5.4 5.5 3.2v6.4l-5.5-3.2V9.7Zm7.5 9.6v-6.4l5.5-3.2v6.4L13 19.3Z" />
        </svg>
      );

    case "kiro":
      // Kiro stylized ghost mark
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={cls}>
          <path d="M12 3a7 7 0 0 0-7 7v8.2c0 .7.8 1.1 1.4.7l2.2-1.5 2.1 1.5c.8.5 1.8.5 2.6 0l2.1-1.5 2.2 1.5c.6.4 1.4 0 1.4-.7V10a7 7 0 0 0-7-7Zm-2.3 8.2a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4Zm4.6 0a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4Z" />
        </svg>
      );

    case "perplexity":
      // Official Perplexity prism-asterisk mark
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cls}>
          <path d="M12 3v18M5 7l7 5 7-5M5 17l7-5 7 5M5 7v10M19 7v10" />
        </svg>
      );

    case "suno":
      // Suno wave-sun mark
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true" className={cls}>
          <circle cx="12" cy="12" r="7.5" />
          <path d="M8.5 13.5c1-2.5 2.2-2.5 3.5 0s2.5 2.5 3.5 0" />
        </svg>
      );

    case "qwen":
      // Qwen hexagonal star mark
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true" className={cls}>
          <polygon points="12 3 19.5 7.5 19.5 16.5 12 21 4.5 16.5 4.5 7.5 12 3" />
          <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />
        </svg>
      );

    default:
      return <SparklesIcon className={cls} aria-hidden="true" />;
  }
}
