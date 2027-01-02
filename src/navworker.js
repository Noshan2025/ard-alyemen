// src/navworker.js — builds the walking map away from the game's own thread, so the picture never stutters
import { init, generateTiledNavMesh, exportNavMesh } from '../lib/recast.js';
const ready = init();
onmessage = async e => {
  try {
    await ready;
    const { P, boxes, id } = e.data, pos = [-P, 0, -P, P, 0, -P, P, 0, P, -P, 0, P], idx = [0, 2, 1, 0, 3, 2];
    for (let i = 0; i < boxes.length; i += 4) {
      const b = pos.length / 3, x0 = boxes[i], x1 = boxes[i + 1], z0 = boxes[i + 2], z1 = boxes[i + 3];
      for (const y of [0, 5]) pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
      for (const t of [4, 6, 5, 4, 7, 6, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]) idx.push(b + t);
    }
    const r = generateTiledNavMesh(pos, idx, { cs: .3, ch: .5, tileSize: 96, walkableRadius: 2, walkableHeight: 4, walkableClimb: 1, walkableSlopeAngle: 45, maxEdgeLen: 0, maxSimplificationError: .5, minRegionArea: 8, mergeRegionArea: 20 });
    if (!r.success) throw new Error(r.error);
    const data = exportNavMesh(r.navMesh); r.navMesh.destroy();
    postMessage({ id, data }, [data.buffer]);
  } catch (err) { postMessage({ err: String(err) }); }
};
