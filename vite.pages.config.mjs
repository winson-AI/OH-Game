// Only the hosted edition exposes the interactive model gallery.
export default {
  base: './',
  build: {rollupOptions: {input: ['index.html', 'gallery.html']}},
}
