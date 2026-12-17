/* Simulaciones 3D y flujo de quizzes oficiales. Archivo clásico compartido con el resto de js/*.js; respeta el orden del index.html. */
const rnd = (a, b) => a + Math.random() * (b - a);
        function glowSprite(hex, size, op = 1) {
            const c = new THREE.Color(hex), rgb = `${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0}`, cv = document.createElement('canvas'); cv.width = cv.height = 128;
            const x = cv.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
            g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.25, `rgba(${rgb},0.4)`); g.addColorStop(1, `rgba(${rgb},0)`);
            x.fillStyle = g; x.fillRect(0, 0, 128, 128);
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op }));
            sp.scale.set(size, size, 1); return sp;
        }
        const solid = (geo, color, o = {}) => new THREE.Mesh(geo, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.3, metalness: 0.4, emissive: color, emissiveIntensity: 0.25 }, o)));
        const ADD = () => ({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });


        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const M = {
            S: (r, c, o) => solid(new THREE.SphereGeometry(r, 32, 32), c, o),
            B: (w, h, d, c, o) => solid(new THREE.BoxGeometry(w, h, d), c, o),
            Cy: (a, b, h, c, o, n = 24) => solid(new THREE.CylinderGeometry(a, b, h, n), c, o),
            To: (R, r, c, o) => solid(new THREE.TorusGeometry(R, r, 16, 64), c, o),
            Tu: (p, r, c, o, n = 64) => solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), n, r, 8, false), c, o)
        };
        const pts3 = (n, c, size) => { const p = new Float32Array(n * 3), ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(p, 3)); return [p, ge, new THREE.Points(ge, new THREE.PointsMaterial(Object.assign({ color: c, size }, ADD())))]; };
        const SIMS = {
            darkmatter(g, t) { const [p, ge, gal] = pts3(5000, 0xffd9a0, 0.05); for (let i = 0; i < 5000; i++) { const r = Math.pow(Math.random(), 0.6) * 3.2, a = r * 1.8 + (i % 2) * 3.14 + rnd(-0.3, 0.3); p.set([Math.cos(a) * r, rnd(-0.1, 0.1), Math.sin(a) * r], i * 3); }
                const halo = new THREE.Mesh(new THREE.SphereGeometry(4.4, 32, 24), new THREE.MeshBasicMaterial({ color: 0x8b5cf6, wireframe: true, transparent: true, opacity: 0.18 }));
                g.add(gal, halo, glowSprite(0x8b5cf6, 11, 0.35)); g.rotation.x = 0.5; g.userData.cam = 11; t.push(s => { gal.rotation.y = s * 0.25; halo.rotation.y = -s * 0.05; }); },
            exoplanet(g, t) { const pl = M.S(0.35, 0x4f9dff), mo = M.S(0.1, 0xcccccc); pl.add(mo); g.add(M.S(1.2, 0xffd27a, { emissiveIntensity: 1, roughness: 1 }), pl, glowSprite(0xffb84d, 7, 0.8));
                const ring = new THREE.Mesh(new THREE.RingGeometry(3.45, 3.5, 128), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: 2, transparent: true, opacity: 0.4 })); ring.rotation.x = Math.PI / 2; g.add(ring); g.rotation.x = 0.4; g.userData.cam = 9;
                t.push(s => { pl.position.set(Math.cos(s * 0.8) * 3.5, 0, Math.sin(s * 0.8) * 3.5); mo.position.set(Math.cos(s * 4) * 0.7, 0, Math.sin(s * 4) * 0.7); }); },
            wormhole(g, t) { const rs = []; for (let i = 0; i < 24; i++) { const z = (i - 12) * 0.35, m = M.To(0.5 + z * z * 0.28, 0.03, i % 2 ? 0x38bdf8 : 0xa78bfa, { emissiveIntensity: 0.8 }); m.position.z = z; g.add(m); rs.push(m); }
                g.add(glowSprite(0x8b5cf6, 4, 0.8)); g.rotation.x = 1.2; t.push(s => rs.forEach((m, i) => { m.rotation.z = s * 0.5 + i * 0.2; m.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(s * 3 - i * 0.4); })); },
            collider(g, t) { g.add(M.To(3, 0.06, 0x64748b, { metalness: 0.9 })); const a = glowSprite(0x38bdf8, 0.9), b = glowSprite(0xf43f5e, 0.9), f = glowSprite(0xffffff, 1, 1); f.position.x = 3; g.add(a, b, f); g.userData.cam = 9;
                t.push(s => { const ph = s * 1.2; a.position.set(Math.cos(ph) * 3, Math.sin(ph) * 3, 0); b.position.set(Math.cos(-ph) * 3, Math.sin(-ph) * 3, 0); f.scale.setScalar(0.3 + 4 * Math.pow(Math.max(0, Math.cos(ph)), 30)); g.rotation.x = 0.9; }); },
            tokamak(g, t) { const pl = M.To(2, 0.5, 0xc084fc, { transparent: true, opacity: 0.55, emissiveIntensity: 1 }); pl.rotation.x = Math.PI / 2; g.add(pl); const p = [];
                for (let i = 0; i <= 240; i++) { const a = i / 240 * 6.283, b = a * 12, R = 2 + 0.75 * Math.cos(b); p.push(V(Math.cos(a) * R, 0.75 * Math.sin(b), Math.sin(a) * R)); }
                g.add(M.Tu(p, 0.04, 0xfbbf24, { metalness: 0.8 }, 400), glowSprite(0xc084fc, 7, 0.3)); g.userData.cam = 9; g.rotation.x = 0.5; t.push(s => { g.rotation.y = s * 0.3; pl.material.emissiveIntensity = 0.7 + 0.4 * Math.sin(s * 3); }); },
            spinnet(g, t) { const ico = new THREE.IcosahedronGeometry(2.2, 1); g.add(new THREE.LineSegments(new THREE.WireframeGeometry(ico), new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.6 })));
                const P = ico.attributes.position, seen = {}, ns = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(2)).join(); if (seen[k]) continue; seen[k] = 1; const n = M.S(0.09, 0xf472b6); n.position.set(P.getX(i), P.getY(i), P.getZ(i)); g.add(n); ns.push(n); }
                t.push(s => { g.rotation.y = s * 0.2; ns.forEach((n, i) => n.scale.setScalar(1 + 0.5 * Math.sin(s * 3 + i))); }); },
            ribosome(g, t) { const big = M.S(1.5, 0x38bdf8, { transparent: true, opacity: 0.8 }), sm = M.S(1.1, 0xa78bfa, { transparent: true, opacity: 0.8 }); big.scale.set(1, 0.8, 1); sm.scale.set(1, 0.7, 1); big.position.y = -0.5; sm.position.y = 0.9; g.add(big, sm);
                const bd = []; for (let i = 0; i < 14; i++) { const b = M.S(0.14, [0xf59e0b, 0xf43f5e, 0x10b981, 0x22d3ee][i % 4]); g.add(b); bd.push(b); } g.userData.cam = 9;
                t.push(s => { bd.forEach((b, i) => { const u = (s * 0.15 + i / 14) % 1; b.position.set(-3.5 + u * 7, 0.2 + Math.sin(u * 9) * 0.15, 0); }); g.rotation.y = Math.sin(s * 0.3) * 0.5; }); },
            protein(g, t) { const p = []; for (let i = 0; i <= 80; i++) { const a = i * 0.45; p.push(V(Math.cos(a) * 0.9, (i - 40) * 0.05, Math.sin(a) * 0.9)); } g.add(M.Tu(p, 0.12, 0x22d3ee, {}, 200));
                [0xf43f5e, 0xf59e0b, 0x10b981].forEach((c, i) => { const a = M.B(0.18, 0.5, 2.2, c); a.position.set(2.2 + i * 0.5, 0, 0); a.rotation.y = 0.1 * i; g.add(a); }); g.add(M.Tu([V(0.9, 2, 0), V(1.6, 1, 0), V(2.2, -1, 1.1)], 0.05, 0xe2e8f0)); g.position.x = -1.2; t.push(s => { g.rotation.y = s * 0.4; }); },
            fibril(g, t) { [0xf43f5e, 0xf59e0b, 0xa78bfa, 0x22d3ee, 0x10b981].forEach((c, k) => { const p = []; for (let i = 0; i <= 60; i++) { const a = i * 0.3 + k * 1.256; p.push(V(Math.cos(a) * 0.6, (i - 30) * 0.14, Math.sin(a) * 0.6)); } g.add(M.Tu(p, 0.1, c, {}, 120)); });
                g.add(M.Cy(0.15, 0.15, 8.4, 0xffffff, {}, 12)); g.userData.cam = 11; t.push(s => { g.rotation.y = s * 0.4; }); },
            brain(g, t) { const hs = [-1, 1].map(sx => { const geo = new THREE.SphereGeometry(1.5, 48, 32), p = geo.attributes.position;
                    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.07 * Math.sin(x * 6) * Math.sin(y * 6 + 1) * Math.sin(z * 6); p.setXYZ(i, x * n * 0.85, y * n * 0.8, z * n * 1.15); }
                    geo.computeVertexNormals(); const m = solid(geo, 0xf472b6, { roughness: 0.6, emissiveIntensity: 0.15 }); m.position.x = sx * 0.85; g.add(m); return m; });
                const hip = M.S(0.28, 0xfde047, { emissiveIntensity: 1 }); hip.position.set(0, -0.3, -0.3); hip.add(glowSprite(0xfde047, 1.8, 0.9)); g.add(hip);
                t.push(s => { g.rotation.y = Math.sin(s * 0.4) * 0.6; hip.scale.setScalar(1 + 0.25 * Math.sin(s * 4)); hs.forEach((h, i) => { h.material.emissiveIntensity = 0.15 + 0.1 * Math.sin(s * 2 + i); }); }); },
            optogen(g, t) { const soma = M.S(0.6, 0xf43f5e); g.add(soma); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, e = V(Math.cos(a) * 2.4, rnd(-1.2, 0.2), Math.sin(a) * 2.4); g.add(M.Tu([V(0, 0, 0), e.clone().multiplyScalar(0.5).add(V(0, 0.3, 0)), e], 0.05, 0xfb7185)); }
                g.add(M.Tu([V(0, 0, 0), V(0, -1.5, 0), V(0.5, -3, 0.3)], 0.07, 0xfb7185)); const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3, 32, 1, true), new THREE.MeshBasicMaterial(Object.assign({ color: 0x38bdf8, side: 2 }, ADD())));
                cone.position.y = 1.8; cone.rotation.x = Math.PI; const fib = M.Cy(0.08, 0.08, 2, 0x94a3b8); fib.position.y = 3.8; g.add(cone, fib); g.position.y = -0.3; g.userData.cam = 9;
                t.push(s => { const on = Math.sin(s * 3) > 0; cone.material.opacity = on ? 0.35 : 0.04; soma.material.emissiveIntensity = on ? 1 : 0.2; g.rotation.y = s * 0.2; }); },
            connectome(g, t) { for (let k = 0; k < 45; k++) { const a = V(rnd(-2.5, 2.5), rnd(-1.5, 1.5), rnd(-2, 2)), b = V(rnd(-2.5, 2.5), rnd(-1.5, 1.5), rnd(-2, 2)), m = a.clone().add(b).multiplyScalar(0.5).add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)));
                    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3([a, m, b]).getPoints(30)), new THREE.LineBasicMaterial({ color: [0x22d3ee, 0xa78bfa, 0xf472b6, 0xfbbf24][k % 4], transparent: true, opacity: 0.7 }))); }
                g.add(glowSprite(0x6366f1, 8, 0.3)); t.push(s => { g.rotation.y = s * 0.15; }); },
            solar(g, t) { g.add(M.S(0.9, 0xfdb813, { emissiveIntensity: 1 }), glowSprite(0xffa500, 5, 0.8));
                const ms = [[0.2, 1.5, 0x9ca3af, 0.7], [0.3, 2, 0xe6b87d, 0.9], [0.32, 2.6, 0x4f9dff, 1], [0.25, 3.2, 0xef4444, 1.2], [0.6, 4.3, 0xd6a57a, 1.6], [0.5, 5.4, 0xe8d29b, 2], [0.38, 6.4, 0x7dd3fc, 2.4], [0.38, 7.3, 0x3b82f6, 2.8]].map(([r, d, c, sp]) => {
                    const m = M.S(r, c, { emissiveIntensity: 0.1 }); g.add(m); const o = new THREE.Mesh(new THREE.RingGeometry(d - 0.012, d + 0.012, 128), new THREE.MeshBasicMaterial({ color: 0x334155, side: 2 })); o.rotation.x = Math.PI / 2; g.add(o); return [m, d, sp]; });
                const sr = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.2, 64), new THREE.MeshBasicMaterial({ color: 0xe8d29b, side: 2, transparent: true, opacity: 0.7 })); sr.rotation.x = 1.9; ms[5][0].add(sr); g.rotation.x = 0.9; g.userData.cam = 13;
                t.push(s => ms.forEach(([m, d, sp], i) => m.position.set(Math.cos(s / sp * 1.2 + i) * d, 0, Math.sin(s / sp * 1.2 + i) * d))); },
            volcano(g, t) { const cone = M.Cy(0.6, 2.2, 2.6, 0x57534e, { emissive: 0x1c1917, roughness: 1, metalness: 0 }, 32), lava = M.Cy(0.6, 0.6, 0.05, 0xff4500, { emissiveIntensity: 1.2 }, 32); cone.position.y = -0.6; lava.position.y = 0.72; g.add(cone, lava);
                const [p, , pt] = pts3(300, 0xff7a1a, 0.1), v = []; for (let i = 0; i < 300; i++) v.push([rnd(-1.2, 1.2), rnd(0.8, 2.2), rnd(-1.2, 1.2), Math.random()]);
                const sm = glowSprite(0x78716c, 3.5, 0.5), gl = glowSprite(0xff4500, 2.5, 0.8); sm.position.y = 3; gl.position.y = 0.8; g.add(pt, sm, gl); g.userData.cam = 8;
                t.push(s => { for (let i = 0; i < 300; i++) { const u = (s * 0.45 + v[i][3]) % 1; p.set([v[i][0] * u * 2, 0.7 + 4 * v[i][1] * u * (1 - u), v[i][2] * u * 2], i * 3); } pt.geometry.attributes.position.needsUpdate = true; gl.material.opacity = 0.6 + 0.3 * Math.sin(s * 6); }); },
            meteor(g, t) { const earth = M.S(1.8, 0x2563eb, { roughness: 0.8, emissiveIntensity: 0.1 }); g.add(earth, glowSprite(0x60a5fa, 5.2, 0.35));
                const geo = new THREE.IcosahedronGeometry(0.45, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + rnd(-0.18, 0.18); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } geo.computeVertexNormals();
                const ast = solid(geo, 0x78716c, { roughness: 1, metalness: 0, emissive: 0x441b0a }); ast.add(glowSprite(0xff7a1a, 2.2, 0.9)); const boom = glowSprite(0xffffff, 0.1, 0); boom.position.y = 1.8; g.add(ast, boom); g.userData.cam = 9;
                t.push(s => { earth.rotation.y = s * 0.2; const u = (s % 7) / 7; if (u < 0.8) { const k = u / 0.8; ast.visible = true; ast.position.set(7 * (1 - k), 1.8 + 6 * (1 - k), 0); ast.rotation.x = s * 2; boom.material.opacity = 0; } else { const f = (u - 0.8) / 0.2; ast.visible = false; boom.scale.setScalar(0.5 + f * 6); boom.material.opacity = 1 - f; } }); },
            watercycle(g, t) { const sea = M.Cy(3, 3, 0.6, 0x1d4ed8, { transparent: true, opacity: 0.85 }, 48), mt = solid(new THREE.ConeGeometry(1.2, 2, 24), 0x16a34a); sea.position.y = -1.8; mt.position.set(2, -0.7, 0); g.add(sea, mt);
                const sun = M.S(0.5, 0xfdb813, { emissiveIntensity: 1 }); sun.position.set(-3, 2.6, 0); sun.add(glowSprite(0xffa500, 3, 0.8)); g.add(sun);
                const cl = [0, 1, 2].map(i => { const c = new THREE.Group(); [[0, 0, 0.5], [0.5, 0.1, 0.4], [-0.5, 0.1, 0.4]].forEach(([x, y, r]) => { const q = M.S(r, 0xe5e7eb, { emissiveIntensity: 0.3 }); q.position.set(x, y, 0); c.add(q); }); c.position.set(0.6, 1.5, (i - 1) * 1.1); g.add(c); return c; });
                const [p, , pt] = pts3(200, 0x7dd3fc, 0.07), ph = Array.from({ length: 200 }, () => [rnd(-0.6, 0.6), rnd(-1.4, 1.4), Math.random()]); g.add(pt); g.userData.cam = 9;
                t.push(s => { cl.forEach((c, i) => { c.position.x = 0.6 + Math.sin(s * 0.5 + i) * 0.3; }); for (let i = 0; i < 200; i++) { const u = (s * 0.8 + ph[i][2]) % 1; p.set([0.6 + ph[i][0], 1.2 - u * 2.9, ph[i][1]], i * 3); } pt.geometry.attributes.position.needsUpdate = true; }); },
            heart(g, t) { const sh = new THREE.Shape(); sh.moveTo(0, -1.6); sh.bezierCurveTo(-2.2, -0.2, -1.6, 1.6, 0, 0.6); sh.bezierCurveTo(1.6, 1.6, 2.2, -0.2, 0, -1.6);
                const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.25, bevelSegments: 8, curveSegments: 32 }); geo.center(); const h = solid(geo, 0xdc2626, { roughness: 0.35, emissiveIntensity: 0.3 });
                g.add(h, glowSprite(0xff3b3b, 6, 0.35)); t.push(s => { const k = Math.sin(s * 6) > 0.7 ? 1.1 : 1; h.scale.setScalar(h.scale.x + (k - h.scale.x) * 0.3); g.rotation.y = Math.sin(s * 0.5) * 0.7; }); },
            turbine(g, t) { const tw = M.Cy(0.1, 0.22, 4, 0xe5e7eb, { emissiveIntensity: 0.05 }, 16); tw.position.y = -0.5; g.add(tw); const rot = new THREE.Group(); rot.position.set(0, 1.5, 0.35); rot.add(M.S(0.22, 0x94a3b8));
                [0, 1, 2].forEach(i => { const b = M.B(0.14, 1.9, 0.04, 0xf8fafc, { emissiveIntensity: 0.05 }); b.position.y = 1; const a = new THREE.Group(); a.rotation.z = i * 2.094; a.add(b); rot.add(a); }); g.add(rot);
                const gr = M.Cy(5, 5, 0.05, 0x166534, { emissiveIntensity: 0.1 }, 48); gr.position.y = -2.5; g.add(gr); g.userData.cam = 9; t.push(s => { rot.rotation.z = -s * 2; g.rotation.y = Math.sin(s * 0.3) * 0.5; }); },
            // ---- Modelos de la tienda ----
            axolotl(g, t) { const pk = 0xf9a8d4, body = M.S(1, pk, { roughness: 0.6 }), head = M.S(0.75, pk, { roughness: 0.6 }), tail = solid(new THREE.ConeGeometry(0.5, 2.2, 16), pk, { roughness: 0.6 }); body.scale.set(1.7, 0.6, 0.7); head.scale.set(1, 0.75, 1); head.position.set(1.8, 0.05, 0);
                tail.rotation.z = Math.PI / 2; tail.position.set(-2.5, 0, 0); tail.scale.z = 0.4; g.add(body, head, tail); [-0.4, 0.4].forEach(z => { const e = M.S(0.1, 0x111827, { emissiveIntensity: 0 }); e.position.set(2.3, 0.3, z); g.add(e); });
                const gl = []; [-1, 1].forEach(sd => [0, 1, 2].forEach(k => { const gp = new THREE.Group(), c = M.Cy(0.015, 0.06, 0.8, 0xfb7185, {}, 8); c.position.y = 0.4; gp.add(c); gp.position.set(1.55, 0.25, sd * 0.65); gp.rotation.x = sd * (0.5 + k * 0.4); g.add(gp); gl.push([gp, k]); }));
                [[0.9, 1], [0.9, -1], [-0.8, 1], [-0.8, -1]].forEach(([x, z]) => { const l = M.Cy(0.1, 0.13, 0.7, pk, {}, 10); l.position.set(x, -0.5, z * 0.65); l.rotation.x = z * 0.4; g.add(l); });
                g.userData.cam = 7; t.push(s => { gl.forEach(([gp, k]) => { gp.rotation.z = 0.25 * Math.sin(s * 5 + k); }); tail.rotation.y = Math.sin(s * 3) * 0.3; g.rotation.y = Math.sin(s * 0.5) * 0.6; }); },
            jellyfish(g, t) { const bell = new THREE.Mesh(new THREE.SphereGeometry(1.5, 48, 24, 0, 6.283, 0, 1.7), new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x7c3aed, emissiveIntensity: 0.6, transparent: true, opacity: 0.55, side: 2, roughness: 0.2 })); g.add(bell, glowSprite(0xc084fc, 6, 0.5));
                const ts = []; for (let i = 0; i < 14; i++) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array(20).fill(V(0, 0, 0))), new THREE.LineBasicMaterial({ color: i % 2 ? 0xf0abfc : 0x818cf8 })); g.add(l); ts.push([i / 14 * 6.283, i % 2 ? 1.1 : 0.5, l]); } g.userData.cam = 8;
                t.push(s => { const pu = 1 + 0.12 * Math.sin(s * 2.5); bell.scale.set(pu, 1 / pu, pu); ts.forEach(([a, r, l]) => { const p = l.geometry.attributes.position; for (let j = 0; j < 20; j++) p.setXYZ(j, Math.cos(a) * r + Math.sin(s * 2 + j * 0.4 + a) * 0.02 * j, -0.1 - j * 0.17, Math.sin(a) * r + Math.cos(s * 2 + j * 0.4) * 0.015 * j); p.needsUpdate = true; }); g.position.y = Math.sin(s * 1.2) * 0.3; }); },
            tardigrade(g, t) { const sg = [0.6, 0.78, 0.8, 0.75, 0.6].map((r, i) => { const m = M.S(r, 0xd6b88f, { roughness: 0.8, emissiveIntensity: 0.1 }); m.position.x = 1.5 - i * 0.8; m.scale.y = 0.85; g.add(m); return m; }), lg = [];
                [1, 2, 3, 4].forEach(i => [-1, 1].forEach(sd => { const l = M.Cy(0.1, 0.14, 0.7, 0xbfa07a, {}, 10); l.position.set(1.5 - i * 0.8, -0.75, sd * 0.55); l.rotation.x = sd * 0.4; g.add(l); lg.push([l, i, sd]); }));
                const mo = M.S(0.16, 0x3f2d1a, { emissiveIntensity: 0 }); mo.position.set(2.05, -0.05, 0); g.add(mo); g.userData.cam = 7;
                t.push(s => { lg.forEach(([l, i, sd]) => { l.rotation.z = Math.sin(s * 5 + i * 1.2 + (sd > 0 ? 0 : 3.14)) * 0.5; }); sg.forEach((m, i) => { m.position.y = Math.sin(s * 2.5 + i * 0.6) * 0.06; }); g.rotation.y = s * 0.35; }); },
            nautilus(g, t) { for (let i = 0; i < 70; i++) { const a = i * 0.18, R = 0.1 * Math.exp(0.2 * a), m = M.S(R * 0.58, i % 7 < 2 ? 0xb45309 : 0xfde8c8, { roughness: 0.4 }); m.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); g.add(m); }
                const a = 69 * 0.18, R = 0.1 * Math.exp(0.2 * a), tg = new THREE.Group(), tl = []; tg.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); tg.rotation.z = a;
                for (let k = 0; k < 9; k++) { const c = M.Cy(0.03, 0.06, 0.9, 0xf59e0b, {}, 8); c.position.set((k - 4) * 0.07, 0.55, ((k % 3) - 1) * 0.18); tg.add(c); tl.push(c); } g.add(tg); g.position.set(-0.3, -0.5, 0);
                t.push(s => { tl.forEach((c, k) => { c.rotation.z = Math.sin(s * 3 + k) * 0.2; }); g.rotation.y = s * 0.4; }); },
            crystal(g, t) { [[0, 0, 0, 2.4, 0], [0.7, -0.2, 0.3, 1.7, 0.3], [-0.7, -0.3, 0.2, 1.5, -0.35], [0.2, -0.3, -0.7, 1.3, 0.2], [-0.3, -0.4, -0.6, 1.1, -0.2]].forEach(([x, y, z, h, tl]) => {
                    const c = M.Cy(0.35, 0.35, h, 0xa78bfa, { transparent: true, opacity: 0.75, roughness: 0.1, emissiveIntensity: 0.5 }, 6), tip = solid(new THREE.ConeGeometry(0.35, 0.6, 6), 0xc4b5fd, { transparent: true, opacity: 0.85, emissiveIntensity: 0.6 });
                    tip.position.y = h / 2 + 0.3; c.add(tip); c.position.set(x, y + h / 2 - 1.2, z); c.rotation.z = tl; g.add(c); }); g.add(glowSprite(0xa78bfa, 6, 0.4)); t.push(s => { g.rotation.y = s * 0.4; }); }
        };

        let activeThreeCleanup = null;
        let pendingThreeInitTimeout = null;
        function disposeQuizCooldownTimers() {
            Object.keys(stageTimerIntervals).forEach(key => {
                if (stageTimerIntervals[key]) clearInterval(stageTimerIntervals[key]);
                delete stageTimerIntervals[key];
            });
        }
        function disposeActiveThreeSimulation() {
            if (pendingThreeInitTimeout) clearTimeout(pendingThreeInitTimeout);
            pendingThreeInitTimeout = null;
            disposeQuizCooldownTimers();
            if (activeThreeAnimation) cancelAnimationFrame(activeThreeAnimation);
            activeThreeAnimation = null;
            if (activeThreeCleanup) { try { activeThreeCleanup(); } catch (error) { console.warn('Three.js cleanup:', error); } }
            activeThreeCleanup = null;
        }

        function init3DSimulation(article, boxId = 'canvas-3d-container') {
            const box = document.getElementById(boxId);
            if (!box || !article || typeof article !== 'object') return;
            disposeActiveThreeSimulation();
            box.innerHTML = '';
            if (!window.THREE || typeof THREE.WebGLRenderer !== 'function') {
                box.textContent = 'No se pudo cargar el motor 3D. Comprueba tu conexión e inténtalo de nuevo.';
                return;
            }
            box.style.touchAction = window.matchMedia('(pointer: coarse)').matches ? 'pan-y' : 'none';
            box.style.cursor = 'grab';
            const w = () => box.clientWidth || 600, h = () => box.clientHeight || 360;
            let renderer;
            try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' }); }
            catch (e) { box.innerHTML = '<p class="p-6 text-xs text-rose-300">Tu navegador no pudo iniciar WebGL (aceleración 3D).</p>'; return; }
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.matchMedia('(max-width: 767px)').matches ? 1.5 : 2)); renderer.setSize(w(), h());
            renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
            renderer.setClearColor(0x060913, 1); box.appendChild(renderer.domElement);
            const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, w() / h(), 0.1, 200);
            scene.add(new THREE.HemisphereLight(0x8fb8ff, 0x1a1030, 0.9));
            const key = new THREE.PointLight(0xffffff, 1.6, 60); key.position.set(6, 6, 8); scene.add(key);
            const rim = new THREE.PointLight(0x8b5cf6, 1.4, 60); rim.position.set(-7, -3, -6); scene.add(rim);
            { const n = 1200, p = new Float32Array(n * 3);
              for (let i = 0; i < n; i++) { const r = rnd(30, 70), t = rnd(0, 6.283), f = Math.acos(rnd(-1, 1)); p[i*3] = r * Math.sin(f) * Math.cos(t); p[i*3+1] = r * Math.cos(f); p[i*3+2] = r * Math.sin(f) * Math.sin(t); }
              const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
              scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.15, transparent: true, opacity: 0.8 }))); }
            const group = new THREE.Group(); scene.add(group);
            const ticks = [], T = article.simType || 'blackhole';
            if (SIMS[T]) SIMS[T](group, ticks, camera);

            if (T === 'blackhole') {
                group.add(solid(new THREE.SphereGeometry(1, 64, 64), 0x000000, { emissive: 0x000000, metalness: 0, roughness: 1 }));
                const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d'), g = x.createRadialGradient(256, 256, 0, 256, 256, 256);
                [[0.31, 'rgba(255,255,255,0)'], [0.35, 'rgba(255,240,200,1)'], [0.5, 'rgba(255,160,40,.9)'], [0.75, 'rgba(200,50,20,.45)'], [1, 'rgba(120,20,60,0)']].forEach(q => g.addColorStop(q[0], q[1]));
                x.fillStyle = g; x.fillRect(0, 0, 512, 512);
                const disk = new THREE.Mesh(new THREE.RingGeometry(1.2, 3.8, 128), new THREE.MeshBasicMaterial(Object.assign({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide }, ADD())));
                disk.rotation.x = Math.PI / 2.3; group.add(disk, glowSprite(0xff9a3c, 9, 0.5));
                const lens = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.04, 16, 128), new THREE.MeshBasicMaterial({ color: 0xffc878 })); group.add(lens);
                const n = 500, pos = new Float32Array(n * 3), rr = [], ph = [], zz = [];
                for (let i = 0; i < n; i++) { rr.push(rnd(1.5, 3.6)); ph.push(rnd(0, 6.283)); zz.push(rnd(-0.06, 0.06)); }
                const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
                const pts = new THREE.Points(geo, new THREE.PointsMaterial(Object.assign({ color: 0xffd9a0, size: 0.05, opacity: 0.85 }, ADD()))); pts.rotation.x = disk.rotation.x; group.add(pts);
                ticks.push(t => { lens.quaternion.copy(camera.quaternion); disk.rotation.z = t * 0.25;
                    for (let i = 0; i < n; i++) { const a = ph[i] + t * 1.6 / Math.pow(rr[i], 1.5); pos[i*3] = Math.cos(a) * rr[i]; pos[i*3+1] = Math.sin(a) * rr[i]; pos[i*3+2] = zz[i]; }
                    geo.attributes.position.needsUpdate = true; });
            } else if (T === 'quantum') {
                const A = solid(new THREE.SphereGeometry(0.8, 64, 64), 0x06b6d4), B = solid(new THREE.SphereGeometry(0.8, 64, 64), 0x8b5cf6);
                A.position.x = -2.4; B.position.x = 2.4; group.add(A, B);
                [[A, 0x06b6d4], [B, 0x8b5cf6]].forEach(([m, c]) => { m.add(glowSprite(c, 4.2, 0.7));
                    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.3 + i * 0.2, 0.012, 8, 100), new THREE.MeshBasicMaterial({ color: c })); r.rotation.set(i * 1.05, i * 0.6, 0); m.add(r); ticks.push(t => { r.rotation.z = t * (0.6 + i * 0.3); }); } });
                const N = 90, bp = new Float32Array(N * 3), bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
                group.add(new THREE.Points(bg, new THREE.PointsMaterial(Object.assign({ color: 0x7dd3fc, size: 0.07 }, ADD()))));
                ticks.push(t => { for (let i = 0; i < N; i++) { const u = i / (N - 1), e = Math.sin(u * Math.PI) * 0.35; bp[i*3] = -2.4 + u * 4.8; bp[i*3+1] = Math.sin(u * 18 + t * 4) * e; bp[i*3+2] = Math.cos(u * 18 + t * 4) * e; }
                    bg.attributes.position.needsUpdate = true; A.scale.setScalar(1 + Math.sin(t * 3) * 0.05); B.scale.setScalar(1 + Math.sin(t * 3 + Math.PI) * 0.05); });
            } else if (T === 'dna') {
                const N = 44, pa = [], pb = [];
                for (let i = 0; i < N; i++) { const y = (i - N / 2) * 0.16, a = i * 0.42; pa.push(new THREE.Vector3(Math.cos(a) * 1.1, y, Math.sin(a) * 1.1)); pb.push(new THREE.Vector3(Math.cos(a + Math.PI) * 1.1, y, Math.sin(a + Math.PI) * 1.1)); }
                [[pa, 0x10b981], [pb, 0x38bdf8]].forEach(([p, c]) => group.add(solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 200, 0.07, 12, false), c)));
                const cols = [0xf59e0b, 0xf43f5e, 0xa78bfa, 0x22d3ee];
                for (let i = 0; i < N; i++) { const a = pa[i], b = pb[i], c = cols[i % 4];
                    const rung = solid(new THREE.CylinderGeometry(0.035, 0.035, a.distanceTo(b), 10), c); rung.position.copy(a).lerp(b, 0.5);
                    rung.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); group.add(rung);
                    [a, b].forEach(q => { const sp = solid(new THREE.SphereGeometry(0.11, 20, 20), c); sp.position.copy(q); group.add(sp); }); }
                group.add(glowSprite(0x10b981, 7, 0.25)); ticks.push(t => { group.rotation.y = t * 0.4; });
            } else if (T === 'neural') {
                const P = [], E = [], lp = [];
                for (let i = 0; i < 55; i++) { const v = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(1, 2.4)); P.push(v);
                    const n = solid(new THREE.SphereGeometry(rnd(0.06, 0.14), 16, 16), 0xf43f5e, { emissiveIntensity: 0.8 }); n.position.copy(v); group.add(n);
                    if (i % 4 === 0) { const g = glowSprite(0xf43f5e, 0.8, 0.8); g.position.copy(v); group.add(g); } }
                P.forEach((a, i) => P.forEach((b, j) => { if (j > i && a.distanceTo(b) < 1.15) { E.push([a, b]); lp.push(a.x, a.y, a.z, b.x, b.y, b.z); } }));
                const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
                group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.45 })));
                const pulses = E.slice(0, 30).map(e => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfde68a })); group.add(m); return { m, e, s: rnd(0, 1), v: rnd(0.4, 0.9) }; });
                ticks.push(t => { pulses.forEach(p => p.m.position.lerpVectors(p.e[0], p.e[1], (p.s + t * p.v) % 1)); group.rotation.y = t * 0.1; });
            } else if (T === 'galaxy') {
                const n = 7000, p = new Float32Array(n * 3), c = new Float32Array(n * 3), ci = new THREE.Color(0xffd08a), co = new THREE.Color(0x4f7cff);
                for (let i = 0; i < n; i++) { const r = Math.pow(Math.random(), 0.6) * 4.2, a = r * 1.6 + (i % 3) * 2.094 + rnd(-0.25, 0.25) * (1 + r * 0.2);
                    p[i*3] = Math.cos(a) * r; p[i*3+1] = rnd(-0.12, 0.12) * (5 - r) / 2; p[i*3+2] = Math.sin(a) * r; const k = ci.clone().lerp(co, r / 4.2); c.set([k.r, k.g, k.b], i * 3); }
                const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
                const pts = new THREE.Points(g, new THREE.PointsMaterial(Object.assign({ size: 0.045, vertexColors: true }, ADD())));
                group.add(pts, glowSprite(0xffc070, 3.5, 0.9)); group.rotation.x = 0.6; ticks.push(t => { pts.rotation.y = t * 0.12; });
            } else if (T === 'atom') {
                for (let i = 0; i < 10; i++) { const sp = solid(new THREE.SphereGeometry(0.28, 32, 32), i % 2 ? 0xf43f5e : 0x60a5fa); sp.position.set(rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(-0.3, 0.3)); group.add(sp); }
                group.add(glowSprite(0xfb7185, 2.6, 0.8)); const els = [];
                [0, 1, 2].forEach(i => { const o = new THREE.Group(); o.rotation.set(i * Math.PI / 3, i * Math.PI / 5, i * 0.4); group.add(o);
                    o.add(new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.012, 8, 128), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.6 })));
                    const e = solid(new THREE.SphereGeometry(0.13, 20, 20), 0xfbbf24); e.add(glowSprite(0xfbbf24, 1, 1)); o.add(e); els.push([e, 1 + i * 0.35, i]); });
                ticks.push(t => els.forEach(([e, v, i]) => e.position.set(Math.cos(t * v + i) * 2.4, Math.sin(t * v + i) * 2.4, 0)));
            } else if (T === 'wave') {
                const grid = new THREE.GridHelper(10, 20, 0x334155, 0x1e293b); grid.position.y = -2.2; group.add(grid);
                const M = 160, ls = [0x06b6d4, 0x8b5cf6, 0x10b981, 0xf59e0b].map((c, k) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(M * 3), 3));
                    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: c })); l.position.y = (k - 1.5); const gl = glowSprite(c, 0.9, 1); l.add(gl); l.userData.gl = gl; group.add(l); return l; });
                ticks.push(t => ls.forEach((l, k) => { const a = l.geometry.attributes.position; let y = 0;
                    for (let i = 0; i < M; i++) { const x = (i / (M - 1) - 0.5) * 8; y = Math.sin(x * (0.8 + k * 0.7) - t * (1 + k * 0.5)) * (0.55 - k * 0.08); a.setXYZ(i, x, y, 0); }
                    a.needsUpdate = true; l.userData.gl.position.set(4, y, 0); }));
            }

            const base = group.userData.cam || { wave: 10, dna: 11, galaxy: 11 }[T] || 8.5;
            let th = 0.6, ph = 1.25, rad = base, tr = base, drag = false, lx = 0, ly = 0;
            const el = renderer.domElement;
            el.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; ly = e.clientY; el.setPointerCapture(e.pointerId); box.style.cursor = 'grabbing'; });
            el.addEventListener('pointermove', e => { if (!drag) return; th -= (e.clientX - lx) * 0.006; ph = Math.max(0.2, Math.min(2.9, ph - (e.clientY - ly) * 0.006)); lx = e.clientX; ly = e.clientY; });
            el.addEventListener('pointerup', () => { drag = false; box.style.cursor = 'grab'; });
            el.addEventListener('pointercancel', () => { drag = false; box.style.cursor = 'grab'; });
            el.addEventListener('wheel', e => { e.preventDefault(); tr = Math.max(4, Math.min(26, tr + e.deltaY * 0.01)); }, { passive: false });
            el.addEventListener('dblclick', () => { tr = base; ph = 1.25; });
            const pts2 = {};
            el.addEventListener('touchmove', e => { if (e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pts2.d) tr = Math.max(4, Math.min(26, tr - (d - pts2.d) * 0.03)); pts2.d = d; } }, { passive: true });
            el.addEventListener('touchend', () => { pts2.d = 0; });
            const resizeHandler = () => {
                if (!box.isConnected || box.offsetParent === null) return;
                camera.aspect = w() / h(); camera.updateProjectionMatrix(); renderer.setSize(w(), h());
            };
            window.addEventListener('resize', resizeHandler, { passive: true });
            const clock = new THREE.Clock();
            let disposed = false;
            const disposeTree = object => {
                object.traverse(node => {
                    if (node.geometry && typeof node.geometry.dispose === 'function') node.geometry.dispose();
                    const materials = Array.isArray(node.material) ? node.material : (node.material ? [node.material] : []);
                    materials.forEach(material => {
                        Object.values(material).forEach(value => {
                            if (value && value.isTexture && typeof value.dispose === 'function') value.dispose();
                        });
                        if (typeof material.dispose === 'function') material.dispose();
                    });
                });
            };
            activeThreeCleanup = () => {
                if (disposed) return;
                disposed = true;
                window.removeEventListener('resize', resizeHandler);
                document.removeEventListener('visibilitychange', visibilityHandler);
                disposeTree(scene);
                renderer.dispose();
                if (renderer.domElement && renderer.domElement.parentNode === box) renderer.domElement.remove();
            };
            const loop = () => {
                if (disposed || !box.isConnected || box.offsetParent === null || document.hidden) {
                    activeThreeAnimation = null;
                    return;
                }
                activeThreeAnimation = requestAnimationFrame(loop);
                const t = clock.getElapsedTime(); if (!drag) th += 0.0035;
                rad += (tr - rad) * 0.08;
                camera.position.set(rad * Math.sin(ph) * Math.sin(th), rad * Math.cos(ph), rad * Math.sin(ph) * Math.cos(th)); camera.lookAt(0, 0, 0);
                ticks.forEach(f => f(t)); renderer.render(scene, camera);
            };
            const visibilityHandler = () => {
                if (!document.hidden && !disposed && activeThreeAnimation === null && box.isConnected && box.offsetParent !== null) loop();
            };
            document.addEventListener('visibilitychange', visibilityHandler);
            loop();
        }

        function renderQuizStage(article, stageNum) {
            const wrapper = document.getElementById('quiz-stage-body');
            if (!wrapper || !article || !article.stages || ![1, 2, 3].includes(Number(stageNum))) return;
            stageNum = Number(stageNum);
            const stageData = article.stages[`stage${stageNum}`];
            if (!stageData || typeof stageData !== 'object') {
                wrapper.textContent = 'Este nivel no contiene datos válidos.';
                showToast('No se pudo abrir el nivel porque faltan datos.', 'error');
                return;
            }
            window.stageStartedAt = Date.now();
            currentQuizStage = stageNum;

            [1, 2, 3].forEach(num => {
                const btn = document.getElementById(`stage-btn-${num}`);
                if (btn) {
                    btn.className = num === stageNum ? 'p-3 rounded-2xl bg-space-800 border-2 border-cyan-400 text-left transition-all' : 'p-3 rounded-2xl bg-space-900 border border-gray-800 text-left transition-all opacity-60';
                }
            });

            const cooldownKey = `stage_cooldown_${currentUser ? currentUser.email : 'anon'}_${article.id}_s${stageNum}`;
            const cooldownVal = store.getItem(cooldownKey);
            let remainingSec = 0;
            if (cooldownVal) {
                const expireTime = parseInt(cooldownVal);
                if (!isNaN(expireTime) && expireTime > Date.now()) {
                    remainingSec = Math.ceil((expireTime - Date.now()) / 1000);
                } else {
                    store.removeItem(cooldownKey);
                }
            }

            if (stageData.type === 'true_false') {
                wrapper.innerHTML = `
                    <div class="bg-space-900/90 p-6 rounded-3xl border border-emerald-500/30 space-y-6">
                        <h4 class="text-lg font-bold text-white">"${esc(stageData.statement || '')}"</h4>
                        <div id="tf-action-buttons" class="grid grid-cols-2 gap-4 ${remainingSec > 0 ? 'hidden' : ''}">
                            <button onclick="evaluateTrueFalse(true)" class="py-4 rounded-2xl bg-emerald-500/20 text-emerald-300 font-bold hover:bg-emerald-500/35 transition-all">VERDADERO</button>
                            <button onclick="evaluateTrueFalse(false)" class="py-4 rounded-2xl bg-rose-500/20 text-rose-300 font-bold hover:bg-rose-500/35 transition-all">FALSO</button>
                        </div>
                        <div id="stage-cooldown-box-1" class="${remainingSec > 0 ? '' : 'hidden'} p-4 rounded-2xl bg-amber-500/10 text-amber-300 text-center font-bold">
                            Intento fallido. Espera <span id="timer-seconds-1">${remainingSec}</span>s para reintentar.
                        </div>
                        <div id="stage1-feedback" class="hidden p-4 rounded-2xl border text-xs"></div>
                    </div>`;
                if (remainingSec > 0) startCooldownTimer(article.id, 1, remainingSec);
            } else if (stageData.type === 'image_select') {
                let opts = '';
                shuffle(stageData.options).forEach((opt) => {
                    opts += `<div onclick="evaluateImageSelect(${opt.id})" class="glass-card p-4 rounded-2xl cursor-pointer hover:border-cyan-400 text-center space-y-2">${opt.img ? imgBox(opt.img, opt.title, 'h-28 w-full rounded-xl') : `<div class="h-28 w-full rounded-xl bg-gradient-to-br from-space-700 to-space-900 flex items-center justify-center text-cyan-400 text-4xl"><i class="fa-solid ${esc(opt.icon || 'fa-flask')}"></i></div>`}<p class="text-xs text-white font-semibold">${esc(opt.title || '')}</p></div>`;
                });
                wrapper.innerHTML = `
                    <div class="bg-space-900/90 p-6 rounded-3xl border border-cyan-500/30 space-y-6">
                        <h4 class="text-base font-bold text-white">${esc(stageData.question || '')}</h4>
                        <div id="img-action-buttons" class="grid grid-cols-1 sm:grid-cols-3 gap-4 ${remainingSec > 0 ? 'hidden' : ''}">${opts}</div>
                        <div id="stage-cooldown-box-2" class="${remainingSec > 0 ? '' : 'hidden'} p-4 rounded-2xl bg-amber-500/10 text-amber-300 text-center font-bold">
                            Intento fallido. Espera <span id="timer-seconds-2">${remainingSec}</span>s para reintentar.
                        </div>
                        <div id="stage2-feedback" class="hidden p-4 rounded-2xl border text-xs"></div>
                    </div>`;
                if (remainingSec > 0) startCooldownTimer(article.id, 2, remainingSec);
            } else {
                let seqOpts = '';
                shuffle(stageData.options).forEach((opt) => {
                    seqOpts += `<div onclick="evaluateSequenceSelect(${opt.id})" class="p-4 rounded-xl bg-space-950 border border-gray-800 hover:border-violet-400 cursor-pointer text-xs font-semibold text-gray-200 transition-all">${esc(opt.label || '')}</div>`;
                });
                wrapper.innerHTML = `
                    <div class="bg-space-900/90 p-6 rounded-3xl border border-violet-500/30 space-y-6">
                        <h4 class="text-base font-bold text-white">${esc(stageData.title || '')}</h4>
                        <p class="text-xs text-gray-400">${esc(stageData.instructions || '')}</p>
                        <div id="seq-action-buttons" class="${remainingSec > 0 ? 'hidden' : ''} space-y-3">
                            ${seqOpts}
                        </div>
                        <div id="stage-cooldown-box-3" class="${remainingSec > 0 ? '' : 'hidden'} p-4 rounded-2xl bg-amber-500/10 text-amber-300 text-center font-bold">
                            Intento fallido. Espera <span id="timer-seconds-3">${remainingSec}</span>s para reintentar.
                        </div>
                        <div id="stage3-feedback" class="hidden p-4 rounded-2xl border text-xs"></div>
                    </div>`;
                if (remainingSec > 0) startCooldownTimer(article.id, 3, remainingSec);
            }
            if (currentUser && currentUser.done[article.id + '_' + stageNum]) { // nivel ya superado: sin reintentos ni penalizaciones
                ['tf-action-buttons', 'img-action-buttons', 'seq-action-buttons', `stage-cooldown-box-${stageNum}`].forEach(i => document.getElementById(i)?.classList.add('hidden'));
                const fb = document.getElementById(`stage${stageNum}-feedback`);
                if (fb) { fb.classList.remove('hidden'); fb.className = 'p-4 rounded-xl bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'; fb.innerText = '✓ Nivel ya superado. Sus tokens ya fueron cobrados.'; }
            }
        }

        async function handleRemoteQuizStageAttempt(stageNum, answerValue, localIsCorrect, explanationText, actionButtonsId, feedbackId) {
            const fb = document.getElementById(feedbackId);
            if (activeArticle.fromSupabase) {
                try {
                    const { data, error } = await NexusBackend.client.functions.invoke('award-community-stage', {
                        body: { quizId: activeArticle.id, stageNumber: stageNum, answer: answerValue }
                    });
                    if (error || !data) {
                        showToast('No se pudo validar tu respuesta con Supabase.', 'error');
                        return;
                    }
                    if (!data.success) {
                        if (data.code === 'incorrect_answer') {
                            fb?.classList.add('hidden');
                            triggerStageCooldown(activeArticle.id, stageNum);
                        } else if (data.code === 'rate_limited') {
                            showToast('Demasiados intentos. Espera un minuto.', 'error');
                        } else if (data.code === 'previous_stage_required') {
                            showToast('Supera primero el nivel anterior.', 'error');
                        } else {
                            showToast('No se pudo completar el nivel.', 'error');
                        }
                        return;
                    }
                    await NexusBackend.hydrateCurrentUser();
                    await NexusBackend.client.rpc('record_nexus_client_event', { p_event: 'sync' }).then(res => {
                        if (res && res.data && res.data.new_achievements) NexusBackend.showNewAchievements(res.data.new_achievements);
                    });
                    await NexusBackend.hydrateCurrentUser();
                    updateUI();
                    const rewardMsg = data.already_completed
                        ? 'Ya habías superado este nivel: sin tokens extra.'
                        : (Number(data.reward_tokens) > 0
                            ? `+${data.reward_tokens} Tokens añadidos.`
                            : 'Eres el autor de este quiz: no genera tokens.');
                    if (fb) {
                        fb.classList.remove('hidden');
                        fb.className = 'p-4 rounded-xl bg-emerald-500/10 text-emerald-300 border border-emerald-500/30';
                        fb.innerText = `${stageNum === 3 ? '¡Protocolo completado con éxito!' : '¡Correcto!'} ${cleanExp(explanationText)} ${rewardMsg}`;
                    }
                    document.getElementById(actionButtonsId)?.classList.add('hidden');
                } catch (err) {
                    console.error('NEXUS award-community-stage error:', err);
                    showToast('Error al conectar con el servidor de recompensas.', 'error');
                }
                return;
            }

            if (!localIsCorrect) {
                fb?.classList.add('hidden');
                triggerStageCooldown(activeArticle.id, stageNum);
                NexusBackend.client.rpc('record_nexus_client_event', { p_event: 'fail' }).catch(() => {});
                return;
            }

            try {
                const { data, error } = await NexusBackend.client.rpc('complete_official_quiz_stage', {
                    p_article_id: activeArticle.id,
                    p_stage_number: stageNum
                });
                if (error || !data || !data.success) {
                    showToast('No se pudo registrar el progreso en Supabase.', 'error');
                    return;
                }
                await NexusBackend.hydrateCurrentUser();
                updateUI();
                NexusBackend.showNewAchievements(data.new_achievements);
                const rewardMsg = data.already_completed
                    ? 'Ya habías superado este nivel: sin tokens extra.'
                    : `+${data.reward_tokens} Tokens añadidos (x${data.multiplier || rankInfo(currentUser.rank).mult}).`;
                if (fb) {
                    fb.classList.remove('hidden');
                    fb.className = 'p-4 rounded-xl bg-emerald-500/10 text-emerald-300 border border-emerald-500/30';
                    fb.innerText = `${stageNum === 3 ? '¡Protocolo completado con éxito!' : '¡Correcto!'} ${cleanExp(explanationText)} ${rewardMsg}`;
                }
                document.getElementById(actionButtonsId)?.classList.add('hidden');
            } catch (err) {
                console.error('NEXUS complete_official_quiz_stage error:', err);
                showToast('Error al guardar el progreso en Supabase.', 'error');
            }
        }

        function evaluateTrueFalse(selection) {
            if (!currentUser) { openAuthModal('login'); return; }
            const stage = activeArticle.stages.stage1;
            if (window.NexusBackend && NexusBackend.isReady()) {
                handleRemoteQuizStageAttempt(1, Boolean(selection), selection === stage.correctAnswer, stage.explanation, 'tf-action-buttons', 'stage1-feedback');
                return;
            }
            const fb = document.getElementById('stage1-feedback');
            fb.classList.remove('hidden');
            if (selection === stage.correctAnswer) {
                fb.className = 'p-4 rounded-xl bg-emerald-500/10 text-emerald-300 border border-emerald-500/30';
                fb.innerText = `¡Correcto! ${cleanExp(stage.explanation)} ` + awardStage(1);
                document.getElementById('tf-action-buttons')?.classList.add('hidden');
            } else {
                fb.classList.add('hidden'); // el aviso "Intento fallido" lo muestra el cuadro de espera
                triggerStageCooldown(activeArticle.id, 1);
            }
        }

        function evaluateImageSelect(id) {
            if (!currentUser) { openAuthModal('login'); return; }
            const stage = activeArticle.stages.stage2;
            if (window.NexusBackend && NexusBackend.isReady()) {
                handleRemoteQuizStageAttempt(2, Number(id), id === stage.correct, stage.explanation, 'img-action-buttons', 'stage2-feedback');
                return;
            }
            const fb = document.getElementById('stage2-feedback');
            fb.classList.remove('hidden');
            if (id === stage.correct) {
                fb.className = 'p-4 rounded-xl bg-emerald-500/10 text-emerald-300 border border-emerald-500/30';
                fb.innerText = `¡Correcto! ${cleanExp(stage.explanation)} ` + awardStage(2);
                document.getElementById('img-action-buttons')?.classList.add('hidden');
            } else {
                fb.classList.add('hidden'); // el aviso "Intento fallido" lo muestra el cuadro de espera
                triggerStageCooldown(activeArticle.id, 2);
            }
        }

        function evaluateSequenceSelect(id) {
            if (!currentUser) { openAuthModal('login'); return; }
            const stage = activeArticle.stages.stage3;
            if (window.NexusBackend && NexusBackend.isReady()) {
                handleRemoteQuizStageAttempt(3, Number(id), id === stage.correct, stage.explanation, 'seq-action-buttons', 'stage3-feedback');
                return;
            }
            const fb = document.getElementById('stage3-feedback');
            fb.classList.remove('hidden');
            if (id === stage.correct) {
                fb.className = 'p-4 rounded-xl bg-emerald-500/10 text-emerald-300 border border-emerald-500/30';
                fb.innerText = `¡Protocolo completado con éxito! ${cleanExp(stage.explanation)} ` + awardStage(3);
                document.getElementById('seq-action-buttons')?.classList.add('hidden');
            } else {
                fb.classList.add('hidden'); // el aviso "Intento fallido" lo muestra el cuadro de espera
                triggerStageCooldown(activeArticle.id, 3);
            }
        }

        const COOLDOWN_SEC = 15; // segundos de espera tras fallar un quiz
        function triggerStageCooldown(articleId, stageNum) {
            if (currentUser) { currentUser.fails = (currentUser.fails || 0) + 1; saveUserToStorage(); }
            const cooldownKey = `stage_cooldown_${currentUser ? currentUser.email : 'anon'}_${articleId}_s${stageNum}`;
            const expireTime = Date.now() + COOLDOWN_SEC * 1000;
            store.setItem(cooldownKey, expireTime);

            const actionBtnsId = stageNum === 1 ? 'tf-action-buttons' : (stageNum === 2 ? 'img-action-buttons' : 'seq-action-buttons');
            const cooldownBoxId = `stage-cooldown-box-${stageNum}`;

            document.getElementById(actionBtnsId)?.classList.add('hidden');
            const cBox = document.getElementById(cooldownBoxId);
            if (cBox) {
                cBox.classList.remove('hidden');
                const span = document.getElementById(`timer-seconds-${stageNum}`);
                if (span) span.innerText = COOLDOWN_SEC;
            }

            startCooldownTimer(articleId, stageNum, COOLDOWN_SEC);
        }

        function startCooldownTimer(articleId, stageNum, durationSec) {
            const timerSpanId = `timer-seconds-${stageNum}`;
            const cooldownBoxId = `stage-cooldown-box-${stageNum}`;
            const actionBtnsId = stageNum === 1 ? 'tf-action-buttons' : (stageNum === 2 ? 'img-action-buttons' : 'seq-action-buttons');

            let timeLeft = durationSec;
            if (stageTimerIntervals[stageNum]) clearInterval(stageTimerIntervals[stageNum]);

            stageTimerIntervals[stageNum] = setInterval(() => {
                timeLeft--;
                const span = document.getElementById(timerSpanId);
                if (span) span.innerText = timeLeft;

                if (timeLeft <= 0) {
                    clearInterval(stageTimerIntervals[stageNum]);
                    store.removeItem(`stage_cooldown_${currentUser ? currentUser.email : 'anon'}_${articleId}_s${stageNum}`);
                    document.getElementById(cooldownBoxId)?.classList.add('hidden');
                    document.getElementById(actionBtnsId)?.classList.remove('hidden');
                    const fb = document.getElementById(`stage${stageNum}-feedback`);
                    if (fb) fb.classList.add('hidden');
                }
            }, 1000);
        }

        function switchQuizStage(stageNum) {
            if (!activeArticle || ![1, 2, 3].includes(Number(stageNum))) return;
            stageNum = Number(stageNum);
            if (stageNum > 1) {
                if (!currentUser) { openAuthModal('login'); return; }
                if (!currentUser.done[activeArticle.id + '_' + (stageNum - 1)]) {
                    showToast('Supera primero el nivel ' + (stageNum - 1) + '.', 'error'); return;
                }
            }
            renderQuizStage(activeArticle, stageNum);
        }

        function navigateTo(sec) {
            if (sec !== 'article-detail') disposeActiveThreeSimulation();
            document.getElementById('sec-home').classList.add('hidden');
            document.getElementById('sec-memberships').classList.add('hidden');
            document.getElementById('sec-community').classList.add('hidden');
            document.getElementById('sec-ranking').classList.add('hidden');
            document.getElementById('sec-social').classList.add('hidden');
            document.getElementById('sec-article-detail').classList.add('hidden');
            document.getElementById('sec-shop').classList.add('hidden');
            if (sec === 'ranking') { document.getElementById('sec-ranking').classList.remove('hidden'); renderLeaderboard(); }
            if (sec === 'social') { document.getElementById('sec-social').classList.remove('hidden'); renderSocialSection(); }
            if (sec === 'shop') { document.getElementById('sec-shop').classList.remove('hidden'); shopEnter(); }
            if (sec === 'home') document.getElementById('sec-home').classList.remove('hidden');
            if (sec === 'memberships') document.getElementById('sec-memberships').classList.remove('hidden');
            if (sec === 'community') { document.getElementById('sec-community').classList.remove('hidden'); renderCommunity(); setCommunityView(communityView); }
            if (sec === 'article-detail') {
                document.getElementById('sec-article-detail').classList.remove('hidden');
                if (pendingThreeInitTimeout) clearTimeout(pendingThreeInitTimeout);
                pendingThreeInitTimeout = setTimeout(() => {
                    pendingThreeInitTimeout = null;
                    const section = document.getElementById('sec-article-detail');
                    if (section && !section.classList.contains('hidden') && activeArticle) init3DSimulation(activeArticle);
                }, 100);
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        function updateUI() {
            renderArticles(); renderCommunity(); if (typeof renderSocialSection === 'function') renderSocialSection(); if (typeof renderShop === 'function') renderShop(); renderRanks();
            if (typeof renderLeaderboard === 'function') renderLeaderboard();
            const stats = document.getElementById('user-stats-bar');
            const auth = document.getElementById('auth-buttons');
            const menu = document.getElementById('user-profile-menu');
            if (currentUser) {
                stats.classList.remove('hidden');
                menu.classList.remove('hidden');
                auth.classList.add('hidden');
                document.getElementById('stat-tokens').innerText = currentUser.tokens;

                let rankName = 'Novato';
                if (currentUser.tokens >= 300) rankName = 'Maestro';
                else if (currentUser.tokens >= 100) rankName = 'Senior';
                document.getElementById('stat-rank').innerText = rankName;
                document.getElementById('dropdown-username').innerText = currentUser.name;
                document.getElementById('dropdown-email').innerText = currentUser.email;
                document.getElementById('notif-menu').classList.remove('hidden'); renderNotifs();
                const ri = rankInfo(currentUser.rank);
                document.getElementById('stat-rank').innerText = ri.short;
                document.getElementById('dropdown-plan-badge').innerText = ri.title + ' · x' + ri.mult;
                document.getElementById('user-avatar').innerHTML = profileAvatarHTML(currentUser);
            } else {
                stats.classList.add('hidden');
                menu.classList.add('hidden'); document.getElementById('notif-menu').classList.add('hidden');
                auth.classList.remove('hidden');
            }
        }
