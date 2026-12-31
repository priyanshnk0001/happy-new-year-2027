export const orbVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const orbFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;

  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vLocalPos;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.8);

    float wave = sin(vLocalPos.y * 3.0 + uTime * 1.1) * cos(vLocalPos.x * 2.6 - uTime * 0.8);
    vec3 deepColor = vec3(0.06, 0.08, 0.20);
    vec3 violetColor = vec3(0.53, 0.45, 1.0);
    vec3 goldColor = vec3(0.95, 0.80, 0.48);
    vec3 iceColor = vec3(0.57, 0.85, 1.0);

    vec3 bodyColor = mix(deepColor, violetColor, smoothstep(-0.6, 0.9, wave) * 0.35);
    vec3 rimColor = mix(goldColor, iceColor, 0.5 + 0.5 * sin(uTime * 0.55 + vLocalPos.y * 1.8));
    vec3 finalColor = bodyColor + rimColor * fresnel * 1.35;
    float alpha = clamp(0.18 + fresnel * 0.88, 0.0, 1.0) * uIntensity;

    gl_FragColor = vec4(finalColor, alpha);
  }
`;
