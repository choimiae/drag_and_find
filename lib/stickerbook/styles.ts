export const STICKERBOOK_CSS = `
.moji-book { box-sizing: border-box; overflow: hidden; border: 1px solid var(--dnf-border); border-radius: 12px; color: var(--dnf-text); background: var(--dnf-surface-alt); font-size: 13px; }
.moji-book::before { content: ''; display: block; height: 4px; background: var(--dnf-brand-bar); }
.moji-book button, .moji-book summary { cursor: pointer; font: inherit; color: inherit; }
.moji-book :focus-visible { outline: 2px solid var(--dnf-accent); outline-offset: 2px; }
.moji-book h1:focus { outline: none; }
.moji-header { background: var(--dnf-surface); border-bottom: 1px solid var(--dnf-border); }
.moji-brand { display: flex; align-items: center; gap: 10px; padding: 12px 16px 7px; font-size: 15px; font-weight: 800; }
.moji-brand::before { box-sizing: border-box; content: ''; width: 14px; height: 14px; border: 2px solid var(--dnf-accent); border-radius: 50%; }
.moji-brand::after { content: ''; position: absolute; margin-left: 12px; margin-top: 11px; width: 5px; height: 2px; border-radius: 2px; background: var(--dnf-accent); transform: rotate(45deg); }
.moji-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); padding-inline: 12px; }
.moji-tab { border: 0; border-bottom: 2px solid transparent; background: transparent; padding: 8px 2px; color: var(--dnf-muted) !important; }
.moji-tab[aria-current='page'] { border-bottom-color: var(--dnf-accent); color: var(--dnf-accent) !important; font-weight: 800; }
.moji-body { padding: 12px; }
.moji-intro { display: grid; grid-template-columns: minmax(0, 1fr) 72px; align-items: center; gap: 6px; margin: 0 4px 9px; }
.moji-intro-title { display: flex; align-items: center; flex-wrap: wrap; gap: 5px 7px; }
.moji-intro p { margin: 4px 0 0; }
.moji-intro > .moji-image { height: 58px; }
.moji-title { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -.04em; }
.moji-description, .moji-count { color: var(--dnf-muted); }
.moji-description { line-height: 1.35; word-break: keep-all; overflow-wrap: anywhere; }
.moji-info { position: relative; }
.moji-info-button { display: grid; place-items: center; width: 18px; height: 18px; border: 1px solid var(--dnf-muted); border-radius: 5px; color: var(--dnf-muted) !important; font-weight: 800 !important; }
.moji-info-text { position: absolute; z-index: 1; top: calc(100% + 6px); right: 0; width: max-content; background: var(--dnf-surface); padding: 6px 8px; border: 1px solid var(--dnf-border); border-radius: 7px; }
.moji-themes, .moji-stickers { padding: 0; margin: 0; list-style: none; }
.moji-overview { display: grid; gap: 7px; padding: 9px 10px 10px; margin-bottom: 10px; border-radius: 10px; background: var(--dnf-accent-soft); }
.moji-overview-title { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 7px; }
.moji-overview-count { display: flex; align-items: baseline; gap: 5px; }
.moji-overview-count .moji-count, .moji-overview-title strong { font-size: 12px; }
.moji-themes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
.moji-theme-button { display: grid; grid-template-rows: 86px 1fr; gap: 5px; width: 100%; height: 100%; padding: 4px; border: 1px solid var(--dnf-border); border-radius: 12px; text-align: left; background: var(--dnf-surface); }
.moji-theme-button:hover { background: var(--dnf-accent-soft); border-color: var(--dnf-accent-line); }
.moji-image { display: block; width: 100%; height: 100%; object-fit: contain; }
.moji-theme-cover { display: grid; align-items: center; min-width: 0; padding: 3px; border-radius: 8px; background: color-mix(in srgb, var(--moji-cover-tint, #c4b5f0) 40%, var(--dnf-surface)); }
.moji-theme-cover > .moji-image { height: 60px; }
.moji-theme[data-theme-index='1'] { --moji-cover-tint: #efb4cd; }
.moji-theme[data-theme-index='2'] { --moji-cover-tint: #b2c9ed; }
.moji-theme[data-theme-index='3'] { --moji-cover-tint: #badbb4; }
.moji-theme[data-theme-index='4'] { --moji-cover-tint: #edd19b; }
.moji-theme-summary { min-width: 0; display: flex; flex-direction: column; gap: 3px; padding: 5px 10px 10px; }
.moji-theme-name { font-size: 14px; letter-spacing: -.035em; overflow-wrap: anywhere; }
.moji-theme-summary .moji-description { font-size: 12px; }
.moji-meter { display: flex; justify-content: space-between; align-items: baseline; gap: 4px; margin-top: auto; padding-top: 3px; }
.moji-meter .moji-count { color: var(--dnf-text); font-weight: 700; }
.moji-percent { color: var(--dnf-tag-text); font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums; }
.moji-theme-summary .moji-progress { flex: none; }
.moji-count { line-height: 1.2; white-space: nowrap; font-variant-numeric: tabular-nums; }
.moji-progress { appearance: none; display: block; flex: 1; min-width: 0; width: 100%; height: 7px; border: 0; border-radius: 999px; background: var(--dnf-border); overflow: hidden; }
.moji-progress::-webkit-progress-bar { border-radius: 999px; background: var(--dnf-border); }
.moji-progress::-webkit-progress-value { border-radius: 999px; background: var(--dnf-accent); }
.moji-back { display: inline-flex; align-items: center; gap: 7px; padding: 2px 4px; border: 0; background: transparent; color: var(--dnf-accent) !important; }
.moji-back::before { content: ''; width: 7px; height: 7px; border-left: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: rotate(45deg); }
.moji-detail-nav { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 8px; }
.moji-return { border: 0; padding: 2px 4px; background: transparent; color: var(--dnf-accent) !important; }
.moji-detail { display: grid; grid-template-columns: 78px minmax(0, 1fr); gap: 10px; align-items: center; margin: 8px 4px 14px; }
.moji-detail > .moji-image { height: 68px; }
.moji-detail-summary { display: grid; gap: 5px; }
.moji-detail-summary .moji-progress { margin-top: 2px; }
.moji-stickers { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 8px; }
.moji-sticker { min-width: 0; display: grid; justify-items: center; align-content: start; gap: 3px; text-align: center; }
.moji-sticker-play { display: grid; width: 100%; min-width: 0; justify-items: center; align-content: start; gap: 3px; padding: 0; border: 0; border-radius: 8px; background: transparent; }
.moji-sticker-play > .moji-image, .moji-placeholder { width: min(100%, 104px); height: 71px; }
.moji-sticker-play > .moji-image { transform-origin: 50% 76%; }
.moji-sticker-play.is-playing > .moji-image { animation: var(--moji-motion) var(--moji-duration, 720ms) ease-in-out; }
[data-art='1'].moji-sticker-play { --moji-motion: moji-magnify; }
[data-art='2'].moji-sticker-play { --moji-motion: moji-read; }
[data-art='3'].moji-sticker-play { --moji-motion: moji-scan; }
[data-art='4'].moji-sticker-play { --moji-motion: moji-breathe; --moji-duration: 1100ms; }
[data-art='5'].moji-sticker-play { --moji-motion: moji-beat; }
[data-art='6'].moji-sticker-play { --moji-motion: moji-flower; }
[data-art='7'].moji-sticker-play { --moji-motion: moji-stroll; }
[data-art='8'].moji-sticker-play { --moji-motion: moji-balance; }
[data-art='9'].moji-sticker-play { --moji-motion: moji-mix; }
[data-art='10'].moji-sticker-play { --moji-motion: moji-star; }
[data-art='11'].moji-sticker-play { --moji-motion: moji-sprout; }
[data-art='12'].moji-sticker-play { --moji-motion: moji-shimmer; }
[data-art='13'].moji-sticker-play { --moji-motion: moji-brush; }
[data-art='14'].moji-sticker-play { --moji-motion: moji-toss; }
[data-art='15'].moji-sticker-play { --moji-motion: moji-snapshot; }
@keyframes moji-magnify { 42% { transform: translate(3px,-4px) rotate(7deg) scale(1.10); } 70% { transform: translateX(-2px) rotate(-3deg); } }
@keyframes moji-read { 35% { transform: rotate(-4deg) scaleY(.96); } 65% { transform: rotate(4deg) scaleY(1.03); } }
@keyframes moji-scan { 30% { transform: translateX(-5px) rotate(-7deg); } 68% { transform: translateX(5px) rotate(5deg); } }
@keyframes moji-breathe { 50% { transform: scale(1.04, .95); } }
@keyframes moji-beat { 24%, 67% { transform: translateY(-5px) rotate(-5deg); } 45%, 84% { transform: rotate(5deg); } }
@keyframes moji-flower { 40% { transform: rotate(-6deg) scale(1.05); filter: drop-shadow(0 0 5px #e5bc69a0); } 72% { transform: rotate(4deg); } }
@keyframes moji-stroll { 27% { transform: translate(-5px,-3px) rotate(-5deg); } 58% { transform: translate(5px,-3px) rotate(5deg); } }
@keyframes moji-balance { 25%, 71% { transform: rotate(-6deg); } 49% { transform: rotate(7deg); } 85% { transform: rotate(2deg); } }
@keyframes moji-mix { 28% { transform: translateX(-3px) rotate(-5deg); } 60% { transform: translate(3px,-3px) rotate(7deg) scale(1.04); } }
@keyframes moji-star { 45% { transform: translateY(-7px) rotate(-5deg); filter: drop-shadow(0 0 5px #e9ba61bb); } }
@keyframes moji-sprout { 42% { transform: scale(.98,1.10) rotate(-4deg); } 70% { transform: rotate(4deg); } }
@keyframes moji-shimmer { 35% { filter: drop-shadow(0 0 6px #9dbde6cc); transform: scale(1.07); } 64% { transform: scale(.98); } }
@keyframes moji-brush { 30% { transform: translate(-4px,1px) rotate(-8deg); } 66% { transform: translate(5px,-3px) rotate(5deg); } }
@keyframes moji-toss { 24%, 68% { transform: scale(1.04,.94); } 46% { transform: translateY(-8px) scale(.97,1.04); } }
@keyframes moji-snapshot { 30% { transform: scale(.96); } 51% { transform: scale(1.03); filter: brightness(1.16); } }
@media (prefers-reduced-motion: reduce) { .moji-sticker-play.is-playing > .moji-image { animation: none; } }
.moji-placeholder { box-sizing: border-box; display: grid; place-items: center; width: min(84%, 80px); height: 57px; margin: 8px 0 6px; border: 1px dashed var(--dnf-muted); border-radius: 55% 47% 35% 37% / 70% 64% 38% 33%; color: var(--dnf-muted); font-size: 24px; font-weight: 700; }
.moji-sticker-name { font-weight: 700; overflow-wrap: anywhere; }
@media (max-width: 310px) {
  .moji-body { padding-inline: 8px; }
  .moji-themes { gap: 6px; }
  .moji-theme-summary { padding-inline: 8px; }
}
`;
