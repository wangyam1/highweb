# Live2D 接入说明

当前语音对话页面已经预留 Live2D 挂载位：
- 页面组件：src/views/biz/voice/Live2dCharacter.vue
- 资源目录：public/live2d/

由于 Live2D Cubism SDK for Web 的核心文件和模型资源通常需要单独授权获取，仓库默认不直接分发 SDK 与模型。

## 需要准备的文件

1. 官方 Cubism SDK for Web 对应的浏览器可用构建文件
2. 一个可运行的 model3.json 模型目录
3. 一个适配脚本，用来把 SDK 初始化逻辑暴露成 window.HighwebLive2D.create

## 推荐目录结构

public/live2d/
  manifest.json
  highweb-live2d-adapter.js
  model/
    model3.json
    *.moc3
    *.physics3.json
    *.motion3.json
    *.png

## manifest.json 示例

{
  "adapter": "/live2d/highweb-live2d-adapter.js",
  "model": "/live2d/model/model3.json"
}

## 适配脚本需要暴露的方法

window.HighwebLive2D = {
  async create({ canvas, model }) {
    return {
      speak() {},
      stop() {},
      setText(text) {},
      destroy() {}
    }
  }
}

## 当前页面行为

- 检测到 manifest.json 且适配脚本可用：切换为 Live2D 渲染
- 未检测到资源：自动回退到内置动漫立绘，不影响语音对话功能
