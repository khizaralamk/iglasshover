/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
/* The glass, per pixel. The page under the lens is a texture (tex); toff is where this canvas sits on it.
   Inside the pill: magnify by S, and near the rim push samples along the outward normal (a thick drop's
   edge). Five weighted samples at slightly different pushes split red, green and blue: the rainbow comes
   from the page itself. Outside the pill the canvas is transparent. */
export const VS = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'

export const FS = `precision highp float;
uniform sampler2D tex; uniform vec2 res, c, st, tres, toff; uniform vec3 box, gp; uniform float t, S, band, k;
float rip(vec2 p){ float th = atan(p.y, p.x); return band * (0.006 * sin(3. * th + t * 1.6) + 0.003 * sin(5. * th - t * 2.1)); }
float sdf(vec2 p){ vec2 q = abs(p) - box.xy + box.z; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - box.z - rip(p); }
vec3 samp(vec2 x){ x += toff; return texture2D(tex, vec2(x.x / tres.x, 1. - x.y / tres.y)).rgb; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  vec2 d = p - c, l = d / st;
  float sd = sdf(l);
  if (sd > 1.5) { gl_FragColor = vec4(0.); return; }
  float e = max(0., 1. + sd / (band * gp.z)), bend = 1. - sqrt(max(0., 1. - e * e));
  vec2 g = vec2(sdf(l + vec2(.75, 0.)) - sdf(l - vec2(.75, 0.)), sdf(l + vec2(0., .75)) - sdf(l - vec2(0., .75)));
  vec2 n = normalize(g + 1e-6);
  vec3 acc = vec3(0.);
  #define W(wr, wg, wb, k0) { float push = bend * gp.x * band * gp.z + k0 * bend * gp.y * .5 * k; acc += vec3(wr, wg, wb) * samp(c + d / S + n * st * push); }
  W(1., .05, 0., -1.) W(.9, .75, 0., -.5) W(.05, 1., .1, 0.) W(0., .45, 1., .5) W(.45, 0., 1., 1.)
  vec3 col = acc / vec3(2.4, 2.25, 2.1);
  float line = smoothstep(2. * k, 0., abs(sd + 1.2 * k));
  float diag = dot(normalize(d + 1e-6), vec2(-.7071)) * .5 + .5;
  col = mix(col, vec3(0.), line * (1. - diag) * .14);
  gl_FragColor = vec4(col, clamp(.5 - sd * .5, 0., 1.));
}`
