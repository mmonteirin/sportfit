const paths: Record<string, string> = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  building: "M4 21V5l8-3 8 3v16 M2 21h20 M8 8h2 M14 8h2 M8 12h2 M14 12h2 M10 21v-5h4v5",
  briefcase: "M4 7h16v12H4z M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2 M4 12h16",
  users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 8 M20 21v-2a4 4 0 0 0-3-4",
  team: "M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M5 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5 M19 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5 M7 20v-2a5 5 0 0 1 10 0v2 M2 20v-1.5a3.5 3.5 0 0 1 3-3.4 M22 20v-1.5a3.5 3.5 0 0 0-3-3.4",
  link: "M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93 M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 19.07",
  handshake: "M12 17l-4-4 3-3 4 4 M3 10l4-4 4 4 M21 10l-4-4-2 2 M7 17l2 2 M17 17l-2 2",
  activity: "M2 12h5l3-8 4 16 3-8h5",
  tag: "M20 12l-8 8-8-8V4h8l8 8z M8.5 8.5h.01",
  person: "M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9 M4 21v-2a6 6 0 0 1 6-5h4a6 6 0 0 1 6 5v2",
  calendar: "M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16",
  ticket: "M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z M13 6v12",
  flag: "M5 3v18 M5 4h11l-2 4 2 4H5",
  trophy: "M8 21h8 M12 17v4 M7 4h10v5a5 5 0 0 1-10 0V4z M7 6H4v2a3 3 0 0 0 3 3 M17 6h3v2a3 3 0 0 1-3 3",
  route: "M6 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M6 8v5a5 5 0 0 0 5 5h4 M18 16v-5a5 5 0 0 0-5-5h-2",
  wallet: "M3 6h17v14H3z M3 6l13-3v3 M15 11h6v5h-6z",
  arrowUp: "M12 19V5 M5 12l7-7 7 7",
  arrowDown: "M12 5v14 M5 12l7 7 7-7",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 6v6l4 2",
  creditCard: "M2 6h20v12H2z M2 10h20 M6 15h4",
  refund: "M9 14L4 9l5-5 M4 9h10a6 6 0 1 1 0 12h-3",
  trending: "M3 17l6-6 4 4 8-8 M15 7h6v6",
  fileText: "M14 2H6v20h12V6z M14 2v4h4 M8 13h8 M8 17h6 M8 9h2",
  news: "M4 5h14v14H4z M18 8h2v9a2 2 0 0 1-2 2 M7 9h8 M7 13h8 M7 16h5",
  image: "M3 5h18v14H3z M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3 M21 15l-5-5-8 9",
  folder: "M3 6h6l2 2h10v11H3z",
  star: "M12 2l3.1 6.3L22 9.3l-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z",
  bell: "M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9 M10.3 21a2 2 0 0 0 3.4 0",
  message: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  shield: "M12 2l8 4v6c0 5-3.4 9.5-8 10-4.6-.5-8-5-8-10V6l8-4z M9 12l2 2 4-4",
  userCog: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-2a5 5 0 0 1 5-5h2 M18 15l1 2 2 .5-1.5 1.5.5 2-2-1-2 1 .5-2L15 17.5l2-.5z",
  history: "M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5 M12 7v5l3 2",
  barChart: "M4 20h16 M7 20v-7 M12 20V5 M17 20v-10",
  plus: "M12 5v14 M5 12h14",
  search: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14 M15 15l6 6",
  edit: "M4 20l4-1 12-12-3-3L5 16z M14 7l3 3",
  trash: "M3 6h18 M8 6V4h8v2 M6 6l1 14h10l1-14",
  check: "M5 13l4 4L19 7",
  close: "M6 6l12 12 M18 6 6 18",
  download: "M12 3v12 M7 10l5 5 5-5 M4 20h16",
  chevronDown: "M6 9l6 6 6-6",
  chevronRight: "M9 6l6 6-6 6",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
  transfer: "M7 7h11l-3-3 M17 17H6l3 3",
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.grid} />
    </svg>
  );
}
