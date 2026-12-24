// The filter sidebar beside a list of results; a drawer on narrow screens (see useFilterDrawer). `drawer` is the
// object that hook returns.
function FilterDrawer({ drawer, children }) {
  const { open, narrow, close, closeRef } = drawer;
  return (
    <>
      <aside
        className={`browse-sidebar ${open ? 'open' : ''}`}
        aria-label="Filters"
        role={narrow && open ? 'dialog' : undefined}
        aria-modal={narrow && open ? 'true' : undefined}
        inert={narrow && !open}
      >
        <div className="sidebar-drawer-head">
          <h2 className="sidebar-title">Filters</h2>
          <button ref={closeRef} className="drawer-close" onClick={close} aria-label="Close filters">✕</button>
        </div>
        {children}
      </aside>
      {/* A pointer shortcut only: the keyboard way to close the drawer is the Close filters button. */}
      {open && <div className="drawer-scrim" role="presentation" onClick={close} />}
    </>
  );
}

export default FilterDrawer;
