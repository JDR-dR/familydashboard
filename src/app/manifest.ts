import type { MetadataRoute } from "next";

/** Lets the dashboard open full screen from an iPhone or Android home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Family Dashboard",
    short_name: "Family",
    description: "Our weekly operating system",
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
