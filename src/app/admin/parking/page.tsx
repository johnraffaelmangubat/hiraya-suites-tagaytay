import type { Metadata } from "next";
import ParkingAdmin from "./parking-admin";
export const metadata: Metadata = { title: "Parking Admin | Hiraya Suites", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default function ParkingAdminPage() { return <ParkingAdmin />; }
