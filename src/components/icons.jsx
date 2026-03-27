export function Icon({ name, size = 16, className = '', strokeWidth = 1.8 }) {
  const commonProps = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };

  const glyph = {
    panelMin: <path {...commonProps} d="M3 8h10" />,
    panelExpand: (
      <>
        <path {...commonProps} d="M6.5 3h-3v3" />
        <path {...commonProps} d="M9.5 13h3v-3" />
        <path {...commonProps} d="M3.5 6.2 6.8 3" />
        <path {...commonProps} d="M12.5 9.8 9.2 13" />
      </>
    ),
    panelCollapse: (
      <>
        <path {...commonProps} d="M3.5 9.5V13h3.5" />
        <path {...commonProps} d="M12.5 6.5V3H9" />
        <path {...commonProps} d="M3.5 9.7 6.8 13" />
        <path {...commonProps} d="M12.5 6.3 9.2 3" />
      </>
    ),
    grid: (
      <>
        <rect {...commonProps} x="2.6" y="2.6" width="4" height="4" rx="1" />
        <rect {...commonProps} x="9.4" y="2.6" width="4" height="4" rx="1" />
        <rect {...commonProps} x="2.6" y="9.4" width="4" height="4" rx="1" />
        <rect {...commonProps} x="9.4" y="9.4" width="4" height="4" rx="1" />
      </>
    ),
    list: (
      <>
        <path {...commonProps} d="M5.2 4h8" />
        <path {...commonProps} d="M5.2 8h8" />
        <path {...commonProps} d="M5.2 12h8" />
        <circle {...commonProps} cx="2.9" cy="4" r="0.8" />
        <circle {...commonProps} cx="2.9" cy="8" r="0.8" />
        <circle {...commonProps} cx="2.9" cy="12" r="0.8" />
      </>
    ),
    more: (
      <>
        <circle cx="8" cy="3.2" r="1" fill="currentColor" />
        <circle cx="8" cy="8" r="1.1" fill="currentColor" />
        <circle cx="8" cy="12.8" r="1" fill="currentColor" />
      </>
    ),
    info: (
      <>
        <circle {...commonProps} cx="8" cy="8" r="5.5" />
        <path {...commonProps} d="M8 7.2v3.3" />
        <circle cx="8" cy="5" r="0.8" fill="currentColor" />
      </>
    ),
    settings: (
      <>
        <path {...commonProps} d="M6.2 2.8h3.6l.5 1.3 1.2.7 1.3-.7 1.6 1.6-.7 1.3.7 1.2 1.3.5v3.2l-1.3.5-.7 1.2.7 1.3-1.6 1.6-1.3-.7-1.2.7-.5 1.3H6.2l-.5-1.3-1.2-.7-1.3.7-1.6-1.6.7-1.3-.7-1.2-1.3-.5V7.9l1.3-.5.7-1.2-.7-1.3 1.6-1.6 1.3.7 1.2-.7.5-1.3z" />
        <circle {...commonProps} cx="8" cy="8" r="2" />
      </>
    ),
    play: <path {...commonProps} d="M5.2 4.5 11 8l-5.8 3.5z" />,
    pause: (
      <>
        <rect {...commonProps} x="4.8" y="4" width="2.2" height="8" rx="0.8" />
        <rect {...commonProps} x="9" y="4" width="2.2" height="8" rx="0.8" />
      </>
    ),
    stepBack: <path {...commonProps} d="M11.5 4.5L6 8l5.5 3.5M4.5 4v8" />,
    stepForward: <path {...commonProps} d="M4.5 4.5L10 8l-5.5 3.5M11.5 4v8" />,
    toStart: <path {...commonProps} d="M11.5 4.5L6 8l5.5 3.5M4.2 3.8v8.4" />,
    toEnd: <path {...commonProps} d="M4.5 4.5L10 8l-5.5 3.5M11.8 3.8v8.4" />,
    undo: <path {...commonProps} d="M6.4 4.2 3.5 7l2.9 2.8M3.8 7h5.2a3 3 0 1 1 0 6h-1" />,
    redo: <path {...commonProps} d="M9.6 4.2 12.5 7 9.6 9.8M12.2 7H7a3 3 0 1 0 0 6h1" />,
    trash: (
      <>
        <path {...commonProps} d="M3.8 4.8h8.4" />
        <path {...commonProps} d="M5.2 4.8V3.4h5.6v1.4" />
        <path {...commonProps} d="M5.2 4.8l.7 7.2h4.2l.7-7.2" />
      </>
    ),
    breakpoint: (
      <>
        <circle cx="8" cy="8" r="4" fill="currentColor" />
        <circle cx="8" cy="8" r="1.15" fill="white" />
      </>
    ),
    globe: (
      <>
        <circle {...commonProps} cx="8" cy="8" r="5.5" />
        <path {...commonProps} d="M2.8 8h10.4M8 2.5c1.8 1.8 1.8 9.2 0 11M8 2.5c-1.8 1.8-1.8 9.2 0 11" />
      </>
    ),
    sun: (
      <>
        <circle {...commonProps} cx="8" cy="8" r="2.3" />
        <path {...commonProps} d="M8 1.8v1.5M8 12.7v1.5M1.8 8h1.5M12.7 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
      </>
    ),
    moon: <path {...commonProps} d="M9.8 2.5a5.5 5.5 0 106.2 6.2A6 6 0 019.8 2.5z" />,
    desktop: (
      <>
        <rect {...commonProps} x="2.5" y="3" width="11" height="7" rx="1" />
        <path {...commonProps} d="M6.2 13h3.6M8 10v3" />
      </>
    ),
    sliders: (
      <>
        <path {...commonProps} d="M3 4h10M3 8h10M3 12h10" />
        <circle {...commonProps} cx="6" cy="4" r="1.2" />
        <circle {...commonProps} cx="10" cy="8" r="1.2" />
        <circle {...commonProps} cx="7.5" cy="12" r="1.2" />
      </>
    ),
    save: (
      <>
        <path {...commonProps} d="M3 2.8h6.8L12.6 5v8.2H3z" />
        <path {...commonProps} d="M5 2.8V6h4.8V2.8" />
        <rect {...commonProps} x="4.9" y="8.9" width="6.2" height="3.3" rx="0.8" />
      </>
    ),
    folderOpen: (
      <>
        <path {...commonProps} d="M2.2 5.6h11.6l-1.1 6.2H2.9z" />
        <path {...commonProps} d="M2.4 5.6V3.7h3.1l1.1 1.1h7" />
      </>
    ),
    assistant: (
      <>
        <rect {...commonProps} x="2.8" y="2.8" width="10.4" height="9.8" rx="2.2" />
        <path {...commonProps} d="M6.2 12.6 4.6 14.2v-1.6" />
        <circle cx="6" cy="7.6" r="0.9" fill="currentColor" />
        <circle cx="10" cy="7.6" r="0.9" fill="currentColor" />
      </>
    ),
    send: <path {...commonProps} d="M2.8 8 13 3.2 9.6 12.8 7.2 8.8 2.8 8z" />,
    search: (
      <>
        <circle {...commonProps} cx="6.8" cy="6.8" r="3.7" />
        <path {...commonProps} d="M9.5 9.5 13 13" />
      </>
    ),
    menu: (
      <>
        <path {...commonProps} d="M2.8 4.2h10.4" />
        <path {...commonProps} d="M2.8 8h10.4" />
        <path {...commonProps} d="M2.8 11.8h10.4" />
      </>
    ),
    chevronDown: <path {...commonProps} d="M4.2 6.2 8 10l3.8-3.8" />,
    insights: (
      <>
        <path {...commonProps} d="M3.2 12.8h9.6" />
        <path {...commonProps} d="M4.2 10.6 6.5 7.8l2.1 1.7 3.2-4.1" />
        <circle {...commonProps} cx="4.2" cy="10.6" r="0.7" />
        <circle {...commonProps} cx="6.5" cy="7.8" r="0.7" />
        <circle {...commonProps} cx="8.6" cy="9.5" r="0.7" />
        <circle {...commonProps} cx="11.8" cy="5.4" r="0.7" />
      </>
    ),
    star: (
      <path {...commonProps} d="m8 2.4 1.7 3.4 3.8.6-2.8 2.7.7 3.8L8 11.1l-3.4 1.8.7-3.8L2.5 6.4l3.8-.6L8 2.4z" />
    ),
    bookmark: (
      <path {...commonProps} d="M4 2.6h8v10.8L8 10.6 4 13.4V2.6z" />
    ),
    note: (
      <>
        <path {...commonProps} d="M3 3.2h10v8.6H7.4L5 14.2v-2.4H3z" />
        <path {...commonProps} d="M5.4 6h5.2M5.4 8.4h4.2" />
      </>
    ),
    lock: (
      <>
        <rect {...commonProps} x="4.1" y="7.1" width="7.8" height="5.3" rx="1.1" />
        <path {...commonProps} d="M5.5 7.1V5.6A2.5 2.5 0 0 1 8 3.1a2.5 2.5 0 0 1 2.5 2.5v1.5" />
      </>
    ),
    unlock: (
      <>
        <rect {...commonProps} x="4.1" y="7.1" width="7.8" height="5.3" rx="1.1" />
        <path {...commonProps} d="M9.8 5.2a2.2 2.2 0 0 0-4.3-.6" />
      </>
    ),
    arrowUp: <path {...commonProps} d="M8 3.2v9.4M4.8 6.4 8 3.2l3.2 3.2" />,
    arrowDown: <path {...commonProps} d="M8 12.8V3.4M4.8 9.6 8 12.8l3.2-3.2" />,
    branch: (
      <>
        <path {...commonProps} d="M5 3.2v9.6" />
        <path {...commonProps} d="M5 6.4h3.2a2.4 2.4 0 0 1 2.4 2.4v0A2.4 2.4 0 0 0 13 11.2h0" />
        <circle {...commonProps} cx="5" cy="3.2" r="1" />
        <circle {...commonProps} cx="5" cy="12.8" r="1" />
        <circle {...commonProps} cx="13" cy="11.2" r="1" />
      </>
    ),
  }[name];

  if (!glyph) return null;

  return (
    <svg className={className} viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" focusable="false">
      {glyph}
    </svg>
  );
}
