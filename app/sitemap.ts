import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://kinetic-psi-hazel.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ["/", "/classes", "/coaches", "/schedule", "/pricing", "/shop", "/reviews", "/about", "/contact", "/privacy", "/terms"];
  return routes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "/" ? "weekly" : "monthly",
    priority: route === "/" ? 1 : route === "/classes" || route === "/schedule" || route === "/shop" ? 0.8 : 0.6,
  }));
}
