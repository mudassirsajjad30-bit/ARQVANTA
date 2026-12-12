(function () {
    "use strict";

    const sceneElement = document.getElementById("scene");
    const loading = document.getElementById("loading");

    if (!window.THREE) {
        loading.textContent = "Three.js could not load. Check your internet connection and refresh.";
        return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xb7c7d4);
    scene.fog = new THREE.Fog(0xb7c7d4, 90, 190);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 500);
    camera.position.set(45, 32, 58);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    sceneElement.appendChild(renderer.domElement);

    const controls = window.THREE.OrbitControls
        ? new THREE.OrbitControls(camera, renderer.domElement)
        : null;

    if (controls) {
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.maxPolarAngle = Math.PI / 2.05;
        controls.minDistance = 15;
        controls.maxDistance = 120;
        controls.target.set(0, 5, 0);
    }

    const ambient = new THREE.HemisphereLight(0xffffff, 0x77716a, 1.5);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-35, 55, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -65;
    sun.shadow.camera.right = 65;
    sun.shadow.camera.top = 65;
    sun.shadow.camera.bottom = -65;
    scene.add(sun);

    const houseGroup = new THREE.Group();
    scene.add(houseGroup);

    let wallColor = "#e9e4d9";
    let accentColor = "#443b32";
    let currentPlotWidth = 35;
    let currentPlotLength = 70;

    function material(color, roughness = 0.75, metalness = 0) {
        return new THREE.MeshStandardMaterial({
            color,
            roughness,
            metalness
        });
    }

    function box(parent, x, y, z, w, h, d, mat, cast = true) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            mat
        );
        mesh.position.set(x, y, z);
        mesh.castShadow = cast;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }

    function cylinder(parent, x, y, z, radius, height, mat) {
        const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(radius * 0.85, radius, height, 12),
            mat
        );
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        parent.add(mesh);
        return mesh;
    }

    function createTree(parent, x, z, scale = 1) {
        const trunk = material("#75513a");
        const leaves = material("#456d48");
        cylinder(parent, x, 1.3 * scale, z, 0.22 * scale, 2.6 * scale, trunk);
        const crown = new THREE.Mesh(
            new THREE.SphereGeometry(1.25 * scale, 12, 10),
            leaves
        );
        crown.position.set(x, 3 * scale, z);
        crown.castShadow = true;
        parent.add(crown);
    }

    function createWindow(parent, x, y, z, width, height, front = true) {
        const glass = material("#718f9c", 0.18, 0.45);
        const frame = material("#292f35", 0.45, 0.35);
        const depth = 0.18;
        box(parent, x, y, z, width + 0.22, height + 0.22, depth, frame);
        box(parent, x, y, z + (front ? 0.105 : 0), width, height, 0.035, glass, false);
        box(parent, x, y, z + 0.13, 0.055, height, 0.06, frame);
        box(parent, x, y, z + 0.13, width, 0.055, 0.06, frame);
    }

    function clearHouse() {
        while (houseGroup.children.length) {
            const child = houseGroup.children.pop();
            child.geometry?.dispose();
            if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
            else child.material?.dispose();
        }
    }

    function buildHouse() {
        clearHouse();

        const floors = Number(document.getElementById("floors").value);
        const width = Math.max(20, Math.min(100, Number(document.getElementById("plotWidth").value) || 35));
        const length = Math.max(25, Math.min(150, Number(document.getElementById("plotLength").value) || 70));
        const style = document.getElementById("style").value;

        currentPlotWidth = width;
        currentPlotLength = length;

        const houseW = width * 0.68;
        const houseD = length * 0.48;
        const floorH = 10;
        const totalH = floors * floorH;

        const wall = material(wallColor, 0.82);
        const accent = material(accentColor, 0.62);
        const concrete = material("#a9a9a1");
        const dark = material("#252b31", 0.4, 0.25);
        const glass = material("#708e9d", 0.16, 0.5);
        const wood = material("#76543c", 0.65);
        const grass = material("#54794b");

        // Ground and plot
        box(houseGroup, 0, -0.35, 0, width + 18, 0.5, length + 18, material("#a5a49b"));
        box(houseGroup, 0, -0.05, 0, width, 0.15, length, grass);

        // Driveway and entrance path
        box(houseGroup, 0, 0.05, length * 0.34, houseW * 0.8, 0.12, length * 0.23, concrete);
        box(houseGroup, 0, 0.08, length * 0.10, 4, 0.12, 13, concrete);

        // House main volumes
        box(houseGroup, 0, floorH / 2, -length * 0.04, houseW, floorH, houseD, wall);
        for (let level = 1; level < floors; level++) {
            const y = level * floorH + floorH / 2;
            box(houseGroup, 0, y, -length * 0.04, houseW * 0.94, floorH, houseD * 0.95, wall);
        }

        // Roof slab and parapet
        box(houseGroup, 0, totalH + 0.25, -length * 0.04, houseW + 0.8, 0.5, houseD + 0.8, accent);
        box(houseGroup, 0, totalH + 1, -length * 0.04 - houseD / 2, houseW, 1, 0.35, wall);
        box(houseGroup, -houseW / 2, totalH + 1, -length * 0.04, 0.35, 1, houseD, wall);
        box(houseGroup, houseW / 2, totalH + 1, -length * 0.04, 0.35, 1, houseD, wall);

        // Front facade accents
        box(houseGroup, -houseW * 0.30, floorH * 0.55, houseD * 0.47, houseW * 0.23, floorH * 0.88, 0.55, accent);
        box(houseGroup, houseW * 0.28, floorH * 0.52, houseD * 0.47, houseW * 0.22, floorH * 0.84, 0.4, wood);

        // Windows and doors
        for (let level = 0; level < floors; level++) {
            const y = level * floorH + 5.2;
            createWindow(houseGroup, -houseW * 0.29, y, houseD * 0.5 + 0.12, houseW * 0.20, 5.3);
            createWindow(houseGroup, houseW * 0.28, y, houseD * 0.5 + 0.12, houseW * 0.19, 5.3);
            createWindow(houseGroup, 0, y, houseD * 0.5 + 0.12, houseW * 0.13, 5.3);
        }

        // Main entrance door
        box(houseGroup, 0, 2.7, houseD * 0.5 + 0.18, 3.2, 5.4, 0.3, wood);
        box(houseGroup, 1.05, 2.7, houseD * 0.5 + 0.36, 0.12, 0.12, 0.08, material("#d6b66f", 0.3, 0.7));

        // Balcony and glass railing
        if (document.getElementById("balcony").checked && floors >= 2) {
            const balconyZ = houseD * 0.5 + 2;
            box(houseGroup, 0, floorH + 0.2, balconyZ, houseW * 0.72, 0.4, 4.2, concrete);
            const railing = material("#b8c7c9", 0.2, 0.45);
            box(houseGroup, 0, floorH + 1.15, balconyZ + 1.9, houseW * 0.70, 1.6, 0.10, railing, false);
            for (let x = -houseW * 0.35; x <= houseW * 0.35; x += 3) {
                box(houseGroup, x, floorH + 1.15, balconyZ + 1.9, 0.08, 1.7, 0.12, dark);
            }
        }

        // Modern vertical feature fins
        if (style !== "classic") {
            for (let i = 0; i < 4; i++) {
                box(houseGroup, houseW * 0.39, 4 + i * 0.1, houseD * 0.48 + 0.25, 0.25, totalH * 0.88, 0.35, accent);
            }
        }

        // Boundary walls
        if (document.getElementById("boundary").checked) {
            const bw = 1.4;
            const boundaryMat = material("#c3beb2");
            box(houseGroup, -width / 2 + bw / 2, 1.5, 0, bw, 3, length, boundaryMat);
            box(houseGroup, width / 2 - bw / 2, 1.5, 0, bw, 3, length, boundaryMat);
            box(houseGroup, 0, 1.5, -length / 2 + bw / 2, width, 3, bw, boundaryMat);
            box(houseGroup, -width * 0.31, 1.5, length / 2 - bw / 2, width * 0.38, 3, bw, boundaryMat);
            box(houseGroup, width * 0.31, 1.5, length / 2 - bw / 2, width * 0.38, 3, bw, boundaryMat);

            // Main entrance gate
            box(houseGroup, 0, 1.7, length / 2 - 0.4, width * 0.22, 3.2, 0.35, dark);
            for (let i = -5; i <= 5; i++) {
                box(houseGroup, i * 0.5, 1.7, length / 2 - 0.18, 0.08, 3.1, 0.12, material("#858b91", 0.3, 0.7));
            }
        }

        // Garden landscaping
        if (document.getElementById("garden").checked) {
            createTree(houseGroup, -width * 0.39, length * 0.28, 1.2);
            createTree(houseGroup, width * 0.39, length * 0.28, 1.1);
            createTree(houseGroup, -width * 0.39, -length * 0.25, 0.9);
            for (let i = -3; i <= 3; i++) {
                const shrub = new THREE.Mesh(
                    new THREE.SphereGeometry(0.8, 10, 8),
                    material("#557d4c")
                );
                shrub.position.set(i * 2, 0.7, length * 0.36);
                shrub.castShadow = true;
                houseGroup.add(shrub);
            }
        }

        // Simplified decorative car
        if (document.getElementById("car").checked) {
            const carMat = material("#263b53", 0.3, 0.5);
            const carX = width * 0.24;
            const carZ = length * 0.33;
            box(houseGroup, carX, 1.1, carZ, 6.5, 1.5, 11, carMat);
            box(houseGroup, carX, 2.1, carZ - 0.4, 5.2, 1.1, 5.5, glass);
            const tyre = material("#17191c");
            for (const dx of [-2.8, 2.8]) {
                for (const dz of [-3.4, 3.4]) {
                    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.45, 16), tyre);
                    wheel.rotation.z = Math.PI / 2;
                    wheel.position.set(carX + dx, 0.85, carZ + dz);
                    houseGroup.add(wheel);
                }
            }
        }

        // Exterior lights
        if (document.getElementById("lights").checked) {
            const lightMat = new THREE.MeshStandardMaterial({
                color: "#ffdf9c",
                emissive: "#ffbd56",
                emissiveIntensity: 1.4
            });
            for (const x of [-houseW * 0.4, houseW * 0.4]) {
                box(houseGroup, x, 3.8, houseD * 0.5 + 0.3, 0.5, 0.8, 0.25, lightMat);
            }
        }

        // Set camera target according to house size
        if (controls) {
            controls.target.set(0, totalH * 0.42, 0);
            camera.position.set(width * 1.3, totalH + 18, length * 0.95);
            controls.update();
        }

        document.getElementById("plotLabel").textContent =
            document.getElementById("plotSize").selectedOptions[0].text.toUpperCase() + " RESIDENCE";
        document.getElementById("floorLabel").textContent = floors + " FLOORS";
        document.getElementById("areaLabel").textContent = (width * length).toLocaleString() + " sq ft";
        document.getElementById("floorInfo").textContent = String(floors).padStart(2, "0") + " Levels";
        document.getElementById("styleLabel").textContent =
            document.getElementById("style").selectedOptions[0].text;
    }

    function setEnvironment(mode) {
        if (mode === "night") {
            scene.background.set("#111a2a");
            scene.fog.color.set("#111a2a");
            ambient.intensity = 0.45;
            sun.intensity = 0.25;
            sun.color.set("#9eb9e5");
        } else if (mode === "sunset") {
            scene.background.set("#d99b78");
            scene.fog.color.set("#d99b78");
            ambient.intensity = 0.8;
            sun.intensity = 1.4;
            sun.color.set("#ffb36b");
        } else {
            scene.background.set("#b7c7d4");
            scene.fog.color.set("#b7c7d4");
            ambient.intensity = 1.5;
            sun.intensity = 2.2;
            sun.color.set("#ffffff");
        }
    }

    function resize() {
        const width = sceneElement.clientWidth;
        const height = sceneElement.clientHeight;
        if (!width || !height) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
    }

    document.getElementById("plotSize").addEventListener("change", function () {
        const sizes = {
            "5": [35, 70],
            "10": [50, 90],
            "1": [90, 120]
        };
        const dimensions = sizes[this.value];
        document.getElementById("plotWidth").value = dimensions[0];
        document.getElementById("plotLength").value = dimensions[1];
        buildHouse();
    });

    document.getElementById("updateBtn").addEventListener("click", buildHouse);

    document.getElementById("resetBtn").addEventListener("click", function () {
        document.getElementById("plotSize").value = "10";
        document.getElementById("plotWidth").value = 50;
        document.getElementById("plotLength").value = 90;
        document.getElementById("floors").value = "2";
        document.getElementById("style").value = "modern";
        ["balcony", "boundary", "garden", "car"].forEach(id => {
            document.getElementById(id).checked = true;
        });
        document.getElementById("lights").checked = false;
        document.getElementById("environment").value = "day";
        wallColor = "#e9e4d9";
        accentColor = "#443b32";
        document.querySelectorAll(".swatch").forEach((el, i) => el.classList.toggle("active", i === 0));
        document.querySelectorAll(".accent-swatch").forEach((el, i) => el.classList.toggle("active", i === 0));
        setEnvironment("day");
        buildHouse();
    });

    document.querySelectorAll(".swatch").forEach(button => {
        button.addEventListener("click", function () {
            document.querySelectorAll(".swatch").forEach(el => el.classList.remove("active"));
            this.classList.add("active");
            wallColor = this.dataset.color;
            buildHouse();
        });
    });

    document.querySelectorAll(".accent-swatch").forEach(button => {
        button.addEventListener("click", function () {
            document.querySelectorAll(".accent-swatch").forEach(el => el.classList.remove("active"));
            this.classList.add("active");
            accentColor = this.dataset.color;
            buildHouse();
        });
    });

    document.getElementById("environment").addEventListener("change", function () {
        setEnvironment(this.value);
    });

    document.getElementById("frontView").addEventListener("click", function () {
        camera.position.set(0, 16, currentPlotLength * 1.35);
        if (controls) controls.target.set(0, 7, 0);
    });

    document.getElementById("sideView").addEventListener("click", function () {
        camera.position.set(currentPlotWidth * 1.6, 17, 0);
        if (controls) controls.target.set(0, 7, 0);
    });

    document.getElementById("topView").addEventListener("click", function () {
        camera.position.set(0, 75, 0.1);
        if (controls) controls.target.set(0, 0, 0);
    });

    document.getElementById("resetCamera").addEventListener("click", function () {
        camera.position.set(currentPlotWidth * 1.3, 32, currentPlotLength * 0.95);
        if (controls) controls.target.set(0, 7, 0);
    });

    window.addEventListener("resize", resize);

    function animate() {
        requestAnimationFrame(animate);
        if (controls) controls.update();
        renderer.render(scene, camera);
    }

    resize();
    buildHouse();
    animate();
    loading.style.display = "none";
})();

