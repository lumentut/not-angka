import { clockText, PLAY_TEMPO } from "../playback/timing";
import { isAudible } from "../playback/mix";
import { el } from "./dom";
import { ICONS } from "./icons";
import { CLASS } from "./styles";
import type { PlayerControls, PlayerLabels, PlayerSnapshot } from "./types";

export type ControlBar = {
  element: HTMLElement;
  update(snapshot: PlayerSnapshot): void;
};

type Part = { id: string; name: string };

/** Which optional controls the bar shows (play, stop and the clock always). */
export type ControlFeatures = { tempo: boolean; loop: boolean; metronome: boolean; mixer: boolean };

export const FULL_CONTROLS: ControlFeatures = { tempo: true, loop: true, metronome: true, mixer: true };
/** What a blog excerpt needs: play/pause/resume, stop and the time. */
export const BASIC_CONTROLS: ControlFeatures = { tempo: false, loop: false, metronome: false, mixer: false };

const toggleButton = (doc: Document, label: string, icon: string, onClick: () => void) => {
  const button = el(doc, "button", { type: "button", class: CLASS.button, "aria-label": label, title: label });
  button.innerHTML = icon;
  button.addEventListener("click", onClick);
  return button;
};

/** The control bar: transport, clock, tempo, loop, metronome and (for several parts) a mixer. */
export function createControlBar(
  doc: Document,
  controls: PlayerControls,
  labels: PlayerLabels,
  parts: readonly Part[],
  scoreTempo: number,
  getSnapshot: () => PlayerSnapshot,
  features: ControlFeatures = FULL_CONTROLS,
): ControlBar {
  const play = toggleButton(doc, labels.play, ICONS.play, () => {
    const { status } = getSnapshot();
    if (status === "playing") controls.pause();
    else if (status === "paused") controls.resume();
    else void controls.play();
  });
  const stop = toggleButton(doc, labels.stop, ICONS.stop, () => controls.stop());
  const clock = el(doc, "span", { class: CLASS.clock, role: "timer", "aria-live": "off" });
  const loop = toggleButton(doc, labels.loop, ICONS.loop, () => controls.setLoop(!getSnapshot().loop));
  const metronome = toggleButton(doc, labels.metronome, ICONS.metronome, () => controls.setMetronome(!getSnapshot().metronome));
  const tempo = el(doc, "input", { type: "number", min: PLAY_TEMPO.min, max: PLAY_TEMPO.max, step: 1, "aria-label": labels.tempo });
  tempo.addEventListener("change", () => controls.setTempo(tempo.value === "" ? null : Number(tempo.value)));
  const error = el(doc, "span", { class: "nlp-error", role: "alert" });

  const mixer = el(doc, "div", { class: CLASS.parts, role: "group", "aria-label": labels.parts });
  const partButtons = parts.map((part) => {
    const mute = el(doc, "button", { type: "button", "aria-label": `${labels.mute} ${part.name}`, title: `${labels.mute} ${part.name}` }, "M");
    const solo = el(doc, "button", { type: "button", "aria-label": `${labels.solo} ${part.name}`, title: `${labels.solo} ${part.name}` }, "S");
    mute.addEventListener("click", () => controls.toggleMute(part.id));
    solo.addEventListener("click", () => controls.toggleSolo(part.id));
    mixer.append(el(doc, "span", { class: CLASS.part }, part.name, mute, solo));
    return { part, mute, solo };
  });

  const element = el(doc, "div", { class: CLASS.bar, role: "toolbar" }, play, stop, clock);
  if (features.tempo) element.append(el(doc, "span", { class: CLASS.tempo }, "♩ =", tempo));
  if (features.loop) element.append(loop);
  if (features.metronome) element.append(metronome);
  element.append(error);
  if (features.mixer && parts.length > 1) element.append(mixer);

  const setIcon = (button: HTMLElement, label: string, icon: string) => {
    button.innerHTML = icon;
    button.setAttribute("aria-label", label);
    button.title = label;
  };

  return {
    element,
    update(s) {
      const playing = s.status === "playing";
      setIcon(play, playing ? labels.pause : labels.play, playing ? ICONS.pause : ICONS.play);
      play.disabled = s.status === "loading";
      stop.disabled = s.status === "idle" || s.status === "error";
      clock.textContent = s.status === "idle" ? clockText(0) : `${clockText(s.position)} / ${clockText(s.duration)}`;
      if (doc.activeElement !== tempo) tempo.value = String(s.tempo ?? scoreTempo);
      loop.setAttribute("aria-pressed", String(s.loop));
      metronome.setAttribute("aria-pressed", String(s.metronome));
      error.textContent = s.status === "error" ? s.message || labels.failed : "";
      for (const { part, mute, solo } of partButtons) {
        mute.setAttribute("aria-pressed", String(s.mix.muted.includes(part.id)));
        solo.setAttribute("aria-pressed", String(s.mix.solo.includes(part.id)));
        mute.parentElement!.style.opacity = isAudible(part.id, s.mix) ? "1" : ".55";
      }
    },
  };
}
