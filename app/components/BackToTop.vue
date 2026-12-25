<template>
  <button v-if="showButton" type="button" class="back-to-top" aria-label="Back to top" @click="scrollToTop">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2L6 8h4v12h4V8h4L12 2z"/>
    </svg>
  </button>
</template>

<script setup lang="ts">
const showButton = ref(false);

const handleScroll = () => {
  showButton.value = window.scrollY > 200; // Show button after scrolling 200px
};

const scrollToTop = () => {
  window.scrollTo({
    top: 0,
    behavior: 'smooth' // Smooth scroll animation
  });
};

onMounted(() => {
  window.addEventListener('scroll', handleScroll, { passive: true });
});

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll);
});
</script>

<style scoped>
.back-to-top {
  position: fixed;
  bottom: 20px;
  right: 20px;
  background-color: #7e0208; /* Example background color */
  color: white;
  border-radius: 50%;
  width: 50px;
  height: 50px;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
  z-index: 30; /* Under a page's own bars and messages (z-40) */
}

/* On a page with a bar along the bottom, sit above it. A page with a taller bar sets --bottom-bar. */
:global(:root:has(.bottom-bar) .back-to-top) {
  bottom: calc(var(--bottom-bar, 60px) + 20px + env(safe-area-inset-bottom));
}

.back-to-top svg {
  width: 24px;
  height: 24px;
}
</style>