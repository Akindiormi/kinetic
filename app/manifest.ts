import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KINETIC",
    short_name: "KINETIC",
    description: "Your gym, workouts and progress.",
    start_url: "/app/today",
    display: "standalone",
    background_color: "#faf9f7",
    theme_color: "#faf9f7",
    icons: [{ src: "/apple-icon", sizes: "180x180", type: "image/png" }],
  };
}
