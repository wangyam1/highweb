(function () {
  window.__HIGHWEB_LIVE2D_LAST_ERROR = ''

  function setLastError(error) {
    window.__HIGHWEB_LIVE2D_LAST_ERROR = (error && error.message) ? error.message : String(error)
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[data-live2d-vendor="' + src + '"]')
      if (existing) {
        if (existing.dataset.loaded === 'true') {
          resolve()
          return
        }
        existing.addEventListener('load', function () { resolve() }, { once: true })
        existing.addEventListener('error', function () { reject(new Error('load failed: ' + src)) }, { once: true })
        return
      }

      var script = document.createElement('script')
      script.src = src
      script.async = true
      script.dataset.live2dVendor = src
      script.addEventListener('load', function () {
        script.dataset.loaded = 'true'
        resolve()
      }, { once: true })
      script.addEventListener('error', function () {
        reject(new Error('load failed: ' + src))
      }, { once: true })
      document.body.appendChild(script)
    })
  }

  function fitModel(model, canvas) {
    var w = canvas.clientWidth || canvas.width || 460
    var h = canvas.clientHeight || canvas.height || 620
    var internalModel = model.internalModel || {}
    var naturalWidth = internalModel.width || internalModel.originalWidth || model.width || 1
    var naturalHeight = internalModel.height || internalModel.originalHeight || model.height || 1
    var width = Math.max(naturalWidth, 1)
    var height = Math.max(naturalHeight, 1)
    var scaleX = (w * 0.92) / width
    var scaleY = (h * 1.65) / height
    var scale = Math.max(scaleX, scaleY)

    if (model.scale && typeof model.scale.set === 'function') {
      model.scale.set(scale)
    }
    if (model.anchor && typeof model.anchor.set === 'function') {
      model.anchor.set(0.5, 0)
    } else if (model.pivot && typeof model.pivot.set === 'function') {
      model.pivot.set(width / 2, 0)
    }

    model.x = w * 0.5
    model.y = h * 0.04
    model.__highwebBaseX = model.x
    model.__highwebBaseY = model.y
    model.__highwebBaseRotation = 0
  }

  function getEmotionProfile(emotion) {
    var map = {
      '温柔鼓励': {
        expressionName: 'Smile',
        motionGroup: 'Flick',
        angleX: 3,
        angleY: -1.5,
        bodyX: 1.5,
        smile: 0.35,
        eyeSmile: 0.22,
        cheek: 0.2,
        mouthUp: 0.18,
        sway: 5,
        rotate: 0.015
      },
      '元气活泼': {
        expressionName: 'Surprised',
        motionGroup: 'Tap',
        angleX: 8,
        angleY: 1,
        bodyX: 3.5,
        smile: 0.5,
        eyeSmile: 0.16,
        cheek: 0.3,
        mouthUp: 0.26,
        sway: 9,
        rotate: 0.028
      },
      '冷静分析': {
        expressionName: 'Normal',
        motionGroup: 'Idle',
        angleX: 1.2,
        angleY: -0.5,
        bodyX: 0.8,
        smile: 0.05,
        eyeSmile: 0.02,
        cheek: 0,
        mouthUp: 0.04,
        sway: 2,
        rotate: 0.008
      },
      '治愈安抚': {
        expressionName: 'Blushing',
        motionGroup: 'FlickDown',
        angleX: 2.5,
        angleY: -2.2,
        bodyX: 1.3,
        smile: 0.28,
        eyeSmile: 0.3,
        cheek: 0.22,
        mouthUp: 0.14,
        sway: 4,
        rotate: 0.012
      }
    }
    return map[emotion] || map['温柔鼓励']
  }

  function getCoreModel(model) {
    return model && model.internalModel && model.internalModel.coreModel
  }

  function getInternalModel(model) {
    return model && model.internalModel
  }

  function extractLipSyncIds(modelSettings) {
    if (!modelSettings || !modelSettings.Groups || !modelSettings.Groups.length) {
      return []
    }

    for (var i = 0; i < modelSettings.Groups.length; i += 1) {
      var group = modelSettings.Groups[i]
      if (group && group.Name === 'LipSync' && Array.isArray(group.Ids)) {
        return group.Ids.slice()
      }
    }
    return []
  }

  function setFirstAvailableParameter(coreModel, ids, value) {
    if (!coreModel || !ids || !ids.length) {
      return
    }

    for (var i = 0; i < ids.length; i += 1) {
      try {
        var id = ids[i]
        var index = coreModel.getParameterIndex(id)
        if (typeof index === 'number' && index >= 0) {
          coreModel.setParameterValueById(id, value)
          return
        }
      } catch (error) {}
    }
  }

  function addFirstAvailableParameter(coreModel, ids, value) {
    if (!coreModel || !ids || !ids.length) {
      return
    }

    for (var i = 0; i < ids.length; i += 1) {
      try {
        var id = ids[i]
        var index = coreModel.getParameterIndex(id)
        if (typeof index === 'number' && index >= 0) {
          coreModel.addParameterValueById(id, value)
          return
        }
      } catch (error) {}
    }
  }

  function getExpressionManager(model) {
    return model &&
      model.internalModel &&
      model.internalModel.motionManager &&
      model.internalModel.motionManager.expressionManager
  }

  function applyExpression(model, emotion) {
    var profile = getEmotionProfile(emotion)
    var manager = getExpressionManager(model)
    var definitions = manager && manager.definitions ? manager.definitions : []
    if (!definitions.length) {
      return
    }

    var index = definitions.findIndex(function (item) {
      return item && item.Name === profile.expressionName
    })
    if (index < 0) {
      index = 0
    }
    try {
      if (typeof model.expression === 'function') {
        model.expression(index)
        return
      }
      if (manager && typeof manager.setExpression === 'function') {
        manager.setExpression(index)
        return
      }
      if (manager && typeof manager.createExpression === 'function' && typeof manager._setExpression === 'function') {
        var definition = definitions[index]
        if (definition) {
          manager._setExpression(manager.createExpression(definition, index))
        }
      }
    } catch (error) {
      setLastError(error)
    }
  }

  function applyExpressionName(model, expressionName) {
    var manager = getExpressionManager(model)
    var definitions = manager && manager.definitions ? manager.definitions : []
    if (!definitions.length) {
      return
    }

    var index = definitions.findIndex(function (item) {
      return item && item.Name === expressionName
    })
    if (index < 0) {
      return
    }

    try {
      if (typeof model.expression === 'function') {
        model.expression(index)
        return
      }
      if (manager && typeof manager.setExpression === 'function') {
        manager.setExpression(index)
        return
      }
      if (manager && typeof manager.createExpression === 'function' && typeof manager._setExpression === 'function') {
        var definition = definitions[index]
        if (definition) {
          manager._setExpression(manager.createExpression(definition, index))
        }
      }
    } catch (error) {
      setLastError(error)
    }
  }

  function applyParameters(model, emotion, speaking, elapsedMs) {
    var coreModel = getCoreModel(model)
    if (!coreModel) {
      return
    }

    var t = elapsedMs / 1000
    var profile = getEmotionProfile(emotion)
    var breathe = speaking ? Math.sin(t * 1.4) : 0
    var lively = speaking ? Math.sin(t * (emotion === '元气活泼' ? 5.2 : 2.4)) : 0
    try {
      setFirstAvailableParameter(coreModel, ['ParamEyeLSmile', 'PARAM_EYE_L_SMILE'], profile.eyeSmile)
      setFirstAvailableParameter(coreModel, ['ParamEyeRSmile', 'PARAM_EYE_R_SMILE'], profile.eyeSmile)
      setFirstAvailableParameter(coreModel, ['ParamCheek', 'PARAM_CHEEK'], profile.cheek)
      setFirstAvailableParameter(coreModel, ['ParamMouthUp', 'PARAM_MOUTH_UP'], profile.mouthUp)
      setFirstAvailableParameter(coreModel, ['ParamMouthForm', 'PARAM_MOUTH_FORM'], profile.smile)
      setFirstAvailableParameter(coreModel, ['ParamBrowLY', 'PARAM_BROW_L_Y'], profile.smile * 0.4)
      setFirstAvailableParameter(coreModel, ['ParamBrowRY', 'PARAM_BROW_R_Y'], profile.smile * 0.4)
      setFirstAvailableParameter(coreModel, ['ParamAngleX', 'PARAM_ANGLE_X'], speaking ? (profile.angleX + breathe * 1.2) : 0)
      setFirstAvailableParameter(coreModel, ['ParamAngleY', 'PARAM_ANGLE_Y'], speaking ? (profile.angleY + breathe * 0.8) : 0)
      setFirstAvailableParameter(coreModel, ['ParamBodyAngleX', 'PARAM_BODY_ANGLE_X'], speaking ? (profile.bodyX + breathe * 0.4) : 0)
      setFirstAvailableParameter(coreModel, ['ParamEyeBallX', 'PARAM_EYE_BALL_X'], speaking ? Math.sin(t * 0.9) * 0.3 : 0)
      setFirstAvailableParameter(coreModel, ['ParamEyeBallY', 'PARAM_EYE_BALL_Y'], speaking ? Math.cos(t * 1.1) * 0.2 : 0)
      if (emotion === '冷静分析') {
        setFirstAvailableParameter(coreModel, ['ParamBrowLAngle', 'PARAM_BROW_L_ANGLE'], -0.18)
        setFirstAvailableParameter(coreModel, ['ParamBrowRAngle', 'PARAM_BROW_R_ANGLE'], 0.18)
      } else {
        setFirstAvailableParameter(coreModel, ['ParamBrowLAngle', 'PARAM_BROW_L_ANGLE'], 0)
        setFirstAvailableParameter(coreModel, ['ParamBrowRAngle', 'PARAM_BROW_R_ANGLE'], 0)
      }
      if (speaking && emotion === '元气活泼') {
        setFirstAvailableParameter(coreModel, ['ParamAngleZ', 'PARAM_ANGLE_Z'], lively * 0.6)
      } else {
        setFirstAvailableParameter(coreModel, ['ParamAngleZ', 'PARAM_ANGLE_Z'], 0)
      }
    } catch (error) {
      setLastError(error)
    }
  }

  function getMouthValue(speaking, elapsedMs) {
    var externalLevel = arguments.length > 2 ? arguments[2] : null
    if (typeof externalLevel === 'number' && !isNaN(externalLevel)) {
      return Math.max(0, Math.min(1, externalLevel))
    }
    if (!speaking) {
      return 0
    }
    var t = elapsedMs / 1000
    var base = 0.58 + Math.abs(Math.sin(t * 11.2)) * 0.36
    var pulse = Math.abs(Math.sin(t * 18.4)) * 0.12
    return Math.min(base + pulse, 1)
  }

  function applyLipSync(model, speaking, elapsedMs, externalLevel, lipSyncIds) {
    var coreModel = getCoreModel(model)
    if (!coreModel) {
      return
    }

    var mouth = getMouthValue(speaking, elapsedMs, externalLevel)
    try {
      if (lipSyncIds && lipSyncIds.length) {
        for (var i = 0; i < lipSyncIds.length; i += 1) {
          setFirstAvailableParameter(coreModel, [lipSyncIds[i]], mouth)
        }
      } else {
        setFirstAvailableParameter(coreModel, ['PARAM_MOUTH_OPEN_Y', 'ParamMouthOpenY'], mouth)
      }
      setFirstAvailableParameter(coreModel, ['PARAM_A', 'ParamA'], mouth * 0.85)
    } catch (error) {
      setLastError(error)
    }
  }

  function patchInternalUpdate(model, state) {
    var internalModel = getInternalModel(model)
    if (!internalModel || typeof internalModel.update !== 'function' || state.__updatePatched) {
      return
    }

    var originalUpdate = internalModel.update.bind(internalModel)
    internalModel.update = function () {
      var result = originalUpdate.apply(internalModel, arguments)
      applyLipSync(model, state.isSpeaking(), state.getElapsed(), state.getLipSyncLevel(), state.getLipSyncIds())
      return result
    }
    state.__restoreUpdate = function () {
      internalModel.update = originalUpdate
    }
    state.__updatePatched = true
  }

  function attachLipSyncHook(model, state) {
    var internalModel = getInternalModel(model)
    if (!internalModel || state.__lipSyncHooked) {
      return
    }

    var apply = function () {
      applyLipSync(model, state.isSpeaking(), state.getElapsed(), state.getLipSyncLevel(), state.getLipSyncIds())
    }

    if (typeof internalModel.on === 'function') {
      internalModel.on('afterModelUpdate', apply)
      state.__disposeLipSync = function () {
        if (typeof internalModel.off === 'function') {
          internalModel.off('afterModelUpdate', apply)
        } else if (typeof internalModel.removeListener === 'function') {
          internalModel.removeListener('afterModelUpdate', apply)
        }
      }
      state.__lipSyncHooked = true
      return
    }

    patchInternalUpdate(model, state)
    if (state.__updatePatched) {
      state.__lipSyncHooked = true
      return
    }

    state.__fallbackLipSync = apply
    state.__lipSyncHooked = true
  }

  function applyStageMotion(model, emotion, speaking, elapsedMs) {
    if (!speaking) {
      model.x = typeof model.__highwebBaseX === 'number' ? model.__highwebBaseX : model.x
      model.y = typeof model.__highwebBaseY === 'number' ? model.__highwebBaseY : model.y
      model.rotation = 0
      return
    }
    var profile = getEmotionProfile(emotion)
    var t = elapsedMs / 1000
    var baseX = typeof model.__highwebBaseX === 'number' ? model.__highwebBaseX : model.x
    var baseY = typeof model.__highwebBaseY === 'number' ? model.__highwebBaseY : model.y
    var sway = Math.sin(t * (emotion === '元气活泼' ? 3.2 : 1.8))
    var nod = speaking ? Math.sin(t * 8.5) : Math.sin(t * 2.2)

    model.x = baseX + sway * profile.sway
    model.y = baseY + nod * (speaking ? 3 : 1.2)
    model.rotation = sway * profile.rotate
  }

  function playEmotionMotion(model, emotion) {
    var profile = getEmotionProfile(emotion)
    try {
      if (typeof model.motion === 'function') {
        model.motion(profile.motionGroup)
        return
      }
      if (model.internalModel && model.internalModel.motionManager && typeof model.internalModel.motionManager.startRandomMotion === 'function') {
        model.internalModel.motionManager.startRandomMotion(profile.motionGroup, 3)
      }
    } catch (error) {
      setLastError(error)
    }
  }

  function playIdleMotion(model, emotion) {
    return
  }

  async function createInstance(options) {
    try {
      await loadScript('/live2d/vendor/pixi.min.js')
      await loadScript('/live2d/vendor/live2d.min.js')
      await loadScript('/live2d/vendor/live2dcubismcore.min.js')
      await loadScript('/live2d/vendor/index.min.js')

      if (!window.PIXI || !window.PIXI.live2d || !window.PIXI.live2d.Live2DModel) {
        throw new Error('PIXI live2d runtime not ready')
      }

      var canvas = options.canvas
      var modelPath = options.model
      var modelSettings = null
      try {
        var settingsResp = await fetch(modelPath, { cache: 'no-store' })
        if (settingsResp.ok) {
          modelSettings = await settingsResp.json()
        }
      } catch (error) {}
      var app = new window.PIXI.Application({
        view: canvas,
        autoStart: true,
        transparent: true,
        antialias: true,
        resizeTo: canvas.parentElement
      })

      var model = await window.PIXI.live2d.Live2DModel.from(modelPath, {
        autoInteract: false,
        motionPreload: 'ALL'
      })

      app.stage.addChild(model)
      fitModel(model, canvas)

      function onResize() {
        try {
          fitModel(model, canvas)
        } catch (error) {
          setLastError(error)
        }
      }

      window.addEventListener('resize', onResize)

      var currentEmotion = options.emotion || '温柔鼓励'
      var manualExpression = options.expression || ''
      var speaking = false
      var elapsedMs = 0
      var runtimeState = {
        __lipSyncHooked: false,
        __disposeLipSync: null,
        __fallbackLipSync: null,
        __restoreUpdate: null,
        __updatePatched: false,
        lipSyncLevel: null,
        lipSyncIds: extractLipSyncIds(modelSettings),
        isSpeaking: function () {
          return speaking
        },
        getElapsed: function () {
          return elapsedMs
        },
        getLipSyncLevel: function () {
          return runtimeState.lipSyncLevel
        },
        getLipSyncIds: function () {
          return runtimeState.lipSyncIds || []
        }
      }

      attachLipSyncHook(model, runtimeState)

      app.ticker.add(function () {
        var delta = app.ticker.deltaMS || 16
        elapsedMs += delta
        applyParameters(model, currentEmotion, speaking, elapsedMs)
        applyStageMotion(model, currentEmotion, speaking, elapsedMs)
        if (typeof runtimeState.__fallbackLipSync === 'function') {
          runtimeState.__fallbackLipSync()
        }
      })

      if (manualExpression) {
        applyExpressionName(model, manualExpression)
      } else {
        applyExpression(model, currentEmotion)
      }
      return {
        speak: function () {
          speaking = true
          try {
            if (manualExpression) {
              applyExpressionName(model, manualExpression)
            } else {
              applyExpression(model, currentEmotion)
            }
            playEmotionMotion(model, currentEmotion)
          } catch (error) {
            setLastError(error)
          }
        },
        stop: function () {
          speaking = false
          runtimeState.lipSyncLevel = 0
          applyLipSync(model, false, elapsedMs, runtimeState.lipSyncLevel, runtimeState.lipSyncIds)
          try {
            if (model.internalModel && model.internalModel.motionManager && typeof model.internalModel.motionManager.stopAllMotions === 'function') {
              model.internalModel.motionManager.stopAllMotions()
            }
          } catch (error) {
            setLastError(error)
          }
        },
        setText: function () {},
        setLipSyncLevel: function (level) {
          runtimeState.lipSyncLevel = typeof level === 'number' && !isNaN(level) ? level : null
          applyLipSync(model, speaking, elapsedMs, runtimeState.lipSyncLevel, runtimeState.lipSyncIds)
        },
        setEmotion: function (emotion) {
          currentEmotion = emotion || '温柔鼓励'
          if (!manualExpression) {
            applyExpression(model, currentEmotion)
          }
        },
        setExpression: function (expressionName) {
          manualExpression = expressionName || ''
          if (manualExpression) {
            applyExpressionName(model, manualExpression)
          } else {
            applyExpression(model, currentEmotion)
          }
        },
        destroy: function () {
          window.removeEventListener('resize', onResize)
          if (typeof runtimeState.__disposeLipSync === 'function') {
            runtimeState.__disposeLipSync()
          }
          if (typeof runtimeState.__restoreUpdate === 'function') {
            runtimeState.__restoreUpdate()
          }
          try {
            model.destroy()
          } catch (error) {}
          try {
            app.destroy(true, { children: true, texture: false, baseTexture: false })
          } catch (error) {}
        }
      }
    } catch (error) {
      setLastError(error)
      throw error
    }
  }

  window.HighwebLive2D = {
    create: createInstance,
    getLastError: function () {
      return window.__HIGHWEB_LIVE2D_LAST_ERROR || ''
    }
  }
})()
