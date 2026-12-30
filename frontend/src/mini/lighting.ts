import type { MeshStandardMaterial } from 'three'
import { nearZ, farZ, bySlot } from './definition'
import { bench, X, Z, H } from './layout'

// The footprint of a reflected box is a rectangle swept along the reflected
// ray. Test its two axes and the sweep normal. This includes the vertical
// faces, even almost parallel to the floor, without a second scene render.
const projection = `
float footprint(vec2 pos, vec2 halfSize, vec2 sweep, float blur){
 vec2 n=vec2(-sweep.y,sweep.x)/max(.00001,length(sweep));
 vec2 gap=abs(pos)-halfSize-abs(sweep);
 float d=max(max(gap.x,gap.y),abs(dot(pos,n))-dot(halfSize,abs(n)));
 return 1.-smoothstep(-blur,blur,d);
}
`
export interface Lighting {
  warmth: string
  wash: number
  polish: number
  sky: number
  floorLight?: string
  wallLight?: string
}
export function lighting(
  profile: Lighting,
  floor: boolean,
  top = bench.top,
  occupied = Object.keys(bySlot),
): MeshStandardMaterial['onBeforeCompile'] {
  const { warmth, wash, polish, sky } = profile
  const frontSlot = bySlot['front-center'],
    sideSlot = bySlot['left-near']
  const visible = (id: string) => (occupied.includes(id) ? '1.' : '0.')
  const code =
    `
 vec3 p=hall;
 vec2 wall=vec2(${X.toFixed(2)},${Z.toFixed(2)});
 vec2 edge=abs(wall-abs(p.xz));
 float side=step(edge.x,edge.y);
 float h=${H}-p.y;
 ` +
    (floor
      ? `
 vec2 b=abs(p.xz)-vec2(${bench.width / 2},${bench.depth / 2});
 float leg=length(max(vec2(abs(b.x+.078)-.047,b.y+.014),0.));
 float soft=length(max(b,0.));
 vec2 ray=(p.xz-cameraPosition.xz)/max(.01,cameraPosition.y);
 float grazing=1.-inversesqrt(1.+dot(ray,ray));
 float grain=diffuseColor.g;
 float blur=(.075+.05*(1.-grain))/${polish.toFixed(2)};
 float gloss=${polish.toFixed(2)}*(.14+.48*grazing);
 vec2 top=p.xz+${bench.height - top / 2}*ray;
 float wood=footprint(top,vec2(${bench.width / 2},${bench.depth / 2}),ray*${top / 2},blur);
 vec2 feet=p.xz+${(bench.height - top) / 2}*ray;
 vec2 sweep=ray*${(bench.height - top) / 2};
 float legs=max(footprint(feet-vec2(.972,0.),vec2(.047,.226),sweep,blur*.58),
 footprint(feet+vec2(.972,0.),vec2(.047,.226),sweep,blur*.58));
 vec2 sky=abs(p.xz+${H}*ray);
 float glow=(1.-smoothstep(.85,2.4,sky.x))*(1.-smoothstep(2.,3.7,sky.y));
 vec2 travel=(wall-sign(ray)*p.xz)/max(abs(ray),vec2(.0001));
 float dist=min(travel.x,travel.y);
 vec2 hit=p.xz+ray*dist;
 float onSide=step(travel.x,travel.y);
 float front=1.-step(3.99,hit.y);
 float nearWork=abs(hit.y-${nearZ});
 float farWork=abs(hit.y+${-farZ});
 vec2 frame=mix(vec2(abs(hit.x)-${frontSlot.width / 2},abs(dist-${frontSlot.position[1]})-${frontSlot.height / 2}),vec2(min(nearWork,farWork)-${(sideSlot.width / 2).toFixed(2)},abs(dist-${sideSlot.position[1]})-${sideSlot.height / 2}),onSide);
 float art=(1.-smoothstep(-blur*3.,blur*3.,max(frame.x,frame.y)))*front;
 float leftArt=mix(${visible('left-near')},${visible('left-far')},step(farWork,nearWork));
 float rightArt=mix(${visible('right-near')},${visible('right-far')},step(farWork,nearWork));
 art*=mix(${visible('front-center')},mix(leftArt,rightArt,step(0.,hit.x)),onSide);
 vec3 tint=mix(vec3(.16,.08,.05),mix(vec3(.05,.08,.13),vec3(.1,.14,.08),step(farWork,nearWork)*step(0.,hit.x)),onSide);
 if(hit.x<0. && nearWork<farWork && onSide>.5)tint=vec3(.29,.145,.045);
 vec3 reflection=mix(outgoingLight,tint,art)+vec3(.32,.33,.36)*glow*${sky.toFixed(2)};
 ${profile.floorLight ?? ''}
 reflection=mix(reflection,vec3(.10,.043,.018),wood*.84);
 reflection=mix(reflection,vec3(.022,.012,.008),legs);
 outgoingLight=mix(outgoingLight,reflection,gloss);
 outgoingLight*=1.-.23*legs;
 float rim=min(edge.x,edge.y);
 if(p.z>3.99 && abs(p.x)<.93)rim=min(.93-abs(p.x),5.55-p.z);
 outgoingLight*=1.-.36*exp(-rim*5.);
 outgoingLight*= (1.-.48*exp(-soft*4.2))*(1.-.88*exp(-leg*32.));
 outgoingLight*=1.-.26*smoothstep(4.,5.4,p.z);
 `
      : `
 float corner=mix(edge.x,edge.y,side);
 float ao=1.-.38*exp(-corner*3.)-.38*exp(-p.y*7.)-.40*exp(-abs(h)*4.);
 float u=mix(abs(p.x)-1.24,min(abs(p.z-${nearZ}),abs(p.z+${-farZ})),side);
 float pool=exp(-u*u*(1.4+p.y*.56)-(p.y-2.67)*(p.y-2.67)*.88);
 if(p.z>3.999)pool=.24*exp(-p.x*p.x);
 if(p.z>4.001){
   ao*=.52+.08*p.y;
   pool=.64*exp(-p.x*p.x*3.-(p.y-1.35)*(p.y-1.35)*1.6)*smoothstep(4.,5.4,p.z);
 }
 ${profile.wallLight ?? ''}
 outgoingLight=ao*(outgoingLight*(.72+.21*sin(p.y*.82))+vec3(${warmth})*pool*${wash.toFixed(2)});
 `)
  return (shader) => {
    if (floor) {
      // Reuse the aggregate/vein texture for small local variations in roughness.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor+=.09*(.5-diffuseColor.g);',
      )
    }
    shader.vertexShader =
      'varying vec3 hall;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nhall=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 hall;\n' +
      (floor ? projection : '') +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        code + '\n#include <opaque_fragment>',
      )
  }
}
