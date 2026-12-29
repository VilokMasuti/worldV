// From https://github.com/arsrelate/arrow-over-black-sand (source/src: post.js, glsl.js, bake.js)
// MIT License, Copyright (c) 2026 Relate Studio, see LICENSES.txt. Left out: dust, motion blur and focus.
import * as THREE from "three";
export const HEAD = `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
// The scene is stored compressed, so that MSAA can smooth bright edges
vec4 enc(vec3 c){ return vec4(c/(1.+max(c.r,max(c.g,c.b))),1.); }`;
export const FSQ = `precision highp float;
out vec2 vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
export const NOISE = `
uint hu(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; return v.x^(v.x>>15u); }
float h1(ivec3 p){ return float(hu(uvec3(p+32768))&0xffffffu)/16777215.; }
vec2 h2(ivec3 p){ float a=h1(p); float b=h1(p+ivec3(91,17,53)); return vec2(a,b); }
// gradient noise that can repeat
float gn(vec2 p, int per, int seed){
  ivec2 i=ivec2(floor(p)); vec2 f=fract(p); vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  float r[4];
  for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1); ivec2 c=i+o; int m=max(per,1); if(per>0) c=((c%m)+m)%m; // m is never 0, because Direct3D also evaluates the branch that is not taken
   
    float a=h1(ivec3(c,seed))*6.2831853; r[k]=dot(vec2(cos(a),sin(a)),f-vec2(o)); }
  return mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y)*1.5;
}
float fbm(vec2 p,int per,int oct,int seed){ float a=.5,s=0.; for(int i=0;i<oct;i++){ s+=a*gn(p,per,seed+i); p*=2.; per*=2; a*=.5; } return s; }
`;
export const V = v => ({ value: v });
export function fsMaterial(frag, uniforms = {}, extra = {}) {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FSQ, fragmentShader: HEAD + frag, uniforms, depthTest: false, depthWrite: false, ...extra });
}
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
const quad = new THREE.Mesh(tri); quad.frustumCulled = false;
const qs = new THREE.Scene(); qs.add(quad);
const qc = new THREE.Camera();

export function pass(r, mat, target, layer) {
  quad.material = mat; r.setRenderTarget(target, layer); r.render(qs, qc);
}


export class Post {
  constructor() {
    this.down = fsMaterial(`in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst;
      vec3 g(vec2 d){ vec3 c=texture(uT,vUv+d*uPx).rgb; if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.7,2.2,l); } return c; }
      void main(){ vec3 c=g(vec2(0))*.125; c+=(g(vec2(-2,-2))+g(vec2(2,-2))+g(vec2(-2,2))+g(vec2(2,2)))*.03125; c+=(g(vec2(0,-2))+g(vec2(0,2))+g(vec2(-2,0))+g(vec2(2,0)))*.0625; c+=(g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))*.125; o=vec4(c,1.); }`,
      { uT: V(null), uPx: V(new THREE.Vector2()), uFirst: V(0) });
    this.up = fsMaterial(`in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uK;
      void main(){ vec3 c=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=texture(uT,vUv+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(c/16.*uK,1.); }`,
      { uT: V(null), uPx: V(new THREE.Vector2()), uK: V(1) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.final = fsMaterial(NOISE + `in vec2 vUv; out vec4 o; uniform sampler2D uT,uBl; uniform float uFade,uAsp,uSharp,uBloom,uExp,uVig,uDist,uCa,uHal,uSat,uCon; uniform vec3 uTint; vec3 cz(vec3 c){ return c/(1.+c); }
      vec3 tm(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 uv=vUv;
        if(uDist!=0.){ vec2 a=vec2(uAsp,1.),q=(vUv-.5)*a; float r=dot(q,q),R=dot(a,a)*.25; q*=uDist>0.?(1.+uDist*r)/(1.+uDist*R):1.+uDist*r; uv=q/a+.5; }
        vec2 c=vUv-.5; float r2=dot(c*vec2(uAsp/1.78,1.),c*vec2(uAsp/1.78,1.)); vec2 ca=c*r2*.0028*uCa;
        vec3 s=vec3(texture(uT,uv+ca).r,texture(uT,uv).g,texture(uT,uv-ca).b); vec2 px=1./vec2(textureSize(uT,0)); vec3 n0=texture(uT,uv+vec2(px.x,0)).rgb,n1=texture(uT,uv-vec2(px.x,0)).rgb,n2=texture(uT,uv+vec2(0,px.y)).rgb,n3=texture(uT,uv-vec2(0,px.y)).rgb;
        vec3 q=cz(s),av=(cz(n0)+cz(n1)+cz(n2)+cz(n3))*.25; q=clamp(q+(q-av)*uSharp,min(q,av)*.6,min(max(q,av)*1.4,.97)); s=q/(1.-q); vec3 b=texture(uBl,uv).rgb;
        // uHal is the red halo of film around bright places
        s+=b*vec3(.050,.060,.067)*uBloom; if(uHal>0.) s+=b*vec3(.095,.020,.004)*uHal; s*=uTint; s*=1.-uVig*smoothstep(.10,.62,r2);
        s=tm(s*uExp); float l=dot(s,vec3(.2126,.7152,.0722));
        s=mix(s*vec3(.905,.997,1.085),s,smoothstep(.0,.30,l)); 
        s=mix(vec3(l),s,1.04*uSat); s=pow(max(s,vec3(0)),vec3(1./2.2)); if(uCon!=1.) s=clamp((s-.36)*uCon+.36,0.,1.); 
        o=vec4(s*uFade,1.); }`, { uT: V(null), uBl: V(null), uFade: V(1), uAsp: V(1.78), uSharp: V(.45), uBloom: V(1), uExp: V(1.10), uVig: V(.62), uDist: V(0), uCa: V(1), uHal: V(0), uSat: V(1), uCon: V(1), uTint: V(new THREE.Vector3(1, 1, 1)) });
    // Smooths long steps on flat ridges: finds the ends of a step and moves the sample across the edge (the idea of FXAA)
    this.aa = fsMaterial(`in vec2 vUv; out vec4 o; uniform sampler2D uT; vec3 tx(vec2 u){ return textureLod(uT,u,0.).rgb; } float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); } float l_(vec2 u){ return L(tx(u)); }
      void main(){ vec2 px=1./vec2(textureSize(uT,0)); vec3 C=tx(vUv); float lC=L(C),lD=l_(vUv-vec2(0,px.y)),lU=l_(vUv+vec2(0,px.y)),lL=l_(vUv-vec2(px.x,0)),lR=l_(vUv+vec2(px.x,0)); float mn=min(lC,min(min(lD,lU),min(lL,lR))),mx=max(lC,max(max(lD,lU),max(lL,lR))),rg=mx-mn; if(rg<max(.014,mx*.07)){ o=vec4(C,1.); return; }
        float a=l_(vUv-px),b=l_(vUv+px),c=l_(vUv+vec2(-px.x,px.y)),d=l_(vUv+vec2(px.x,-px.y)); float du=lD+lU,lr=lL+lR,lc=a+c,dc=a+d,rc=d+b,uc=b+c;
        float eh=abs(-2.*lL+lc)+abs(-2.*lC+du)*2.+abs(-2.*lR+rc),ev=abs(-2.*lU+uc)+abs(-2.*lC+lr)*2.+abs(-2.*lD+dc); bool hz=eh>=ev; float l1=hz?lD:lL,l2=hz?lU:lR,g1=abs(l1-lC),g2=abs(l2-lC); bool s1=g1>=g2; float gs=.25*max(g1,g2),st=hz?px.y:px.x,av; if(s1){ st=-st; av=.5*(l1+lC); } else av=.5*(l2+lC);
        vec2 q=vUv; if(hz) q.y+=st*.5; else q.x+=st*.5; vec2 of=hz?vec2(px.x,0):vec2(0,px.y),u1=q-of,u2=q+of; float e1=l_(u1)-av,e2=l_(u2)-av; bool r1=abs(e1)>=gs,r2=abs(e2)>=gs; const float Q[10]=float[10](1.,1.,1.,1.5,2.,2.,3.,4.,6.,8.);
        for(int i=0;i<10;i++){ if(r1&&r2) break; if(!r1){ u1-=of*Q[i]; e1=l_(u1)-av; r1=abs(e1)>=gs; } if(!r2){ u2+=of*Q[i]; e2=l_(u2)-av; r2=abs(e2)>=gs; } }
        float d1=hz?vUv.x-u1.x:vUv.y-u1.y,d2=hz?u2.x-vUv.x:u2.y-vUv.y; float po=-min(d1,d2)/(d1+d2)+.5; float fo=((d1<d2?e1:e2)<0.)!=(lC<av)?po:0.; float sp=clamp(abs((2.*(du+lr)+lc+rc)/12.-lC)/rg,0.,1.); sp=(3.-2.*sp)*sp*sp; fo=max(fo,sp*sp*.30);
        vec2 f=vUv; if(hz) f.y+=fo*st; else f.x+=fo*st; o=vec4(tx(f),1.); }`, { uT: V(null) });
    // Up to the size of the screen: the kernel is stretched along the edges (after AMD FSR 1, MIT). The film grain is added in screen pixels
    this.up2 = fsMaterial(NOISE + `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uOut; uniform float uFrame,uGrain; ivec2 M; vec3 t(ivec2 p){ return texelFetch(uT,clamp(p,ivec2(0),M),0).rgb; } float L(vec3 c){ return c.g+.5*(c.r+c.b); }
      void S(inout vec2 dir,inout float len,float w,float a,float b,float c,float d,float e){ float x=d-b,y=e-a,lx=max(abs(d-c),abs(c-b)),ly=max(abs(e-c),abs(c-a)); dir+=vec2(x,y)*w; lx=clamp(abs(x)/max(lx,1e-5),0.,1.); ly=clamp(abs(y)/max(ly,1e-5),0.,1.); len+=(lx*lx+ly*ly)*w; }
      void T(inout vec3 C,inout float W,vec2 f,vec2 dir,vec2 l2,float lob,float clp,vec3 c){ vec2 v=vec2(dot(f,dir),dot(f,vec2(-dir.y,dir.x)))*l2; float d=min(dot(v,v),clp),b=.4*d-1.,a=lob*d-1.; b*=b; a*=a; b=1.5625*b-.5625; float w=a*b; C+=c*w; W+=w; }
      void main(){ ivec2 sz=textureSize(uT,0); M=sz-1; vec3 q;
        if(abs(uOut.y-float(sz.y))<1.5) q=t(ivec2(gl_FragCoord.xy)); else {
          vec2 pp=gl_FragCoord.xy/uOut*vec2(sz)-.5,fp=floor(pp); pp-=fp; ivec2 i=ivec2(fp);
          vec3 b=t(i+ivec2(0,-1)),c=t(i+ivec2(1,-1)),e=t(i+ivec2(-1,0)),f=t(i),g=t(i+ivec2(1,0)),h=t(i+ivec2(2,0)),j=t(i+ivec2(-1,1)),k=t(i+ivec2(0,1)),l=t(i+ivec2(1,1)),m=t(i+ivec2(2,1)),n=t(i+ivec2(0,2)),r=t(i+ivec2(1,2));
          float lb=L(b),lc=L(c),le=L(e),lf=L(f),lg=L(g),lh=L(h),lj=L(j),lk=L(k),ll=L(l),lm=L(m),ln=L(n),lr=L(r); vec2 dir=vec2(0); float len=0.;
          S(dir,len,(1.-pp.x)*(1.-pp.y),lb,le,lf,lg,lk); S(dir,len,pp.x*(1.-pp.y),lc,lf,lg,lh,ll); S(dir,len,(1.-pp.x)*pp.y,lf,lj,lk,ll,ln); S(dir,len,pp.x*pp.y,lg,lk,ll,lm,lr);
          float dr=dot(dir,dir); if(dr<3e-5) dir=vec2(1,0); else dir/=sqrt(dr); len*=.5; len*=len; float str=1./max(abs(dir.x),abs(dir.y)); vec2 l2=vec2(1.+(str-1.)*len,1.-.5*len); float lob=.5-.29*len,clp=1./lob; vec3 C=vec3(0); float W=0.;
          T(C,W,vec2(0,-1)-pp,dir,l2,lob,clp,b);T(C,W,vec2(1,-1)-pp,dir,l2,lob,clp,c);T(C,W,vec2(-1,1)-pp,dir,l2,lob,clp,j);T(C,W,vec2(0,1)-pp,dir,l2,lob,clp,k);T(C,W,-pp,dir,l2,lob,clp,f);T(C,W,vec2(-1,0)-pp,dir,l2,lob,clp,e);
          T(C,W,vec2(1,1)-pp,dir,l2,lob,clp,l);T(C,W,vec2(2,1)-pp,dir,l2,lob,clp,m);T(C,W,vec2(2,0)-pp,dir,l2,lob,clp,h);T(C,W,vec2(1,0)-pp,dir,l2,lob,clp,g);T(C,W,vec2(1,2)-pp,dir,l2,lob,clp,r);T(C,W,vec2(0,2)-pp,dir,l2,lob,clp,n);
          q=clamp(C/W,min(min(f,g),min(k,l)),max(max(f,g),max(k,l))); }
        float lu=dot(q,vec3(.2126,.7152,.0722)); lu*=lu; float gr=h1(ivec3(gl_FragCoord.xy,int(uFrame)))+h1(ivec3(gl_FragCoord.xy,int(uFrame)+977))-1.; o=vec4(q+gr*uGrain*(1.-lu*.85)*step(1e-4,q.g),1.); }`, { uT: V(null), uOut: V(new THREE.Vector2()), uFrame: V(0), uGrain: V(.022) });
    this.mips = [];
  }
  resize(w, h) {
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    for (const k of ['hdr', 'ldr', 'ldr2']) this[k]?.dispose(); this.ldr = new THREE.WebGLRenderTarget(w, h, o); this.ldr2 = new THREE.WebGLRenderTarget(w, h, o); this.mips.forEach(m => m.dispose());
    this.hdr = new THREE.WebGLRenderTarget(w, h, o); this.mips = [];
    for (let i = 0; i < 7; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.mips.push(new THREE.WebGLRenderTarget(w, h, o)); }
  }
  bloom(r) {
    let src = this.hdr; const d = this.down.uniforms, u = this.up.uniforms;
    this.mips.forEach((m, i) => { d.uT.value = src.texture; d.uPx.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i ? 0 : 1; pass(r, this.down, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; u.uT.value = s.texture; u.uPx.value.set(1 / s.width, 1 / s.height); u.uK.value = .62; pass(r, this.up, this.mips[i - 1]); }
  }
}

