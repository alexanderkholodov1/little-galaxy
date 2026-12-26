import * as THREE from 'three';

/**
 * Line segments one CSS pixel wide on every screen. WebGL's own lines are one device pixel wide whatever is asked, so on
 * a phone with about 3 device pixels per CSS pixel they would be drawn 3 times thinner. Each segment is a strip of two
 * triangles that the vertex shader widens on the screen.
 * position: 2 points of 3 numbers per segment; colour: 2 of 4 (alpha last). The caller fills both, then calls commit.
 */
export function screenLines(segments, {px, view, lift = {value:1}, blending = THREE.NormalBlending}){
  const position = new Float32Array(segments*6), colour = new Float32Array(segments*8);
  const points = new THREE.InstancedInterleavedBuffer(position, 6).setUsage(THREE.DynamicDrawUsage);
  const colours = new THREE.InstancedInterleavedBuffer(colour, 8).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.InstancedBufferGeometry();
  // x: which end of the segment; y: which side of it
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0,-1,0, 1,-1,0, 1,1,0, 0,-1,0, 1,1,0, 0,1,0]), 3));
  geometry.setAttribute('aFrom', new THREE.InterleavedBufferAttribute(points, 3, 0));
  geometry.setAttribute('aTo', new THREE.InterleavedBufferAttribute(points, 3, 3));
  geometry.setAttribute('aColFrom', new THREE.InterleavedBufferAttribute(colours, 4, 0));
  geometry.setAttribute('aColTo', new THREE.InterleavedBufferAttribute(colours, 4, 4));
  geometry.instanceCount = 0;
  const lines = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms:{uPx:px, uView:view, uLift:lift},
    vertexShader:`attribute vec3 aFrom, aTo; attribute vec4 aColFrom, aColTo; uniform float uPx; uniform vec2 uView;
      varying vec4 vCol; varying float vSide;
      void main(){
        vec4 a = modelViewMatrix*vec4(aFrom, 1.0), b = modelViewMatrix*vec4(aTo, 1.0);
        // an end behind the camera has no place on the screen: the segment is cut just in front of it
        float near = -0.01;
        if(a.z > near && b.z > near){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec4(0.0); vSide = 0.0; return; }
        if(a.z > near) a = mix(b, a, (near - b.z)/(a.z - b.z));
        else if(b.z > near) b = mix(a, b, (near - a.z)/(b.z - a.z));
        vec4 ca = projectionMatrix*a, cb = projectionMatrix*b;
        vec2 along = (cb.xy/cb.w - ca.xy/ca.w)*uView;
        float len = length(along);
        vec2 across = len > 1e-4 ? vec2(-along.y, along.x)/len : vec2(0.0);
        float reach = 0.5*uPx + 0.5;                    // half the width, and half a pixel where the edge fades
        gl_Position = position.x < 0.5 ? ca : cb;
        gl_Position.xy += across*position.y*reach*2.0/(uView*uPx)*gl_Position.w;
        vCol = position.x < 0.5 ? aColFrom : aColTo; vSide = position.y*reach;
      }`,
    fragmentShader:`uniform float uLift, uPx; varying vec4 vCol; varying float vSide;
      void main(){ gl_FragColor = vec4(vCol.rgb, min(1.0, vCol.a*uLift)*clamp(0.5*uPx + 0.5 - abs(vSide), 0.0, 1.0)); }`,
    transparent:true, depthWrite:false, blending, side:THREE.DoubleSide, forceSinglePass:true,
  }));
  lines.frustumCulled = false;
  /** Shows the first segments; colours are sent again only when they changed. */
  function commit(count, coloursChanged = true){
    geometry.instanceCount = count;
    if(!count) return;
    points.addUpdateRange(0, count*6); points.needsUpdate = true;
    if(coloursChanged){ colours.addUpdateRange(0, count*8); colours.needsUpdate = true; }
  }
  return {lines, position, colour, commit};
}
