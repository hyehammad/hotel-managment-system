# AURELMONT HOUSE — Media Asset Inventory & Directory Specification

All production photography, video, and 360° equirectangular panoramas should be placed in this directory tree.
Do not represent placeholder or reference images as final hotel photography or functional 360° tours.

## Directory Structure
- `/public/brand/`
  - `aurelmont-crest-reference.jpg` — Supplied heraldic crest reference (1024x1024)
- `/public/media/hero/`
  - `lobby-walkthrough-4k.mp4` — **MISSING** (3840x2160 or 1920x1080 @ 24fps, H.264/WebM)
  - `lobby-walkthrough-mobile.mp4` — **MISSING** (1280x720 compressed MP4)
  - `lobby-reference.jpg` — Reference lobby still / poster fallback
- `/public/media/rooms/{standard,deluxe,executive,presidential}/`
  - `01.webp` .. `04.webp` — **MISSING** (1600x1000, 16:10 architectural stills)
- `/public/media/tours/{room-slug}/`
  - `bedroom.jpg`, `salon.jpg`, `bath.jpg` — **MISSING** (4096x2048 or 8192x4096, 2:1 equirectangular panoramas)
- `/public/media/heritage/`
  - `facade.webp`, `library.webp`, `courtyard.webp` — **MISSING** (1600x1200 architectural stills)
