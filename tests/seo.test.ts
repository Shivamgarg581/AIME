import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HOME_METADATA, PUBLIC_ROUTES, SITE_URL, pageMetadata } from "@/lib/seo";
import { APPROVED_TOKENOMICS, AIME_MINT, AIME_TOTAL_SUPPLY } from "@/lib/tokenomics";
import { solanaClusterForUrl } from "@/lib/env";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";

describe("SEO metadata", () => {
  it("home metadata has canonical, OpenGraph and Twitter card", () => {
    expect(HOME_METADATA.alternates?.canonical).toBe("/");
    expect(HOME_METADATA.metadataBase?.toString()).toBe(`${SITE_URL}/`);
    const og = HOME_METADATA.openGraph as { url?: string; images?: unknown[] };
    expect(og.url).toBe(SITE_URL);
    expect(og.images).toHaveLength(1);
    expect((HOME_METADATA.twitter as { card?: string }).card).toBe("summary_large_image");
    expect(String(HOME_METADATA.description)).toContain("no earning is guaranteed");
  });

  it("page metadata builds absolute canonical/OG URLs per route", () => {
    const m = pageMetadata({ title: "T", description: "D", path: "/tokenomics" });
    expect(m.alternates?.canonical).toBe("/tokenomics");
    expect((m.openGraph as { url?: string }).url).toBe(`${SITE_URL}/tokenomics`);
  });

  it("layout, home, tokenomics and whitepaper all export metadata", () => {
    for (const f of [
      "src/app/layout.tsx", "src/app/page.tsx",
      "src/app/tokenomics/page.tsx", "src/app/whitepaper/page.tsx",
    ]) {
      expect(readFileSync(f, "utf8"), f).toMatch(/export const metadata/);
    }
    expect(readFileSync("src/app/tokenomics/page.tsx", "utf8")).toContain('path: "/tokenomics"');
    expect(readFileSync("src/app/whitepaper/page.tsx", "utf8")).toContain('path: "/whitepaper"');
  });

  it("sitemap lists only public routes; robots blocks app/admin/api", () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls).toEqual(
      PUBLIC_ROUTES.map((r) => `${SITE_URL}${r.path === "/" ? "" : r.path}`),
    );
    expect(urls.some((u) => /\/(app|admin|api)(\/|$)/.test(u))).toBe(false);
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rules.disallow).toContain("/admin/");
    expect(rules.disallow).toContain("/api/");
    expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });
});

describe("token accuracy guards", () => {
  it("mint, 1B supply and 50/20/10/10/5/5 allocation are exact", () => {
    expect(AIME_MINT).toBe("HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9");
    expect(AIME_TOTAL_SUPPLY).toBe(1_000_000_000);
    expect(APPROVED_TOKENOMICS.map((a) => a.pct)).toEqual([50, 20, 10, 10, 5, 5]);
  });

  it("public pages state no liquidity/price and points separate", () => {
    for (const f of ["src/app/page.tsx", "src/app/tokenomics/page.tsx", "src/app/whitepaper/page.tsx"]) {
      const src = readFileSync(f, "utf8");
      expect(src, f).toMatch(/no liquidity/i);
      expect(src, f).toMatch(/no earning is guaranteed/i);
    }
    // No stale pre-launch wording on the home page.
    expect(readFileSync("src/app/page.tsx", "utf8")).not.toMatch(/ahead of the \$AIME Solana launch/);
  });

  it("Solana RPC defaults to mainnet; custom mainnet RPC is not devnet", () => {
    expect(readFileSync("src/lib/env.ts", "utf8")).toContain("https://api.mainnet-beta.solana.com");
    expect(readFileSync(".env.example", "utf8")).not.toContain("api.devnet.solana.com");
    expect(solanaClusterForUrl("https://api.mainnet-beta.solana.com")).toBe("mainnet-beta");
    expect(solanaClusterForUrl("https://mainnet.helius-rpc.com/?api-key=x")).toBe("mainnet-beta");
    expect(solanaClusterForUrl("https://rpc.example-provider.com")).toBe("mainnet-beta");
    expect(solanaClusterForUrl("https://api.devnet.solana.com")).toBe("devnet");
  });
});
