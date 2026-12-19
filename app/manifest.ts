import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ورشة — منصة الفريق", short_name: "ورشة", description: "مساحة عمل خاصة لفريق مشروع التخرج.",
    start_url: "/", scope: "/", display: "standalone", orientation: "any",
    background_color: "#16181D", theme_color: "#B4582B", lang: "ar", dir: "rtl",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
