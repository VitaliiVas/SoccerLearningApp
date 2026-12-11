import AccountControls from "@/components/AccountControls";
import CurrentUser from "@/components/CurrentUser";
import NavLink from "@/components/NavLink";
import Wordmark from "@/components/Wordmark";

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-night/95">
      <div className="mx-auto flex h-16 max-w-[75rem] items-center gap-2 px-5 sm:gap-4 sm:px-8">
        <Wordmark />
        <nav aria-label="Main" className="ml-1 flex items-center sm:ml-6">
          <NavLink href="/" sectionPrefixes={["/lessons"]}>
            Lessons
          </NavLink>
          <CurrentUser />
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <AccountControls />
        </div>
      </div>
    </header>
  );
}
