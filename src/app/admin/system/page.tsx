"use client";
import { Card, Loading, useApi } from "@/components/ui";
export default function AdminSystem() {
  const api = useApi<any>("/api/health");
  if (api.loading) return <Loading />;
  return <Card><h3 className="font-bold">System health / integrations</h3>
    <pre className="mt-2 overflow-auto text-xs">{JSON.stringify(api.data, null, 2)}</pre>
    <p className="mt-2 text-xs text-white/55">false = credentials required; the feature is disabled honestly, never simulated. See docs/SETUP.md.</p></Card>;
}
