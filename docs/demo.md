---
outline: false
---

<script setup>
import { onMounted, onBeforeUnmount } from "vue";
import { withBase } from "vitepress";

let player;
onMounted(async () => {
  // Loaded in the browser only: the library draws into the DOM and makes sound with Web Audio.
  await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = withBase("/nodelyra-player.global.js");
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
  const score = await (await fetch(withBase("/twinkle.json"))).json();
  player = window.NodelyraPlayer.createScorePlayer(document.getElementById("demo-score"), score);
});
onBeforeUnmount(() => player?.destroy?.());
</script>

# Live demo

Twinkle, Twinkle, Little Star: twelve bars in 4/4 with chords and two verses. Press **Play** (browsers start sound only after a click).

<div id="demo-score"></div>
