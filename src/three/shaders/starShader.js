export const starVertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float twinkle = 0.55 + 0.45 * sin(uTime * 1.45 + aPhase);
    vAlpha = twinkle;
    gl_PointSize = aSize * uPixelRatio * (180.0 / max(-mvPosition.z, 1.0)) * (0.85 + 0.3 * twinkle);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const starFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float glow = pow(1.0 - dist * 2.0, 2.2);
    float core = smoothstep(0.24, 0.0, dist);
    vec3 finalColor = mix(vColor, vec3(1.0, 0.98, 0.92), core * 0.65);
    gl_FragColor = vec4(finalColor, glow * vAlpha * 0.92);
  }
`;
