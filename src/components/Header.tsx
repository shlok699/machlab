import { memo, useEffect, useRef, useState } from 'react';
import { BrandMark, IconClose, IconMenu } from './Icons';
import { NAV_ITEMS, type RouteId } from './navigation';

interface HeaderProps {
  activeRoute: RouteId;
  onNavigate: (route: RouteId) => void;
}

export const Header = memo(function Header({ activeRoute, onNavigate }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const handleSelect = (id: RouteId) => {
    setMenuOpen(false);
    onNavigate(id);
  };

  return (
    <header className="site-header">
      <a
        href="#main-content"
        className="skip-link visually-hidden"
        onClick={(e) => {
          e.preventDefault();
          const main = document.getElementById('main-content');
          main?.focus();
          main?.scrollIntoView({ behavior: 'auto' });
        }}
      >
        Skip to main content
      </a>
      <div className="header-inner">
        <button
          type="button"
          className="brand"
          onClick={() => handleSelect('overview')}
        >
          <BrandMark className="brand-mark" />
          <span className="brand-word">MACHLAB</span>
          <span className="brand-sub">US76 · WGS-84 · WEBGL</span>
          <span className="visually-hidden"> home</span>
        </button>

        <button
          ref={toggleRef}
          type="button"
          className="nav-toggle"
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <IconClose /> : <IconMenu />}
        </button>

        <nav
          id="primary-navigation"
          className="primary-nav"
          aria-label="Primary"
          data-open={menuOpen ? 'true' : 'false'}
        >
          <ul className="nav-list">
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="nav-link"
                  aria-current={activeRoute === item.id ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    handleSelect(item.id);
                  }}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
});
