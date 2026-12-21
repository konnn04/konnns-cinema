'use client';

import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MobileNav from '@/components/MobileNav';
import SettingsPanel from '@/components/settings/SettingsPanel';

// Direct-link fallback (/settings). In normal use settings open as a modal
// from the user menu; this page just hosts the same panel.
export default function SettingsPage() {
  return (
    <div className="relative min-h-screen bg-cinema-bg text-zinc-100 select-none pb-20 md:pb-0">
      <Header />
      <main className="w-full pt-24 max-w-4xl mx-auto px-4 sm:px-8 md:px-12 py-8">
        <SettingsPanel />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
