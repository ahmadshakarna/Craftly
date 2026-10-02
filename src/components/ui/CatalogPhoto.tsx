import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Image } from "expo-image";
import type { ComponentProps } from "react";
import { catalogImage } from "@/config/catalog-media";

/** Every catalog surface uses the same cache, crop and transition policy. */
export function CatalogPhoto({
  slug,
  categorySlug,
  label,
  style,
}: {
  slug: string;
  categorySlug?: string;
  label?: string;
  style?: ComponentProps<typeof Image>["style"];
}) {
  const reduced = useReducedMotion();
  return (
    <Image
      source={catalogImage(slug, categorySlug)}
      accessibilityLabel={label}
      accessible={Boolean(label)}
      contentFit="cover"
      cachePolicy="memory-disk"
      transition={reduced ? 0 : 180}
      recyclingKey={`${categorySlug ?? ""}/${slug}`}
      style={style}
    />
  );
}
