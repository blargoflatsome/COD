// Runs after every install. vite-plugin-checker makes itself a patched copy of TypeScript the first time it starts.
// Nuxt starts it twice at once (browser and server), and on a fresh install the two can trip over each other's
// files and crash the dev server, which failed the check on GitHub. With the copy already made, neither has to.
try {
  const { prepareVueTsc } = await import('../node_modules/vite-plugin-checker/dist/checkers/vueTsc/prepareVueTsc.js')
  await prepareVueTsc()
}
catch (e) {
  // Not worth failing an install over: it still gets made on the first start
  console.warn('Couldn\'t prepare the type checker ahead of time:', e)
}
