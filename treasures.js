// ===== The twelve treasures =====
// Each picture is a small drawing in SVG, the web's own language for shapes: 64 across, 64 down.
//   found: the words for the message "You found ..."
const gold = '#f2b632', darkGold = '#b97a14', ink = '#3a2f4a';
export const TREASURES = [
  { id: 'spyglass', name: 'Spyglass', found: 'a spyglass',
    picture: `<g transform="rotate(-30 32 32)"><rect x="4" y="26" width="20" height="12" rx="2" fill="#8a4f2a"/><rect x="22" y="23" width="18" height="18" rx="2" fill="${gold}"/><rect x="38" y="20" width="20" height="24" rx="3" fill="#8a4f2a"/><rect x="55" y="18" width="5" height="28" rx="2" fill="${darkGold}"/></g>` },
  { id: 'compass', name: 'Compass', found: 'a compass',
    picture: `<circle cx="32" cy="34" r="25" fill="${gold}"/><circle cx="32" cy="34" r="19" fill="#fdf6e3"/><rect x="28" y="3" width="8" height="8" rx="3" fill="${darkGold}"/><path d="M32 18l6 16H26z" fill="#c8372d"/><path d="M32 50l6-16H26z" fill="${ink}"/><circle cx="32" cy="34" r="3" fill="${gold}"/>` },
  { id: 'pearl', name: 'Pearl', found: 'a pearl',
    picture: `<path d="M6 36C10 14 54 14 58 36z" fill="#e79aa8"/><path d="M14 34l8-13M26 34l3-16M38 34l-3-16M50 34l-8-13" stroke="#c66f82" stroke-width="2"/><path d="M6 38C10 58 54 58 58 38z" fill="#d98394"/><circle cx="32" cy="38" r="11" fill="#fbf7ff"/><circle cx="28" cy="34" r="3.5" fill="#fff"/><path d="M41 42a10 10 0 0 1-9 7" stroke="#cfc3e6" stroke-width="2.5" fill="none"/>` },
  { id: 'bell', name: "Ship's bell", found: "a ship's bell",
    picture: `<path d="M26 12a6 6 0 1 1 12 0" fill="none" stroke="${darkGold}" stroke-width="4"/><path d="M32 12c-14 0-14 16-16 28l-6 8h44l-6-8c-2-12-2-28-16-28z" fill="${gold}"/><path d="M12 46h40" stroke="${darkGold}" stroke-width="4"/><circle cx="32" cy="54" r="5" fill="${darkGold}"/>` },
  { id: 'bottle', name: 'Message in a bottle', found: 'a message in a bottle',
    picture: `<g transform="rotate(35 32 32)"><rect x="27" y="2" width="10" height="8" rx="2" fill="#a9764a"/><path d="M27 9h10v10c8 4 9 8 9 14v22a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5V33c0-6 1-10 9-14z" fill="#8fd3c4"/><rect x="25" y="30" width="14" height="24" rx="3" fill="#fdf0cf"/><path d="M28 36h8M28 41h8M28 46h6" stroke="#8a6a4a" stroke-width="2"/></g>` },
  { id: 'scrimshaw', name: 'Scrimshaw', found: 'a piece of scrimshaw',
    picture: `<path d="M8 20C16 50 40 58 58 50 44 46 30 36 24 12z" fill="#f7ecd2" stroke="#c9b48a" stroke-width="2"/><path d="M22 34h14l-3 5h-8zM28 33V20l8 12" fill="none" stroke="${ink}" stroke-width="2"/>` },
  { id: 'sea-glass', name: 'Sea glass', found: 'some sea glass',
    picture: `<path d="M8 30l14-14 14 8-4 16-18 4z" fill="#5fc2a8"/><path d="M34 18l16-4 8 16-14 8z" fill="#6aa8e8"/><path d="M24 48l14-10 16 8-8 12-16 2z" fill="#a9d86e"/><path d="M14 30l8-8M40 20l8-2M32 48l7-5" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>` },
  { id: 'starfish', name: 'Starfish', found: 'a starfish',
    picture: `<path d="M32 6l7 17 19 2-14 12 5 19-17-10-17 10 5-19L6 25l19-2z" fill="#f08a4b" stroke="#f08a4b" stroke-width="5" stroke-linejoin="round"/><g fill="#ffd9a8"><circle cx="32" cy="16" r="2"/><circle cx="32" cy="25" r="2"/><circle cx="47" cy="28" r="2"/><circle cx="17" cy="28" r="2"/><circle cx="42" cy="48" r="2"/><circle cx="22" cy="48" r="2"/><circle cx="32" cy="35" r="2.5"/></g>` },
  { id: 'ring', name: 'Gold ring', found: 'a gold ring',
    picture: `<circle cx="32" cy="40" r="17" fill="none" stroke="${gold}" stroke-width="7"/><path d="M20 12h24l6 8-18 14L14 20z" fill="#d8344f"/><path d="M20 12l6 8 6-8 6 8 6-8M14 20h36M26 20l6 14 6-14" fill="none" stroke="#ff9aa9" stroke-width="1.5"/>` },
  { id: 'map', name: 'Old map', found: 'an old map',
    picture: `<path d="M6 14l17-5 18 6 17-5v40l-17 5-18-6-17 5z" fill="#ecd3a0"/><path d="M23 9v40M41 15v40" stroke="#cfae74" stroke-width="2"/><path d="M12 42c8-12 14 2 20-8s6-8 10-8" fill="none" stroke="#8a5a34" stroke-width="2.5" stroke-dasharray="4 3"/><path d="M44 20l8 8M52 20l-8 8" stroke="#c8372d" stroke-width="4" stroke-linecap="round"/>` },
  { id: 'cup', name: 'Silver cup', found: 'a silver cup',
    picture: `<path d="M16 14H7c0 14 6 18 13 19M48 14h9c0 14-6 18-13 19" fill="none" stroke="#9aa6b8" stroke-width="4"/><path d="M15 8h34c0 20-5 30-17 30S15 28 15 8z" fill="#cfd8e4"/><path d="M21 13c0 10 2 16 6 19" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="29" y="37" width="6" height="11" fill="#9aa6b8"/><rect x="19" y="47" width="26" height="8" rx="2" fill="#aeb9c9"/>` },
  { id: 'lighthouse', name: 'Model lighthouse', found: 'a model lighthouse',
    picture: `<path d="M8 58c4-9 44-9 48 0z" fill="#6e8a4a"/><path d="M25 22h14l4 32H21z" fill="#fbf5ea"/><path d="M24.2 30h15.6l1 8H23.2zM22.2 46h19.6l1 8H21.2z" fill="#c8372d"/><rect x="22" y="19" width="20" height="4" fill="${ink}"/><rect x="27" y="10" width="10" height="9" fill="#ffd968"/><path d="M24 11l8-8 8 8z" fill="${ink}"/>` }
];
