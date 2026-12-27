import { MODULE_ID } from "../constants.mjs";
import { CHANGELOG } from "../changelog.mjs";
import { getSetting } from "../settings.mjs";
import { PRESETS } from "../state/presets.mjs";
import { PANE_PRESETS, mountSkyPane } from "../ui/sky-pane.mjs";
import { snowOver } from "../ui/snow-over.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** The station's dials: value range on a 270° scale. */
const DIALS = {
  wind: { min: 0, max: 90, step: 5, major: 15, read: s => s.wind.speed, unit: " km/h" },
  temperature: { min: -30, max: 40, step: 5, major: 10, read: s => s.temperature, unit: "°C" }
};
const dialAngle = ({ min, max }, value) => -135 + 270 * Math.min(1, Math.max(0, (value - min) / (max - min)));
const dialTicks = dial => Array.from({ length: (dial.max - dial.min) / dial.step + 1 }, (_, i) => dial.min + i * dial.step)
  .map(value => ({ angle: dialAngle(dial, value), major: value % dial.major === 0 }));

/** Should the window hold still for this user? */
function wantsLessMotion() {
  if (globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return true;
  try { return Boolean(getSetting("reduceMotion") || game.settings.get("core", "photosensitiveMode")); } catch { return false; }
}

/** Welcome window, a weather station: quick start and what's new. Shown to GMs once per version. */
export class WelcomeWindow extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-welcome`,
    classes: [MODULE_ID, "wf-welcome-app"],
    window: { title: "WEATHERFORGING.Welcome.Title", icon: "fa-solid fa-cloud-sun-rain" },
    position: { width: 640, height: Math.min(860, Math.round(window.innerHeight * 0.88)) },
    actions: {
      openPanel: WelcomeWindow.#onOpenPanel,
      letItSnow: WelcomeWindow.#onLetItSnow
    }
  };

  #pane = null;

  static PARTS = {
    main: { template: `modules/${MODULE_ID}/templates/welcome.hbs` }
  };

  /** Called on ready: show to GMs when the module version changed. */
  static async showIfNew() {
    if (!game.user.isGM) return;
    const version = game.modules.get(MODULE_ID).version;
    if (game.settings.get(MODULE_ID, "lastWelcome") === version) return;
    await new WelcomeWindow().render({ force: true });
    await game.settings.set(MODULE_ID, "lastWelcome", version);
  }

  /** A player's window holds little, so it is only as tall as its content. */
  _initializeApplicationOptions(options) {
    const merged = super._initializeApplicationOptions(options);
    if (!game.user?.isGM) merged.position = { ...merged.position, height: "auto" };
    return merged;
  }

  /** The GM gets everything; a player gets the station and a page of its log. */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const lang = game.i18n.lang === "pl" ? "pl" : "en";
    return Object.assign(context, {
      version: game.modules.get(MODULE_ID).version,
      releases: CHANGELOG.slice(0, 3).map((r, i) => ({ version: r.version, items: r[lang], latest: i === 0 })),
      presets: PANE_PRESETS.map((id, i) => ({ id, icon: PRESETS[id].icon, label: game.i18n.localize(`WEATHERFORGING.Presets.${id}`), active: i === 0 })),
      windTicks: dialTicks(DIALS.wind),
      temperatureTicks: dialTicks(DIALS.temperature),
      isGM: game.user.isGM
    });
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const root = this.element;
    const dials = Object.entries(DIALS).map(([id, dial]) => {
      const el = root.querySelector(`[data-dial="${id}"]`);
      return { ...dial, el, output: el.querySelector("output"), text: "" };
    });
    this.#pane?.destroy();
    this.#pane = mountSkyPane(root.querySelector(".wf-pane-sky"), {
      preset: PANE_PRESETS[0],
      reduced: wantsLessMotion(),
      onState: state => {
        for (const dial of dials) {
          const value = dial.read(state);
          dial.el.style.setProperty("--needle", `${dialAngle(dial, value).toFixed(1)}deg`);
          const text = `${Math.round(value)}${dial.unit}`;
          if (text !== dial.text) dial.output.textContent = dial.text = text;
        }
      },
      onError: err => console.warn(`${MODULE_ID} | The welcome window's sky could not be drawn.`, err)
    });
    const keys = [...root.querySelectorAll("[data-wf-weather]")];
    for (const key of keys) key.addEventListener("click", () => {
      for (const k of keys) k.setAttribute("aria-pressed", String(k === key));
      this.#pane?.setPreset(key.dataset.wfWeather);
    });
  }

  _onClose(options) {
    super._onClose?.(options);
    this.#pane?.destroy();
    this.#pane = null;
  }

  static #onOpenPanel() {
    game.modules.get(MODULE_ID).api.openPanel();
    this.close();
  }

  /** The closing switch keeps its promise: the window is snowed under, then it is gone. */
  static async #onLetItSnow(event, target) {
    target.disabled = true;
    if (!wantsLessMotion()) {
      this.#pane?.setPreset("blizzard", 0.8);
      await snowOver(this.element.querySelector(".window-content"));
    }
    this.close();
  }
}
