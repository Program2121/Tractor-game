// ============================================================
// world/field.js — 15+1 बीघा खेत की माप, टीला, डिग्गी, तिरपाल की ऊँचाई-फ़ंक्शन (मूल कोड, 1 unit = 1 फुट)
// ============================================================
    // 1. खेत माप (15 + 1 बीघा)
    const MAIN_SIZE = 639;
    const HALF_MAIN = MAIN_SIZE / 2;
    const CORNER_SIZE = 165;

    const crXMin = HALF_MAIN - CORNER_SIZE;
    const crXMax = HALF_MAIN;
    const crZMin = -HALF_MAIN - CORNER_SIZE;
    const crZMax = -HALF_MAIN;

    const fieldOutline = [
      { x: -HALF_MAIN, z:  HALF_MAIN },
      { x:  HALF_MAIN, z:  HALF_MAIN },
      { x:  HALF_MAIN, z:  crZMin },
      { x:  crXMin,    z:  crZMin },
      { x:  crXMin,    z: -HALF_MAIN },
      { x: -HALF_MAIN, z: -HALF_MAIN }
    ];

    function isInsideField(x, z) {
      const inMain = (x >= -HALF_MAIN && x <= HALF_MAIN && z >= -HALF_MAIN && z <= HALF_MAIN);
      const inRightCorner = (x >= crXMin && x <= crXMax && z >= crZMin && z <= crZMax);
      return inMain || inRightCorner;
    }

    // 2. डिग्गी माप व लेवल
    const EDGE_MARGIN = 15;
    const PAAL_FLAT_WIDTH = 6;
    const OUTER_SLOPE_WIDTH = 9;
    const TOTAL_OUTER_FOOTPRINT = PAAL_FLAT_WIDTH + OUTER_SLOPE_WIDTH;

    const diggiTopX = 118, diggiTopZ = 46;
    const diggiBotX = 92,  diggiBotZ = 21;
    const FLOOR_BELOW_GROUND = 3;
    const RIM_ABOVE_GROUND = 7;
    const TOTAL_DIGGI_HEIGHT = FLOOR_BELOW_GROUND + RIM_ABOVE_GROUND;

    const outerFootprintHalfX = diggiTopX / 2 + TOTAL_OUTER_FOOTPRINT;
    const outerFootprintHalfZ = diggiTopZ / 2 + TOTAL_OUTER_FOOTPRINT;

    const diggiCenterX = (crXMax - EDGE_MARGIN) - outerFootprintHalfX;
    const diggiCenterZ = (crZMin + EDGE_MARGIN) + outerFootprintHalfZ;

    const topHx = diggiTopX / 2;
    const topHz = diggiTopZ / 2;
    const botHx = diggiBotX / 2;
    const botHz = diggiBotZ / 2;

    const TARP_EXT_X = 2.0;
    const TARP_EXT_Z = 3.0;
    const TARP_THICKNESS = 0.18;

    function createRefinedSoilTextures() {
      const w = 1024, h = 1024;
      const cCanvas = document.createElement('canvas');
      cCanvas.width = w; cCanvas.height = h;
      const cCtx = cCanvas.getContext('2d');

      const bCanvas = document.createElement('canvas');
      bCanvas.width = w; bCanvas.height = h;
      const bCtx = bCanvas.getContext('2d');

      cCtx.fillStyle = '#cdab7c';
      cCtx.fillRect(0, 0, w, h);
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, w, h);

      for (let i = 0; i < 65000; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = 0.4 + Math.random() * 0.9;
        const isDark = Math.random() > 0.5;

        cCtx.fillStyle = isDark ? 'rgba(150, 115, 75, 0.18)' : 'rgba(238, 218, 185, 0.22)';
        cCtx.beginPath();
        cCtx.arc(x, y, r, 0, Math.PI * 2);
        cCtx.fill();

        const bVal = isDark ? 105 : 155;
        bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
        bCtx.fillRect(x, y, r, r);
      }

      cCtx.strokeStyle = 'rgba(175, 138, 92, 0.12)';
      cCtx.lineWidth = 1.8;
      for (let y = 0; y < h; y += 10) {
        cCtx.beginPath();
        cCtx.moveTo(0, y);
        cCtx.bezierCurveTo(w * 0.33, y + 3, w * 0.66, y - 3, w, y);
        cCtx.stroke();
      }

      const map = new THREE.CanvasTexture(cCanvas);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(280, 280);

      const bumpMap = new THREE.CanvasTexture(bCanvas);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
      bumpMap.repeat.set(280, 280);

      return { map, bumpMap };
    }

    const { map: soilMap, bumpMap: soilBump } = createRefinedSoilTextures();

    function getLeftMarkBoundaryX(z) {
      const normZ = z / HALF_MAIN;
      const curveOffset =
        Math.sin((normZ + 0.35) * Math.PI * 0.85) * 95 +
        Math.cos(normZ * 2.2) * 22;
      return -220 + curveOffset;
    }

    function getFieldBaseHeight(x, z) {
      const baseUndulation =
        Math.sin(x * 0.015) * Math.cos(z * 0.015) * 2.2 +
        Math.cos(x * 0.04 - z * 0.03) * 0.9 +
        Math.sin(x * 0.12 + z * 0.11) * 0.3;

      const markX = getLeftMarkBoundaryX(z);
      const leftEdge = -HALF_MAIN - 10;
      const peakX = leftEdge + (markX - leftEdge) * 0.55;
      const slopeEndX = markX + 210;

      let bigDuneHeight = 0;
      if (x >= leftEdge && x <= slopeEndX && z >= -HALF_MAIN - 20 && z <= HALF_MAIN + 20) {
        const zDistFromCenter = Math.abs(z - 10);
        const zFactor = Math.max(0, 1 - Math.pow(zDistFromCenter / (HALF_MAIN + 55), 1.55));

        let xFactor = 0;
        if (x < peakX) {
          const t = (x - leftEdge) / Math.max(1, peakX - leftEdge);
          xFactor = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI * 0.5);
        } else {
          const t = (slopeEndX - x) / Math.max(1, slopeEndX - peakX);
          const smoothT = Math.min(1, Math.max(0, t));
          xFactor = smoothT * smoothT * (3 - 2 * smoothT);
        }
        const ridgeWave = Math.sin(z * 0.025) * 4.2 + Math.cos(x * 0.03 + z * 0.02) * 2.2;
        bigDuneHeight = (55.0 + ridgeWave) * xFactor * zFactor;
      }

      const distToDiggiBox = Math.max(
        Math.abs(x - diggiCenterX) - outerFootprintHalfX,
        Math.abs(z - diggiCenterZ) - outerFootprintHalfZ
      );
      const flattenBlend = Math.max(0, Math.min(1, distToDiggiBox / 25));

      return (baseUndulation + bigDuneHeight) * flattenBlend;
    }

    function getDiggiAndPaalBaseY(x, z) {
      const baseH = getFieldBaseHeight(x, z);
      const dx = Math.abs(x - diggiCenterX);
      const dz = Math.abs(z - diggiCenterZ);

      if (dx <= botHx && dz <= botHz) return -FLOOR_BELOW_GROUND;

      if (dx < topHx && dz < topHz) {
        const tx = (dx - botHx) / Math.max(0.001, topHx - botHx);
        const tz = (dz - botHz) / Math.max(0.001, topHz - botHz);
        const t = Math.max(0, Math.min(1, Math.max(tx, tz)));
        return -FLOOR_BELOW_GROUND + t * TOTAL_DIGGI_HEIGHT;
      }

      const extX = Math.max(0, dx - topHx);
      const extZ = Math.max(0, dz - topHz);
      const extDist = Math.max(extX, extZ);

      if (extDist <= PAAL_FLAT_WIDTH) return RIM_ABOVE_GROUND;

      if (extDist <= PAAL_FLAT_WIDTH + OUTER_SLOPE_WIDTH) {
        const s = (extDist - PAAL_FLAT_WIDTH) / OUTER_SLOPE_WIDTH;
        const smoothS = s * s * (3 - 2 * s);
        const targetY = RIM_ABOVE_GROUND * (1 - smoothS);
        return targetY * (1 - smoothS) + baseH * smoothS;
      }

      return baseH;
    }

    function getTarpaulinTopY(lx, lz) {
      const wx = diggiCenterX + lx;
      const wz = diggiCenterZ + lz;
      let ty = getDiggiAndPaalBaseY(wx, wz) + TARP_THICKNESS;

      const adx = Math.abs(lx);
      const adz = Math.abs(lz);
      const tOutHx = topHx + TARP_EXT_X;
      const tOutHz = topHz + TARP_EXT_Z;

      const inCornerX = Math.max(0, (adx - botHx * 0.72) / (tOutHx - botHx * 0.72));
      const inCornerZ = Math.max(0, (adz - botHz * 0.72) / (tOutHz - botHz * 0.72));
      const cornerMask = Math.min(1, Math.pow(inCornerX * inCornerZ, 0.75) * 1.8);

      if (cornerMask > 0.01) {
        const angle = Math.atan2(adz, adx);
        const diagAngle = Math.atan2(botHz, botHx);
        const diffAngle = angle - diagAngle;

        const pleat1 = Math.sin(diffAngle * 18.0) * 0.42;
        const pleat2 = Math.cos(diffAngle * 36.0 + adx * 0.2) * 0.14;
        const bunchLift = Math.exp(-Math.pow(diffAngle * 5.0, 2)) * 0.32 * inCornerX * inCornerZ;

        ty += (pleat1 + pleat2 + bunchLift) * cornerMask;
      }

      const onSlope = (adx > botHx * 0.9 && adx < topHx * 1.02) || (adz > botHz * 0.9 && adz < topHz * 1.02);
      if (onSlope) {
        ty += Math.sin(lx * 0.45 + lz * 0.45) * 0.04;
      }

      return ty;
    }

    function getTerrainHeight(x, z) {
      const dx = Math.abs(x - diggiCenterX);
      const dz = Math.abs(z - diggiCenterZ);
      const tOutHx = topHx + TARP_EXT_X;
      const tOutHz = topHz + TARP_EXT_Z;
      if (dx <= tOutHx && dz <= tOutHz) {
        return getTarpaulinTopY(x - diggiCenterX, z - diggiCenterZ);
      }
      return getDiggiAndPaalBaseY(x, z);
    }
