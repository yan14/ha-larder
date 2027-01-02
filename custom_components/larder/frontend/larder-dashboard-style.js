/** Larder dashboard: stylesheet (inserted into the shadow DOM). */
export const STYLE = `
  /* 6.11.2: the page itself scrolls (pull to refresh, tap on the status bar goes to the top); header and
     navigation stick to the edges. The minimum height is measured in _fitHeight. */
  :host { position: relative; display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; background: var(--primary-background-color);
    color: var(--primary-text-color); font-family: var(--paper-font-body1_-_font-family, Roboto, sans-serif); }
  [hidden] { display: none !important; }
  /* 6.27 (newbie test): no grey browser buttons – buttons without their own class look like the others */
  :where(main, .dialog) button:where(:not([class])) { font: inherit; font-size: 14px; padding: 6px 12px; border-radius: 8px; cursor: pointer;
    border: 1px solid var(--primary-color); background: var(--card-background-color, #fff); color: var(--primary-color); }
  /* 7.53 (third user test): the same for buttons whose class has no look of its own in this place, and for selects */
  :where(main, .dialog, .cookmode) :where(button.chip, button.moreitem, button.submit) { font: inherit; font-size: 14px; min-height: 40px; padding: 6px 14px; border-radius: 10px; cursor: pointer; border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-color); }
  :where(main, .dialog, .cookmode) :where(button.submit) { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
  :where(main, .dialog, .cookmode) :where(select) { font: inherit; font-size: 15px; min-height: 40px; max-width: 100%; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  :where(main, .dialog) button:where(:not([class])):disabled { opacity: 0.5; cursor: default; }
  .dialog .notifyrow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .dialog code.notifyaction { font-size: 13px; padding: 4px 8px; border-radius: 6px; background: var(--secondary-background-color, #f0f0f0); word-break: break-all; }
  .dialog .notifylist .boughtrow a.pdf { flex: 0 0 auto; align-self: center; padding: 6px 14px; font-size: 14px; }
  .dialog .notifylist .boughtrow button[data-role="notify-ask"] { flex: 0 0 auto; align-self: center; white-space: nowrap; }
  .dialog .notifyself { margin: 8px 0 4px; padding: 10px 12px; border-radius: 10px; background: var(--secondary-background-color, #f5f5f5); }
  .dialog .notifyself h3 { margin: 0 0 4px; font-size: 15px; }
  .dialog .notifyself p { margin: 0 0 8px; }
  /* 7.1 (#351/#356): the cooking mode – full screen, large type */
  .cookmode { position: fixed; inset: 0; z-index: 30; display: flex; flex-direction: column; gap: 10px; padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
    overflow-y: auto; background: var(--primary-background-color); color: var(--primary-text-color); }
  .cookmode[hidden] { display: none; }
  .cookdishes { display: flex; flex-wrap: wrap; gap: 8px; }
  .cookdishes button, .cookpick button, .cookpick select { min-height: 44px; padding: 4px 14px; border-radius: 10px; font: inherit; font-size: 16px; border: 1px solid var(--divider-color);
    background: var(--card-background-color); color: var(--primary-text-color); cursor: pointer; }
  .cookdishes button[data-role=cook-dish] { display: flex; flex-direction: column; align-items: flex-start; justify-content: center; max-width: 60vw; text-align: left; }
  .cookdishes button.active { border-color: var(--primary-color); box-shadow: inset 0 0 0 1px var(--primary-color); font-weight: 600; }
  .cookdishes .sub { font-size: 13px; font-weight: 400; color: var(--secondary-text-color); }
  .cookpick { display: flex; flex-wrap: wrap; gap: 8px; }
  .cookpick select { flex: 1 1 180px; min-width: 0; }
  .cookpick button.submit { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: transparent; }
  .cooktimers.probes:empty { display: none; }
  .cooktimer.lost { background: color-mix(in srgb, var(--error-color, #db4437) 18%, transparent); }
  .corebox { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; margin: 12px 0; padding: 10px 12px; border-radius: 10px; text-align: left; border: 1px solid var(--divider-color); }
  .corebox p { margin: 0; }
  .corebox .warn { color: color-mix(in srgb, var(--error-color, #db4437) 75%, var(--primary-text-color, #000)); }
  .corebox .sub { font-size: 14px; color: var(--secondary-text-color); }
  .corebox button { min-height: 44px; margin-top: 4px; padding: 6px 14px; border-radius: 10px; border: 1px solid var(--divider-color); font: inherit; background: var(--secondary-background-color); color: var(--primary-text-color); cursor: pointer; }
  .dialog .coresources, .dialog .coresources a { color: var(--primary-color); font-size: 13px; margin: 0; }
  .shareqr { display: flex; flex-direction: column; align-items: center; gap: 4px; margin: 12px 0; text-align: center; }
  .shareqr img { width: min(100%, 340px); height: auto; border-radius: 10px; }
  .shareqr .sub { font-size: 14px; color: var(--secondary-text-color); }
  .shareway > .hint { margin-top: 10px; }
  .shareway textarea { width: 100%; box-sizing: border-box; }
  .exportlist { max-height: 240px; overflow: auto; }
  .coretable { display: flex; flex-direction: column; gap: 8px; }
  .corerow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 4px 0; border-top: 1px solid var(--divider-color); }
  .corerow .name { flex: 1 1 100%; font-size: 14px; }
  .corerow.active .name { font-weight: 600; }
  .corerow .chip { min-height: 36px; padding: 4px 12px; border-radius: 18px; border: 1px solid var(--divider-color); font: inherit; font-size: 14px; background: none; color: var(--primary-text-color); cursor: pointer; }
  .corerow .chip:disabled { cursor: default; }
  .recipemore { margin-top: 10px; }
  .recipemore summary { display: flex; align-items: center; min-height: 36px; cursor: pointer; color: var(--primary-color); }
  .tinactive { margin: 8px 0; padding: 8px 12px; border-radius: 10px; background: color-mix(in srgb, var(--primary-color) 12%, transparent); }
  .tinactive p { margin: 4px 0; }
  .tinactive button { min-height: 36px; padding: 0; border: none; background: none; font: inherit; color: var(--primary-color); cursor: pointer; }
  .tinfields { margin: 0; padding: 10px; border: 1px solid var(--divider-color); border-radius: 10px; min-width: 0; }
  .tinfields select { width: 100%; }
  .tinsizes { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; margin-top: 8px; align-items: end; }
  .tinfields .hint { margin: 6px 0 0; }
  .tinresult { margin: 0; font-size: 18px; font-weight: 600; }
  .swaplist { list-style: none; margin: 0; padding: 0; }
  .swaplist li { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 40px; }
  .swaplist button { min-width: 40px; min-height: 40px; border: none; background: none; font: inherit; color: var(--primary-text-color); cursor: pointer; }
  .versions details { border-top: 1px solid var(--divider-color); padding: 6px 0; }
  .versions summary { min-height: 36px; cursor: pointer; }
  .versions button { min-height: 40px; padding: 6px 14px; border-radius: 10px; border: 1px solid var(--divider-color); font: inherit; background: none; color: var(--primary-color); cursor: pointer; }
  .cookings .cookticks { list-style: none; padding: 0; }
  .cookticks li { display: flex; align-items: flex-start; gap: 10px; }
  .cookticks label { display: flex; align-items: flex-start; gap: 10px; min-height: 36px; cursor: pointer; }
  .cookticks input { width: 22px; height: 22px; flex: none; margin: 2px 0 0; accent-color: var(--primary-color); }
  .cookticks input:checked ~ * { text-decoration: line-through; color: var(--secondary-text-color); }
  .cookticks button.link { min-height: 36px; margin: 0; padding: 2px 0; text-decoration: none; border: none; background: none; font: inherit; text-align: left; color: var(--primary-text-color); cursor: pointer; }
  .cookticks li.now button.link { font-weight: 600; }
  .startrow { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 0; }
  .startrow + .startrow { border-top: 1px solid var(--divider-color); }
  .startrow .name { display: flex; flex-direction: column; min-width: 0; }
  .startrow .sub { font-size: 12px; color: var(--secondary-text-color); overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .startrow button { flex: none; min-height: 40px; padding: 6px 14px; border-radius: 18px; font: inherit; font-size: 14px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-color); cursor: pointer; }
  .mealtimes { margin: 0; padding-left: 20px; }
  .mealtimes li { margin: 4px 0; }
  .cookhead { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
  .cookhead h2 { flex: 1 1 auto; margin: 0; font-size: 22px; font-weight: 600; color: var(--primary-text-color); text-transform: none; letter-spacing: normal; }
  .cookhead h2:focus { outline: none; }
  .cookhead button, .cooknav button, .cookstarts button, .cookown button { min-height: 44px; padding: 6px 14px; border-radius: 10px; font-size: 16px;
    border: 1px solid var(--divider-color); background: var(--secondary-background-color, #f5f5f5); color: var(--primary-text-color); cursor: pointer; }
  .cooktimers { display: flex; flex-wrap: wrap; gap: 8px; }
  .cooktimer { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 999px; background: var(--secondary-background-color, #f5f5f5); font-size: 18px; }
  .cooktimer .left { font-variant-numeric: tabular-nums; font-weight: 600; }
  .cooktimer.done { background: #ffa600; color: #1a1a1a; animation: cookpulse 1s ease-in-out infinite alternate; }
  @keyframes cookpulse { from { transform: scale(1); } to { transform: scale(1.06); } }
  @media (prefers-reduced-motion: reduce) { .cooktimer.done { animation: none; } }
  .cooktimer .timerx { min-width: 36px; min-height: 36px; border: none; background: none; font-size: 16px; color: inherit; cursor: pointer; }
  .cookbody { flex: 1 1 auto; }
  .cookcount { margin: 8px 0 4px; color: var(--secondary-text-color); font-size: 16px; }
  .cookstep { margin: 0 0 16px; font-size: clamp(24px, 5vw, 40px); line-height: 1.35; font-weight: 500; }
  .cookstarts { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
  .cookown, .cookings { margin: 10px 0; }
  .cookown summary, .cookings summary { min-height: 36px; font-size: 16px; cursor: pointer; }
  .cookown input { min-height: 40px; margin: 6px 6px 6px 0; font-size: 16px; }
  .cookown input[type=number] { width: 80px; }
  .cookings ul { margin: 6px 0; padding-left: 22px; font-size: 18px; }
  .cookings li { margin: 4px 0; }
  :where(.cookmode) :where(input:not([type="checkbox"])) { font: inherit; font-size: 16px; min-height: 44px; padding: 6px 10px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .recipe { scroll-margin-top: 72px; }
  .cooknav { display: flex; gap: 10px; position: sticky; bottom: 0; padding-top: 8px; background: var(--primary-background-color);
    box-shadow: 0 calc(14px + env(safe-area-inset-bottom, 0px)) 0 var(--primary-background-color); } /* 7.53: nothing shines through below */
  .cooknav button { flex: 1 1 0; min-height: 56px; font-size: 20px; }
  .cooknav button.submit { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
  .cooknav button:disabled { opacity: .5; }
  .original { font-size: .85em; }
  button.chip.resume { display: block; margin: 0 0 10px; }
  /* 7.1 (#55): the kitchen view for a wall tablet */
  :host([kiosk]) header, :host([kiosk]) nav { display: none; }
  .kitchen { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; align-items: start; }
  .ktile { padding: 14px 16px; border-radius: 14px; background: var(--card-background-color); box-shadow: var(--ha-card-box-shadow, 0 1px 3px rgba(0, 0, 0, .12)); }
  .ktile h3 { margin: 0 0 8px; font-size: 20px; color: var(--primary-text-color); text-transform: none; letter-spacing: normal; }
  .ktile .empty { margin: 0; color: var(--secondary-text-color); font-size: 18px; }
  .ktile .big { margin: 0; font-size: 26px; font-weight: 600; }
  .kplan { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 6px 0; }
  .kplan .dish { flex: 1 1 auto; font-size: 20px; }
  .kplan button, .ktile > button { min-height: 44px; padding: 6px 14px; border-radius: 10px; font-size: 16px; border: 1px solid var(--divider-color);
    background: var(--secondary-background-color, #f5f5f5); color: var(--primary-text-color); cursor: pointer; }
  .ktile > button.submit { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); margin-top: 8px; }
  .klist { margin: 0; padding: 0; list-style: none; }
  .klist li { display: flex; flex-wrap: wrap; gap: 2px 10px; padding: 6px 0; border-bottom: 1px solid var(--divider-color); font-size: 18px; }
  .klist li:last-child { border-bottom: none; }
  .klist .what { flex: 1 1 auto; font-weight: 500; }
  .klist .when { font-variant-numeric: tabular-nums; }
  .klist li.today .when, .klist li.past .when { color: color-mix(in srgb, var(--error-color, #db4437) 75%, var(--primary-text-color, #000)); font-weight: 600; }
  .klist .sub { flex-basis: 100%; font-size: 14px; }
  .kfoot { margin-top: 10px; }
  /* 7.0 (#348): Larder by voice */
  .dialog .voiceexamples h3, .dialog .voicesection h3 { margin: 12px 0 4px; font-size: 15px; }
  .dialog .voiceexamples ul { margin: 0; padding-left: 20px; }
  .dialog .voiceexamples li { margin: 2px 0; }
  .dialog .voicesection { margin: 8px 0; padding: 10px 12px; border-radius: 10px; background: var(--secondary-background-color, #f5f5f5); }
  .dialog .voicesection p { margin: 0 0 8px; }
  .dialog .voicesection a.pdf { display: inline-block; padding: 6px 14px; font-size: 14px; }
  .dialog .voicetry { display: flex; gap: 8px; }
  .dialog .voicetry input { flex: 1 1 auto; min-width: 0; }
  .dialog .voiceanswer { min-height: 1.4em; font-weight: 500; }
  /* 7.64 (#518): holiday */
  .holidaylist { margin: 0; }
  .holidaylist > h3, .holidayneeded > h3 { margin: 0 0 6px; }
  .holidayrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 10px 0; border-top: 1px solid var(--divider-color); }
  .holidayrow .text { flex: 1 1 140px; min-width: 0; display: flex; flex-direction: column; overflow-wrap: anywhere; }
  .holidayrow .sub, .holidayneeded .sub { color: var(--secondary-text-color); font-size: 13px; }
  .holidayrow .tileacts { display: flex; flex-flow: row wrap; gap: 6px; }
  .holidayrow .tileacts button { flex: none; width: auto; padding: 6px 10px; }
  .holidayrow.done .name { text-decoration: line-through; color: var(--secondary-text-color); }
  .holidayrow.done .tileacts { display: none; }
  .holidayneeded { display: flex; flex-direction: column; gap: 8px; margin: 0; }
  .holidayneeded > p { margin: 0; }
  /* 7.63 (#517): the daily reminder, folds for what is rarely needed or reserved */
  .dialog .daily { display: flex; flex-direction: column; gap: 8px; margin: 12px 0; }
  .dialog .daily > p { margin: 0; }
  .dialog .daily p:empty { display: none; }
  .hint.warn { color: color-mix(in srgb, var(--warning-color, #b26a00) 55%, var(--primary-text-color, #000)); }
  .rarefold, .reserved { margin-top: 12px; }
  .rarefold > summary, .reserved > summary { cursor: pointer; padding: 10px 0; color: var(--primary-color); font-weight: 500; }
  .reserved > .hint, .adminnote { margin: 0 0 8px; font-size: 13px; color: var(--secondary-text-color); }
  .reserved .name { color: var(--secondary-text-color); }
  .dialog .notifylist .moreblueprints summary { cursor: pointer; padding: 10px 0; color: var(--primary-color); font-weight: 500; }
  .stat.todo > .putreminder, .stat.todo > div, .stat.todo > p, .stat.todo > button { margin: 4px 0; }
  .putreminder > button.link + button.link { margin-left: 12px; color: var(--secondary-text-color); }
  .stat.todo button.link { text-align: left; }
  .stat.todo > p button.link, .stat.todo > .goalline { min-height: 32px; }
  .stat.todo > h3 { margin-bottom: 6px; }
  .daychips { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px; }
  details.shopextras { margin: 6px 0 10px; }
  details.shopextras > summary { cursor: pointer; color: var(--secondary-text-color); font-size: 14px; padding: 4px 0; }
  .startpair { display: flex; flex-direction: column; gap: 6px; align-items: stretch; }
  :where(.dialog, main) button:where(.icon) { font-size: 16px; line-height: 1.2; padding: 4px 10px; border-radius: 8px; cursor: pointer;
    border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); }
  :where(button.link) { font: inherit; background: none; border: 0; padding: 0; cursor: pointer; color: var(--primary-color); text-decoration: underline; }
  header { display: flex; align-items: center; gap: 8px; padding: 0 12px; height: 56px; box-sizing: border-box;
    background: var(--app-header-background-color, var(--primary-color)); color: var(--app-header-text-color, #fff);
    flex: 0 0 auto; z-index: 3; position: sticky; top: env(safe-area-inset-top, 0px); }
  header h1 { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-size: 20px; font-weight: 400; margin: 0; }
  header button { background: none; border: 0; color: inherit; font-size: 22px; cursor: pointer; padding: 4px 8px; }
  #menu { display: none; }
  :host([narrow]) #menu { display: inline-block; }
  main { flex: 1 0 auto;
    padding: 12px 16px 16px; box-sizing: border-box; display: flex; flex-direction: column; }
  main > * { flex: 0 0 auto; }
  main > .selbar { margin-top: auto; }
  /* Cards view: the bar on top (main), below it the embedded view scrolls */
  :host([no-prices]) .priceinfo, :host([no-prices]) .stockitem .sub.price, :host([no-prices]) .storeprices, :host([no-prices]) .pricehistory,
  :host([no-prices]) [data-role="stock-value"], :host([no-prices]) input.price, :host([no-prices]) [data-f="pa-price"],
  :host([no-prices]) .priceedit { display: none !important; }
  :host([classic-view]) main { flex: 0 0 auto; padding-bottom: 0; }
  larder-panel-embedded { flex: 1 0 auto; }
  /* 5.0: More – sections of actions (instead of the ⋮ menu) */
  section.more { background: var(--card-background-color, #fff); border: 1px solid var(--divider-color); border-radius: 12px;
    margin-bottom: 14px; overflow: hidden; display: flex; flex-direction: column; }
  section.more h3 { margin: 0; padding: 10px 16px 6px; font-size: 13px; font-weight: 500; color: var(--secondary-text-color);
    text-transform: uppercase; letter-spacing: .04em; }
  section.more button.moreitem { font: inherit; font-size: 15px; text-align: left; padding: 12px 16px; border: 0; background: none;
    color: var(--primary-text-color); cursor: pointer; border-top: 1px solid var(--divider-color); }
  section.more button.moreitem .sub { display: block; font-size: 12px; color: var(--secondary-text-color); margin-top: 2px; }
  .quick { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; margin: -4px 0 16px; }
  .quick button { font: inherit; font-size: 15px; padding: 12px 10px; border-radius: 12px; cursor: pointer; text-align: center;
    background: var(--card-background-color, #fff); color: var(--primary-text-color); border: 1px solid var(--divider-color); }
  .groupbar { display: flex; gap: 0; margin: 0 0 12px; border: 1px solid var(--divider-color, #ddd); border-radius: 18px; overflow: hidden; }
  .groupbar button { flex: 1; border: 0; background: none; padding: 8px 2px; font: inherit; font-size: 13px; white-space: nowrap; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: inherit; cursor: pointer; }
  .recipe li.have { color: var(--success-color, #2e7d32); }
  .storebar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 12px; }
  .storebar .lbl { font-size: 14px; color: var(--secondary-text-color); margin-right: 4px; }
  .storebar button.chip, .togetherbar button.chip, .quickline button.chip, .daychips button.chip { font: inherit; font-size: 14px; padding: 6px 12px; border-radius: 16px; cursor: pointer;
    border: 1px solid var(--divider-color, #ddd); background: var(--card-background-color, #fff); color: inherit; }
  .storebar button.chip.on, .daychips button.chip.on { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
  .storebar input { font: inherit; padding: 6px 10px; border-radius: 16px; border: 1px solid var(--divider-color, #ddd); }
  details.elsewhere summary { cursor: pointer; padding: 4px 0; color: var(--secondary-text-color); }
  .monthtile { display: block; width: 100%; text-align: left; margin: 12px 0; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--divider-color, #ddd); background: var(--card-background-color, #fff); color: inherit; font: inherit; cursor: pointer; }
  .monthtile.warn { border-color: var(--warning-color, #ffa600); }
  .groupbar button.active { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  nav button .ico { position: relative; }
  .navbadge { position: absolute; top: -4px; right: -12px; min-width: 16px; height: 16px; padding: 0 4px; box-sizing: border-box;
    border-radius: 8px; background: var(--error-color, #db4437); color: #fff; font-size: 10px; font-weight: 600; line-height: 16px; text-align: center; }
  .searchlist { display: flex; flex-direction: column; gap: 6px; max-height: 55vh; overflow-y: auto; margin: 8px 0; }
  .searchrow { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; font: inherit; text-align: left; padding: 10px 12px;
    border-radius: 10px; border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); cursor: pointer; }
  .searchrow .sub { font-size: 12px; color: var(--secondary-text-color); }
  .dialog input[type="search"] { width: 100%; box-sizing: border-box; }
  .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 12px; }
  .bar .grow { flex: 1; }
  .scope { display: flex; gap: 0; margin: 0 0 12px; border: 1px solid var(--divider-color, #ddd); border-radius: 18px; overflow: hidden; }
  .scope button { flex: 1; border: 0; border-radius: 0; background: none; padding: 8px 4px; font: inherit; font-size: 14px; color: inherit; cursor: pointer;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .scope.compact button { display: flex; flex-direction: column; align-items: center; padding: 4px 2px; line-height: 1.15; }
  .scope.compact button .word { font-size: 11px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
  .groupwrap { margin: 0 0 12px; }
  .groupwrap .grouplabel { display: block; font-size: 12px; color: var(--secondary-text-color); margin: 0 0 4px 4px; }
  .groupwrap .groupbar { margin: 0; }
  .scope button.on { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
  h2.section { font-size: 18px; font-weight: 500; margin: 22px 0 10px; padding-top: 12px; border-top: 1px solid var(--divider-color, #ddd); }
  .hello + h2.section, .recall + h2.section { border-top: 0; padding-top: 0; margin-top: 4px; }
  .bar.ai select { flex: 1 1 40%; min-width: 0; }
  .bar.ai button { flex: 1 1 100%; }
  .bar.search input { flex: 1; min-width: 0; font: inherit; font-size: 15px; padding: 8px 14px; border-radius: 18px;
    border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .notice { position: fixed; left: 12px; right: 12px; bottom: calc(70px + env(safe-area-inset-bottom, 0px)); z-index: 45; max-width: 560px; margin: 0 auto; padding: 12px 16px; border-radius: 12px;
    font-size: 15px; line-height: 1.4; cursor: pointer; background: var(--primary-text-color, #212121); color: var(--card-background-color, #fff); box-shadow: 0 4px 16px rgba(0, 0, 0, .35); }
  :host([kiosk]) .notice { bottom: calc(16px + env(safe-area-inset-bottom, 0px)); }
  .notice button { font: inherit; font-size: 14px; font-weight: 500; margin: 2px 0 2px 8px; padding: 4px 12px; border-radius: 16px; cursor: pointer;
    border: 1px solid currentColor; background: none; color: inherit; }
  .labelbar { position: fixed; top: calc(8px + env(safe-area-inset-top, 0px)); left: 12px; right: 12px; z-index: 12; max-width: 520px; margin: 0 auto; padding: 10px 14px;
    display: flex; flex-wrap: wrap; align-items: center; gap: 8px; border-radius: 12px; font-size: 14px; background: var(--card-background-color, #fff); color: var(--primary-text-color);
    border: 1px solid var(--primary-color); box-shadow: 0 4px 16px rgba(0, 0, 0, .3); }
  .labelbar[hidden] { display: none; }
  .labelbar span { flex: 1 1 200px; overflow-wrap: anywhere; }
  .labelbar.ask span { flex-basis: 100%; }
  .labelbar button { font: inherit; min-height: 40px; padding: 6px 14px; border-radius: 10px; cursor: pointer; border: 1px solid var(--divider-color); background: var(--secondary-background-color, #f5f5f5); color: var(--primary-text-color); }
  .labelbar button.submit { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
  .dialog .labelgroup { border: 1px solid var(--divider-color); border-radius: 12px; margin: 8px 0; padding: 4px 12px 8px; display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 0 10px; }
  .dialog .labelgroup legend { padding: 0 4px; font-size: 13px; color: var(--secondary-text-color); }
  .dialog .labelgroup label.check { min-height: 40px; margin: 0; }
  .dialog .labelgroup .hint { grid-column: 1 / -1; margin: 4px 0 0; }
  .dialog img.labelpreview { display: block; box-sizing: border-box; max-width: 100%; max-height: 180px; margin: 8px auto; border: 1px solid var(--divider-color); border-radius: 6px; }
  .dialog .personbox { min-width: 0; border: 1px solid var(--divider-color); border-radius: 12px; margin: 8px 0; padding: 4px 12px 10px; }
  .dialog .personbox label { margin: 6px 0; }
  .dialog .personbox legend { padding: 0 4px; font-weight: 500; }
  .dialog .personbox select { max-width: 100%; }
  .dialog .pricetable:has(.peopletable) { overflow-x: auto; }
  .dialog .peopletable caption { text-align: left; font-weight: 500; padding: 4px 0; }
  .dialog .peopletable th:not(:first-child), .dialog .peopletable td:not(:first-child) { text-align: right; font-variant-numeric: tabular-nums; }
  .dialog .labellinks a { color: var(--primary-color); min-height: 32px; }
  .dialog .labellinks { display: flex; flex-wrap: wrap; gap: 8px 14px; }
  .dialog .choices { display: flex; flex-direction: column; gap: 8px; }
  .dialog button.choice { display: grid; grid-template-columns: 36px 1fr; column-gap: 10px; text-align: left; font: inherit; cursor: pointer;
    padding: 10px 12px; border-radius: 12px; border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
  .dialog button.choice .ico { grid-row: 1 / 3; font-size: 26px; align-self: center; }
  .dialog button.choice .name { font-size: 16px; }
  .dialog button.choice .sub { font-size: 12px; color: var(--secondary-text-color); }
  .dialog .howlist { display: flex; flex-direction: column; gap: 6px; }
  .dialog .howlist .choice { display: grid; grid-template-columns: 36px 1fr; column-gap: 10px; padding: 6px 4px; }
  .dialog .howlist .ico { grid-row: 1 / 3; font-size: 24px; align-self: center; }
  .dialog .howlist .sub { font-size: 12px; color: var(--secondary-text-color); }
  .dialog .itemrows { display: flex; flex-direction: column; gap: 10px; max-height: 45vh; overflow: auto; }
  .dialog .itemrow { display: flex; flex-direction: column; gap: 6px; padding-bottom: 10px; border-bottom: 1px solid var(--divider-color); }
  .dialog .itemrow.household::before { content: "🧻"; font-size: 12px; color: var(--secondary-text-color); }
  .dialog .itemmain, .dialog .itemsub { display: flex; gap: 6px; align-items: center; }
  .dialog .itemsub { flex-wrap: wrap; }
  .dialog .itemsub label.datelabel { flex: 1 1 100%; flex-direction: row; align-items: center; gap: 8px; font-size: 12px; }
  .dialog .itemmain input { flex: 1; min-width: 0; }
  .dialog .itemsub input[type="number"] { width: 72px; min-width: 0; }
  .dialog .itemsub select { min-width: 0; flex: 1; }
  .dialog .itemsub input[type="date"] { flex: 1; min-width: 0; }
  .dialog .itemsub label.times { flex-direction: row; align-items: center; gap: 4px; }
  .dialog .itemsub label.times input { width: 52px; }
  .dialog button.remove { font: inherit; border: 0; background: none; color: var(--secondary-text-color); cursor: pointer; padding: 6px; }
  .dialog ul.created { margin: 0; padding-left: 18px; font-size: 14px; max-height: 30vh; overflow: auto; }
  .dialog p.nfcitem { margin: 0; font-size: 17px; }
  .dialog .buttons { flex-wrap: wrap; }
  .tile .kindmark { position: absolute; top: 6px; left: 8px; font-size: 13px; opacity: .8; }
  p.count { margin: -4px 0 10px; font-size: 13px; color: var(--secondary-text-color); }
  .bar select, .bar button { font: inherit; font-size: 14px; color: var(--primary-text-color);
    background: var(--card-background-color, #fff); border: 1px solid var(--divider-color); border-radius: 18px; padding: 7px 12px; cursor: pointer; }
  .bar button.icon { padding: 6px 12px; font-size: 16px; line-height: 1.2; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 12px; }
  .chip { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; padding: 5px 6px 5px 12px; border-radius: 16px;
    background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .chip button { background: none; border: 0; color: inherit; font-size: 15px; cursor: pointer; padding: 0 6px; }
  h2 { font-size: 15px; font-weight: 500; margin: 18px 0 8px; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: .04em; }
  h2:first-child { margin-top: 0; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 10px; }
  .tile { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 4px; text-align: center;
    font: inherit; color: var(--primary-text-color); background: var(--card-background-color, #fff); border: 1px solid var(--divider-color);
    border-radius: 14px; padding: 12px 6px 10px; min-height: 104px; cursor: pointer; box-sizing: border-box; min-width: 0; }
  .tile .ico { font-size: 30px; line-height: 1.1; }
  .tile .name { font-size: 14px; font-weight: 500; max-width: 100%; line-height: 1.2; overflow: hidden; overflow-wrap: break-word; hyphens: auto;
    display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; }
  .tile .sub { font-size: 11px; color: var(--secondary-text-color); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tile .kcal { font-size: 10px; color: var(--secondary-text-color); margin-top: 2px; }
  .tile .allergen { font-size: 10px; color: color-mix(in srgb, var(--error-color, #c62828) 75%, var(--primary-text-color, #000)); font-weight: 600; margin-top: 2px; }
  .tile.empty { border-style: dashed; } /* 6.36: no fading – the dashed border says empty, the text stays readable in dark themes */
  .tile.selected, .row.selected { outline: 3px solid var(--primary-color); outline-offset: -3px; opacity: 1; }
  .tile .check, .row .check { position: absolute; top: 6px; right: 8px; font-size: 16px; color: var(--primary-color); }
  .row { position: relative; }
  .selbar { position: sticky; bottom: var(--larder-nav-h, 56px); z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
    margin: 12px -16px 0; padding: 10px 16px; background: var(--card-background-color, #fff); border-top: 1px solid var(--divider-color); }
  .selbar .count { flex: 1; font-size: 14px; color: var(--secondary-text-color); min-width: 90px; }
  .selbar button { font: inherit; font-size: 14px; border-radius: 18px; padding: 7px 12px; cursor: pointer;
    background: var(--card-background-color, #fff); color: var(--primary-text-color); border: 1px solid var(--divider-color); }
  .selbar button.primary { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
  .bar button.on { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
  /* 6.36 (#341): neutral badges from the theme (readable in dark themes too); orange/red in fixed colours – a light
     error colour of a theme (Material You) would make white text unreadable */
  .badge { font-size: 11px; padding: 1px 8px; border-radius: 10px; white-space: nowrap;
    background: var(--secondary-background-color, #e5e5e5); color: var(--primary-text-color, #212121); }
  .boughtrow button.strike { margin-left: auto; border: 0; background: none; color: var(--secondary-text-color); font-size: 18px; padding: 4px 8px; cursor: pointer; }
  .shopchips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: -4px 0 12px; }
  .shopchips .hint { font-size: 12px; margin: 0 4px 0 0; }
  .shopchips button.chip { background: none; color: var(--primary-color); border: 1px solid var(--divider-color); border-radius: 14px;
    padding: 3px 10px; font: inherit; font-size: 13px; cursor: pointer; }
  .boughtrow .name.editable { cursor: pointer; }
  .shoptotal { margin: 0 0 10px; }
  details.shoptotal > summary { cursor: pointer; }
  /* 7.3 (Block 88): checkout view, loyalty cards */
  .checkoutslides { display: flex; gap: 12px; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 6px; }
  .checkoutslide { flex: 0 0 100%; scroll-snap-align: center; text-align: center; box-sizing: border-box; }
  .checkoutslide.done { opacity: 0.5; }
  .checkoutslide img, .barcode img { display: block; margin: 8px auto; width: 100%; max-width: 420px; background: #fff; padding: 8px; border-radius: 8px; box-sizing: border-box; image-rendering: pixelated; }
  .cardnumber { font-family: monospace; font-size: 1.1em; letter-spacing: 0.05em; margin: 4px 0; }
  .voucherredeem { display: flex; gap: 8px; justify-content: center; align-items: center; flex-wrap: wrap; }
  .voucherredeem input { width: 7em; }
  .cardrow { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 6px 0; border-bottom: 1px solid var(--divider-color, #ddd); }
  .cardrow .name { flex: 1 1 110px; min-width: 0; overflow-wrap: anywhere; display: flex; flex-direction: column; }
  .cardsource[hidden] { display: none; }
  /* 7.4 (Block 89): plan rules, seasonal calendar */
  .planrules { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px 12px; margin: 8px 0; }
  .planrules label { display: flex; flex-direction: column; }
  .cardrow.seasonnow .name > span:first-child { font-weight: 600; }
  .chips.months { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
  .soontile { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .soontile > .tile { flex: 1; }
  .tileacts { display: flex; flex-direction: column; gap: 4px; }
  .tileacts button { font: inherit; font-size: 12px; padding: 5px 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--primary-color); border-radius: 10px; border: 1px solid var(--divider-color); background: none; cursor: pointer; }
  details.startmore { margin: 16px 0 8px; border: 1px solid var(--divider-color); border-radius: 12px; padding: 0 12px; }
  details.startmore > summary { cursor: pointer; padding: 10px 0; list-style: none; }
  details.startmore > summary::before { content: "▸ "; }
  details.startmore[open] > summary::before { content: "▾ "; }
  details.startmore > summary .sub { display: block; font-size: 12px; color: var(--secondary-text-color); }
  .tile .badge { white-space: normal; text-align: center; line-height: 1.3; max-width: 100%; }
  /* 6.33 (#332): readable – dark text on orange, the red a little darker (WCAG AA 4.5:1) */
  .badge.soon { background: #ffa600; color: #1a1a1a; }
  .kquestion { grid-column: 1 / -1; border: 2px solid var(--primary-color); }
  .kanswers { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 8px; }
  .kanswers button { min-height: 64px; min-width: 120px; font-size: 1.4em; padding: 8px 20px; }
  .milestones li.new { font-weight: 600; }
  .milestones .badge { margin-left: 6px; }
  .weeknutrition { border-top: 1px solid var(--divider-color, #ddd); margin-top: 8px; padding-top: 8px; }
  .weeknutrition p { margin: 4px 0; }
  .weeknutrition .hints { margin: 4px 0; padding-left: 18px; }
  .offerline button { margin-left: 8px; }
  .offerline { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .offerline button { min-height: 32px; padding: 0 8px; }
  .badge.mealiemark { background: #a34f00; color: #fff; margin-left: 6px; }
  .mealierow { padding: 8px 0; border-bottom: 1px solid var(--divider-color, #ddd); display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
  .importlist .dup { opacity: 0.7; }
  .badge.expired { background: #b3261e; color: #fff; }
  .list { display: flex; flex-direction: column; gap: 8px; }
  .row { display: flex; align-items: center; gap: 12px; text-align: left; font: inherit; color: var(--primary-text-color);
    background: var(--card-background-color, #fff); border: 1px solid var(--divider-color); border-radius: 12px; padding: 10px 12px; cursor: pointer; width: 100%; box-sizing: border-box; }
  .row .ico { font-size: 24px; }
  .row .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .row .name { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row .sub { font-size: 12px; color: var(--secondary-text-color); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row.empty { opacity: .8; }
  .note { color: var(--secondary-text-color); font-size: 14px; margin: 8px 0; }
  .scanpanel { margin: 0 0 12px; }
  .inventory { background: var(--card-background-color, #fff); border: 1px solid var(--divider-color); border-radius: 12px; padding: 10px 14px; }
  .inventory .lead { margin: 0 0 4px; }
  .inventory button { font: inherit; font-size: 14px; border-radius: 18px; padding: 6px 12px; cursor: pointer; margin: 6px 8px 0 0;
    border: 1px solid var(--divider-color); background: none; color: var(--primary-color); }
  ul.missing { margin: 4px 0; padding-left: 20px; font-size: 14px; }
  .dialog .buttons.outcome { flex-wrap: wrap; }
  .scanpanel .note { margin: 6px 0 0; }
  .segment { display: flex; border: 1px solid var(--divider-color); border-radius: 20px; padding: 3px; background: var(--card-background-color, #fff); touch-action: pan-y; }
  .segment button { flex: 1; font: inherit; font-size: 14px; border: 0; border-radius: 16px; padding: 8px 10px; cursor: pointer;
    background: transparent; color: var(--primary-text-color); transition: background .15s; }
  .segment button.on { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  div.note p { margin: 0 0 6px; }
  div.note button { font: inherit; font-size: 14px; border-radius: 18px; padding: 7px 12px; cursor: pointer; margin-top: 2px;
    background: var(--card-background-color, #fff); color: var(--primary-text-color); border: 1px solid var(--divider-color); }
  .hello { font-size: 26px; font-weight: 400; margin: 4px 0 14px; }
  .lead { font-size: 16px; margin: 0 0 12px; }
  .tiles + .lead { margin-top: 22px; }
  .help { display: flex; flex-direction: column; gap: 10px; margin-top: 22px; max-width: 420px; }
  .help button, button.primary { font: inherit; font-size: 15px; padding: 11px 14px; border-radius: 10px; cursor: pointer; text-align: left;
    background: var(--card-background-color, #fff); color: var(--primary-text-color); border: 1px solid var(--divider-color); }
  button.primary { background: var(--primary-color); color: var(--text-primary-color, #fff); border: 0; text-align: center; }
  button:disabled { opacity: .5; cursor: default; }
  nav { flex: 0 0 auto; z-index: 3; display: flex; position: sticky; bottom: 0; background: var(--card-background-color, #fff);
    border-top: 1px solid var(--divider-color); padding-bottom: env(safe-area-inset-bottom, 0); }
  nav button { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 2px 7px; font: inherit; font-size: 11px;
    background: none; border: 0; color: var(--secondary-text-color); cursor: pointer; min-width: 0; }
  nav button .ico { font-size: 20px; line-height: 1.1; }
  nav button.active { color: var(--primary-color); font-weight: 500; }
  nav button span:last-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .recipe { background: var(--card-background-color, #fff); border: 1px solid var(--divider-color); border-radius: 12px; padding: 12px 14px; margin-bottom: 10px; }
  .recipe h3 { margin: 0; font-size: 16px; font-weight: 500; display: flex; align-items: baseline; gap: 8px; cursor: pointer; }
  .recipe h3 .meta { font-size: 12px; font-weight: 400; color: var(--secondary-text-color); }
  .recipe .tag { font-size: 11px; color: var(--secondary-text-color); }
  /* 7.7 (Block 92): photo, stars, sections, cookbooks, tags */
  .recipe .recipepic { float: right; width: 72px; height: 72px; object-fit: cover; border-radius: 10px; margin: 0 0 6px 10px; }
  .recipe.withpic::after { content: ""; display: block; clear: both; }
  .recipe h3 .rating { color: color-mix(in srgb, var(--warning-color, #ffa600) 60%, var(--primary-text-color, #000)); letter-spacing: .05em; }
  .ratingrow { display: flex; gap: 2px; align-items: center; margin-bottom: 6px; }
  .ratingrow button { background: none; border: none; font-size: 22px; line-height: 1; min-width: 36px; min-height: 36px; cursor: pointer; color: var(--secondary-text-color); }
  .ratingrow button.on { color: color-mix(in srgb, var(--warning-color, #ffa600) 60%, var(--primary-text-color, #000)); }
  .ratingrow button.heart.on { color: color-mix(in srgb, var(--error-color, #db4437) 70%, var(--primary-text-color, #000)); }
  .recipe li.section { list-style: none; margin: 8px 0 2px -20px; font-weight: 600; }
  .cookbooks .link { font-size: 13px; }
  .recipepicks { max-height: 220px; overflow: auto; display: flex; flex-direction: column; gap: 2px; }
  .taglist { list-style: none; padding: 0; margin: 0 0 10px; }
  .taglist li { display: flex; flex-wrap: wrap; gap: 8px; align-items: baseline; padding: 6px 0; border-bottom: 1px solid var(--divider-color); }
  .taglist .tagname { font-weight: 500; }
  .cookpic { width: 120px; height: 120px; object-fit: cover; border-radius: 12px; float: right; margin: 0 0 8px 12px; }
  /* 7.8 (Block 93): history, equipment, step ingredients, place pictures */
  .recipe .tag.cooked { color: var(--secondary-text-color); }
  .recipe .tag.equipment.warn { color: color-mix(in srgb, var(--warning-color, #ffa600) 55%, var(--primary-text-color, #000)); }
  .cookedhistory { margin: 4px 0 8px; }
  .cookedhistory ul { list-style: none; padding: 0; margin: 4px 0; }
  .cookedhistory li { display: flex; align-items: center; gap: 8px; padding: 3px 0; font-size: 13px; }
  .cookedhistory img.plate { width: 44px; height: 44px; object-fit: cover; border-radius: 8px; }
  .cookedhistory li { flex-wrap: wrap; gap: 2px 8px; }
  .recipenote { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; margin: 4px 0; }
  .recipenote .notetext, .cooknotes .notetext { white-space: pre-wrap; overflow-wrap: anywhere; }
  .noteedit { display: grid; gap: 6px; width: 100%; margin: 6px 0; }
  .noteedit textarea { width: 100%; box-sizing: border-box; font: inherit; padding: 8px; border-radius: 8px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); }
  .noteedit .notebuttons { display: flex; gap: 8px; }
  .cooknotes { border-left: 4px solid var(--primary-color); padding: 4px 12px; margin: 0 0 12px; text-align: left; }
  .cooknotes p { margin: 4px 0; }
  .cookedfeedback { border: 1px solid var(--divider-color); border-radius: 12px; padding: 8px 10px; margin-bottom: 10px; }
  .dialog .equipmentpick .checks, .equipmentpick .checks { display: grid; grid-template-columns: repeat(auto-fill, minmax(135px, 1fr)); gap: 6px 4px; max-height: none; }
  .equipmentpick .check { overflow-wrap: anywhere; gap: 4px; }
  .equipmentpick summary { min-height: 36px; display: flex; align-items: center; cursor: pointer; color: var(--primary-color); }
  .equipmentpick .grouphead { margin: 10px 0 4px; font-weight: 600; }
  .equipmentnews .row2 { display: flex; flex-wrap: wrap; gap: 8px; }
  .equipmentnews button { min-height: 40px; padding: 6px 14px; border-radius: 10px; border: 1px solid var(--divider-color); font: inherit; cursor: pointer; background: var(--card-background-color); color: var(--primary-text-color); }
  .equipmentnews button.submit { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: transparent; }
  .devicefilter select { width: 100%; min-height: 40px; border-radius: 10px; border: 1px solid var(--divider-color); padding: 6px 10px; font: inherit; background: var(--card-background-color); color: var(--primary-text-color); }
  .cookready { margin: 0 0 12px; padding: 8px 12px; border-radius: 10px; background: color-mix(in srgb, var(--primary-color) 12%, transparent); text-align: left; }
  .stepingredients { margin: 0 0 10px; padding-left: 20px; font-size: 1.05em; }
  .tile.withpic .tilepic { width: 100%; height: 64px; object-fit: cover; border-radius: 10px; }
  .row .rowpic { width: 36px; height: 36px; object-fit: cover; border-radius: 8px; flex: none; }
  .chip .chippic, .compchip .chippic { width: 20px; height: 20px; object-fit: cover; border-radius: 4px; margin-right: 4px; vertical-align: middle; }
  .placephoto { display: block; max-width: 100%; max-height: 200px; object-fit: cover; border-radius: 12px; margin: 0 0 8px; }
  .placephotobuttons { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
  .kplan .kpic { width: 44px; height: 44px; object-fit: cover; border-radius: 8px; margin-right: 8px; vertical-align: middle; }
  .recipe .body { margin-top: 8px; font-size: 14px; }
  .recipe .body h4 { margin: 10px 0 4px; font-size: 13px; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: .04em; }
  .recipe ul, .recipe ol { margin: 0; padding-left: 20px; }
  .recipe .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .recipe .actions button { font: inherit; font-size: 14px; padding: 6px 12px; border-radius: 8px; cursor: pointer; background: none;
    color: var(--primary-color); border: 1px solid var(--primary-color); }
  .recipe .actions button.danger { color: color-mix(in srgb, var(--error-color, #db4437) 75%, var(--primary-text-color, #000)); border-color: var(--error-color, #db4437); }
  .error { color: color-mix(in srgb, var(--error-color, #db4437) 75%, var(--primary-text-color, #000)); font-size: 14px; margin: 8px 0; }
  .putreminder { display: block; margin: 6px 0; text-align: left; font: inherit; font-size: 14px; background: none; cursor: pointer; border: 1px solid var(--divider-color); border-radius: 14px; padding: 4px 12px; color: var(--primary-color); }
  .putnew input[data-f="pa-name"] { flex: 1 1 160px; }
  .goalline { margin: 6px 0; font-size: 14px; }
  .goalline.ok { color: color-mix(in srgb, var(--success-color, #43a047) 70%, var(--primary-text-color, #000)); }
  .goalline.miss { color: color-mix(in srgb, var(--warning-color, #ffa600) 60%, var(--primary-text-color, #000)); }
  .rank.trends .count { margin-left: 6px; font-size: 0.85em; }
  .rank.trends .sub { display: block; font-size: 0.85em; color: var(--secondary-text-color); }
  .rank.trends .trend-up { color: color-mix(in srgb, var(--error-color, #db4437) 75%, var(--primary-text-color, #000)); }
  .rank.trends .trend-down { color: var(--success-color, #43a047); }
  .errorbox { border: 1px solid var(--error-color, #db4437); border-radius: 10px; padding: 4px 10px; margin: 8px 0; }
  .errorbox .error { margin: 4px 0; font-weight: 600; }
  .errordetail { font-size: 12px; color: var(--secondary-text-color); margin: 0 0 4px; overflow-wrap: anywhere; }
  .overlay { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, .5); padding: 16px; }
  .overlay { z-index: 40; } /* 7.51: also over the cooking mode */
  .dialog { background: var(--card-background-color, #fff); color: var(--primary-text-color); border-radius: 14px; padding: 18px;
    width: 100%; max-width: 460px; max-height: 90vh; overflow-y: auto; overscroll-behavior: contain; box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; }
  /* 6.11.2: ✕ top right, sticky while the dialog scrolls, without taking space */
  /* 6.15.1: diet filter, a planned dish opens its recipe */
  .dietfilter { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 10px; }
  .dietfilter .chip { font: inherit; font-size: 13px; padding: 4px 10px; border-radius: 14px; cursor: pointer;
    border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .dietfilter .chip.active { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
  .plans button.title.link { font: inherit; background: none; border: 0; padding: 0; cursor: pointer; color: var(--primary-color); text-align: left; }
  /* 6.15 (Block 61): a recipe in the recipe, only-check ingredients */
  .recipe li.fromrecipe { list-style: none; margin-left: -16px; font-weight: 500; color: var(--secondary-text-color); }
  .recipe li.inrecipe { margin-left: 10px; }
  .cookrow .checkonly { font-size: 12px; color: var(--secondary-text-color); }
  /* 6.14 (Block 51): portions, cost and the plan header */
  .persons { display: flex; align-items: center; gap: 6px; margin: 4px 0; }
  .persons button { font: inherit; width: 32px; height: 32px; border-radius: 50%; border: 1px solid var(--divider-color); background: none; color: inherit; cursor: pointer; }
  .persons .count { font-weight: 500; }
  .planhead { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 8px; }
  .planhead .sub { flex: 1 1 100%; }
  /* 6.13 (#274): every scan flashes in the dialog */
  [data-role="putaway-status"] { font-size: 15px; font-weight: 500; color: var(--primary-text-color); }
  [data-role="putaway-status"].flash { animation: larder-flash 1.2s ease-out; }
  @keyframes larder-flash { 0% { background: var(--primary-color); color: var(--text-primary-color, #fff); } 100% { background: transparent; } }
  /* 6.13 (#272): a place per new product */
  .placedlist { display: flex; flex-direction: column; gap: 10px; }
  .barcoderow { display: flex; flex-direction: column; gap: 2px; width: 100%; min-height: 44px; padding: 8px 0; text-align: left; font: inherit; color: var(--primary-text-color); background: none; border: 0; border-bottom: 1px solid var(--divider-color); cursor: pointer; }
  .barcoderow .sub { font-size: 12px; color: var(--secondary-text-color); }
  .barcoderow .sub.warranty.soon { color: var(--primary-text-color); font-weight: 600; }
  .barcoderow .sub.warranty.soon::before, .lead.warranty.soon::before { content: "⏳ "; }
  .applianceinfo { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
  .applianceinfo p { margin: 0; font-size: 14px; }
  .applianceinfo p.lead { padding-bottom: 6px; font-size: 16px; }
  .applianceinfo a.pdf { margin: 8px 0; }
  details[data-role="appliance-more"] > label { margin-top: 12px; }
  .exportlink { display: inline-block; padding: 12px 0; color: var(--primary-color); font-size: 14px; }
  .appliancereader .readbuttons { display: flex; flex-wrap: wrap; gap: 8px; }
  .appliancedevices { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; margin: 14px 0; }
  .appliancedevices h3 { margin: 0 0 2px; font-size: 15px; }
  .appliancedevices p { margin: 0; font-size: 14px; }
  .appliancedevices button.link { min-height: 40px; text-align: left; }
  .appliancedevices .fieldrow, .appliancedevices [data-role="device-picker"] { width: 100%; }
  .appliancedevices .linkname { flex: 1 1 auto; min-width: 0; font-size: 14px; overflow-wrap: anywhere; }
  .devicelist { max-height: 320px; overflow-y: auto; }
  .devicelist .barcoderow:disabled { opacity: 0.5; cursor: default; }
  .appliancecare { margin: 14px 0; }
  .appliancecare h3 { margin: 0 0 6px; font-size: 15px; }
  .applianceclaims { margin: 14px 0; }
  .applianceclaims h3 { margin: 0 0 6px; font-size: 15px; }
  .applianceclaims p { margin: 0; }
  .claim, .contact { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; margin: 8px 0; }
  .claim { padding: 10px 12px; border: 1px solid var(--divider-color); border-radius: 10px; }
  .claimhead { font-weight: 500; }
  .claimproblem { white-space: pre-line; overflow-wrap: anywhere; }
  .claim button.link, .contact button.link { min-height: 40px; }
  .claimform { margin: 8px 0; padding: 4px 12px 12px; border: 1px solid var(--divider-color); border-radius: 10px; }
  .claimform h4 { margin: 8px 0 2px; font-size: 15px; }
  .claimform label { margin-top: 10px; }
  .dialog .claimform textarea { min-height: 60px; }
  .applianceclaims .sub { font-size: 13px; color: var(--secondary-text-color); }
  .claimtext { align-self: stretch; }
  .claimtext textarea { width: 100%; box-sizing: border-box; min-height: 190px; }
  .claimtext .readbuttons { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; }
  .claimtext summary, .applianceclaims summary { cursor: pointer; padding: 10px 0; color: var(--primary-color); font-weight: 500; }
  a.contactlink { display: inline-flex; align-items: center; min-height: 40px; color: var(--primary-color); overflow-wrap: anywhere; }
  .appliancephotos { display: flex; flex-wrap: wrap; gap: 12px; }
  .appliancephoto { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
  .appliancephoto img { display: block; max-width: 150px; max-height: 200px; border-radius: 8px; border: 1px solid var(--divider-color); }
  .placedrow { border: 1px solid var(--divider-color); border-radius: 10px; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
  .placedhead, .placedplace { display: flex; gap: 6px; flex-wrap: wrap; }
  .placedhead input[data-f="placed-name"] { flex: 1 1 140px; min-width: 0; }
  .placedhead input[data-f="placed-count"] { width: 56px; flex: 0 0 auto; }
  .placedhead input[data-f="placed-size"] { width: 64px; flex: 0 0 auto; }
  .placedhead label.times { display: inline-flex; align-items: center; gap: 4px; }
  .placedhead select { flex: 0 1 140px; min-width: 0; }
  .placedplace select, .placedplace input { flex: 1 1 0; min-width: 0; }
  .placedrow .compchips { display: flex; flex-wrap: wrap; gap: 6px; flex-basis: 100%; }
  /* 7.59 (Block 144): ingredients to choose */
  .choicerow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin: 8px 0; font-size: 14px; }
  .choicerow button.chip { min-height: 40px; padding: 0 14px; border-radius: 20px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); font: inherit; font-size: 14px; cursor: pointer; }
  .choicerow button.chip[aria-pressed="true"] { border: 2px solid var(--primary-color); font-weight: 600; }
  .stockhead label.stockmin + label.stockmin { margin-left: auto; }
  /* 7.62 (Block 147): past its date when planning, the quiet thermometer */
  .dialog .check [data-role="plan-past"] { font-size: 12px; }
  .cookbody button.link[data-role="cook-core"] { display: block; margin: 4px 0 8px; }
  /* 7.61 (Block 146): a place of its own per row, the shop of a product */
  .dialog .rowplace button.link { padding: 4px 0; min-height: 36px; text-align: left; }
  .dialog .rowplacebox { display: flex; flex-wrap: wrap; gap: 6px; }
  .dialog .rowplacebox[hidden] { display: none; }
  .dialog .rowplacebox > select, .dialog .rowplacebox > input { flex: 1 1 130px; min-width: 0; }
  .dialog .rowplacebox > .compchips { flex-basis: 100%; }
  .dialog .itemrows { flex-shrink: 0; }
  button.link[data-role="shop-hidden"] { display: block; margin: 0 0 10px; font-size: 14px; text-align: left; }
  .storepick { display: flex; flex-direction: column; gap: 4px; }
  .storepick .hint { margin: 0; }
  /* 7.60 (Block 145): lent out */
  .badge.lent { background: var(--secondary-background-color); color: var(--primary-text-color); }
  .lentback { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 4px; }
  .lentback button { flex: 1 1 140px; min-height: 44px; }
  .lentmore { display: flex; flex-wrap: wrap; gap: 4px 20px; }
  /* 7.22 (Block 105): reasons and mixes */
  .whychips { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0; }
  form.dialog .whychips button.chip { min-height: 40px; padding: 0 14px; border-radius: 20px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); font: inherit; font-size: 14px; cursor: pointer; }
  form.dialog .whychips button.chip[aria-pressed="true"] { border: 2px solid var(--primary-color); font-weight: 600; }
  .notice button[data-role^="why-"] { min-height: 36px; margin-top: 6px; }
  .mixpart { flex-wrap: nowrap; }
  .mixpart input[data-f="part-product"] { flex: 1 1 0; min-width: 0; margin: 0; }
  .groupedit.mixpart input[data-f="part-amount"] { flex: 0 0 84px; width: 84px; margin: 0; }
  .mixpart button.icon { flex: 0 0 auto; min-width: 40px; min-height: 40px; border: 0; background: none; color: var(--secondary-text-color); font-size: 16px; cursor: pointer; }
  .mixcheck { list-style: none; margin: 8px 0; padding: 0; }
  .mixcheck li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; padding: 6px 0; border-bottom: 1px solid var(--divider-color); }
  .mixcheck .sub { font-size: 13px; color: var(--secondary-text-color); }
  /* 7.21 (Block 107): check the photo of the shopping */
  .photocheck:not(:empty) { margin: 10px 0; }
  .photocheck h3 { margin: 0 0 2px; }
  .photostrip { position: sticky; top: 0; z-index: 1; background: var(--card-background-color, #fff); padding: 4px 0; }
  .photos { display: flex; gap: 8px; overflow-x: auto; scroll-snap-type: x mandatory; }
  .photoview { flex: 0 0 100%; max-height: 34vh; overflow: auto; border-radius: 12px; scroll-snap-align: start; background: var(--secondary-background-color); }
  .photoinner { position: relative; }
  .photoinner img { display: block; width: 100%; height: auto; }
  .photocheck button.photomark { position: absolute; min-width: 0; min-height: 0; padding: 0; margin: 0; border: 2px solid rgba(255, 255, 255, 0.85); border-radius: 8px;
    background: transparent; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.55); cursor: pointer; }
  .photocheck button.photomark.on { border: 4px solid var(--primary-color); background: color-mix(in srgb, var(--primary-color) 22%, transparent); z-index: 1; }
  .phototools { position: absolute; right: 8px; bottom: 12px; display: flex; gap: 6px; }
  .photocheck button { font: inherit; font-size: 14px; min-height: 40px; min-width: 40px; padding: 6px 12px; border-radius: 10px; cursor: pointer;
    border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .photocheck button.icon { padding: 6px; font-size: 17px; }
  .photocheck button.link { border: 0; background: none; color: var(--primary-color); padding: 6px 0; }
  .photocheck button.primary { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
  .photocheck button:disabled { opacity: 0.55; cursor: default; }
  .checkrow { border: 1px solid var(--divider-color); border-radius: 12px; padding: 8px 10px; margin: 8px 0; }
  .checkrow.on { border-color: var(--primary-color); box-shadow: 0 0 0 1px var(--primary-color); }
  .checkrow.unsure { border-style: dashed; }
  .checkhead { display: flex; align-items: center; gap: 6px; }
  .checkhead input[type="checkbox"] { width: 22px; height: 22px; flex: 0 0 auto; margin: 0; }
  .checkhead input[type="text"] { flex: 1 1 0; min-width: 0; width: auto; margin: 0; }
  .checkhead button.icon { border: 0; background: none; flex: 0 0 auto; }
  .checkrow .sub { font-size: 12px; color: var(--secondary-text-color); }
  .checkmore, .checkideas { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-top: 6px; }
  .checkmore .stepper { display: inline-flex; align-items: center; gap: 4px; }
  .checkmore .stepper input { width: 52px; text-align: center; margin: 0; }
  .checkmore .checkdate { display: inline-flex; flex-direction: row; align-items: center; gap: 6px; margin: 0; font-size: 13px; }
  .checkmore .checkdate input { width: auto; margin: 0; }
  .photomissing { margin: 8px 0; }
  .photomissing summary { cursor: pointer; padding: 6px 0; }
  .photomissing p { margin: 0 0 6px; color: var(--secondary-text-color); }
  /* 7.20 (Block 108): groups */
  .groupcard { border: 1px solid var(--divider-color); border-radius: 12px; padding: 10px 12px; margin: 8px 0; }
  .groupcardhead { display: flex; align-items: center; gap: 4px; }
  .grouptitle { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .grouptitle .name { font-weight: 500; overflow-wrap: anywhere; }
  .grouptitle .sub { font-size: 12px; color: var(--secondary-text-color); }
  .groupspage button { font: inherit; font-size: 14px; min-height: 40px; padding: 6px 12px; border-radius: 10px; cursor: pointer;
    border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
  .groupspage button.icon { min-width: 40px; padding: 6px; border: 0; font-size: 17px; }
  .groupspage button.primary { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
  .groupspage button.link { border: 0; color: var(--primary-color); }
  .groupspage button:disabled { opacity: 0.6; cursor: default; }
  .groupchips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
  .gchip { display: inline-flex; align-items: center; max-width: 100%; min-height: 36px; box-sizing: border-box; padding: 0 12px; border-radius: 18px; font-size: 14px;
    background: var(--secondary-background-color); overflow-wrap: anywhere; }
  .gchip.absent { color: var(--secondary-text-color); font-style: italic; }
  .groupspage .gchip button { border: 0; min-width: 36px; min-height: 36px; padding: 0; margin-right: -10px; color: var(--secondary-text-color); }
  .groupspage button.gadd { min-height: 36px; border-radius: 18px; border-style: dashed; color: var(--primary-color); }
  .groupedit { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 8px 0 0; }
  .groupedit.end { justify-content: flex-end; }
  .groupedit input[type="text"] { flex: 1 1 160px; width: auto; min-width: 0; margin: 0; }
  .groupedit .hint { flex: 1 1 100%; margin: 0; }
  .grouppicks { display: flex; flex-direction: column; margin-top: 6px; }
  .grouppicks .check { display: flex; align-items: center; gap: 8px; min-height: 36px; margin: 0; }
  .groupsection { margin: 14px 0; }
  .groupsection h3 { margin: 0 0 2px; }
  .groupsection summary { cursor: pointer; padding: 8px 0; }
  .groupnotice { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
  .groupnotice:not(:empty) { position: sticky; top: 0; z-index: 1; background: var(--secondary-background-color); border-radius: 10px; padding: 4px 12px; }
  .stocktick { width: 22px; height: 22px; flex: 0 0 auto; margin: 0 4px 0 0; }
  .translaterow { display: flex; flex-wrap: wrap; gap: 8px; }
  .translaterow button { font: inherit; padding: 8px 14px; border-radius: 10px; cursor: pointer; border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
  .translaterow .hint { flex: 1 1 100%; margin: 0; }
  .translaterow .hint:empty { display: none; }
  .recipeoriginal { margin-top: 12px; color: var(--secondary-text-color); }
  .recipeoriginal summary { cursor: pointer; padding: 6px 0; }
  /* 7.19.3: ✕ in the search fields */
  .searchbox { position: relative; display: flex; flex: 1 1 0; min-width: 0; }
  .searchbox input { flex: 1; width: 100%; box-sizing: border-box; padding-right: 44px !important; margin: 0; }
  form > .searchbox { flex: none; }
  .searchbox input::-webkit-search-cancel-button { display: none; -webkit-appearance: none; }
  .searchbox .searchclear { position: absolute; right: 0; top: 0; bottom: 0; width: 44px; padding: 0; margin: 0; border: 0; background: none;
    color: var(--secondary-text-color); font: inherit; font-size: 16px; cursor: pointer; }
  /* 6.12 (#270/#271): search in the stock view; members indented below their group */
  .stocksearch { width: 100%; box-sizing: border-box; font: inherit; font-size: 15px; padding: 9px 12px; margin: 0 0 10px;
    border: 1px solid var(--divider-color); border-radius: 10px; background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .stockitem.member { margin-left: 18px; border-left: 3px solid var(--primary-color); }
  /* 6.14.1: names left and bold (also on wide screens); list or columns; a group stays one box */
  .stockitem .stockhead button.name { flex: 1 1 auto; text-align: left; font-size: 16px; font-weight: 600; padding: 0; }
  .stockitem .stockhead span.name { font-weight: 600; }
  /* 7.38 (#267): own fields */
  .fieldfilter { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 0 0 10px; }
  .fieldfilter select { font: inherit; font-size: 14px; min-height: 40px; max-width: 100%; padding: 6px 10px; border-radius: 10px;
    border: 1px solid var(--divider-color, #ddd); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .dialog label.ownfield { flex-direction: row; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 8px; }
  .dialog .ownfield input, .dialog .ownfield select { flex: 0 1 60%; width: 60%; min-width: 0; margin: 0; }
  .fieldrow { display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--divider-color, #ddd); }
  .fieldrow .barcoderow { flex: 1 1 auto; min-width: 0; border-bottom: 0; }
  .fieldrow input { flex: 1 1 auto; min-width: 0; }
  .fieldoptions .fieldrow { border-bottom: 0; margin: 0 0 8px; }
  .dialog .fieldmove { flex: 0 0 auto; min-width: 44px; min-height: 44px; font: inherit; border-radius: 10px; cursor: pointer;
    border: 1px solid var(--divider-color, #ddd); background: none; color: var(--primary-text-color); }
  .dialog .fieldmove:disabled { opacity: 0.35; cursor: default; }
  .fieldlist { margin: 0 0 12px; }
  .stocksearchbar { display: flex; gap: 8px; align-items: center; margin: 0 0 10px; }
  .stocksearchbar .stocksearch { margin: 0; flex: 1 1 auto; min-width: 0; }
  .stocksearchbar .stocklayout { font: inherit; font-size: 14px; padding: 8px 12px; border-radius: 10px; cursor: pointer; white-space: nowrap;
    background: var(--card-background-color, #fff); color: var(--primary-text-color); border: 1px solid var(--divider-color); }
  .stockgroupbox { display: flex; flex-direction: column; gap: 8px; }
  .groupmembers { display: flex; flex-direction: column; gap: 8px; }
  .stocklist.columns { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr)); align-items: start; }
  .stocklist.columns .stockgroupbox { grid-column: 1 / -1; padding: 8px; border-radius: 14px; border: 2px solid var(--primary-color);
    background: color-mix(in srgb, var(--primary-color) 6%, transparent); }
  .stocklist.columns .groupmembers { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); align-items: start; }
  .stocklist.columns .stockitem.member { margin-left: 0; }
  .dialog > .dialogclose { position: sticky; top: -8px; align-self: flex-end; z-index: 2; margin: -10px -8px -42px 0; width: 32px; height: 32px;
    border-radius: 50%; border: 0; padding: 0; font: inherit; font-size: 16px; line-height: 32px; cursor: pointer; flex: 0 0 auto;
    background: var(--secondary-background-color, rgba(127, 127, 127, .15)); color: var(--secondary-text-color); }
  .dialog > h2:first-of-type { padding-right: 34px; }
  .dialog h2 { margin: 0; font-size: 18px; text-transform: none; letter-spacing: 0; color: var(--primary-text-color); }
  .dialog label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--secondary-text-color); }
  .dialog input, .dialog textarea { font: inherit; color: var(--primary-text-color); background: var(--card-background-color, #fff);
    border: 1px solid var(--divider-color); border-radius: 8px; padding: 8px 10px; box-sizing: border-box; color-scheme: light dark; }
  .dialog textarea { min-height: 96px; resize: vertical; }
  .dialog select { font: inherit; color: var(--primary-text-color); background: var(--card-background-color, #fff);
    border: 1px solid var(--divider-color); border-radius: 8px; padding: 8px 10px; }
  .dialog .hint { margin: 0; font-size: 12px; color: var(--secondary-text-color); }
  .dialog a.pdf { align-self: stretch; text-align: center; padding: 12px; border-radius: 10px; font-size: 16px; text-decoration: none;
    background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .dialog .codelist { display: flex; flex-direction: column; gap: 6px; }
  .dialog .coderow { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid var(--divider-color); border-radius: 10px; }
  .dialog .codelist:not(.placelist) .coderow { flex-direction: column; align-items: stretch; gap: 8px; }
  .dialog .codeactions { display: flex; flex-wrap: wrap; gap: 6px; }
  .dialog .putcode { display: flex; gap: 8px; }
  .dialog .putcode input { flex: 1; min-width: 0; }
  .dialog .putcode button { font: inherit; padding: 6px 14px; border-radius: 8px; cursor: pointer; background: none; color: var(--primary-color); border: 1px solid var(--primary-color); }
  .dialog .putaway { display: flex; flex-direction: column; gap: 6px; max-height: 45vh; overflow: auto; }
  .dialog .putaway h3 { margin: 6px 0 0; font-size: 14px; font-weight: 500; }
  .journalfilters { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
  .journalfilters select { flex: 1 1 120px; min-width: 0; }
  .journal { display: flex; flex-direction: column; gap: 6px; }
  .journalrow { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border: 1px solid var(--divider-color); border-radius: 10px; }
  .journalrow .text { display: flex; flex-direction: column; flex: 1 1 auto; min-width: 0; }
  .journalrow .name { font-weight: 600; }
  .journalrow .sub { font-size: 0.85em; color: var(--secondary-text-color); }
  .journalrow.undone { opacity: 0.55; }
  .journalrow.undone .name { text-decoration: line-through; }
  .dialog .putrow { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border: 1px solid var(--divider-color); border-radius: 10px; }
  .dialog .putrow .text { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .dialog .putrow .sub { font-size: 12px; color: var(--secondary-text-color); }
  .dialog .codeactions button { flex: 1 1 auto; }
  .dialog .coderow.oldest { border-color: var(--primary-color); }
  .dialog .coderow .text { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .dialog .coderow .sub { font-size: 12px; color: var(--secondary-text-color); }
  .dialog .coderow button, .boughtrow button { font: inherit; padding: 6px 14px; border-radius: 8px; cursor: pointer;
    border: 1px solid var(--primary-color); background: none; color: var(--primary-color); }
  .dialog .coderow button.primary, .boughtrow button.primary { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .dialog p.lead { margin: 0; font-size: 15px; }
  .dialog h3 { font-size: 15px; font-weight: 500; margin: 14px 0 4px; }
  .freesizes { margin: -4px 0 8px; font-size: 13px; color: var(--secondary-text-color); cursor: pointer; }
  .looserow { display: flex; gap: 8px; align-items: center; margin: 4px 0; }
  .looserow input[data-f="loose-size"] { width: 7em; }
  .looserow input[data-f="loose-count"] { width: 5em; }
  .sizeoverview { margin: 4px 0 8px; padding-left: 18px; font-size: 14px; }
  .batchlist { display: flex; flex-direction: column; gap: 4px; max-height: 40vh; overflow: auto; margin: 4px 0; }
  .batchrow select { margin-left: auto; }
  .weeklist { display: flex; flex-direction: column; gap: 8px; margin: 8px 0; }
  .weekday { border: 1px solid var(--divider-color); border-radius: 10px; padding: 8px 10px; }
  .weekday .head { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
  .weekday .day { font-weight: 500; min-width: 5.5em; }
  .weekday .title { flex: 1; }
  .weekday .src, .weekday .sub { font-size: 12px; color: var(--secondary-text-color); }
  .weekday .acts { display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px; }
  .weekday .acts button, .bar.week button, .dialog button[data-role="loose-add"], .dialog button[data-role="batch-suggest"] { font: inherit; padding: 4px 12px; border-radius: 8px; cursor: pointer; border: 1px solid var(--divider-color); background: none; color: inherit; }
  .placetag { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 10px; }
  .placetag button { font: inherit; padding: 6px 12px; border-radius: 8px; cursor: pointer; border: 1px solid var(--divider-color); background: none; color: inherit; }
  .datagroup button.link { display: block; text-align: left; padding: 6px 0; }
  .datagroup h3 { margin: 14px 0 2px; }
  .cooklist { display: flex; flex-direction: column; gap: 6px; }
  .cookrow { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .cookrow .line { flex: 1 1 140px; }
  .cookrow select { font: inherit; padding: 4px 6px; border-radius: 8px; border: 1px solid var(--divider-color); background: none; color: inherit; max-width: 100%; }
  .recipe .fit { font-size: 12px; color: var(--secondary-text-color); margin: -4px 0 6px; }
  .dialog .putrow { flex-wrap: wrap; }
  .dialog .putrow .text { min-width: 120px; overflow-wrap: anywhere; }
  .puthead { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .rowtools { display: flex; gap: 4px; margin-left: auto; }
  .rowtools button.icon { font: inherit; font-size: 15px; min-width: 40px; min-height: 40px; padding: 4px 8px; border: 1px solid var(--divider-color); border-radius: 10px; background: none; color: var(--primary-text-color); cursor: pointer; }
  .rowrename { display: flex; flex-wrap: wrap; gap: 6px; flex: 1 1 100%; min-width: 0; }
  .rowrename input { flex: 1 1 140px; min-width: 0; box-sizing: border-box; font: inherit; padding: 8px; border-radius: 8px; border: 1px solid var(--divider-color); background: none; color: inherit; }
  .dialog .putedit { flex-direction: column; align-items: stretch; }
  /* 7.46.1: the name of an empty date field stands inside it, like the placeholder of the price; both share one cell, so
     the field is as wide as its name needs. The iPhone gives an empty date field no width of its own. */
  .datefield, .dialog label.datefield { display: inline-grid; flex: 0 1 auto; min-width: 140px; max-width: 100%; margin: 0; align-items: center; font-size: inherit; }
  .datefield[hidden], .dialog label.datefield[hidden], .otherplace { display: none; }
  .datefield > * { grid-area: 1 / 1; }
  .datefield input[type="date"] { width: 100%; min-width: 0; margin: 0; }
  .datefield:not(.filled) input[type="date"] { color: transparent; }
  .datefield span { padding: 0 34px 0 10px; color: var(--secondary-text-color); pointer-events: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .datefield.filled span { visibility: hidden; }
  @media (hover: hover) { /* typed with a keyboard: show day, month and year */
    .datefield:focus-within input[type="date"] { color: var(--primary-text-color); }
    .datefield:focus-within span { visibility: hidden; }
  }
  input[type="date"] { -webkit-appearance: none; appearance: none; min-height: 38px; box-sizing: border-box; }
  .vessel { display: flex; flex-direction: column; gap: 10px; }
  .vesselmore > *:not(summary) { margin: 0 0 10px; }
  .vesselmore > .hint { margin-top: -6px; }
  .vesselcontent button { color: var(--primary-text-color); }
  .vesselmore summary { cursor: pointer; color: var(--primary-color); padding: 6px 0; }
  .vesselcontent, .vesselrow { display: flex; gap: 6px; align-items: center; }
  .dialog .vesselcontent input[type="text"] { flex: 1; min-width: 0; }
  .dialog .vesselrow > input, .dialog .vesselrow > select { flex: 1 1 0; min-width: 0; box-sizing: border-box; }
  .vesselrow .datefield { flex: 1 1 200px; }
  .dialog .stickerline { border: 1px dashed var(--divider-color); border-radius: 10px; padding: 8px 10px; }
  .dialog .stickerline p { margin: 0; }
  .dialog .stickerline p.ok { color: var(--primary-text-color); }
  .draftbox p { margin: 0 0 8px; }
  .draftbuttons { display: flex; gap: 8px; flex-wrap: wrap; }
  .putfields { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
  .putfields input, .putfields select, .priceedit input { font: inherit; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--divider-color); background: none; color: inherit; min-width: 0; }
  .putfields input[data-f="pa-price"] { width: 80px; }
  .putfields input[data-f="pa-compartment"] { width: 110px; }
  .putfields .compchips { flex-basis: 100%; }
  input.suggested { border-style: dashed; border-color: var(--primary-color); color: var(--primary-color); }
  .putedit .suggest { font-size: 12px; color: var(--primary-color); }
  .putfilters { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
  .putlist { display: flex; flex-direction: column; gap: 8px; }
  .priceedit { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin: 6px 0; }
  .priceedit input[data-f="product-price"] { width: 90px; }
  .shopdetails { display: flex; gap: 8px; align-items: center; padding: 4px 0 8px 48px; flex-wrap: wrap; }
  .shopdetails input { font: inherit; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--divider-color); background: none; color: inherit; max-width: 140px; }
  .shop .boughtrow > button:first-child { min-width: 40px; font-size: 18px; }
  .shop .boughtrow.done .name > span:first-child { text-decoration: line-through; color: var(--secondary-text-color); }
  .daychip { font: inherit; font-size: 13px; padding: 6px 10px; border-radius: 16px; border: 1px solid var(--divider-color); background: none; color: inherit; cursor: pointer; }
  .daychip.on { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
  .supplybar { display: block; height: 6px; border-radius: 3px; background: var(--divider-color); margin-top: 4px; overflow: hidden; }
  .supplybar > span { display: block; height: 100%; background: var(--primary-color); }
  .boughtrow { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-top: 1px solid var(--divider-color); }
  .shop .boughtrow button.waiting { background: none; border-style: dashed; color: var(--primary-text-color); }
  .shopwaiting .note button.link { min-height: 32px; }
  .shopwaiting [data-role="shop-report"] p { margin: 6px 0 0; }
  .boughtrow:first-of-type { border-top: 0; }
  .boughtrow .name { flex: 1; min-width: 0; }
  .boughtrow button[data-role="bought-dismiss"], .boughtrow button[data-role="again-dismiss"] { border: 0; color: var(--secondary-text-color); padding: 6px 8px; }
  .dialog .compchips { display: flex; flex-wrap: wrap; gap: 6px; }
  .dialog .compchips[hidden] { display: none; }
  .compchip.clear { font-weight: 600; color: var(--secondary-text-color); } /* 6.13 (#279) */
  .dialog .compchip { font: inherit; font-size: 13px; padding: 4px 10px; border-radius: 14px; cursor: pointer;
    border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
  .boughtrow .name .sub { display: block; font-size: 12px; color: var(--secondary-text-color); }
  .boughtrow button[data-role="low-dismiss"] { border: 0; color: var(--secondary-text-color); padding: 6px 8px; }
  .stat.recall { border: 2px solid var(--error-color, #db4437); }
  .stat.recall h3 { color: color-mix(in srgb, var(--error-color, #db4437) 75%, var(--primary-text-color, #000)); }
  .petcheck { display: block; }
  .sub.petcheck.contains { color: color-mix(in srgb, var(--error-color, #db4437) 75%, var(--primary-text-color, #000)); font-weight: 500; }
  .sub.petcheck.unclear, .sub.petcheck.unknown { color: var(--primary-text-color); }
  .itemrow > .petcheck, .putrow > .petcheck { flex-basis: 100%; }
  .petfood { margin: 12px 0; padding-top: 4px; border-top: 1px solid var(--divider-color); }
  .petchecks { margin: 6px 0 10px; }
  .petchecks .sub { display: block; }
  .dialog fieldset.petavoid, .dialog fieldset.petamounts, .dialog fieldset.petvalues { border: 0; margin: 12px 0; padding: 0; min-width: 0; }
  .dialog fieldset legend { font-size: 13px; color: var(--secondary-text-color); padding: 0; }
  .dialog fieldset.tinfields legend { padding: 0 6px; }
  .boughtrow.untouched { flex-wrap: wrap; }
  .boughtrow.untouched .name { flex: 1 1 100%; text-align: left; }
  .petavoid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
  .petavoid legend { grid-column: 1 / -1; }
  .petamount { display: flex; align-items: center; gap: 8px; margin: 6px 0; }
  .petamount .name { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
  .dialog .petamount input, .dialog .petamount select { width: 84px; flex: 0 0 auto; margin: 0; }
  .petvalues { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 12px; }
  .dialog .petvalues input { width: 100%; box-sizing: border-box; }
  .petvalues legend { grid-column: 1 / -1; }
  .dialog .petavoid label.check { min-height: 40px; margin: 0; }
  .petlabel .readbuttons { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
  .petcost .sub { display: block; font-size: 13px; color: var(--secondary-text-color); }
  .petlabel summary { cursor: pointer; padding: 10px 0; color: var(--primary-color); font-weight: 500; }
  .petlabel textarea { width: 100%; box-sizing: border-box; }
  .dialog ul.petreach { list-style: none; margin: 0; padding: 0; }
  .petreach li { padding: 8px 0; border-top: 1px solid var(--divider-color); }
  .petreach .name { margin-right: 8px; font-weight: 500; }
  .petreach .low { font-weight: 500; color: color-mix(in srgb, var(--error-color, #db4437) 75%, var(--primary-text-color, #000)); }
  .petreach .sub { display: block; }
  .pricechart { margin: 10px 0 4px; }
  .pricechart figcaption { font-size: 13px; color: var(--secondary-text-color); }
  .pricechart svg { display: block; width: 100%; max-width: 520px; touch-action: pan-y; }
  .pricechart .curve { fill: none; stroke: var(--primary-color); stroke-width: 2; stroke-linejoin: round; }
  .pricechart .grid { stroke: var(--divider-color); stroke-width: 1; }
  .pricechart .cross { stroke: var(--secondary-text-color); stroke-width: 1; stroke-dasharray: 2 3; }
  .pricechart circle { fill: var(--primary-color); stroke: var(--card-background-color, #fff); stroke-width: 2; }
  .pricechart circle.on { r: 6px; }
  .pricechart text { font-size: 11px; fill: var(--secondary-text-color); }
  .pricetrend .pricepoint { margin: 2px 0 8px; }
  .pricechange { margin: 8px 0; font-weight: 500; }
  .pricechange .sub, .pricelist .sub { display: block; font-weight: 400; font-size: 13px; color: var(--secondary-text-color); }
  .pricetable, .pricecheck { margin: 8px 0; }
  .pricetable summary, .pricecheck summary { cursor: pointer; padding: 10px 0; color: var(--primary-color); font-weight: 500; }
  .pricetable table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .pricetable th, .pricetable td { text-align: left; vertical-align: top; padding: 6px 4px; border-top: 1px solid var(--divider-color); }
  .pricetable th:last-child, .pricetable td:last-child { text-align: right; font-variant-numeric: tabular-nums; }
  .pricetable td .sub { display: block; font-size: 12px; color: var(--secondary-text-color); }
  .pricecheckrow { display: flex; gap: 8px; }
  .dialog .pricecheckrow input { flex: 1 1 0; min-width: 0; }
  .pricerating { font-weight: 500; white-space: nowrap; }
  .offerline .pricerating { display: block; }
  .pricebox h4 { margin: 14px 0 4px; font-size: 14px; }
  .pricebox p { margin: 4px 0; }
  .stat ul.pricelist { list-style: none; margin: 0; padding: 0; }
  .pricelist li { padding: 8px 0; border-top: 1px solid var(--divider-color); }
  .pricelist .name { margin-right: 8px; font-weight: 500; }
  .temperature .recallitem h3 { margin-top: 0; }
  .dialog label.temperaturehead { margin-top: 14px; }
  .dialog label.temperaturehead h3 { margin: 0; font-size: 15px; color: var(--primary-text-color); }
  .dialog label.temperaturerow { min-height: 44px; border-top: 1px solid var(--divider-color); }
  .temperaturerow .name { display: block; }
  .temperaturerow .sub { display: block; font-size: 12px; color: var(--secondary-text-color); }
  .temperatureacts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 12px 0; }
  .recallitem { padding: 8px 0; border-top: 1px solid var(--divider-color); }
  .recallitem:first-of-type { border-top: 0; }
  .recallitem .title { font-weight: 500; }
  .recallitem .sub { font-size: 13px; color: var(--secondary-text-color); margin-top: 2px; }
  .recallitem .actions { display: flex; gap: 12px; align-items: center; justify-content: flex-end; margin-top: 6px; }
  .recallitem .actions a { color: var(--primary-color); }
  .recallitem .actions button { font: inherit; padding: 6px 14px; border-radius: 8px; cursor: pointer; border: 0;
    background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .stat.report p.line { margin: 2px 0; font-size: 14px; }
  .takeform { display: flex; flex-direction: column; gap: 10px; }
  .takeform label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--secondary-text-color); }
  .takeform select, .takeform input { font: inherit; font-size: 15px; padding: 8px 10px; border-radius: 10px;
    border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .takeform .compchips, .stocklist .compchips { display: flex; flex-wrap: wrap; gap: 6px; }
  .takeform .compchip { font: inherit; font-size: 13px; padding: 4px 10px; border-radius: 14px; cursor: pointer;
    border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
  .takeform button.primary, .help button.primary { font: inherit; padding: 10px 16px; border-radius: 10px; cursor: pointer; border: 0;
    background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .takeplace { font-size: 16px; font-weight: 500; }
  .takelist { display: flex; flex-direction: column; gap: 6px; }
  .takeform label.presetline, .dialog label.presetline { flex-direction: row; align-items: center; justify-content: flex-start; gap: 8px; font-size: 14px; }
  .takehead { font-size: 15px; margin: 20px 0 8px; }
  .takeplacerow { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 48px; padding: 8px 12px; border-radius: 12px; font: inherit; text-align: left; cursor: pointer;
    border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .takeplacerow .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .takeplacerow .sub { font-size: 12px; color: var(--secondary-text-color); }
  .takeplacerow .duebadge { font-size: 12px; font-weight: 600; padding: 2px 10px; border-radius: 10px; border: 1px solid var(--warning-color, #ef6c00); }
  .help button[data-role="take-pause"] { text-align: center; font: inherit; padding: 10px 16px; border-radius: 10px; cursor: pointer; border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
  .dialog .presetline select, .dialog .coderow select { font: inherit; font-size: 14px; min-height: 40px; max-width: 46%; padding: 4px 6px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .dialog .takevalue { font-weight: 600; white-space: nowrap; }
  .shelfrow { flex-wrap: wrap; }
  .shelfrow .ico { font-size: 22px; }
  .shelfrow .name { overflow-wrap: anywhere; }
  .shelfrow .text { min-width: 130px !important; }
  .shelfrow button.link { padding: 0; border: 0; background: none; font-size: 12px; color: var(--primary-color); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .shelfrow button.link.expired { color: color-mix(in srgb, var(--error-color, #c62828) 70%, var(--primary-text-color)); font-weight: 600; }
  .shelfrow .acts { display: flex; align-items: center; gap: 6px; margin-left: auto; }
  .shelfrow input[type="checkbox"] { width: 22px; height: 22px; flex: none; }
  .shelfrow .stepper { display: inline-flex; align-items: center; gap: 4px; }
  .shelfrow .acts .stepper button { min-width: 44px; min-height: 44px; padding: 0 8px; font-size: 20px; line-height: 1; border-radius: 12px; }
  .shelfrow .stepper button:disabled { opacity: .4; cursor: default; }
  .shelfrow .acts .stepper input { width: 56px !important; min-height: 44px; box-sizing: border-box; font: inherit; font-size: 18px; text-align: center; padding: 4px; border-radius: 10px;
    border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); appearance: textfield; -moz-appearance: textfield; }
  .shelfrow .stepper input::-webkit-inner-spin-button { display: none; }
  .shelfrow .stepper .unit { font-size: 13px; color: var(--secondary-text-color); }
  .shelfrow .acts > button { min-width: 44px; min-height: 44px; }
  .shelfrow button.state { border-color: transparent; }
  .shelfmore { flex: 1 1 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .shelfmore button, .shelftools button { font: inherit; font-size: 14px; min-height: 40px; padding: 6px 12px; border-radius: 10px; cursor: pointer; border: 1px solid var(--primary-color); background: none; color: var(--primary-color); }
  .shelfmore button.primary, .shelftools button.primary { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .shelfmore button:disabled, .shelftools button:disabled { opacity: .5; cursor: default; }
  .shelfmore input { font: inherit; min-height: 40px; box-sizing: border-box; padding: 6px 8px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .shelfmore .change { font-weight: 600; }
  .shelffields { display: flex; flex-wrap: wrap; gap: 6px; flex: 1 1 100%; }
  .shelffields input { flex: 1 1 110px; min-width: 0; }
  .shelffields .datefield { flex: 1 1 150px; }
  .presetline { display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--secondary-text-color); margin: 6px 0; }
  .presetline select { font: inherit; min-height: 40px; padding: 4px 8px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .shelftools { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px; }
  .dialog button.placestart { font: inherit; padding: 12px; border-radius: 12px; cursor: pointer; border: 0; background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .dialog button.shelfhit { font: inherit; text-align: left; padding: 10px 12px; border-radius: 10px; cursor: pointer; border: 1px solid var(--divider-color); background: none; color: inherit; }
  .takerow { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 12px; flex-wrap: wrap;
    background: var(--card-background-color, #fff); border: 1px solid var(--divider-color); }
  .takerow.ok, .takerow.changed { border-color: var(--success-color, #2e7d32); }
  .takerow.gone, .takerow.moved { opacity: .55; }
  .takerow .ico { font-size: 22px; }
  .takerow .text { flex: 1; min-width: 120px; display: flex; flex-direction: column; }
  .takerow .sub { font-size: 12px; color: var(--secondary-text-color); }
  .takerow .acts { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .takerow .acts input { width: 60px; font: inherit; padding: 5px 6px; border-radius: 8px; border: 1px solid var(--divider-color);
    background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .takerow .acts button { font: inherit; font-size: 13px; padding: 5px 10px; border-radius: 8px; cursor: pointer;
    border: 1px solid var(--primary-color); background: none; color: var(--primary-color); }
  .takerow .acts button.primary { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .takerow .state { font-size: 13px; color: var(--secondary-text-color); }
  .takerow.ok .state, .takerow.changed .state { color: var(--success-color, #2e7d32); font-weight: 500; }
  .stockitem .usage { font-size: 12px; color: var(--secondary-text-color); margin-top: 2px; }
  .stockitem button.link { font: inherit; font-size: 13px; background: none; border: 0; padding: 4px 0; cursor: pointer; color: var(--primary-color); }
  .dialog .itemsub input.price { width: 72px; min-width: 0; }
  .stocklist { display: flex; flex-direction: column; gap: 8px; }
  .stockitem { background: var(--card-background-color, #fff); border: 1px solid var(--divider-color); border-radius: 12px; padding: 10px 12px; }
  .stockitem.low { border-color: var(--error-color, #c62828); }
  .stockhead { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .stockhead .name { flex: 1; font-size: 16px; min-width: 0; }
  .stockhead .count { font-size: 20px; font-weight: 500; }
  .stockhead .badge { font-size: 11px; padding: 2px 8px; border-radius: 10px; background: #b3261e; color: #fff; }
  .stockhead label.stockmin { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--secondary-text-color); }
  .stockhead label.stockmin input { width: 56px; font: inherit; font-size: 15px; padding: 4px 6px; border-radius: 8px;
    border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  /* 7.58 (#512): "use within … days" and the own storage days in one line each */
  .dialog .stockitem label.openedafter, .dialog .ownstorage label.stockmin { display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
  .dialog .stockitem label.openedafter input[type="number"], .dialog .ownstorage label.stockmin input[type="number"] { width: 72px; flex: none; box-sizing: border-box; }
  .stockitem .sub { font-size: 12px; color: var(--secondary-text-color); margin-top: 2px; }
  .stockitem .places { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
  .stockitem button.place { font: inherit; font-size: 12px; padding: 3px 10px; border-radius: 12px; cursor: pointer;
    border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
  p.note.warn { color: color-mix(in srgb, var(--error-color, #c62828) 75%, var(--primary-text-color, #000)); }
  .stat { background: var(--card-background-color, #fff); border: 1px solid var(--divider-color); border-radius: 12px; padding: 12px 14px; margin-bottom: 12px; }
  .stat:has(> .slowtable) { overflow-x: auto; }
  .slowtable { font-size: 12px; width: 100%; border-collapse: collapse; }
  .slowtable th, .slowtable td { padding: 3px 2px; text-align: right; white-space: nowrap; }
  .slowtable th:first-child, .slowtable td:first-child { text-align: left; white-space: normal; overflow-wrap: anywhere; }
  .stat h3 { margin: 0 0 8px; font-size: 14px; font-weight: 500; color: var(--secondary-text-color); }
  .stat .figs { display: flex; flex-wrap: wrap; gap: 8px 18px; }
  .stat .fig { display: flex; flex-direction: column; min-width: 64px; }
  .stat .fig .num { font-size: 26px; font-weight: 500; line-height: 1.1; }
  .stat .fig .lbl { font-size: 12px; color: var(--secondary-text-color); }
  .stat .fig.eaten .num { color: var(--success-color, #2e7d32); }
  .stat .fig.soon .num { color: color-mix(in srgb, var(--warning-color, #f57c00) 55%, var(--primary-text-color, #000)); }
  .stat .fig.expired .num { color: color-mix(in srgb, var(--error-color, #c62828) 75%, var(--primary-text-color, #000)); }
  .stat .lead { margin: 10px 0 0; }
  .stat .note { margin: 4px 0 0; }
  .stat ol.rank { margin: 0; padding-left: 20px; }
  .stat ol.rank li { margin: 2px 0; }
  .stat ol.rank .count { color: var(--secondary-text-color); margin-left: 8px; font-size: 13px; }
  .months { display: flex; align-items: flex-end; gap: 10px; height: 120px; }
  .month { flex: 1; display: flex; flex-direction: column; align-items: center; height: 100%; }
  .month .stack { flex: 1; width: 100%; max-width: 34px; display: flex; flex-direction: column; justify-content: flex-end; }
  .month .seg.eaten { background: var(--success-color, #43a047); border-radius: 0 0 4px 4px; }
  .month .seg.spent { background: var(--primary-color); border-radius: 4px; }
  .month .seg.thrown { background: var(--error-color, #e53935); border-radius: 4px 4px 0 0; }
  .month .lbl { font-size: 11px; color: var(--secondary-text-color); margin-top: 4px; }
  .dialog .checks { display: flex; flex-direction: column; gap: 6px; max-height: 40vh; overflow: auto; }
  .tiles + .stat, .lead + .stat { margin-top: 16px; }
  ul.plans { list-style: none; margin: 0; padding: 0; }
  ul.plans li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; padding: 4px 0; border-top: 1px solid var(--divider-color); }
  ul.plans li:first-child { border-top: 0; }
  ul.plans .day { font-size: 13px; color: var(--secondary-text-color); min-width: 64px; }
  ul.plans .title { font-weight: 500; flex: 1; }
  ul.plans .used { flex-basis: 100%; font-size: 13px; color: var(--secondary-text-color); padding-left: 74px; }
  ul.plans button { background: none; border: 0; cursor: pointer; color: var(--secondary-text-color); font-size: 15px; }
  ul.plans .planactions { flex-basis: 100%; display: flex; flex-wrap: wrap; gap: 6px; padding-left: 74px; }
  .planhead { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 6px; }
  .planhead .sub { flex-basis: 100%; }
  .planhead button.act, ul.plans button.act { font: inherit; font-size: 13px; background: none; cursor: pointer; border: 1px solid var(--divider-color); border-radius: 14px; padding: 3px 10px; color: var(--primary-color); }
  ul.plans button.act { font: inherit; font-size: 13px; border: 1px solid var(--divider-color); border-radius: 14px; padding: 3px 10px; color: var(--primary-color); }
  .stat.thaw button { font: inherit; font-size: 14px; border-radius: 18px; padding: 6px 12px; cursor: pointer; margin-top: 6px;
    border: 1px solid var(--primary-color); background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .dialog .download { display: flex; flex-direction: column; gap: 4px; }
  .dialog .download a.pdf { text-align: left; font-size: 15px; }
  .dialog input[type="file"] { font: inherit; font-size: 13px; }
  .dialog label.check { flex-direction: row; align-items: center; gap: 8px; font-size: 14px; color: var(--primary-text-color); }
  .dialog button.link { align-self: flex-start; font: inherit; font-size: 14px; background: none; border: 0; padding: 0;
    color: var(--primary-color); cursor: pointer; }
  .dialog .buttons { display: flex; justify-content: flex-end; gap: 8px; }
  .dialog .buttons button { font: inherit; padding: 8px 16px; border-radius: 8px; cursor: pointer; background: none; border: 0; color: var(--primary-color); }
  .dialog .buttons button.submit { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  larder-panel-embedded[only] { flex: 1; }
  /* 5.1: recently used, product history, date photo */
  .recent h3 { margin: 4px 0 6px; font-size: 13px; font-weight: 500; color: var(--secondary-text-color); }
  .recentchips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
  .recentchips .chip { font: inherit; font-size: 14px; padding: 6px 12px; border-radius: 16px; cursor: pointer;
    border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .togetherbar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 6px 0 10px; }
  .togetherbar button.chip.going { border-color: var(--primary-color); color: var(--primary-color); font-weight: 500; }
  .quickline button.chip { font-size: 13px; padding: 4px 10px; flex: none; }
  .togetherbar .lbl { font-size: 13px; color: var(--secondary-text-color); margin-left: 4px; }
  .templatelist { display: flex; flex-direction: column; gap: 6px; margin: 8px 0; }
  .templaterow { display: flex; align-items: center; gap: 6px; padding: 6px 0; border-bottom: 1px solid var(--divider-color); }
  .templaterow .name { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .templaterow .sub, .quickitem .sub { font-size: 12px; color: var(--secondary-text-color); margin: 2px 0; }
  .quicklist { display: flex; flex-direction: column; gap: 10px; margin: 8px 0; }
  .quickitem h3 { margin: 0 0 2px; font-size: 15px; }
  .quickline { display: flex; align-items: center; gap: 6px; }
  .quickline code { flex: 1; min-width: 0; overflow-wrap: anywhere; font-size: 12px; background: var(--secondary-background-color, #f3f3f3); padding: 4px 6px; border-radius: 6px; }
  .quicktags { margin-top: 10px; }
  .shortcutchoices .buttons { justify-content: flex-start; flex-wrap: wrap; }
  .thawedbox h3 { margin: 0 0 6px; }
  .thawedrow { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 0; border-top: 1px solid var(--divider-color); }
  .thawedrow .name { display: flex; flex-direction: column; min-width: 0; }
  .thawedrow .sub { font-size: 12px; color: var(--secondary-text-color); }
  .field.useby select { font: inherit; padding: 6px; border-radius: 8px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: inherit; }
  img.thumb { width: 36px; height: 36px; object-fit: contain; border-radius: 6px; background: #fff; flex: none; border: 1px solid var(--divider-color); }
  .stockhead img.thumb { margin-right: 4px; }
  .boughtrow img.thumb { margin: 0 2px; }
  .picturebox { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 4px 0 10px; }
  img.productpic { width: 96px; height: 96px; object-fit: contain; border-radius: 10px; background: #fff; border: 1px solid var(--divider-color); }
  .putrow.check { color: color-mix(in srgb, var(--warning-color, #b26a00) 55%, var(--primary-text-color, #000)); }
  .batterybox { margin: 10px 0 14px; }
  .batterybox h3 { margin: 0 0 6px; font-size: 15px; }
  .batteryhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
  .batteryrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 8px 0; border-bottom: 1px solid var(--divider-color); }
  .batteryrow.low .name > span:first-child { color: color-mix(in srgb, var(--error-color, #c62828) 75%, var(--primary-text-color, #000)); font-weight: 500; }
  .batteryrow .name { flex: 1 1 160px; display: flex; flex-direction: column; min-width: 0; }
  .batteryrow .sub { font-size: 12px; color: var(--secondary-text-color); }
  .batteryrow .sub.warn { color: color-mix(in srgb, var(--warning-color, #ffa600) 55%, var(--primary-text-color, #000)); }
  .dialog .batterycontrols button.submit { font: inherit; font-size: 15px; padding: 10px 14px; border-radius: 10px; cursor: pointer; border: none; background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .batterycontrols { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .batteryrow select, .batteryrow input.small, .batteryhead input { font: inherit; padding: 4px 6px; border-radius: 6px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: inherit; }
  .batteryrow input.small, .batteryhead input { width: 4.5em; }
  .batteryrow label.inline, .batteryhead label.inline { display: flex; align-items: center; gap: 6px; }
  .dialog h2:focus { outline: none; } /* 6.33: the heading gets the focus when a dialog opens (screen readers), no ring */
  .batteryedit { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px; padding: 8px 0; }
  .batteryedit .field { flex: 1 1 140px; }
  .batteryedit .coderow, .batteryedit .everyrow { display: flex; gap: 6px; align-items: center; }
  .batteryedit .coderow input, .batteryedit .everyrow input, .batteryedit .everyrow select { flex: 1 1 auto; min-width: 0; }
  .batteryedit .sensorpart { flex: 1 1 100%; }
  .replacefield .everyrow { display: flex; gap: 6px; align-items: center; }
  .proofimg { display: block; width: 100%; max-height: 60vh; object-fit: contain; border-radius: 8px; border: 1px solid var(--divider-color); margin: 6px 0; background: #fff; }
  .note.warn { color: color-mix(in srgb, var(--warning-color, #b26a00) 55%, var(--primary-text-color, #000)); }
  .shopsearch { display: flex; flex-wrap: wrap; gap: 6px; align-items: flex-end; }
  .shopsearch .field { flex: 1 1 200px; }
  .shopresults { flex-basis: 100%; display: flex; flex-direction: column; gap: 4px; }
  .shopresults .choice { display: flex; flex-direction: column; align-items: flex-start; text-align: left; font: inherit; padding: 6px 10px; border: 1px solid var(--divider-color); border-radius: 8px; background: none; cursor: pointer; color: inherit; }
  .pricelist { margin: 6px 0; padding-left: 18px; font-size: 14px; }
  .historyfacts { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 10px; }
  .historyfacts .fact { font-size: 13px; padding: 4px 10px; border-radius: 12px; background: var(--secondary-background-color, #f2f2f2); }
  ul.historylist { list-style: none; margin: 8px 0; padding: 0; max-height: 45vh; overflow-y: auto; }
  ul.historylist li { display: flex; flex-direction: column; padding: 8px 0; border-bottom: 1px solid var(--divider-color); }
  ul.historylist li .sub { font-size: 12px; color: var(--secondary-text-color); }
  .datephoto { display: inline-flex; }
  .stockauto { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--secondary-text-color); margin: 4px 0; }
  /* 5.3: compartments & tags */
  h2 .headtag { margin-left: 8px; font-size: 13px; text-transform: none; letter-spacing: 0; font-weight: 400; padding: 2px 8px; border-radius: 8px; cursor: pointer;
    border: 1px solid var(--divider-color); background: none; vertical-align: middle; }
  .placesoverview { display: flex; flex-direction: column; gap: 6px; max-height: 55vh; overflow-y: auto; margin: 8px 0; }
  .placerow { display: flex; align-items: center; gap: 10px; }
  .placerow .placename { flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; font: inherit; text-align: left;
    padding: 8px 12px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--card-background-color, #fff);
    color: var(--primary-text-color); cursor: pointer; }
  .placerow .sub { font-size: 12px; color: var(--secondary-text-color); }
  .dialog h3 { margin: 12px 0 4px; font-size: 14px; font-weight: 500; }
  .dialog button.outline { font: inherit; font-size: 15px; padding: 10px 14px; border-radius: 10px; cursor: pointer;
    background: none; color: var(--primary-color); border: 1px solid var(--primary-color); }
  /* 5.3.1: the place in the barcode dialog opens the card */
  .dialog .coderow button.text { font: inherit; text-align: left; background: none; border: 0; padding: 0; color: inherit; cursor: pointer; align-items: flex-start; }
  .dialog .coderow button.text .name { text-decoration: underline; text-decoration-color: var(--divider-color); text-underline-offset: 3px; }
  /* 6.33 (#332): touch targets of at least ~36 px – larger hit areas without changing the look */
  .chip, .planactions .act, [data-role^="tile-"], [data-role="thawed"], [data-role="shop-remove"], [data-role="shop-check"],
  [data-role="bought-dismiss"], [data-role="shop-going"], [data-role="shop-template"], [data-role="notice-action"], .batterycontrols select { min-height: 36px; }
  [data-role="shop-remove"], [data-role="shop-check"], [data-role="bought-dismiss"] { min-width: 36px; }
  .boughtrow [data-role="shop-check"], .boughtrow [data-role="shop-remove"], .boughtrow [data-role="shop-missed"] { min-width: 44px; min-height: 44px; } /* 7.53: one hand on the trolley */
  button.link, [data-role="plan-open"], [data-role="stock-product"], [data-role="stock-history"], [data-role="stock-suggest"], .place,
  [data-role="putaway-reminder"], [data-role="battery-reminder"], [data-role="notify-reminder-open"], [data-role="notify-reminder-later"] {
    position: relative;
  }
  button.link::after, [data-role="plan-open"]::after, [data-role="stock-product"]::after, [data-role="stock-history"]::after,
  [data-role="stock-suggest"]::after, .place::after, [data-role="putaway-reminder"]::after, [data-role="battery-reminder"]::after,
  [data-role="notify-reminder-open"]::after, [data-role="notify-reminder-later"]::after {
    content: ""; position: absolute; inset: -6px 0; /* a larger hit area, the look stays */
  }
  input[type="checkbox"][data-role="stock-auto"] { width: 22px; height: 22px; }
  /* 7.54 (#508): the list first – everything else in one line */
  .viewrow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 10px; }
  .viewrow > button, .viewrow > details > summary, .fold > summary { font: inherit; font-size: 14px; min-height: 40px; box-sizing: border-box; padding: 8px 14px; border-radius: 20px; cursor: pointer;
    border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .viewrow > button.active { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
  .viewrow > details { min-width: 0; margin: 0; }
  .viewrow > details[open] { flex: 1 1 100%; }
  .viewrow > details > summary { color: var(--primary-text-color); }
  .fold[open] > summary { margin-bottom: 10px; }
  .fold.filtered > summary { border-color: var(--primary-color); color: var(--primary-color); font-weight: 500; }
  main > .fold { margin: 0 0 10px; }
  .fold .stat { margin-bottom: 0; }
  .stat.todo > .fold > summary { border: 0; background: none; padding: 6px 0; min-height: 36px; color: var(--primary-color); }
  .stat.todo > .fold[open] > * { margin: 4px 0; }
  .bar.stacked { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
  .bar.stacked button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-height: 52px; padding: 4px 2px; border-radius: 12px; }
  .bar.stacked .ico { font-size: 20px; line-height: 1.1; }
  .bar.stacked .word { font-size: 12px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .shopchips { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin: 0 -16px 10px 0; padding-right: 16px; }
  .shopchips::-webkit-scrollbar { display: none; }
  .shopchips button.chip { flex: none; white-space: nowrap; }
  .shopinfo .shoptotal { margin: 0; }
  p.shoptotal { font-size: 14px; }
  .boughtrow button.strike.worded { display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.1; padding: 4px 6px; }
  .strike.worded .word { font-size: 11px; }
  .boughtrow button.strike.worded + button.strike.worded { margin-left: 0; }
  .finishbar button { flex: 1 1 140px; }
  .scope.compact { overflow-x: auto; scrollbar-width: none; }
  .scope.compact::-webkit-scrollbar { display: none; }
  .scope.compact button { flex: 1 0 auto; padding: 4px 8px; }
  .urgent { margin-bottom: 14px; }
  .urgent > .tiles { margin-bottom: 4px; }
  .urgent > button.link { min-height: 40px; }
  .startsetup { display: flex; flex-direction: column; }
  .startsetuprow { display: flex; align-items: center; gap: 6px; padding: 4px 0; border-top: 1px solid var(--divider-color); }
  .startsetuprow .name { flex: 1 1 auto; min-width: 0; font-size: 14px; }
  .startsetuprow select { max-width: 130px; }
  .dialog .startsetuprow button.icon { min-width: 40px; min-height: 40px; padding: 4px; color: var(--primary-text-color); }
  .startsetuprow button.icon:disabled { opacity: .35; }
  .takechoices { display: flex; flex-direction: column; gap: 8px; }
  .dialog .takechoices button.moreitem { min-height: 48px; font-size: 16px; text-align: left; color: var(--primary-text-color); }
  .morerow { display: flex; align-items: stretch; border-top: 1px solid var(--divider-color); }
  section.more .morerow button.moreitem { flex: 1 1 auto; min-width: 0; min-height: 52px; border-top: 0; padding: 8px 16px; }
  .morerow button.star { flex: none; width: 48px; border: 0; background: none; font: inherit; font-size: 20px; color: var(--secondary-text-color); cursor: pointer; }
  .morerow button.star[aria-pressed="true"] { color: var(--primary-color); }
  .favhint { margin: 0 0 12px; }
  .cookhead h2 { flex: 1 1 100%; }
  .cooktools { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; width: 100%; }
  .cooktools .sub { margin-right: auto; }
  .cooktools button { font: inherit; font-size: 15px; padding: 6px 10px; }
  .recipe .actions button.primary { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
  .recipemore .actions button.danger { margin-left: auto; }
  /* the heading of a long dialog stays, so the ✕ never lies on a button */
  .dialog > h2:first-of-type { position: sticky; top: calc(-1 * var(--dialog-pad, 18px)); z-index: 1; margin: calc(-1 * var(--dialog-pad, 18px)) -18px 0; padding: 14px 52px 8px 18px; background: var(--card-background-color, #fff); }
  .viewrow > details > summary, .fold > summary { list-style: none; display: inline-flex; align-items: center; }
  .viewrow > details > summary::-webkit-details-marker, .fold > summary::-webkit-details-marker { display: none; }
  .viewrow > details > summary::after, .fold > summary::after { content: "▾"; margin-left: 6px; color: var(--secondary-text-color); }
  .viewrow > details[open] > summary::after, .fold[open] > summary::after { content: "▴"; }
  .shopinfo > button, .shopinfo > details > summary { font-size: 13px; padding: 6px 12px; min-height: 36px; }
  .searchrow1 .recipefilter { flex: 1 1 200px; margin: 0; }
  .stockitem [data-role="stock-to-list"] { display: block; min-height: 34px; }
  .urgenthead { display: flex; align-items: center; gap: 4px; }
  .urgenthead .lead { margin: 0; }
  .urgenthead + .tiles { margin-top: 8px; }
  .urgenthead button.icon { min-width: 40px; min-height: 40px; border: 0; background: none; font: inherit; color: var(--secondary-text-color); cursor: pointer; }
  button.link.settingslink { display: block; min-height: 40px; text-align: left; }
  .dialog button[data-role="low-alert-open"] { text-align: left; }
  .dialog button.chip[data-role="plan-day"]:not(.active) { background: none; border: 1px solid var(--divider-color); color: var(--primary-text-color); }
  .lowalert { display: flex; flex-direction: column; gap: 4px; }
  .lowalert .hint { margin: 0; }
  .startsetuprow select { width: 132px; font-size: 14px; padding: 6px 4px; }
`;
