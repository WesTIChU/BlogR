<script setup lang="ts">
import { onMounted, ref } from 'vue'

const widget = ref<HTMLElement>()

onMounted(() => {
  const script = document.createElement('script')
  script.src = 'https://webring.beyond88.net/widget.js?style=timeTravel'
  script.dataset.beyond88PreviewOrigin = 'https://blogr.directory'
  widget.value?.appendChild(script)
})
</script>

<template>
  <div ref="widget" class="blogr-webring" aria-label="Webring"></div>
</template>

<style scoped>
.blogr-webring {
  display: flex;
  justify-content: center;
  width: 100%;
  margin-top: 48px;
  margin-bottom: -80px;
}
</style>
