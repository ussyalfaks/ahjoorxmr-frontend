import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar/Navbar";
import Footer from "@/components/layout/Footer/Footer";
import StatusClient from "./StatusClient";

export const metadata: Metadata = {
  title: "Service Status",
  description: "Check the current status of Ahjoor services including the API, Stellar Horizon, and Soroban RPC.",
};

export default function StatusPage() {
  return (
    <>
      <header>
        <Navbar />
      </header>
      <div className="min-h-screen bg-[var(--bg)] pt-10">
        <StatusClient />
      </div>
      <Footer />
    </>
  );
}
