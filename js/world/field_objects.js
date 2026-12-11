// ============================================================
// world/field_objects.js — खेत की मेड़ (boundary) और डिग्गी का तिरपाल (मूल कोड)
// ============================================================
    function createOuterBoundary() {
      const bundMat = new THREE.LineBasicMaterial({ color: 0x93512b, linewidth: 2 });
      const pts = [];
      const stepsPerSide = 45;

      for (let i = 0; i < fieldOutline.length; i++) {
        const p1 = fieldOutline[i];
        const p2 = fieldOutline[(i + 1) % fieldOutline.length];

        for (let s = 0; s < stepsPerSide; s++) {
          const t = s / stepsPerSide;
          const px = p1.x + (p2.x - p1.x) * t;
          const pz = p1.z + (p2.z - p1.z) * t;
          pts.push(new THREE.Vector3(px, getDiggiAndPaalBaseY(px, pz) + 0.22, pz));
        }
      }
      pts.push(pts[0].clone());

      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(lineGeo, bundMat);
      scene.add(line);
    }
    createOuterBoundary();

    function createSolidLayeredTarpaulin() {
      const tarpMat = new THREE.MeshStandardMaterial({
        color: 0x1565c0,
        roughness: 0.28,
        metalness: 0.1,
        side: THREE.DoubleSide
      });

      const tOutHx = topHx + TARP_EXT_X;
      const tOutHz = topHz + TARP_EXT_Z;
      const segsX = 140;
      const segsZ = 140;

      const cols = segsX + 1;
      const rows = segsZ + 1;
      const totalGridVerts = cols * rows;

      const topVerts = new Float32Array(totalGridVerts * 3);
      const botVerts = new Float32Array(totalGridVerts * 3);

      for (let iz = 0; iz < rows; iz++) {
        const vz = -tOutHz + (iz / segsZ) * (tOutHz * 2);
        for (let ix = 0; ix < cols; ix++) {
          const vx = -tOutHx + (ix / segsX) * (tOutHx * 2);
          const idx = (iz * cols + ix) * 3;

          const topY = getTarpaulinTopY(vx, vz);
          const groundY = getDiggiAndPaalBaseY(diggiCenterX + vx, diggiCenterZ + vz);
          const botY = Math.min(topY - TARP_THICKNESS, groundY - 0.12);

          topVerts[idx] = vx;
          topVerts[idx + 1] = topY;
          topVerts[idx + 2] = vz;

          botVerts[idx] = vx;
          botVerts[idx + 1] = botY;
          botVerts[idx + 2] = vz;
        }
      }

      const allPositions = [];
      const allIndices = [];

      for (let i = 0; i < totalGridVerts * 3; i++) allPositions.push(topVerts[i]);
      for (let i = 0; i < totalGridVerts * 3; i++) allPositions.push(botVerts[i]);

      for (let iz = 0; iz < segsZ; iz++) {
        for (let ix = 0; ix < segsX; ix++) {
          const a = iz * cols + ix;
          const b = a + 1;
          const c = (iz + 1) * cols + ix;
          const d = c + 1;
          allIndices.push(a, c, b);
          allIndices.push(b, c, d);
        }
      }

      const offsetBot = totalGridVerts;
      for (let iz = 0; iz < segsZ; iz++) {
        for (let ix = 0; ix < segsX; ix++) {
          const a = offsetBot + iz * cols + ix;
          const b = a + 1;
          const c = offsetBot + (iz + 1) * cols + ix;
          const d = c + 1;
          allIndices.push(a, b, c);
          allIndices.push(b, d, c);
        }
      }

      function stitchEdge(indicesArray) {
        for (let k = 0; k < indicesArray.length - 1; k++) {
          const t1 = indicesArray[k];
          const t2 = indicesArray[k + 1];
          const b1 = offsetBot + t1;
          const b2 = offsetBot + t2;
          allIndices.push(t1, b1, t2);
          allIndices.push(t2, b1, b2);
        }
      }

      const topEdge = [], botEdge = [], leftEdge = [], rightEdge = [];
      for (let ix = 0; ix < cols; ix++) {
        topEdge.push(ix);
        botEdge.push((rows - 1) * cols + ix);
      }
      for (let iz = 0; iz < rows; iz++) {
        leftEdge.push(iz * cols);
        rightEdge.push(iz * cols + (cols - 1));
      }

      stitchEdge(topEdge);
      stitchEdge(botEdge);
      stitchEdge(leftEdge);
      stitchEdge(rightEdge);

      const solidGeo = new THREE.BufferGeometry();
      solidGeo.setIndex(allIndices);
      solidGeo.setAttribute('position', new THREE.Float32BufferAttribute(allPositions, 3));
      solidGeo.computeVertexNormals();

      const tarpMesh = new THREE.Mesh(solidGeo, tarpMat);
      tarpMesh.position.set(diggiCenterX, 0, diggiCenterZ);
      tarpMesh.receiveShadow = true;
      tarpMesh.castShadow = true;
      scene.add(tarpMesh);
    }
    createSolidLayeredTarpaulin();
