import "./pageNavigation.css";

const PAGES = [
  { id: "dashboard", label: "Dashboard", href: "dashboard.html" },
  { id: "report", label: "Daily Report", href: "report.html" },
  { id: "options", label: "Options", href: "options.html" }
] as const;

export const PageNavigation = ({ current }: { current: typeof PAGES[number]["id"] }) => (
  <nav className="page-navigation" aria-label="画面ナビゲーション">
    {PAGES.map(page => (
      <a key={page.id} href={page.id === current ? "#" : page.href}
        aria-current={page.id === current ? "page" : undefined}>
        {page.label}
      </a>
    ))}
  </nav>
);
