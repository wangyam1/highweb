window.HighwebLive2D = {
  async create(options) {
    const canvas = options && options.canvas
    const model = options && options.model
    console.log('Live2D adapter example loaded', { canvas, model })

    return {
      speak() {
        console.log('speak motion here')
      },
      stop() {
        console.log('stop motion here')
      },
      setText(text) {
        console.log('subtitle update', text)
      },
      destroy() {
        console.log('destroy live2d instance')
      }
    }
  }
}
