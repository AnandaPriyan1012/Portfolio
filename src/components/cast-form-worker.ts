import { createCastMesh } from './cast-form-mesh';

const mesh = createCastMesh();
// Transfer ownership of both arrays. Uploading them to another WebGL context
// after a route return reuses the same data on the main thread.
self.postMessage(mesh, { transfer: [mesh.vertices.buffer, mesh.indices.buffer] });
self.close();
