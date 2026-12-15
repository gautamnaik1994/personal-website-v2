interface MetaBallObject {
  key: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface IState {
  radiusDivider: number;
  smallCircleRadius: number;
  distributionRadius: number;
  xSpeed: number;
  ySpeed: number;
  ballCount: number;
  r: number;
  g: number;
  b: number;
  webGLNotSupported: boolean;
  canvasWidth: number;
  canvasHeight: number;
  filmGrain: boolean;
  glowIntensity: number;
}

// Mirrors the page-wide BlueprintGrid so the grid continues through the canvas
export interface GridConfig {
  // Minor and major cell sizes in CSS px
  cell: number;
  major: number;
  // Size of the fixed BlueprintGrid element (the viewport), for its vignette
  viewportWidth: number;
  viewportHeight: number;
  // Line color, 0..1 RGB
  color: [number, number, number];
}

const webglOptions = {
  powerPreference: `high-performance`,
  antialias: false,
  alpha: false,
  desynchronized: true,
  depth: false,
  failIfMajorPerformanceCaveat: true,
  premultipliedAlpha: false,
  preserveDrawingBuffer: false,
};

// Ball velocities were tuned when the loop effectively ran at ~30fps
// (setTimeout + rAF stacked). Keep that apparent speed, but at any refresh rate.
const BASE_FRAME_MS = 1000 / 30;
// Longest time step we simulate, so returning from a background tab doesn't jump.
const MAX_FRAME_MS = 50;

const GRAIN_STRENGTH = 0.025;
const CURSOR_BALL_RADIUS = 80;
const CURSOR_EASE = 0.15;
const ATTRACT_RANGE = 380;
const ATTRACT_STRENGTH = 0.06;
const MAX_SPEED_FACTOR = 2.5;
const DRAG_PER_FRAME = 0.99;

export class WebGLMetaballs {
  private gl: WebGLRenderingContext | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private metaballsHandle: WebGLUniformLocation | null = null;
  private bgColorUniformLocation: WebGLUniformLocation | null = null;
  private glowHandle: WebGLUniformLocation | null = null;
  private gridHandle: WebGLUniformLocation | null = null;
  private gridOffsetHandle: WebGLUniformLocation | null = null;
  private gridColorHandle: WebGLUniformLocation | null = null;
  private grid: GridConfig = {
    cell: 32,
    major: 128,
    viewportWidth: 0,
    viewportHeight: 0,
    color: [0.129, 0.588, 0.953],
  };
  // Seconds of animated time; only advances while running
  private time = 0;
  private animationRequest: number | null = null;
  private running = false;
  private lastTime: number | null = null;
  private CANVAS_WIDTH: number = 0;
  private CANVAS_HEIGHT: number = 0;
  private CANVAS_CENTER_X: number = 0;
  private CANVAS_CENTER_Y: number = 0;
  private metaBalls: Array<MetaBallObject> = [];
  private state: IState;
  // x, y, r for every ball plus the cursor ball (last), reused every frame
  private gpuData: Float32Array = new Float32Array(0);
  // Pointer position in viewport (client) coordinates, null when absent
  private pointer: { x: number; y: number } | null = null;
  private cursorBall = { x: 0, y: 0, r: 0 };

  constructor(state: IState) {
    this.state = state;
    this.CANVAS_WIDTH = this.state.canvasWidth;
    this.CANVAS_HEIGHT = this.state.canvasHeight;
    this.CANVAS_CENTER_X = this.CANVAS_WIDTH / 2;
    this.CANVAS_CENTER_Y = this.CANVAS_HEIGHT / 2;
  }

  widthMultiplier = (): number => {
    return this.CANVAS_HEIGHT > this.CANVAS_WIDTH
      ? this.CANVAS_HEIGHT / (this.state.radiusDivider * 100)
      : this.CANVAS_WIDTH / (this.state.radiusDivider * 100);
  };

  // Sets up GL and the balls. Does not start animating: call start() or draw().
  initialize(canvasElem: HTMLCanvasElement): void {
    this.CANVAS_HEIGHT =
      canvasElem.parentElement?.clientHeight || this.state.canvasHeight;
    this.CANVAS_WIDTH =
      canvasElem.parentElement?.clientWidth || this.state.canvasWidth;
    this.CANVAS_HEIGHT = Math.max(0, this.CANVAS_HEIGHT);
    // this.CANVAS_HEIGHT = Math.floor(
    //   this.CANVAS_HEIGHT - this.CANVAS_HEIGHT * 0.1
    // ); // Subtract 10% of the height

    canvasElem.setAttribute(`height`, this.CANVAS_HEIGHT + `px`);
    canvasElem.setAttribute(`width`, this.CANVAS_WIDTH + `px`);
    this.CANVAS_CENTER_X = this.CANVAS_WIDTH / 2;
    this.CANVAS_CENTER_Y = this.CANVAS_HEIGHT / 2;

    // Already set up on this canvas: the effect re-ran on the same element
    // (e.g. React StrictMode runs effects twice in dev). getContext() would
    // return the same context, so rebuilding would only leak another
    // program/buffer and reset the balls. Keep both; just match the
    // (possibly resized) canvas and repaint.
    if (this.gl && this.canvas === canvasElem && !this.gl.isContextLost()) {
      this.gl.viewport(0, 0, this.CANVAS_WIDTH, this.CANVAS_HEIGHT);
      this.draw();
      return;
    }
    this.canvas = canvasElem;

    try {
      this.gl = canvasElem.getContext(
        `webgl`,
        webglOptions
      ) as WebGLRenderingContext;
    } catch (e) {
      console.log(`not supported` + e);
    }

    if (!this.gl) {
      this.state.webGLNotSupported = true;
      return;
    }

    this.gpuData = new Float32Array(3 * (this.state.ballCount + 1));
    this.metaBalls = [];
    this.cursorBall = { x: 0, y: 0, r: 0 };
    this.setupGL(this.gl);
    this.renderBalls(this.state.ballCount);
    this.changeBackground();
    this.draw();
  }

  // Latest pointer position in client coordinates; null when it left the page.
  setPointer(clientX: number | null, clientY?: number): void {
    this.pointer =
      clientX === null || clientY === undefined
        ? null
        : { x: clientX, y: clientY };
  }

  setGrid(grid: GridConfig): void {
    this.grid = grid;
  }

  get isRunning(): boolean {
    return this.running;
  }

  start = (): void => {
    if (this.running || !this.gl) return;
    this.running = true;
    this.lastTime = null;
    this.animationRequest = requestAnimationFrame(this.step);
  };

  stop = (): void => {
    this.running = false;
    this.lastTime = null;
    if (this.animationRequest !== null) {
      cancelAnimationFrame(this.animationRequest);
      this.animationRequest = null;
    }
  };

  step = (time: number): void => {
    if (!this.running) return;

    const dt = Math.min(
      this.lastTime === null ? BASE_FRAME_MS : time - this.lastTime,
      MAX_FRAME_MS
    );
    this.lastTime = time;
    this.update(dt / BASE_FRAME_MS);
    this.draw();

    this.animationRequest = requestAnimationFrame(this.step);
  };

  // Pointer in canvas pixels (GL origin is bottom-left), or null if outside.
  private getCanvasPointer = (): { x: number; y: number } | null => {
    if (!this.pointer || !this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = this.pointer.x - rect.left;
    const y = rect.bottom - this.pointer.y;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return null;
    return { x, y };
  };

  private update = (frameScale: number): void => {
    const { xSpeed, ySpeed, ballCount } = this.state;
    const cruiseSpeed = Math.max(xSpeed, ySpeed);
    const maxSpeed = cruiseSpeed * MAX_SPEED_FACTOR;
    const drag = Math.pow(DRAG_PER_FRAME, frameScale);
    const pointer = this.getCanvasPointer();

    this.time += (frameScale * BASE_FRAME_MS) / 1000;

    for (let i = 0; i < ballCount; i++) {
      const mb: MetaBallObject = this.metaBalls[i];

      if (pointer) {
        const dx = pointer.x - mb.x;
        const dy = pointer.y - mb.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < ATTRACT_RANGE) {
          const force =
            ATTRACT_STRENGTH * (1 - dist / ATTRACT_RANGE) * frameScale;
          mb.vx += (dx / dist) * force;
          mb.vy += (dy / dist) * force;
        }
      }

      // Cap speed, and bleed off any excess over cruise speed
      const speed = Math.hypot(mb.vx, mb.vy);
      if (speed > maxSpeed) {
        mb.vx *= maxSpeed / speed;
        mb.vy *= maxSpeed / speed;
      } else if (speed > cruiseSpeed) {
        mb.vx *= drag;
        mb.vy *= drag;
      }

      mb.x += mb.vx * frameScale;
      if (mb.x - mb.r < 0) {
        mb.x = mb.r + 1;
        mb.vx = Math.abs(mb.vx);
      } else if (mb.x + mb.r >= this.CANVAS_WIDTH) {
        mb.x = this.CANVAS_WIDTH - mb.r;
        mb.vx = -Math.abs(mb.vx);
      }
      mb.y += mb.vy * frameScale;
      if (mb.y - mb.r < 0) {
        mb.y = mb.r + 1;
        mb.vy = Math.abs(mb.vy);
      } else if (mb.y + mb.r > this.CANVAS_HEIGHT) {
        mb.y = this.CANVAS_HEIGHT - mb.r;
        mb.vy = -Math.abs(mb.vy);
      }
    }

    // Cursor ball eases toward the pointer, and grows/shrinks with its presence
    const ease = 1 - Math.pow(1 - CURSOR_EASE, frameScale);
    const cursor = this.cursorBall;
    if (pointer) {
      if (cursor.r < 1) {
        cursor.x = pointer.x;
        cursor.y = pointer.y;
      } else {
        cursor.x += (pointer.x - cursor.x) * ease;
        cursor.y += (pointer.y - cursor.y) * ease;
      }
      cursor.r +=
        (CURSOR_BALL_RADIUS * this.widthMultiplier() - cursor.r) * ease;
    } else {
      cursor.r += (0 - cursor.r) * ease;
      if (cursor.r < 0.5) cursor.r = 0;
    }
  };

  // Upload current ball positions and render one frame
  draw = (): void => {
    const gl = this.gl;
    if (!gl) return;

    const ballCount = this.state.ballCount;
    for (let i = 0; i < ballCount; i++) {
      const mb = this.metaBalls[i];
      this.gpuData[3 * i] = mb.x;
      this.gpuData[3 * i + 1] = mb.y;
      this.gpuData[3 * i + 2] = mb.r;
    }
    const cursorBase = 3 * ballCount;
    this.gpuData[cursorBase] = this.cursorBall.x;
    this.gpuData[cursorBase + 1] = this.cursorBall.y;
    this.gpuData[cursorBase + 2] = this.cursorBall.r;

    gl.uniform1f(this.glowHandle, this.state.glowIntensity);
    // gl.uniform1f(this.grainHandle, this.state.filmGrain ? GRAIN_STRENGTH : 0);
    gl.uniform3fv(this.metaballsHandle, this.gpuData);

    // Canvas position in the viewport keeps the shader grid aligned with the
    // fixed CSS grid while the page scrolls
    const { cell, major, viewportWidth, viewportHeight, color } = this.grid;
    const rect = this.canvas?.getBoundingClientRect();
    gl.uniform4f(this.gridHandle, cell, major, viewportWidth, viewportHeight);
    gl.uniform2f(this.gridOffsetHandle, rect?.left ?? 0, rect?.top ?? 0);
    gl.uniform3f(this.gridColorHandle, color[0], color[1], color[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  renderBalls = (n: number): void => {
    const { xSpeed, ySpeed } = this.state;

    for (let i = 0; i < n; i++) {
      const r = Math.max(50, Math.random() * 100 + 70) * this.widthMultiplier();
      this.metaBalls.push({
        key: i,
        x: this.CANVAS_CENTER_X + r,
        y: this.CANVAS_CENTER_Y + r,
        r,
        vx: Math.random() * xSpeed * this.choose([-1, 1]),
        vy: Math.random() * ySpeed * this.choose([-1, 1]),
      });
    }
  };

  setupGL = (gl: WebGLRenderingContext): void => {
    // +1 for the cursor ball
    const totalBalls = this.state.ballCount + 1;
    const vertexShader = this.compileShader(
      `
      attribute vec2 position;

      void main() {
          gl_Position = vec4(position.x,position.y, 0.0, 1.0);
      }
      `,
      gl.VERTEX_SHADER,
      gl
    );

    const fragmentShader = this.compileShader(
      `
      precision highp float;
      uniform vec3 metaballs[${totalBalls}];
      const float HEIGHT = ${this.CANVAS_HEIGHT}.0;
      uniform vec4 bg_color;
      uniform vec4 metaball_color;
      uniform float glow_intensity;
      // uniform float grain_strength;
      // cell, major, viewport width, viewport height (CSS px)
      uniform vec4 grid;
      // Canvas top-left in viewport px
      uniform vec2 grid_offset;
      uniform vec3 grid_color;

      // Background effect strengths (tuning knobs)
      const float VIGNETTE_MIN = 0.72;
      //const float NOISE_STRENGTH = 0.0;

      // Faint tint inside the blobs, with a bright outline on the edge
      const float FILL_TINT = 0.5;
      const float OUTLINE_WIDTH = 1.5;

      // Grid: same alphas as BlueprintGrid (minor 5%, major 10%, plus 40% * 0.3)
      const float GRID_MINOR = 0.05;
      const float GRID_MAJOR = 0.10;
      const float GRID_PLUS = 0.12;
      // Extra grid brightness near the blobs, and max pinch toward them (px)
      const float GRID_BOOST = 2.5;
      // Boost fades out between 1x and (1 + this)x the blob radius
      const float GRID_BOOST_FALLOFF = 1.0;
      const float LENS_STRENGTH = 14.0;
      // Keeps the lens direction continuous where ball gradients cancel out
      const float LENS_SOFTEN = 0.0005;

      // Fade effects out over the bottom 5vh (canvas is 105vh) so the shader
      // grid hands over seamlessly to the CSS grid below
      const float BOTTOM_FADE = HEIGHT * (5.0 / 105.0);

      float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 s = f * f * (3.0 - 2.0 * f);
          return mix(
              mix(hash(i), hash(i + vec2(1.0, 0.0)), s.x),
              mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), s.x),
              s.y
          );
      }

      // Coverage of a 1px line at k * period, matching a CSS 1px
      // linear-gradient line (p is a pixel-center coordinate)
      float gridLine(float p, float period) {
          float d = abs(mod(p - 0.5 + 0.5 * period, period) - 0.5 * period);
          return clamp(1.0 - d, 0.0, 1.0);
      }

      // Antialiased coverage of an axis-aligned box with half-size h
      float box(vec2 p, vec2 h) {
          vec2 c = clamp(h + 0.5 - abs(p), 0.0, 1.0);
          return c.x * c.y;
      }

      void main(){
          float x = gl_FragCoord.x;
          float y = gl_FragCoord.y;
          float v = 0.0;
          // Field gradient (points toward the balls), for edges and lensing
          vec2 grad = vec2(0.0);
          for (int i = 0; i < ${totalBalls}; i++) {
              vec3 mb = metaballs[i];
              float dx = mb.x - x;
              float dy = mb.y - y;
              float r = mb.z;
              // epsilon avoids 0/0 for a zero-radius (hidden) ball
              float d2 = dx*dx + dy*dy + 0.0001;
              float vi = r*r/d2;
              v += vi;
              grad += vec2(dx, dy) * (2.0 * vi / d2);
          }
          float gradLen = length(grad);
          // Approximate signed distance to the blob edge in px (+ inside)
          float sd = (v - 1.0) / max(gradLen, 0.0001);
          float core = smoothstep(1.25, 2.0, v);
          float outlineLimit = OUTLINE_WIDTH * 0.5 + 0.5;
          sd = mix(sd, max(sd, outlineLimit), core);
          float inside = clamp(sd + 0.5, 0.0, 1.0);
          float fade = smoothstep(0.0, BOTTOM_FADE, y);

          vec3 fillColor = vec3(metaball_color.x, y/HEIGHT, metaball_color.z);
          vec3 bg = bg_color.rgb;

          // Soft glow around the blobs
          bg += fillColor * smoothstep(0.25, 1.0, v) * glow_intensity;

          // Slow drifting noise (needs the time uniform and
          // uv = gl_FragCoord.xy / vec2(WIDTH, HEIGHT) restored)
           //bg += (vnoise(uv * 3.0 + time * 0.02) - 0.5) * NOISE_STRENGTH;

          vec3 interior = mix(bg_color.rgb, fillColor, FILL_TINT);

          vec3 col = mix(bg, interior, inside);
          // Crisp outline along the blob edge
          float outline = clamp(OUTLINE_WIDTH * 0.5 + 0.5 - abs(sd), 0.0, 1.0);
          col = mix(col, fillColor, outline);

          // Grain / dither, updated ~12 times per second
          // col += (hash(gl_FragCoord.xy + floor(time * 12.0)) - 0.5) * grain_strength;

          col = mix(bg_color.rgb, col, fade);

          // BlueprintGrid's vignette mask, evaluated on the unwarped position
          vec2 vq = vec2(x, HEIGHT - y) + grid_offset;
          vec2 vs = max(grid.zw, vec2(1.0));
          float rd = length(
              (vq - vs * vec2(0.5, 0.35)) / (vs * vec2(0.5, 0.65))
          ) * 0.70710678;
          float mask = 1.0 - clamp((rd - 0.3) / 0.5, 0.0, 1.0);
          mask *= 1.0 - clamp((vq.y / vs.y - 0.7) / 0.3, 0.0, 1.0);

          float a = mask * (1.0 - inside);

          // Skip the grid inside the blobs and outside its vignette
          if (a > 0.0) {
              // Brighter near the blobs; u is roughly distance / radius
              float u = inversesqrt(max(v, 0.0001));
              float band = 1.0 - smoothstep(1.0, 1.0 + GRID_BOOST_FALLOFF, u);
              a *= 1.0 + GRID_BOOST * band * fade;

              // Blueprint grid, pinched toward the blobs like a gravity well
              vec2 lens = grad / (gradLen + LENS_SOFTEN)
                  * LENS_STRENGTH * smoothstep(0.05, 1.0, v) * fade;
              vec2 p = gl_FragCoord.xy - lens;
              // Viewport coords (y down), as used by the fixed CSS grid
              vec2 q = vec2(p.x, HEIGHT - p.y) + grid_offset;

              float cell = grid.x;
              float major = grid.y;
              col = mix(col, grid_color, GRID_MINOR * a * gridLine(q.y, cell));
              col = mix(col, grid_color, GRID_MINOR * a * gridLine(q.x, cell));
              col = mix(col, grid_color, GRID_MAJOR * a * gridLine(q.y, major));
              col = mix(col, grid_color, GRID_MAJOR * a * gridLine(q.x, major));

              // Plus marks on the major crossings
              vec2 local = q - (floor((q - 0.5) / major + 0.5) * major + 0.5);
              vec2 arm = vec2(0.045, 0.008) * major;
              float plus = max(box(local, arm), box(local, arm.yx));
              col = mix(col, grid_color, GRID_PLUS * a * plus);
          }

          gl_FragColor = vec4(col, 1.0);
      }
      `,
      gl.FRAGMENT_SHADER,
      gl
    );

    const program = gl.createProgram() as WebGLProgram;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.useProgram(program);

    const vertexData = new Float32Array([
      -1.0,
      1.0, // top left
      -1.0,
      -1.0, // bottom left
      1.0,
      1.0, // top right
      1.0,
      -1.0, // bottom right
    ]);
    const vertexDataBuffer = gl.createBuffer() as WebGLBuffer;
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexDataBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertexData, gl.STATIC_DRAW);

    const positionHandle = this.getAttribLocation(program, `position`, gl);
    gl.enableVertexAttribArray(positionHandle);
    gl.vertexAttribPointer(
      positionHandle,
      2, // position is a vec2
      gl.FLOAT, // each component is a float
      false, // don't normalize values
      2 * 4, // two 4 byte float components per vertex
      0 // offset into each span of vertex data
    );

    this.metaballsHandle = this.getUniformLocation(program, `metaballs`, gl);
    this.glowHandle = this.getUniformLocation(program, `glow_intensity`, gl);
    // this.grainHandle = this.getUniformLocation(program, `grain_strength`, gl);
    this.gridHandle = this.getUniformLocation(program, `grid`, gl);
    this.gridOffsetHandle = this.getUniformLocation(program, `grid_offset`, gl);
    this.gridColorHandle = this.getUniformLocation(program, `grid_color`, gl);
    this.bgColorUniformLocation = this.getUniformLocation(
      program,
      `bg_color`,
      gl
    );
    const metaballColorUniformLocation = this.getUniformLocation(
      program,
      `metaball_color`,
      gl
    );
    // bgcolor=#1c2230
    gl.uniform4f(this.bgColorUniformLocation, 0.109, 0.133, 0.188, 1); // Updated background color to a lighter tone`

    gl.uniform4f(
      metaballColorUniformLocation,
      this.state.r,
      this.state.g,
      this.state.b,
      1
    );
  };

  changeBackground = (): void => {
    if (this.gl) {
      this.gl.uniform4f(this.bgColorUniformLocation, 0.109, 0.133, 0.188, 1);
    }
  };

  getAttribLocation = (
    program: WebGLProgram,
    name: string,
    gl: WebGLRenderingContext
  ): number => {
    const attributeLocation = gl.getAttribLocation(program, name);
    if (attributeLocation === -1) {
      throw new Error(`Can not find attribute ` + name + `.`);
    }
    return attributeLocation;
  };

  getUniformLocation = (
    program: WebGLProgram,
    name: string,
    gl: WebGLRenderingContext
  ): WebGLUniformLocation => {
    const uniformLocation = gl.getUniformLocation(program, name);
    if (uniformLocation === null) {
      throw new Error(`Can not find uniform ` + name + `.`);
    }
    return uniformLocation;
  };

  compileShader = (
    shaderSource: string,
    shaderType: number,
    gl: WebGLRenderingContext
  ): WebGLShader => {
    const shader: WebGLShader | null = gl.createShader(shaderType);
    if (!shader) {
      throw new Error(`Unable to create shader`);
    }
    gl.shaderSource(shader, shaderSource);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(
        `Shader compile failed with: ` + gl.getShaderInfoLog(shader)
      );
    }

    return shader;
  };

  choose = (choices: Array<number>): number => {
    const index = Math.floor(Math.random() * choices.length);
    return choices[index];
  };
}
