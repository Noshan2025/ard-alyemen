// GLTFLoader that can read the compressed models: Meshopt geometry (EXT_meshopt_compression) and WebP textures (EXT_texture_webp)
import { GLTFLoader as Base } from './GLTFLoader.js';
import { MeshoptDecoder } from '../libs/meshopt_decoder.module.js';
export class GLTFLoader extends Base { constructor(manager) { super(manager); this.setMeshoptDecoder(MeshoptDecoder); } }
