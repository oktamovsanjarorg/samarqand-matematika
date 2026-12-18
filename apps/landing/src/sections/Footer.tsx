export function Footer() {
  return (
    <footer className="mt-2.5 bg-section">
      <div className="wrap flex flex-col gap-4 py-8 text-sm text-hint sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} Samarqand matematika</span>
        <nav aria-label="Sayt" className="flex flex-wrap gap-x-5 gap-y-2">
          <a href="/#ota-onalar" className="hover:text-brand">
            Ota-onalar uchun
          </a>
          <a href="/#savollar" className="hover:text-brand">
            Savollar
          </a>
        </nav>
      </div>
    </footer>
  );
}
