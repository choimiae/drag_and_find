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
.moji-list-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 14px; }
.moji-info-button { display: grid; place-items: center; width: 25px; height: 25px; padding: 0; border: 1px solid var(--dnf-border); border-radius: 50%; background: var(--dnf-surface); color: var(--dnf-muted) !important; font-weight: 800 !important; }
.moji-info-button:hover, .moji-info-button[aria-expanded='true'] { background: var(--dnf-accent-soft); color: var(--dnf-tag-text) !important; border-color: var(--dnf-accent-line); }
.moji-help { margin: 0 0 12px; padding: 10px; border: 1px solid var(--dnf-border); border-radius: 10px; background: var(--dnf-surface); color: var(--dnf-text-soft); font-size: 12px; line-height: 1.5; word-break: keep-all; }
.moji-help-greeting { display: flex; align-items: center; gap: 10px; }
.moji-help-greeting > .moji-image { flex: none; width: 45px; height: 45px; }
.moji-help-message { position: relative; display: grid; gap: 2px; margin: 0; padding: 6px 10px; border-radius: 9px; background: var(--dnf-accent-soft); }
.moji-help-message::before { content: ''; position: absolute; top: 50%; inset-inline-start: -3px; width: 7px; height: 7px; background: inherit; transform: translateY(-50%) rotate(45deg); }
.moji-help-message strong { color: var(--dnf-tag-text); }
.moji-help-steps { margin: 8px 0 0; padding-inline-start: 20px; }
.moji-help-steps li + li { margin-top: 4px; }
.moji-help-steps li::marker { color: var(--dnf-tag-text); font-weight: 800; }
.moji-themes, .moji-stickers { padding: 0; margin: 0; list-style: none; }
.moji-detail-progress-row { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 7px; }
.moji-detail-progress-row strong { font-size: 12px; }
.moji-themes { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
.moji-theme-button { display: grid; grid-template-columns: 70px minmax(0, 1fr) 12px; align-items: center; gap: 10px; box-sizing: border-box; width: 100%; min-height: 77px; padding: 5px 9px 5px 5px; border: 1px solid var(--dnf-border); border-radius: 12px; text-align: left; background: var(--dnf-surface); }
.moji-theme-button:hover { background: var(--dnf-accent-soft); border-color: var(--dnf-accent-line); }
.moji-theme-complete { background: color-mix(in srgb, var(--dnf-badge) 92%, var(--dnf-border)); }
.moji-theme-complete:hover { background: color-mix(in srgb, var(--dnf-badge) 82%, var(--dnf-accent-soft)); }
.moji-image { display: block; width: 100%; height: 100%; object-fit: contain; }
.moji-theme-cover { position: relative; display: grid; align-items: center; min-width: 0; box-sizing: border-box; height: 65px; padding: 3px; border-radius: 8px; background: color-mix(in srgb, var(--moji-cover-tint, #c4b5f0) 40%, var(--dnf-surface)); }
.moji-theme-cover > .moji-image { height: 54px; }
.moji-upcoming { display: flex; align-items: center; justify-content: center; gap: 6px; margin: 12px 0 0; padding: 8px 4px 2px; border-top: 1px dashed var(--dnf-border); color: var(--dnf-text-soft); font-size: 12px; line-height: 1.4; }
.moji-upcoming > .moji-image { flex: none; width: 23px; height: 23px; }
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .moji-upcoming:hover > .moji-image { animation: moji-upcoming-nod 420ms ease-in-out; }
}
@keyframes moji-upcoming-nod {
  32% { transform: translateY(-2px) rotate(-10deg); }
  65% { transform: rotate(6deg); }
}
.moji-theme[data-theme-index='1'] { --moji-cover-tint: #efb4cd; }
.moji-theme[data-theme-index='2'] { --moji-cover-tint: #b2c9ed; }
.moji-theme[data-theme-index='3'] { --moji-cover-tint: #badbb4; }
.moji-theme[data-theme-index='4'] { --moji-cover-tint: #edd19b; }
.moji-theme-summary { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) 66px; align-items: start; column-gap: 7px; row-gap: 4px; }
.moji-theme-text { display: grid; gap: 5px; min-width: 0; padding-top: 2px; }
.moji-theme-status { display: grid; justify-items: end; align-content: start; min-height: 49px; }
.moji-theme-status .moji-count { font-size: 12px; }
.moji-theme-arrow { justify-self: center; width: 7px; height: 7px; border-top: 1px solid var(--dnf-muted); border-right: 1px solid var(--dnf-muted); transform: rotate(45deg); }
.moji-theme-name { font-size: 14px; letter-spacing: -.035em; overflow-wrap: anywhere; }
.moji-theme-summary .moji-description { font-size: 12px; }
.moji-meter { display: flex; justify-content: space-between; align-items: baseline; gap: 4px; margin-top: auto; padding-top: 3px; }
.moji-meter .moji-count { color: var(--dnf-text); font-weight: 700; }
.moji-percent { color: var(--dnf-tag-text); font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums; }
.moji-segmented-progress { position: relative; grid-column: 1 / -1; height: 5px; }
.moji-segmented-progress .moji-progress { position: absolute; inset: 0; height: 100%; opacity: 0; pointer-events: none; }
.moji-progress-slots { display: flex; height: 100%; gap: 3px; }
.moji-progress-slot { position: relative; flex: 1 1 0; min-width: 0; border-radius: 999px; background: color-mix(in srgb, var(--dnf-border) 78%, var(--dnf-muted)); }
.moji-progress-slot.is-filled { background: var(--dnf-accent); }
.moji-completion-label { margin-top: 6px; color: var(--dnf-text-soft); font-size: 10px; font-weight: 600; }
.moji-completion-star { position: absolute; inset-inline-end: 0; top: 50%; translate: 0 -50%; display: grid; place-items: center; width: 12px; height: 12px; border-radius: 50%; background: var(--dnf-surface); color: var(--dnf-accent); font-size: 10px; line-height: 1; }
@media (prefers-reduced-motion: no-preference) {
  .moji-completion-celebrating { animation: moji-star-settle 350ms ease-out both; }
}
@keyframes moji-star-settle {
  from { opacity: 0; transform: scale(.6); }
  62% { opacity: 1; transform: scale(1.2); }
  to { transform: scale(1); }
}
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
  .moji-theme-button { grid-template-columns: 58px minmax(0, 1fr) 9px; gap: 7px; padding-inline-end: 6px; }
  .moji-theme-summary { grid-template-columns: minmax(0, 1fr) 62px; column-gap: 5px; }
}
.moji-body > .moji-title, .moji-detail-nav { margin-bottom: 14px; }
.moji-detail-nav { align-items: center; justify-content: flex-start; gap: 10px; }
.moji-detail-nav .moji-back { min-height: 28px; min-width: 24px; }
.moji-detail { margin: 0; padding: 10px 12px; border-radius: 12px; background: linear-gradient(105deg, color-mix(in srgb, #72cad9 23%, var(--dnf-surface)), color-mix(in srgb, #87a9ed 24%, var(--dnf-surface))); }
.moji-detail + .moji-stickers { margin-top: 12px; }
.moji-detail > .moji-image { height: 61px; }
.moji-initials { color: var(--dnf-tag-text); font-size: 16px; font-weight: 800; letter-spacing: .12em; }
.moji-theme-condition { color: var(--dnf-muted); font-size: 12px; line-height: 1.4; word-break: keep-all; }
.moji-theme-condition .moji-initials { font-size: inherit; letter-spacing: normal; }
.moji-theme-rule { margin: 9px 0 12px; display: flex; align-items: center; min-height: 56px; gap: 12px; padding: 9px 11px; border: 1px solid var(--dnf-divider); border-radius: 10px; background: var(--dnf-surface); }
.moji-rule-copy { display: grid; gap: 3px; word-break: keep-all; }
.moji-rule-copy span { color: var(--dnf-muted); font-size: 11px; font-weight: 600; }
.moji-rule-length { color: var(--dnf-tag-text); }
.moji-theme-rule .moji-initials { padding: 3px 12px; border-radius: 8px; background: var(--dnf-accent-soft); font-size: 25px; line-height: 1.2; }
@media (max-width: 310px) {
  .moji-theme-rule { gap: 8px; padding-inline: 8px; }
  .moji-rule-copy strong { font-size: 12px; }
}
.moji-theme-progress { display: grid; gap: 5px; margin-bottom: 9px; font-size: 12px; }
.moji-history-button { border: 0; border-radius: 5px; padding: 3px 5px; background: transparent; color: var(--dnf-tag-text) !important; }
.moji-history-button:hover { background: var(--dnf-accent-soft); }
.moji-sticker { min-height: 130px; align-content: stretch; justify-items: stretch; }
.moji-empty-slot { place-content: center; place-items: center; gap: 5px; border: 1px solid var(--dnf-divider); border-radius: 10px; background: var(--dnf-surface); }
.moji-empty-slot .moji-placeholder { width: 44px; height: 38px; }
.moji-empty-slot .moji-description { font-size: 11px; }
.moji-empty-slot[aria-current='step'] { border-color: var(--dnf-accent); background: var(--dnf-accent-soft); }
.moji-empty-slot[aria-current='step'] .moji-description { color: var(--dnf-tag-text); font-weight: 700; }
.moji-flip { perspective: 900px; }
.moji-flip-stage { display: grid; min-width: 0; transform-style: preserve-3d; transition: transform 300ms ease-in-out; }
.moji-flip[data-face='back'] .moji-flip-stage { transform: rotateY(180deg); }
button.moji-face, .moji-face { position: relative; grid-area: 1 / 1; display: flex; flex-direction: column; align-items: center; justify-content: center; min-width: 0; border: 1px solid var(--dnf-divider); border-radius: 10px; background: var(--dnf-surface); padding: 9px 6px; backface-visibility: hidden; }
.moji-front { gap: 6px; }
.moji-front > .moji-image { width: min(77px, 100%); height: 60px; }
.moji-front > .moji-description { font-size: 11px; line-height: 1.32; }
.moji-back-face { padding-inline: 14px; transform: rotateY(180deg); cursor: pointer; }
.moji-facts { display: grid; align-self: stretch; gap: 8px; margin: 0; }
.moji-facts > div { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 4px; font-size: 11px; }
.moji-facts dt { color: var(--dnf-muted); }
.moji-facts dd { margin: 0; overflow-wrap: anywhere; }
.moji-book .moji-meaning-button { align-self: stretch; min-height: 28px; margin-top: 9px; border: 1px solid var(--dnf-accent-line); border-radius: 7px; color: var(--dnf-tag-text); background: var(--dnf-accent-soft); font-size: 11px; }
.moji-new { position: absolute; inset: 4px 4px auto auto; border-radius: 6px; padding: 2px 4px; background: var(--dnf-accent-soft); color: var(--dnf-tag-text); font-size: 10px; }
.moji-meaning-popover { position: fixed; inset: 0; box-sizing: border-box; width: min(308px, calc(100vw - 24px)); max-height: min(380px, calc(100dvh - 24px)); margin: auto; padding: 13px; overflow: auto; overscroll-behavior: contain; border: 1px solid var(--dnf-border); border-radius: 12px; background: var(--dnf-surface); color: var(--dnf-text); box-shadow: var(--dnf-shadow); text-align: left; }
.moji-meaning-popover header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-bottom: 8px; border-bottom: 1px solid var(--dnf-divider); }
.moji-meaning-popover h2 { margin: 0; font-size: 15px; }
.moji-book .moji-meaning-close { width: 28px; min-height: 28px; padding: 0; border: 0; border-radius: 6px; background: transparent; font-size: 20px; }
.moji-history { list-style: none; margin: 0; padding: 4px 11px; border: 1px solid var(--dnf-divider); border-radius: 10px; background: var(--dnf-surface); }
.moji-history li + li { border-top: 1px solid var(--dnf-divider); }
.moji-history summary { display: flex; justify-content: space-between; gap: 8px; padding: 10px 0; list-style: none; }
.moji-history summary::-webkit-details-marker { display: none; }
.moji-history summary span { color: var(--dnf-tag-text); }
.moji-history .moji-less, .moji-history details[open] .moji-more { display: none; }
.moji-history details[open] .moji-less { display: inline; }
.moji-definition p { margin: 8px 0; line-height: 1.5; word-break: keep-all; overflow-wrap: anywhere; }
.moji-definition .moji-example { color: var(--dnf-muted); }
@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .moji-flip[data-face='front']:hover .moji-front .moji-image { transform-origin: 50% 78%; animation: moji-small-motion 420ms ease-in-out; }
  .moji-flip[data-art='1'] { --moji-peak: translateY(-2px) rotate(3deg) scale(1.025); }
  .moji-flip[data-art='2'] { --moji-peak: translateY(1px) rotate(-3deg); --moji-rebound: rotate(1deg); }
  .moji-flip[data-art='3'] { --moji-peak: translateX(-2px) rotate(-3deg); --moji-rebound: translateX(2px) rotate(2deg); }
  .moji-flip[data-art='5'] { --moji-peak: translateY(-2px) rotate(-2deg); --moji-rebound: translateY(-1px) rotate(2deg); }
  .moji-flip[data-art='8'] { --moji-peak: rotate(3deg); --moji-rebound: rotate(-2deg); }
  .moji-flip[data-art='12'] { --moji-peak: translateX(2px) rotate(3deg); }
  .moji-flip[data-art='10'] { --moji-peak: translateY(-4px); }
  .moji-flip[data-art='19'] { --moji-peak: rotate(-4deg); }
  .moji-flip[data-art='20'] { --moji-peak: rotate(4deg); --moji-rebound: rotate(-3deg); }
  .moji-flip[data-art='13'] { --moji-peak: translateX(-2px) rotate(-3deg); --moji-rebound: translateX(1px) rotate(1deg); }
  .moji-flip[data-art='15'] { --moji-peak: scale(.98); --moji-rebound: scale(1.025); }
}
@keyframes moji-small-motion {
  40% { transform: var(--moji-peak, translateY(-2px)); }
  70% { transform: var(--moji-rebound, none); }
}
@media (prefers-reduced-motion: reduce) { .moji-flip-stage { transition: none; } }
`;
