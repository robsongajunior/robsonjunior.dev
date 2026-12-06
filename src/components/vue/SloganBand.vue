<script setup>
import { ref } from 'vue'
import { useScrollDrift } from '../../composables/useScrollDrift'
import { useReducedMotion } from '../../composables/useReducedMotion'

defineProps({
  label: { type: String, required: true },
  lines: { type: Array, required: true }
})

const root = ref(null)
useScrollDrift(root, { selector: 'span.line', reducedMotion: useReducedMotion() })
</script>

<template>
  <section class="slogan" :aria-label="label">
    <p ref="root" aria-hidden="true">
      <span v-for="(line, i) in lines" :key="i" class="line">
        <template v-for="(part, j) in line" :key="j">
          <em v-if="part.em">{{ part.text }}</em><template v-else>{{ part.text }}</template>
        </template>
      </span>
    </p>
  </section>
</template>

<style scoped>
.slogan {
  padding-inline: var(--gutter);
  padding-block: 0 clamp(64px, 10vw, 120px);
  overflow: hidden;
  background: var(--ink);
}
p {
  margin: 0 auto;
  max-width: 1400px;
  text-align: center;
  font-family: var(--display);
  font-weight: 900;
  font-size: clamp(72px, 17vw, 248px);
  line-height: 0.86;
  letter-spacing: -0.01em;
  text-transform: uppercase;
  color: var(--paper);
}
.line {
  display: block;
  white-space: pre;
  will-change: transform;
}
em {
  font-style: normal;
  color: var(--accent);
}
</style>
