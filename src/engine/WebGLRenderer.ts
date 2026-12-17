import { BackgroundMode, EditorOverlayMode } from "../types/rig";
import { LayerRuntimeState, sampleWarpGrid } from "./RigEngine";

const VERT_SHADER = `#version 300 es
precision highp float;

in vec2 aPos;
in vec2 aUv;

uniform vec2 uCanvasSize;
uniform vec2 uViewportSize;
uniform vec2 uPan;
uniform float uZoom;

out vec2 vUv;

void main() {
  vUv = aUv;
  // Fit character canvas centered inside viewport
  float scale = min(uViewportSize.x / uCanvasSize.x, uViewportSize.y / uCanvasSize.y) * 0.92 * uZoom;
  vec2 centered = (aPos - uCanvasSize * 0.5) * scale + uPan;
  vec2 clip = vec2(centered.x / (uViewportSize.x * 0.5), -centered.y / (uViewportSize.y * 0.5));
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const FRAG_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uTexture;
uniform float uOpacity;
uniform vec3 uMultiplyColor;
uniform vec3 uScreenColor;
uniform float uScreenStrength;
uniform float uHueShift;
uniform float uSaturation;
uniform float uBrightness;
uniform float uBlushStrength;
uniform vec3 uBlushCoords; // (leftCheekU, rightCheekU, cheekV)
uniform int uMaskWrite;

out vec4 outColor;

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  vec4 tex = texture(uTexture, vUv);
  if (uMaskWrite == 1) {
    if (tex.a < 0.08) discard;
    outColor = vec4(1.0);
    return;
  }
  if (tex.a < 0.004) discard;

  vec3 baseCol = tex.rgb;
  if (abs(uHueShift) > 0.01 || abs(uSaturation - 1.0) > 0.005 || abs(uBrightness - 1.0) > 0.005) {
    vec3 hsv = rgb2hsv(baseCol);
    hsv.x = fract(hsv.x + uHueShift / 360.0);
    hsv.y = clamp(hsv.y * uSaturation, 0.0, 1.0);
    hsv.z = clamp(hsv.z * uBrightness, 0.0, 1.0);
    baseCol = hsv2rgb(hsv);
  }

  // Technique 16: Multiply Color & Screen Color
  vec3 col = baseCol * uMultiplyColor;
  vec3 screened = 1.0 - (1.0 - col) * (1.0 - uScreenColor);
  col = mix(col, screened, uScreenStrength);

  // Soft anime airbrush cheek blush on head_base
  if (uBlushStrength > 0.005) {
    vec2 dL = (vUv - vec2(uBlushCoords.x, uBlushCoords.z)) / vec2(0.085, 0.028);
    vec2 dR = (vUv - vec2(uBlushCoords.y, uBlushCoords.z)) / vec2(0.085, 0.028);
    float bL = exp(-dot(dL, dL) * 1.45);
    float bR = exp(-dot(dR, dR) * 1.45);
    float blush = clamp((bL + bR) * uBlushStrength * 0.55, 0.0, 0.65);
    vec3 blushCol = vec3(1.0, 0.46, 0.56);
    col = mix(col, col * mix(vec3(1.0), blushCol, 0.65) + blushCol * 0.12, blush);
  }

  outColor = vec4(col, tex.a * uOpacity);
}
`;

const WIRE_VERT = `#version 300 es
precision highp float;

in vec2 aPos;
uniform vec2 uCanvasSize;
uniform vec2 uViewportSize;
uniform vec2 uPan;
uniform float uZoom;

void main() {
  float scale = min(uViewportSize.x / uCanvasSize.x, uViewportSize.y / uCanvasSize.y) * 0.92 * uZoom;
  vec2 centered = (aPos - uCanvasSize * 0.5) * scale + uPan;
  vec2 clip = vec2(centered.x / (uViewportSize.x * 0.5), -centered.y / (uViewportSize.y * 0.5));
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = 8.0;
}
`;

const WIRE_FRAG = `#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 outColor;
void main() {
  outColor = uColor;
}
`;

interface TextureEntry {
  texture: WebGLTexture;
  loaded: boolean;
  url: string;
}

export class WebGLRigRenderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private wireProgram: WebGLProgram;
  private posBuffer: WebGLBuffer;
  private uvBuffer: WebGLBuffer;
  private idxBuffer: WebGLBuffer;
  private wireBuffer: WebGLBuffer;
  private textures = new Map<string, TextureEntry>();

  public zoom = 1;
  public panX = 0;
  public panY = 0;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: false,
      antialias: true,
      stencil: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      throw new Error("WebGL2 no está disponible en este entorno.");
    }
    this.gl = gl;
    this.program = this.createProgram(VERT_SHADER, FRAG_SHADER);
    this.wireProgram = this.createProgram(WIRE_VERT, WIRE_FRAG);
    this.posBuffer = gl.createBuffer()!;
    this.uvBuffer = gl.createBuffer()!;
    this.idxBuffer = gl.createBuffer()!;
    this.wireBuffer = gl.createBuffer()!;

    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private compileShader(type: number, source: string): WebGLShader {
    const shader = this.gl.createShader(type)!;
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      const info = this.gl.getShaderInfoLog(shader);
      this.gl.deleteShader(shader);
      throw new Error(`Error compilando shader: ${info}`);
    }
    return shader;
  }

  private createProgram(vsSource: string, fsSource: string): WebGLProgram {
    const vs = this.compileShader(this.gl.VERTEX_SHADER, vsSource);
    const fs = this.compileShader(this.gl.FRAGMENT_SHADER, fsSource);
    const prog = this.gl.createProgram()!;
    this.gl.attachShader(prog, vs);
    this.gl.attachShader(prog, fs);
    this.gl.linkProgram(prog);
    if (!this.gl.getProgramParameter(prog, this.gl.LINK_STATUS)) {
      const info = this.gl.getProgramInfoLog(prog);
      throw new Error(`Error enlazando programa WebGL2: ${info}`);
    }
    return prog;
  }

  public ensureTexture(layerId: string, url: string): WebGLTexture | null {
    const existing = this.textures.get(layerId);
    if (existing && existing.url === url) {
      return existing.loaded ? existing.texture : null;
    }

    const gl = this.gl;
    if (existing) {
      gl.deleteTexture(existing.texture);
    }

    const tex = gl.createTexture()!;
    const entry: TextureEntry = { texture: tex, loaded: false, url };
    this.textures.set(layerId, entry);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      entry.loaded = true;
    };
    img.src = url;
    return null;
  }

  private buildMeshGeometry(
    st: LayerRuntimeState,
    canvasW: number,
    canvasH: number
  ): { positions: Float32Array; uvs: Float32Array; indices: Uint16Array } {
    const cols = Math.max(2, Math.min(64, st.layer.meshCols));
    const rows = Math.max(2, Math.min(64, st.layer.meshRows));
    const vertCount = (cols + 1) * (rows + 1);
    const positions = new Float32Array(vertCount * 2);
    const uvs = new Float32Array(vertCount * 2);

    const cosR = Math.cos(st.rotation);
    const sinR = Math.sin(st.rotation);
    const pivX = st.layer.pivot.x;
    const pivY = st.layer.pivot.y;
    const sPivX = st.layer.scalePivot?.x ?? pivX;
    const sPivY = st.layer.scalePivot?.y ?? pivY;

    const bx = st.layer.bounds?.x ?? 0;
    const by = st.layer.bounds?.y ?? 0;
    const bw = st.layer.bounds?.width ?? canvasW;
    const bh = st.layer.bounds?.height ?? canvasH;
    const hasFluidHairWave = st.layer.physics.enabled && st.layer.meshRows >= 14;

    let vi = 0;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      // Smooth root-anchoring envelope + quadratic/cubic flex so crown stays locked and tips flow seamlessly
      const tRoot = Math.max(0, Math.min(1, (v - 0.06) / 0.22));
      const rootBlend = tRoot * tRoot * (3 - 2 * tRoot);
      const flex = v * v * rootBlend;
      const tipFlex = flex * v;
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        // Warp Deformer delta (Techniques 03 & 04) within layer's own bounds
        const warpDelta = sampleWarpGrid(st.warp, u, v);
        let x = bx + (u + warpDelta.x) * bw;
        let y = by + (v + warpDelta.y) * bh;

        // High-poly Art Mesh silky multi-harmonic S-wave & progressive tip whip for hair strands
        if (hasFluidHairWave && rootBlend > 0.001) {
          const scaleRef = bw / 520;
          const sideFactor = 0.65 + Math.abs(u - 0.5) * 1.25; // outer strands & twintails flow more freely than center part
          const primaryWave = Math.sin(v * 5.0 - st.hairWavePhase + u * 2.6) * 9.5 * scaleRef;
          const fineRipple = Math.sin(v * 9.5 - st.hairWavePhase * 1.5 + u * 5.4) * 3.2 * scaleRef;
          const sWave = (primaryWave * flex + fineRipple * tipFlex) * sideFactor;
          const whip = st.physicsSwayX * (0.45 * flex + 0.40 * tipFlex) * sideFactor;
          x += sWave + whip;
          y +=
            (Math.cos(v * 4.2 - st.hairWavePhase + u * 1.9) * 3.8 * scaleRef * flex +
              Math.cos(v * 8.4 - st.hairWavePhase * 1.4 + u * 4.2) * 1.4 * scaleRef * tipFlex) *
            sideFactor;
        }

        // 1. Local scale around scalePivot (e.g. eyelid squash at eyes_center, mouth open at mouth_center)
        x = sPivX + (x - sPivX) * st.scaleX;
        y = sPivY + (y - sPivY) * st.scaleY;

        // 2. Rotation Deformer around shared pivot (e.g. neck_pivot so all head layers stay locked!)
        const dx = x - pivX;
        const dy = y - pivY;
        x = pivX + dx * cosR - dy * sinR + st.tx;
        y = pivY + dx * sinR + dy * cosR + st.ty;

        positions[vi * 2] = x;
        positions[vi * 2 + 1] = y;
        uvs[vi * 2] = u;
        uvs[vi * 2 + 1] = v;
        vi++;
      }
    }

    const indices = new Uint16Array(cols * rows * 6);
    let ii = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tl = r * (cols + 1) + c;
        const tr = tl + 1;
        const bl = (r + 1) * (cols + 1) + c;
        const br = bl + 1;
        indices[ii++] = tl;
        indices[ii++] = bl;
        indices[ii++] = tr;
        indices[ii++] = tr;
        indices[ii++] = bl;
        indices[ii++] = br;
      }
    }

    return { positions, uvs, indices };
  }

  private drawLayerQuad(
    st: LayerRuntimeState,
    canvasW: number,
    canvasH: number,
    viewportW: number,
    viewportH: number,
    maskWrite: boolean
  ): { positions: Float32Array; indices: Uint16Array } | null {
    const tex = this.ensureTexture(st.layer.id, st.layer.imageUrl);
    if (!tex) return null;

    const gl = this.gl;
    const geom = this.buildMeshGeometry(st, canvasW, canvasH);

    gl.useProgram(this.program);
    gl.uniform2f(gl.getUniformLocation(this.program, "uCanvasSize"), canvasW, canvasH);
    gl.uniform2f(gl.getUniformLocation(this.program, "uViewportSize"), viewportW, viewportH);
    gl.uniform2f(gl.getUniformLocation(this.program, "uPan"), this.panX, this.panY);
    gl.uniform1f(gl.getUniformLocation(this.program, "uZoom"), this.zoom);
    gl.uniform1f(gl.getUniformLocation(this.program, "uOpacity"), st.opacity);
    gl.uniform3fv(gl.getUniformLocation(this.program, "uMultiplyColor"), st.multiplyRgb);
    gl.uniform3fv(gl.getUniformLocation(this.program, "uScreenColor"), st.screenRgb);
    gl.uniform1f(gl.getUniformLocation(this.program, "uScreenStrength"), st.screenStrength);
    gl.uniform1f(gl.getUniformLocation(this.program, "uHueShift"), st.hueShift);
    gl.uniform1f(gl.getUniformLocation(this.program, "uSaturation"), st.saturation);
    gl.uniform1f(gl.getUniformLocation(this.program, "uBrightness"), st.brightness);
    gl.uniform1f(gl.getUniformLocation(this.program, "uBlushStrength"), st.blushStrength);
    gl.uniform3fv(gl.getUniformLocation(this.program, "uBlushCoords"), st.blushCoords);
    gl.uniform1i(gl.getUniformLocation(this.program, "uMaskWrite"), maskWrite ? 1 : 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(gl.getUniformLocation(this.program, "uTexture"), 0);

    const posLoc = gl.getAttribLocation(this.program, "aPos");
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, geom.positions, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uvLoc = gl.getAttribLocation(this.program, "aUv");
    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, geom.uvs, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.DYNAMIC_DRAW);

    gl.drawElements(gl.TRIANGLES, geom.indices.length, gl.UNSIGNED_SHORT, 0);
    return { positions: geom.positions, indices: geom.indices };
  }

  public render(
    states: LayerRuntimeState[],
    canvasW: number,
    canvasH: number,
    bgMode: BackgroundMode,
    overlayMode: EditorOverlayMode,
    selectedLayerId: string | null
  ): void {
    const gl = this.gl;
    const viewportW = gl.canvas.width;
    const viewportH = gl.canvas.height;
    gl.viewport(0, 0, viewportW, viewportH);

    // Background mode (Studio / OBS Chroma Green / Chroma Blue / Transparent)
    if (bgMode === "chroma_green") {
      gl.clearColor(0, 1, 0, 1);
    } else if (bgMode === "chroma_blue") {
      gl.clearColor(0, 0.25, 1, 1);
    } else if (bgMode === "transparent") {
      gl.clearColor(0, 0, 0, 0);
    } else {
      gl.clearColor(0.055, 0.055, 0.068, 1);
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    const stateById = new Map(states.map((s) => [s.layer.id, s]));
    let selectedGeom: { st: LayerRuntimeState; positions: Float32Array; indices: Uint16Array } | null = null;

    for (const st of states) {
      if (!st.visible || st.opacity <= 0.001) continue;

      const maskState = st.layer.clipMaskLayerId ? stateById.get(st.layer.clipMaskLayerId) : null;

      if (maskState && maskState.visible) {
        // Technique 11: WebGL2 Stencil Buffer Clipping Mask
        gl.enable(gl.STENCIL_TEST);
        gl.clear(gl.STENCIL_BUFFER_BIT);
        gl.stencilFunc(gl.ALWAYS, 1, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        gl.colorMask(false, false, false, false);

        this.drawLayerQuad(maskState, canvasW, canvasH, viewportW, viewportH, true);

        gl.colorMask(true, true, true, true);
        gl.stencilFunc(gl.EQUAL, 1, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);

        const drawn = this.drawLayerQuad(st, canvasW, canvasH, viewportW, viewportH, false);
        gl.disable(gl.STENCIL_TEST);

        if (drawn && st.layer.id === selectedLayerId) {
          selectedGeom = { st, ...drawn };
        }
      } else {
        const drawn = this.drawLayerQuad(st, canvasW, canvasH, viewportW, viewportH, false);
        if (drawn && st.layer.id === selectedLayerId) {
          selectedGeom = { st, ...drawn };
        }
      }
    }

    // Editor Overlays (Art Mesh Wireframe, Warp Cage, Pivot)
    if (overlayMode !== "none" && selectedGeom) {
      this.drawEditorOverlays(selectedGeom.st, selectedGeom.positions, selectedGeom.indices, canvasW, canvasH, viewportW, viewportH, overlayMode);
    }
  }

  private drawEditorOverlays(
    st: LayerRuntimeState,
    positions: Float32Array,
    indices: Uint16Array,
    canvasW: number,
    canvasH: number,
    viewportW: number,
    viewportH: number,
    overlayMode: EditorOverlayMode
  ): void {
    const gl = this.gl;
    gl.useProgram(this.wireProgram);
    gl.uniform2f(gl.getUniformLocation(this.wireProgram, "uCanvasSize"), canvasW, canvasH);
    gl.uniform2f(gl.getUniformLocation(this.wireProgram, "uViewportSize"), viewportW, viewportH);
    gl.uniform2f(gl.getUniformLocation(this.wireProgram, "uPan"), this.panX, this.panY);
    gl.uniform1f(gl.getUniformLocation(this.wireProgram, "uZoom"), this.zoom);

    const posLoc = gl.getAttribLocation(this.wireProgram, "aPos");
    gl.enableVertexAttribArray(posLoc);

    // 1. Art Mesh wireframe
    if (overlayMode === "mesh" || overlayMode === "all") {
      const lines: number[] = [];
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i] * 2;
        const b = indices[i + 1] * 2;
        const c = indices[i + 2] * 2;
        lines.push(
          positions[a], positions[a + 1], positions[b], positions[b + 1],
          positions[b], positions[b + 1], positions[c], positions[c + 1],
          positions[c], positions[c + 1], positions[a], positions[a + 1]
        );
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.wireBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lines), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform4f(gl.getUniformLocation(this.wireProgram, "uColor"), 0.22, 0.74, 0.97, 0.55);
      gl.drawArrays(gl.LINES, 0, lines.length / 2);
    }

    // 2. Warp Deformer 3x3 Cage points
    if (overlayMode === "warp" || overlayMode === "all") {
      const cagePts: number[] = [];
      const cosR = Math.cos(st.rotation);
      const sinR = Math.sin(st.rotation);
      const pivX = st.layer.pivot.x;
      const pivY = st.layer.pivot.y;

      const bx = st.layer.bounds?.x ?? 0;
      const by = st.layer.bounds?.y ?? 0;
      const bw = st.layer.bounds?.width ?? canvasW;
      const bh = st.layer.bounds?.height ?? canvasH;

      for (let gy = 0; gy < 3; gy++) {
        for (let gx = 0; gx < 3; gx++) {
          const u = gx / 2;
          const v = gy / 2;
          const delta = st.warp[gy * 3 + gx];
          let x = bx + (u + delta.x) * bw;
          let y = by + (v + delta.y) * bh;
          const dx = (x - pivX) * st.scaleX;
          const dy = (y - pivY) * st.scaleY;
          x = pivX + dx * cosR - dy * sinR + st.tx;
          y = pivY + dx * sinR + dy * cosR + st.ty;
          cagePts.push(x, y);
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.wireBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cagePts), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform4f(gl.getUniformLocation(this.wireProgram, "uColor"), 0.98, 0.45, 0.09, 0.95);
      gl.drawArrays(gl.POINTS, 0, cagePts.length / 2);
    }

    // 3. Rotation Deformer Pivot Crosshair
    if (overlayMode === "pivots" || overlayMode === "all") {
      const px = st.layer.pivot.x + st.tx;
      const py = st.layer.pivot.y + st.ty;
      const r = 18;
      const cross = new Float32Array([
        px - r, py, px + r, py,
        px, py - r, px, py + r,
      ]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.wireBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, cross, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform4f(gl.getUniformLocation(this.wireProgram, "uColor"), 0.29, 0.87, 0.5, 1.0);
      gl.drawArrays(gl.LINES, 0, 4);
    }
  }

  public dispose(): void {
    for (const entry of this.textures.values()) {
      this.gl.deleteTexture(entry.texture);
    }
    this.textures.clear();
  }
}
