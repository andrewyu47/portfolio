// three.js ships without type declarations and @types/three is not installed here.
// The world module (src/scripts/story/world.ts) is the only user, so it is typed loosely:
// every name it uses is declared as both a value and a type of 'any'.
declare module 'three' {
  export const AdditiveBlending: any;
  export type AdditiveBlending = any;
  export const BackSide: any;
  export type BackSide = any;
  export const BoxGeometry: any;
  export type BoxGeometry = any;
  export const BufferAttribute: any;
  export type BufferAttribute = any;
  export const BufferGeometry: any;
  export type BufferGeometry = any;
  export const CanvasTexture: any;
  export type CanvasTexture = any;
  export const CircleGeometry: any;
  export type CircleGeometry = any;
  export const Color: any;
  export type Color = any;
  export const DirectionalLight: any;
  export type DirectionalLight = any;
  export const DoubleSide: any;
  export type DoubleSide = any;
  export const EdgesGeometry: any;
  export type EdgesGeometry = any;
  export const Euler: any;
  export type Euler = any;
  export const FogExp2: any;
  export type FogExp2 = any;
  export const GridHelper: any;
  export type GridHelper = any;
  export const Group: any;
  export type Group = any;
  export const HemisphereLight: any;
  export type HemisphereLight = any;
  export const InstancedMesh: any;
  export type InstancedMesh = any;
  export const LineBasicMaterial: any;
  export type LineBasicMaterial = any;
  export const LineSegments: any;
  export type LineSegments = any;
  export const MathUtils: any;
  export type MathUtils = any;
  export const Matrix4: any;
  export type Matrix4 = any;
  export const Mesh: any;
  export type Mesh = any;
  export const MeshBasicMaterial: any;
  export type MeshBasicMaterial = any;
  export const MeshLambertMaterial: any;
  export type MeshLambertMaterial = any;
  export const NoToneMapping: any;
  export type NoToneMapping = any;
  export const PerspectiveCamera: any;
  export type PerspectiveCamera = any;
  export const PlaneGeometry: any;
  export type PlaneGeometry = any;
  export const Points: any;
  export type Points = any;
  export const Quaternion: any;
  export type Quaternion = any;
  export const SRGBColorSpace: any;
  export type SRGBColorSpace = any;
  export const Scene: any;
  export type Scene = any;
  export const ShaderMaterial: any;
  export type ShaderMaterial = any;
  export const SphereGeometry: any;
  export type SphereGeometry = any;
  export const ConeGeometry: any;
  export type ConeGeometry = any;
  export const CylinderGeometry: any;
  export type CylinderGeometry = any;
  export const MeshStandardMaterial: any;
  export type MeshStandardMaterial = any;
  export const PointLight: any;
  export type PointLight = any;
  export const Vector3: any;
  export type Vector3 = any;
  export const WebGLRenderer: any;
  export type WebGLRenderer = any;
}
declare module 'three/examples/jsm/utils/BufferGeometryUtils.js' {
  export function mergeGeometries(geometries: any[], useGroups?: boolean): any;
}
declare module 'three/examples/jsm/geometries/RoundedBoxGeometry.js' {
  export const RoundedBoxGeometry: any;
}
