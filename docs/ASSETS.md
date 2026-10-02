# Craftly visual assets

## Service photography

Mode: generate. Eight images were generated with imagegen and visually inspected. Prompt direction: photorealistic editorial service photography in contemporary Palestinian homes, natural light, blue workwear, candid hands-on service activity, clean composition, no text, logos or watermarks. Scene variants: cleaning, plumbing, electrical repair, carpentry, air conditioning repair, painting, home salon and automotive pickup/repair.

Local originals: assets/services/cleaning.png, plumbing.png, electrical.png, carpentry.png, ac-repair.png, painting.png, home-salon.png and automotive.png. Production variants use the corresponding .jpg paths in the same directory, resized to 720 pixels and optimized to approximately 585 KB total. They illustrate service categories and do not represent verified provider personnel.

## Brand assets

The canonical vector source and repeatable Sharp generation live in scripts/build-brand-assets.cjs. Generated assets live in assets/branding: blue icon, transparent adaptive foreground, monochrome icon, favicon and app mark. Run npm run assets:build to rebuild these and optimized photos.
