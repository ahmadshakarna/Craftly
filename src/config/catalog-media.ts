const categoryImages: Record<string, number> = {
  cleaning: require("../../assets/services/cleaning.jpg"),
  plumbing: require("../../assets/services/plumbing.jpg"),
  electrical: require("../../assets/services/electrical.jpg"),
  carpentry: require("../../assets/services/carpentry.jpg"),
  "ac-repair": require("../../assets/services/ac-repair.jpg"),
  painting: require("../../assets/services/painting.jpg"),
  "home-salon": require("../../assets/services/home-salon.jpg"),
  automotive: require("../../assets/services/automotive.jpg"),
};
const serviceCategories: Record<string, string> = {
  "standard-home-cleaning": "cleaning",
  "deep-cleaning": "cleaning",
  "sofa-cleaning": "cleaning",
  "water-leak-repair": "plumbing",
  "faucet-repair": "plumbing",
  "drain-cleaning": "plumbing",
  "light-installation": "electrical",
  "socket-repair": "electrical",
  "electrical-inspection": "electrical",
  "door-repair": "carpentry",
  "furniture-repair": "carpentry",
  "furniture-assembly": "carpentry",
  "ac-maintenance": "ac-repair",
  "ac-cleaning": "ac-repair",
  "air-conditioner-repair": "ac-repair",
  "interior-painting": "painting",
  "exterior-painting": "painting",
  "wall-touch-up": "painting",
  "home-haircut": "home-salon",
  "hair-styling": "home-salon",
  "home-beauty-service": "home-salon",
  "car-pickup-repair-return": "automotive",
  "mobile-car-diagnostics": "automotive",
  "car-battery-assistance": "automotive",
};
/** Local photographs work offline, avoid third-party tracking and have stable layout dimensions. */
export function catalogImage(slug: string, categorySlug?: string) {
  return (
    categoryImages[categorySlug ?? serviceCategories[slug] ?? slug] ??
    categoryImages.cleaning
  );
}
