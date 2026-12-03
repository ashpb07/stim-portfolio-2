import {
  DEFAULT_BLUE_PALETTE,
  DEFAULT_FLUID_CONFIG,
  computeAspectDimensions,
  type BlueFluidPaletteConfig,
  type FluidSimulationConfig,
  type RgbTuple,
} from './config'
import {
  ADVECTION_SHADER,
  BASE_VERTEX_SHADER,
  CLEAR_SHADER,
  CURL_SHADER,
  DISPLAY_SHADER,
  DIVERGENCE_SHADER,
  GRADIENT_SUBTRACT_SHADER,
  MANUAL_ADVECTION_SHADER,
  PRESSURE_SHADER,
  SPLAT_SHADER,
  VORTICITY_SHADER,
} from './shaders'

interface TextureFormatSpec {
  internalFormat: number
  format: number
  type: number
  linearFiltering: boolean
}

interface FboTarget {
  texture: WebGLTexture
  fbo: WebGLFramebuffer
  width: number
  height: number
  texelSizeX: number
  texelSizeY: number
  attach: (unit: number) => number
}

interface DoubleFboTarget {
  width: number
  height: number
  texelSizeX: number
  texelSizeY: number
  read: FboTarget
  write: FboTarget
  swap: () => void
}

interface CompiledProgram {
  program: WebGLProgram
  uniforms: Record<string, WebGLUniformLocation | null>
  bind: () => void
}

export interface FluidEngine {
  readonly isWebGL2: boolean
  splat: (
    uvX: number,
    uvY: number,
    velocityX: number,
    velocityY: number,
    color: RgbTuple,
    gaussianRadius: number
  ) => void
  step: (dt: number) => void
  render: () => void
  updateMask: (maskCanvas: HTMLCanvasElement) => void
  resize: (maskCanvas: HTMLCanvasElement, qualityScale?: number) => void
  clear: () => void
  dispose: () => void
}

type GlContext = WebGLRenderingContext | WebGL2RenderingContext

function isWebGL2Context(gl: GlContext): gl is WebGL2RenderingContext {
  return typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext
}

function compileShader(gl: GlContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function createProgram(
  gl: GlContext,
  vertexShader: WebGLShader,
  fragmentSource: string
): CompiledProgram | null {
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource)
  if (!fragmentShader) return null

  const program = gl.createProgram()
  if (!program) {
    gl.deleteShader(fragmentShader)
    return null
  }

  gl.attachShader(program, vertexShader)
  gl.attachShader(program, fragmentShader)
  gl.linkProgram(program)
  gl.deleteShader(fragmentShader)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }

  const uniforms: Record<string, WebGLUniformLocation | null> = {}
  const uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number
  for (let i = 0; i < uniformCount; i++) {
    const info = gl.getActiveUniform(program, i)
    if (info) {
      uniforms[info.name] = gl.getUniformLocation(program, info.name)
    }
  }

  return {
    program,
    uniforms,
    bind: () => gl.useProgram(program),
  }
}

function supportsRenderTarget(
  gl: GlContext,
  internalFormat: number,
  format: number,
  type: number
): boolean {
  const texture = gl.createTexture()
  const fbo = gl.createFramebuffer()
  if (!texture || !fbo) {
    if (texture) gl.deleteTexture(texture)
    if (fbo) gl.deleteFramebuffer(fbo)
    return false
  }

  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, 4, 4, 0, format, type, null)

  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)

  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.deleteTexture(texture)
  gl.deleteFramebuffer(fbo)

  return status === gl.FRAMEBUFFER_COMPLETE
}

function resolveFloatFormat(gl: GlContext): TextureFormatSpec | null {
  if (isWebGL2Context(gl)) {
    gl.getExtension('EXT_color_buffer_float')
    gl.getExtension('EXT_color_buffer_half_float')
    const linearExt = Boolean(gl.getExtension('OES_texture_half_float_linear'))
    const floatLinearExt = Boolean(gl.getExtension('OES_texture_float_linear'))

    const candidates: Array<{ internalFormat: number; type: number; linear: boolean }> = [
      { internalFormat: gl.RGBA16F, type: gl.HALF_FLOAT, linear: linearExt || true },
      { internalFormat: gl.RGBA32F, type: gl.FLOAT, linear: floatLinearExt },
    ]
    for (const c of candidates) {
      if (supportsRenderTarget(gl, c.internalFormat, gl.RGBA, c.type)) {
        return {
          internalFormat: c.internalFormat,
          format: gl.RGBA,
          type: c.type,
          linearFiltering: c.linear,
        }
      }
    }
    return null
  }

  const halfFloat = gl.getExtension('OES_texture_half_float')
  const halfLinear = Boolean(gl.getExtension('OES_texture_half_float_linear'))
  if (halfFloat && supportsRenderTarget(gl, gl.RGBA, gl.RGBA, halfFloat.HALF_FLOAT_OES)) {
    return {
      internalFormat: gl.RGBA,
      format: gl.RGBA,
      type: halfFloat.HALF_FLOAT_OES,
      linearFiltering: halfLinear,
    }
  }

  const floatExt = gl.getExtension('OES_texture_float')
  const floatLinear = Boolean(gl.getExtension('OES_texture_float_linear'))
  if (floatExt && supportsRenderTarget(gl, gl.RGBA, gl.RGBA, gl.FLOAT)) {
    return {
      internalFormat: gl.RGBA,
      format: gl.RGBA,
      type: gl.FLOAT,
      linearFiltering: floatLinear,
    }
  }

  return null
}

export function createFluidEngine(
  canvas: HTMLCanvasElement,
  initialMaskCanvas: HTMLCanvasElement,
  config: FluidSimulationConfig = DEFAULT_FLUID_CONFIG,
  palette: BlueFluidPaletteConfig = DEFAULT_BLUE_PALETTE
): FluidEngine | null {
  const ctxAttrs: WebGLContextAttributes = {
    alpha: true,
    depth: false,
    stencil: false,
    antialias: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
  }

  const gl: GlContext | null =
    (canvas.getContext('webgl2', ctxAttrs) as WebGL2RenderingContext | null) ??
    (canvas.getContext('webgl', ctxAttrs) as WebGLRenderingContext | null)

  if (!gl) return null

  const formatSpec = resolveFloatFormat(gl)
  if (!formatSpec) return null

  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, BASE_VERTEX_SHADER)
  if (!vertexShader) return null

  const clearProgram = createProgram(gl, vertexShader, CLEAR_SHADER)
  const splatProgram = createProgram(gl, vertexShader, SPLAT_SHADER)
  const advectionProgram = createProgram(
    gl,
    vertexShader,
    formatSpec.linearFiltering ? ADVECTION_SHADER : MANUAL_ADVECTION_SHADER
  )
  const divergenceProgram = createProgram(gl, vertexShader, DIVERGENCE_SHADER)
  const curlProgram = createProgram(gl, vertexShader, CURL_SHADER)
  const vorticityProgram = createProgram(gl, vertexShader, VORTICITY_SHADER)
  const pressureProgram = createProgram(gl, vertexShader, PRESSURE_SHADER)
  const gradientSubtractProgram = createProgram(gl, vertexShader, GRADIENT_SUBTRACT_SHADER)
  const displayProgram = createProgram(gl, vertexShader, DISPLAY_SHADER)
  gl.deleteShader(vertexShader)

  const programs = [
    clearProgram,
    splatProgram,
    advectionProgram,
    divergenceProgram,
    curlProgram,
    vorticityProgram,
    pressureProgram,
    gradientSubtractProgram,
    displayProgram,
  ]

  if (programs.some((p) => p === null)) {
    for (const p of programs) {
      if (p) gl.deleteProgram(p.program)
    }
    return null
  }

  const quadBuffer = gl.createBuffer()
  const indexBuffer = gl.createBuffer()
  const maskTexture = gl.createTexture()
  if (!quadBuffer || !indexBuffer || !maskTexture) {
    if (quadBuffer) gl.deleteBuffer(quadBuffer)
    if (indexBuffer) gl.deleteBuffer(indexBuffer)
    if (maskTexture) gl.deleteTexture(maskTexture)
    for (const p of programs) {
      if (p) gl.deleteProgram(p.program)
    }
    return null
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.enableVertexAttribArray(0)

  const blit = (target: FboTarget | null) => {
    if (target === null) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    } else {
      gl.viewport(0, 0, target.width, target.height)
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo)
    }
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0)
  }

  const createFbo = (w: number, h: number, filterMode: number): FboTarget | null => {
    const texture = gl.createTexture()
    const fbo = gl.createFramebuffer()
    if (!texture || !fbo) {
      if (texture) gl.deleteTexture(texture)
      if (fbo) gl.deleteFramebuffer(fbo)
      return null
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filterMode)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filterMode)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      formatSpec.internalFormat,
      w,
      h,
      0,
      formatSpec.format,
      formatSpec.type,
      null
    )

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)

    return {
      texture,
      fbo,
      width: w,
      height: h,
      texelSizeX: 1.0 / w,
      texelSizeY: 1.0 / h,
      attach: (unit: number) => {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        return unit
      },
    }
  }

  const deleteFbo = (target: FboTarget | null) => {
    if (!target) return
    gl.deleteTexture(target.texture)
    gl.deleteFramebuffer(target.fbo)
  }

  const createDoubleFbo = (w: number, h: number, filterMode: number): DoubleFboTarget | null => {
    const first = createFbo(w, h, filterMode)
    const second = createFbo(w, h, filterMode)
    if (!first || !second) {
      deleteFbo(first)
      deleteFbo(second)
      return null
    }
    let read = first
    let write = second
    return {
      width: w,
      height: h,
      texelSizeX: first.texelSizeX,
      texelSizeY: first.texelSizeY,
      get read() {
        return read
      },
      get write() {
        return write
      },
      swap: () => {
        const tmp = read
        read = write
        write = tmp
      },
    }
  }

  const deleteDoubleFbo = (pair: DoubleFboTarget | null) => {
    if (!pair) return
    deleteFbo(pair.read)
    deleteFbo(pair.write)
  }

  let qualityScale = 1
  let dye: DoubleFboTarget | null = null
  let velocity: DoubleFboTarget | null = null
  let divergence: FboTarget | null = null
  let curl: FboTarget | null = null
  let pressure: DoubleFboTarget | null = null

  const filterMode = formatSpec.linearFiltering ? gl.LINEAR : gl.NEAREST

  const initFramebuffers = (scale: number): boolean => {
    deleteDoubleFbo(dye)
    deleteDoubleFbo(velocity)
    deleteFbo(divergence)
    deleteFbo(curl)
    deleteDoubleFbo(pressure)

    const simRes = computeAspectDimensions(
      Math.max(32, Math.round(config.simResolution * scale)),
      canvas.width,
      canvas.height
    )
    const dyeRes = computeAspectDimensions(
      Math.max(64, Math.round(config.dyeResolution * scale)),
      canvas.width,
      canvas.height
    )

    velocity = createDoubleFbo(simRes.width, simRes.height, filterMode)
    dye = createDoubleFbo(dyeRes.width, dyeRes.height, filterMode)
    divergence = createFbo(simRes.width, simRes.height, gl.NEAREST)
    curl = createFbo(simRes.width, simRes.height, gl.NEAREST)
    pressure = createDoubleFbo(simRes.width, simRes.height, gl.NEAREST)

    return Boolean(velocity && dye && divergence && curl && pressure)
  }

  const uploadMaskTexture = (maskCanvas: HTMLCanvasElement) => {
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, maskTexture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas)
  }

  uploadMaskTexture(initialMaskCanvas)
  if (!initFramebuffers(qualityScale)) {
    deleteDoubleFbo(dye)
    deleteDoubleFbo(velocity)
    deleteFbo(divergence)
    deleteFbo(curl)
    deleteDoubleFbo(pressure)
    gl.deleteTexture(maskTexture)
    gl.deleteBuffer(quadBuffer)
    gl.deleteBuffer(indexBuffer)
    for (const p of programs) {
      if (p) gl.deleteProgram(p.program)
    }
    return null
  }

  const clearFboTarget = (target: FboTarget) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo)
    gl.viewport(0, 0, target.width, target.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  const pClear = clearProgram!
  const pSplat = splatProgram!
  const pAdvect = advectionProgram!
  const pDiv = divergenceProgram!
  const pCurl = curlProgram!
  const pVort = vorticityProgram!
  const pPress = pressureProgram!
  const pGrad = gradientSubtractProgram!
  const pDisplay = displayProgram!

  return {
    isWebGL2: isWebGL2Context(gl),

    splat: (uvX, uvY, velocityX, velocityY, color, gaussianRadius) => {
      if (!velocity || !dye) return
      const aspectRatio = canvas.width / Math.max(1, canvas.height)

      pSplat.bind()
      gl.uniform1i(pSplat.uniforms.uTarget ?? null, velocity.read.attach(0))
      gl.uniform1f(pSplat.uniforms.aspectRatio ?? null, aspectRatio)
      gl.uniform2f(pSplat.uniforms.point ?? null, uvX, uvY)
      gl.uniform3f(pSplat.uniforms.color ?? null, velocityX, velocityY, 0)
      gl.uniform1f(pSplat.uniforms.radius ?? null, gaussianRadius)
      gl.uniform1f(pSplat.uniforms.uClampDye ?? null, 0)
      blit(velocity.write)
      velocity.swap()

      gl.uniform1i(pSplat.uniforms.uTarget ?? null, dye.read.attach(0))
      gl.uniform3f(pSplat.uniforms.color ?? null, color[0], color[1], color[2])
      gl.uniform1f(pSplat.uniforms.radius ?? null, gaussianRadius)
      gl.uniform1f(pSplat.uniforms.uClampDye ?? null, 1)
      blit(dye.write)
      dye.swap()
    },

    step: (dt) => {
      if (!velocity || !dye || !divergence || !curl || !pressure) return
      gl.disable(gl.BLEND)

      pCurl.bind()
      gl.uniform2f(pCurl.uniforms.texelSize ?? null, velocity.texelSizeX, velocity.texelSizeY)
      gl.uniform1i(pCurl.uniforms.uVelocity ?? null, velocity.read.attach(0))
      blit(curl)

      pVort.bind()
      gl.uniform2f(pVort.uniforms.texelSize ?? null, velocity.texelSizeX, velocity.texelSizeY)
      gl.uniform1i(pVort.uniforms.uVelocity ?? null, velocity.read.attach(0))
      gl.uniform1i(pVort.uniforms.uCurl ?? null, curl.attach(1))
      gl.uniform1f(pVort.uniforms.curl ?? null, config.curl)
      gl.uniform1f(pVort.uniforms.dt ?? null, dt)
      blit(velocity.write)
      velocity.swap()

      pDiv.bind()
      gl.uniform2f(pDiv.uniforms.texelSize ?? null, velocity.texelSizeX, velocity.texelSizeY)
      gl.uniform1i(pDiv.uniforms.uVelocity ?? null, velocity.read.attach(0))
      blit(divergence)

      pClear.bind()
      gl.uniform1i(pClear.uniforms.uTexture ?? null, pressure.read.attach(0))
      gl.uniform1f(pClear.uniforms.value ?? null, config.pressure)
      blit(pressure.write)
      pressure.swap()

      pPress.bind()
      gl.uniform2f(pPress.uniforms.texelSize ?? null, velocity.texelSizeX, velocity.texelSizeY)
      gl.uniform1i(pPress.uniforms.uDivergence ?? null, divergence.attach(0))
      for (let i = 0; i < config.pressureIterations; i++) {
        gl.uniform1i(pPress.uniforms.uPressure ?? null, pressure.read.attach(1))
        blit(pressure.write)
        pressure.swap()
      }

      pGrad.bind()
      gl.uniform2f(pGrad.uniforms.texelSize ?? null, velocity.texelSizeX, velocity.texelSizeY)
      gl.uniform1i(pGrad.uniforms.uPressure ?? null, pressure.read.attach(0))
      gl.uniform1i(pGrad.uniforms.uVelocity ?? null, velocity.read.attach(1))
      blit(velocity.write)
      velocity.swap()

      pAdvect.bind()
      gl.uniform2f(pAdvect.uniforms.texelSize ?? null, velocity.texelSizeX, velocity.texelSizeY)
      gl.uniform2f(pAdvect.uniforms.dyeTexelSize ?? null, velocity.texelSizeX, velocity.texelSizeY)
      const velocityId = velocity.read.attach(0)
      gl.uniform1i(pAdvect.uniforms.uVelocity ?? null, velocityId)
      gl.uniform1i(pAdvect.uniforms.uSource ?? null, velocityId)
      gl.uniform1f(pAdvect.uniforms.dt ?? null, dt)
      gl.uniform1f(pAdvect.uniforms.dissipation ?? null, config.velocityDissipation)
      blit(velocity.write)
      velocity.swap()

      gl.uniform2f(pAdvect.uniforms.dyeTexelSize ?? null, dye.texelSizeX, dye.texelSizeY)
      gl.uniform1i(pAdvect.uniforms.uVelocity ?? null, velocity.read.attach(0))
      gl.uniform1i(pAdvect.uniforms.uSource ?? null, dye.read.attach(1))
      gl.uniform1f(pAdvect.uniforms.dissipation ?? null, config.dyeDissipation)
      blit(dye.write)
      dye.swap()
    },

    render: () => {
      if (!dye) return
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      pDisplay.bind()
      gl.uniform2f(pDisplay.uniforms.texelSize ?? null, dye.texelSizeX, dye.texelSizeY)
      gl.uniform1i(pDisplay.uniforms.uTexture ?? null, dye.read.attach(0))
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, maskTexture)
      gl.uniform1i(pDisplay.uniforms.uTextMask ?? null, 2)
      const { deepNavy, accentBlue, skyBlue, nearWhiteBlue } = palette.shades
      gl.uniform3f(pDisplay.uniforms.uDeepNavy ?? null, deepNavy[0], deepNavy[1], deepNavy[2])
      gl.uniform3f(
        pDisplay.uniforms.uAccentBlue ?? null,
        accentBlue[0],
        accentBlue[1],
        accentBlue[2]
      )
      gl.uniform3f(pDisplay.uniforms.uSkyBlue ?? null, skyBlue[0], skyBlue[1], skyBlue[2])
      gl.uniform3f(
        pDisplay.uniforms.uNearWhiteBlue ?? null,
        nearWhiteBlue[0],
        nearWhiteBlue[1],
        nearWhiteBlue[2]
      )
      blit(null)
    },

    updateMask: (maskCanvas) => {
      uploadMaskTexture(maskCanvas)
    },

    resize: (maskCanvas, nextScale) => {
      if (nextScale !== undefined) qualityScale = nextScale
      uploadMaskTexture(maskCanvas)
      initFramebuffers(qualityScale)
    },

    clear: () => {
      if (velocity) {
        clearFboTarget(velocity.read)
        clearFboTarget(velocity.write)
      }
      if (dye) {
        clearFboTarget(dye.read)
        clearFboTarget(dye.write)
      }
      if (pressure) {
        clearFboTarget(pressure.read)
        clearFboTarget(pressure.write)
      }
      if (divergence) clearFboTarget(divergence)
      if (curl) clearFboTarget(curl)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    },

    dispose: () => {
      deleteDoubleFbo(dye)
      deleteDoubleFbo(velocity)
      deleteFbo(divergence)
      deleteFbo(curl)
      deleteDoubleFbo(pressure)
      gl.deleteTexture(maskTexture)
      gl.deleteBuffer(quadBuffer)
      gl.deleteBuffer(indexBuffer)
      for (const p of programs) {
        if (p) gl.deleteProgram(p.program)
      }
    },
  }
}
