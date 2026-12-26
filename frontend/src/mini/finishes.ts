import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { createContext } from 'react'
import { BoxGeometry, MeshStandardMaterial } from 'three'
import { bench, X, Z, H, slots } from './layout'
export function oakSet() {
  const wood = finish('oak')
  return {
    wood,
    shade: shadow(),
    bar: new BoxGeometry(),
    oak: new MeshStandardMaterial({ map: wood, roughness: 0.65 }),
  }
}
export const OakContext = createContext<ReturnType<typeof oakSet> | null>(null)

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
function texture(ctx: CanvasRenderingContext2D) {
  const t = new CanvasTexture(ctx.canvas)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.anisotropy = 4
  return t
}
export function finish(type: 'oak' | 'stone' | 'plaster' | 'diffuser') {
  const n = type === 'stone' ? 1024 : 512,
    c = canvas(n, n)
  let s = 333
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647
  const a = c.createImageData(n, n)
  for (let y = 0; y < n; y++) {
    const row = (rand() - 0.5) * 16
    for (let x = 0; x < n; x++) {
      const k = (y * n + x) * 4
      const v = y + 3 * Math.sin(x * 0.012 + y * 0.07) + 1.2 * Math.sin(x * 0.023 + y * 0.11)
      const color =
        type === 'oak'
          ? [195, 145, 95]
          : type === 'stone'
            ? [215, 203, 191]
            : type === 'plaster'
              ? [241, 232, 224]
              : [243, 248, 255]
      const light =
        type === 'oak'
          ? row +
            Math.sin(v * 0.083) * 13 +
            Math.sin(v * 0.32) * 12 +
            Math.sin(v * 1.6) * 6 +
            rand() * 12
          : type === 'stone'
            ? (rand() - 0.5) * 29
            : type === 'plaster'
              ? (rand() - 0.5) * 7
              : -14 * (0.5 + 0.5 * Math.cos((y * Math.PI * 20) / n)) ** 4
      for (let j = 0; j < 3; j++) a.data[k + j] = color[j] + light
      a.data[k + 3] = 255
    }
  }
  c.putImageData(a, 0, 0)
  if (type === 'stone')
    for (let i = 0; i < 32000; i++) {
      c.fillStyle = ['#7b625483', '#f9efdba8', '#57443877', '#9e827059', '#fff5dc88'][i % 5]
      c.beginPath()
      c.ellipse(rand() * n, rand() * n, 0.4 + rand() ** 3 * 3, 0.4 + rand() * 1.7, rand() * 6, 0, 7)
      c.fill()
    }
  const t = texture(c)
  if (type === 'stone') t.repeat.set(3, 4)
  return t
}
export function plaque(title: string, artist: string) {
  const c = canvas(512, 192)
  c.fillStyle = '#efe9dd'
  c.fillRect(0, 0, 512, 192)
  c.fillStyle = '#48382a'
  c.font = 'bold 43px Georgia'
  c.fillText(title, 24, 80, 462)
  c.font = '31px Arial'
  c.fillText(artist, 24, 139, 462)
  return texture(c)
}
export function shadow() {
  const c = canvas(512, 320)
  c.filter = 'blur(14px)'
  c.fillStyle = '#2c160e'
  c.fillRect(38, 38, 436, 244)
  return texture(c)
}

// World-space baked lighting profiles and a rough, view-dependent floor highlight.
// No extra scene render or shadow-map pass.
export const shade: MeshStandardMaterial['onBeforeCompile'] = (shader) => {
  shader.vertexShader =
    'varying vec3 hall;\n' +
    shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nhall=(modelMatrix*vec4(transformed,1.)).xyz;',
    )
  shader.fragmentShader =
    'varying vec3 hall;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
 vec3 p=hall;
 vec2 edge=abs(vec2(${X.toFixed(2)},${Z.toFixed(2)})-abs(p.xz));
 float h=${H}-p.y;
 float side=step(edge.x,edge.y);
 float corner=mix(edge.x,edge.y,side);
 float ao=1.-.34*exp(-corner*3.)-.3*exp(-p.y*8.)-.34*exp(-h*3.);
 if(p.y<.001){
 vec2 b=abs(p.xz)-vec2(${bench.width / 2},${bench.depth / 2});
 float leg=length(max(vec2(abs(b.x+.08)-.04,b.y+.02),0.));
 float soft=length(max(b,0.));
 vec2 ray=(p.xz-cameraPosition.xz)/max(.01,cameraPosition.y);
 vec2 sky=abs(p.xz+h*ray);
 float glow=(1.-smoothstep(.85,2.4,sky.x))*(1.-smoothstep(2.,4.7,sky.y));
 vec2 reflected=abs(p.xz+${bench.height}*ray)-vec2(${bench.width / 2},${bench.depth / 2});
 float mirror=1.-smoothstep(-.08,.24,max(reflected.x,reflected.y));
 vec2 wall=vec2(${X.toFixed(2)},${Z.toFixed(2)});
 vec2 travel=(wall-sign(ray)*p.xz)/max(abs(ray),vec2(.0001));
 float dist=min(travel.x,travel.y);
 vec2 hit=p.xz+ray*dist;
 if(p.z>${Z.toFixed(2)})outgoingLight*=.74;
 float bands=mix(abs(hit.x)-1.9,min(abs(hit.y-${slots[1].position[2]}),abs(hit.y+${-slots[2].position[2]}))-1.,step(travel.x,travel.y));
 float reflectedArt=(1.-smoothstep(-.4,.65,bands))*(1.-smoothstep(.48,1.3,abs(dist-1.68)))*step(hit.y,3.98);
 outgoingLight*=1.-.21*reflectedArt;
 outgoingLight*=1.-.18*exp(-min(edge.x,edge.y)*7.);
 outgoingLight+=vec3(.48,.49,.53)*glow;
 outgoingLight=mix(outgoingLight,vec3(.22,.105,.05),mirror*.41);
 outgoingLight*= (1.-.64*exp(-soft*5.))*(1.-.86*exp(-leg*24.));
 }else{
 float u=mix(abs(p.x)-1.24,min(abs(p.z-${slots[1].position[2]}),abs(p.z+${-slots[2].position[2]})),side);
 float pool=exp(-u*u*2.65-(p.y-2.42)*(p.y-2.42)*.86);
 if(p.z>${Z - 0.001})pool=.3*exp(-p.x*p.x);
 if(p.z>${Z.toFixed(2)}+.001){
   ao*=.52+.08*p.y;
   pool=.63*exp(-p.x*p.x*3.-(p.y-1.35)*(p.y-1.35)*1.6)*smoothstep(4.,5.4,p.z);
 }
 outgoingLight=outgoingLight*ao*(.74+.16*sin(p.y*.82))+vec3(1.12,.8,.55)*pool;
 }
 #include <opaque_fragment>`,
    )
}
