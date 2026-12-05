## Frameworks

The player is plain DOM, so a wrapper only gives it an element and destroys it afterwards.

```tsx
// React
function Score({ score }: { score: ScoreJson }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const player = createScorePlayer(host.current!, score, { height: "100%" });
    return () => player.destroy();
  }, [score]);
  return <div ref={host} style={{ height: 480 }} />;
}
```

```tsx
// React: an excerpt needs no height; create it in an effect (it needs the browser)
function Excerpt({ score }: { score: ScoreJson }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const excerpt = createExcerptPlayer(host.current!, score, { size: 16 });
    return () => excerpt.destroy();
  }, [score]);
  return <div ref={host} />;
}
```

```vue
<!-- Vue 3 -->
<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { createScorePlayer } from "@nodelyra/not-angka";

const props = defineProps({ score: Object });
const host = ref(null);
let player;
onMounted(() => (player = createScorePlayer(host.value, props.score)));
onBeforeUnmount(() => player?.destroy());
</script>
<template><div ref="host" /></template>
```
