<script setup>
import { computed } from 'vue'
import { getBlogLinkAttributes } from '../../../shared/blog-link.js'
import { SHOW_CLICK_COUNTS } from '../../../shared/outbound-click.js'

const props = defineProps({
  name: { type: String, required: true },
  url: { type: String, required: true },
  reliableClicks: { type: Number, default: null },
  favourite: { type: Boolean, default: false }
})

const linkAttributes = getBlogLinkAttributes(props.url)
const showReliableClicks = computed(
  () =>
    SHOW_CLICK_COUNTS &&
    Number.isSafeInteger(props.reliableClicks) &&
    props.reliableClicks >= 0
)
</script>

<template>
  <strong class="blog-health-link">
    <a v-bind="linkAttributes" :href="url" :data-outbound-url="url">
      {{ name }}
    </a>
    <span v-if="showReliableClicks" class="blog-click-count">
      ({{ reliableClicks }} clicks)
    </span>
  </strong>
</template>

<style scoped>
.blog-health-link {
  display: inline;
}
</style>
