"use client";
import { Card } from "@/components/ui";
export default function Community() {
  return <><h1 className="text-2xl font-black">Community</h1>
    <Card><p className="font-bold">Announcements, polls & feedback</p><p className="text-sm text-white/65">Official announcements are published from the admin dashboard and stored in the database. Community challenges, ambassador applications and feature voting run as admin-created tasks/seasons — no fake activity is shown.</p></Card>
    <Card><p className="font-bold">Transparency</p><p className="text-sm text-white/65">Revenue allocation: 50% community reserve / 25% business / 15% operations / 10% security by default, recorded at settlement.</p></Card></>;
}
