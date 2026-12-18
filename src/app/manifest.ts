import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Acoustic Healing",
    short_name: "Acoustic",
    description: "Evidence-aligned sound, with the evidence and its limits shown plainly.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f7f6",
    theme_color: "#2a6560",
    icons: [{ src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
