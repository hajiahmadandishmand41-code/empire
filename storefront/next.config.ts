import type { NextConfig } from "next";

/** Hosts the image optimizer is allowed to fetch from.
 *
 * The optimizer makes server-side requests, so an open `remotePatterns` would be
 * an SSRF primitive. Media is served same-origin through the `/rails` rewrite
 * below (lib/api.ts `sameOriginMedia` rewrites backend URLs to relative paths),
 * alongside the local /shop campaign artwork. An operator who points the store
 * at a separate media CDN adds its host through STOREFRONT_IMAGE_HOSTS.
 */
const localPatterns = [{ pathname: "/shop/**", search: "" }, { pathname: "/rails/**" }, { pathname: "/api/**" }];
const extraImageHosts = (process.env.STOREFRONT_IMAGE_HOSTS || "")
  .split(",")
  .map((host) => host.trim().toLowerCase())
  .filter(Boolean);

/* --------------------------------------------------------------- security */

const isDev = process.env.NODE_ENV !== "production";

/** Who may frame the storefront.
 *
 * `frame-ancestors` is the only header that actually stops a third-party site
 * from embedding a password form, so it is set here rather than left to the
 * browser default. Local development and the hosted preview both render the app
 * inside a viewer frame on another origin, which is why the development default
 * allows https ancestors; production stays on `'self'` unless an operator names
 * their own portal through STOREFRONT_FRAME_ANCESTORS.
 */
const frameAncestors = process.env.STOREFRONT_FRAME_ANCESTORS || (isDev ? "'self' https:" : "'self'");

/** Content-Security-Policy.
 *
 * Next inlines its own bootstrap scripts, and this app sets inline `style`
 * attributes for the hero wash, so `script-src`/`style-src` have to admit
 * inline code; what the policy still buys is that no script from another
 * origin can be loaded, no plugin or `<base>` hijack survives, and no form can
 * post credentials anywhere but this site. A nonce-based policy is the next
 * step and needs every inline script (including the JSON-LD blocks) to carry
 * the nonce — recorded as a known limitation rather than half-done here. */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
  "media-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  `frame-ancestors ${frameAncestors}`,
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  // Only meaningful over TLS, which is where production runs; sending it in a
  // development session would pin a bare http origin in the browser.
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

/** Hosts the development server will serve `/_next/*` to.
 *
 * Next refuses cross-origin dev requests, and a hosted preview reaches the dev
 * server through its own hostname, so that origin has to be named here or the
 * page loads without its scripts. Production is unaffected — the setting is
 * only read by `next dev`.
 */
const devOrigins = (process.env.STOREFRONT_DEV_ORIGINS || (isDev ? "*.e2b.app,127.0.0.1,localhost" : ""))
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  devIndicators: false,
  ...(devOrigins.length ? { allowedDevOrigins: devOrigins } : {}),
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Browser requests stay relative to the storefront origin. This destination
  // is evaluated by the Next server, never by the user's browser.
  async rewrites() {
    const backend = process.env.API_INTERNAL_URL || "http://127.0.0.1:3000";
    return [
      { source: "/api/:path*", destination: `${backend}/api/:path*` },
      { source: "/rails/:path*", destination: `${backend}/rails/:path*` },
      { source: "/dashboard", destination: `${backend}/dashboard` },
      { source: "/dashboard/:path*", destination: `${backend}/dashboard/:path*` },
      { source: "/sellers", destination: `${backend}/sellers` },
      { source: "/sellers/:path*", destination: `${backend}/sellers/:path*` },
    ];
  },
  // Use the same public host list when validating media in browser components.
  env: { NEXT_PUBLIC_STOREFRONT_IMAGE_HOSTS: extraImageHosts.join(",") },
  images: {
    localPatterns,
    remotePatterns: extraImageHosts.map((hostname) => ({ protocol: "https" as const, hostname, port: "" })),
    // AVIF then WebP: on the connections this store has to serve, the encoding
    // saving is worth the CPU. Sizes match the real grid breakpoints so the
    // browser is never handed a 2000px image for a 25vw card.
    formats: ["image/avif", "image/webp"],
    deviceSizes: [424, 640, 768, 1024, 1280, 1536],
    imageSizes: [96, 176, 256, 384],
    minimumCacheTTL: 3600,
  },
  turbopack: {
    root: process.cwd(),
    // Transform only our Tailwind entry, preserving native CSS Modules and font CSS.
    rules: { "globals.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
