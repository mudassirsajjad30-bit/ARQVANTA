(function () {
    "use strict";

    const sceneElement = document.getElementById("scene");
    const loading = document.getElementById("loading");
    const projectId = new URLSearchParams(window.location.search).get("project_id") || "";
    const projectDesignStorageKey = projectId
        ? `ms3DInteriorDesign:project:${encodeURIComponent(projectId)}`
        : null;
    let projectDesignPersistenceReady = false;

    if (!window.THREE) {
        loading.textContent = "Three.js could not load. Check your internet connection.";
        return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#c5d0d4");
    scene.fog = new THREE.Fog("#c5d0d4", 45, 100);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
    camera.position.set(24, 19, 27);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    sceneElement.appendChild(renderer.domElement);

    const controls = window.THREE.OrbitControls
        ? new THREE.OrbitControls(camera, renderer.domElement)
        : null;

    if (controls) {
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.target.set(0, 4, 0);
        controls.maxPolarAngle = Math.PI / 2.05;
        controls.minDistance = 10;
        controls.maxDistance = 65;
    }

    const ambient = new THREE.HemisphereLight(0xffffff, 0x77716a, 1.5);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(-15, 28, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);

    const room = new THREE.Group();
    scene.add(room);

    let wallColor = "#e9e2d6";
    const roomWidth = 20;
    const roomDepth = 18;
    const roomHeight = 10;

    function mat(color, roughness = 0.75, metalness = 0) {
        return new THREE.MeshStandardMaterial({
            color,
            roughness,
            metalness
        });
    }

    function block(parent, x, y, z, w, h, d, material, cast = true) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            material
        );
        mesh.position.set(x, y, z);
        mesh.castShadow = cast;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }

    function cylinder(parent, x, y, z, radius, height, material) {
        const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius, height, 32),
            material
        );
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        parent.add(mesh);
        return mesh;
    }

    function sphere(parent, x, y, z, radius, material) {
        const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(radius, 20, 16),
            material
        );
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        parent.add(mesh);
        return mesh;
    }

    function clearRoom() {
        while (room.children.length) {
            const obj = room.children.pop();

            if (obj.geometry) obj.geometry.dispose();

            if (obj.material) {
                if (Array.isArray(obj.material)) {
                    obj.material.forEach(m => m.dispose());
                } else {
                    obj.material.dispose();
                }
            }
        }
    }

    // Premium sofa with separate seat and back cushions
    function addLuxurySofa() {
        const fabric = mat("#c7b8a5", 0.95);
        const cushion = mat("#e2d8c9", 0.98);
        const dark = mat("#51453b");
        const gold = mat("#b99a66", 0.3, 0.7);

        // Main sofa base
        block(room, -1, 1.05, 3, 9, 0.8, 3.2, dark);

        // Seat cushions
        for (let x of [-3.8, -1, 1.8]) {
            block(room, x, 1.65, 3, 2.65, 0.65, 2.85, fabric);
            block(room, x, 2.55, 1.7, 2.65, 1.8, 0.65, cushion);
        }

        // Side arm rests
        block(room, -5.25, 1.9, 3, 0.8, 1.7, 3.2, fabric);
        block(room, 3.25, 1.9, 3, 0.8, 1.7, 3.2, fabric);

        // Chaise extension
        block(room, 4.8, 1.05, 5.6, 3.2, 0.8, 4.8, dark);
        block(room, 4.8, 1.65, 5.6, 3.1, 0.65, 4.7, fabric);
        block(room, 4.8, 2.55, 3.6, 3, 1.8, 0.65, cushion);

        // Sofa feet
        for (let x of [-4.8, 2.8, 4.0, 5.6]) {
            for (let z of [1.8, 4.2]) {
                block(room, x, 0.45, z, 0.16, 0.5, 0.16, gold);
            }
        }

        // Decorative cushions
        for (let i = 0; i < 4; i++) {
            const pillow = block(
                room,
                -4 + i * 2.1,
                2.65,
                2.4,
                1.15,
                1.1,
                0.55,
                i % 2 ? cushion : mat("#aa927b")
            );
            pillow.rotation.z = -0.12;
        }
    }

    // Designer marble and gold coffee table
    function addLuxuryTable() {
        const marble = mat("#e9e5df", 0.22);
        const gold = mat("#bd9b5e", 0.3, 0.75);

        block(room, -0.5, 1.65, -2, 6, 0.35, 3.2, marble);

        for (let x of [-3, 2]) {
            for (let z of [-3.1, -0.9]) {
                block(room, x, 0.85, z, 0.12, 1.5, 0.12, gold);
            }
        }

        // Table books and accessories
        block(room, -1.6, 1.91, -2, 1.4, 0.12, 0.9, mat("#b59a79"));
        sphere(room, 1.3, 2.15, -2, 0.3, gold);
        cylinder(room, 0, 2.05, -2.5, 0.24, 0.22, mat("#f2eee7"));
    }

    function addTable(x, z, width, depth) {
        const top = mat("#8b674b", 0.5);
        const legs = mat("#6a4c38", 0.55);
        const legOffsetX = Math.max(width / 2 - 0.15, 0.15);
        const legOffsetZ = Math.max(depth / 2 - 0.15, 0.15);

        block(room, x, 2.15, z, width, 0.25, depth, top);

        for (const offsetX of [-legOffsetX, legOffsetX]) {
            for (const offsetZ of [-legOffsetZ, legOffsetZ]) {
                block(room, x + offsetX, 1.05, z + offsetZ, 0.18, 2.1, 0.18, legs);
            }
        }
    }

    // Premium TV wall with marble and wooden panels
    function addTVFeatureWall() {
        const marble = mat("#dedbd5", 0.22);
        const wood = mat("#684d37", 0.45);
        const gold = mat("#c0a06b", 0.28, 0.7);
        const black = mat("#111519", 0.18, 0.2);

        // Main marble slab
        block(room, 0, 5, -8.55, 11, 7.5, 0.22, marble);

        // Vertical wooden panels on both sides
        for (let x of [-8.3, -7.65, -7, 7, 7.65, 8.3]) {
            block(room, x, 5, -8.3, 0.45, 7.4, 0.22, wood);
        }

        // Gold outline
        block(room, 0, 8.8, -8.25, 11.4, 0.12, 0.12, gold);
        block(room, 0, 1.2, -8.25, 11.4, 0.12, 0.12, gold);

        // Large television
        block(room, 0, 5.1, -8.05, 6.5, 3.6, 0.22, black);
        block(room, 0, 5.1, -7.91, 6.25, 3.35, 0.08, mat("#24313a", 0.2));

        // Floating TV console
        block(room, 0, 1.5, -7.8, 10, 0.65, 1.1, wood);
        block(room, 0, 1.88, -7.22, 9.8, 0.08, 0.1, gold);

        // Console divisions
        for (let x of [-3, -1, 1, 3]) {
            block(room, x, 1.5, -7.23, 0.06, 0.5, 0.08, gold);
        }
    }

    // Ceiling with recessed layered design
    function addLuxuryCeiling() {
        const white = mat("#f2efe9");
        const beige = mat("#c6b69e");
        const gold = mat("#c6a36b", 0.3, 0.7);
        const led = new THREE.MeshStandardMaterial({
            color: "#fff2d5",
            emissive: "#ffcc78",
            emissiveIntensity: 1.5
        });

        block(room, 0, 9.8, 0, 19.8, 0.3, 17.8, white);

        // Recessed center
        block(room, 0, 9.45, 0, 15, 0.25, 12, beige);

        // Border frame
        block(room, 0, 9.25, -6.5, 15, 0.18, 0.25, white);
        block(room, 0, 9.25, 6.5, 15, 0.18, 0.25, white);
        block(room, -7.5, 9.25, 0, 0.25, 0.18, 13, white);
        block(room, 7.5, 9.25, 0, 0.25, 0.18, 13, white);

        // LED strips
        block(room, 0, 9.1, -6.25, 14, 0.07, 0.08, led, false);
        block(room, 0, 9.1, 6.25, 14, 0.07, 0.08, led, false);
        block(room, -7.25, 9.1, 0, 0.08, 0.07, 12.5, led, false);
        block(room, 7.25, 9.1, 0, 0.08, 0.07, 12.5, led, false);

        // Recessed spotlights
        for (let x of [-6, -2, 2, 6]) {
            for (let z of [-5, 0, 5]) {
                cylinder(room, x, 9.0, z, 0.24, 0.08, led);
            }
        }

        // Central chandelier
        cylinder(room, 0, 8.75, -0.5, 0.12, 1.2, gold);
        cylinder(room, 0, 8.1, -0.5, 1.1, 0.12, gold);

        for (let i = 0; i < 8; i++) {
            const angle = i * Math.PI / 4;
            const x = Math.cos(angle) * 1.25;
            const z = -0.5 + Math.sin(angle) * 1.25;

            cylinder(room, x, 7.9, z, 0.11, 0.7, gold);
            sphere(room, x, 7.5, z, 0.3, led);
        }
    }

    function addPlant(x, z) {
        const pot = mat("#a58a6d");
        const leaves = mat("#315e3b");

        cylinder(room, x, 0.8, z, 0.65, 1.4, pot);
        cylinder(room, x, 2, z, 0.09, 1.8, mat("#47653c"));

        for (let i = 0; i < 7; i++) {
            const leaf = sphere(
                room,
                x + Math.sin(i * 1.25) * 0.7,
                2.7 + Math.cos(i) * 0.45,
                z + Math.cos(i * 1.25) * 0.7,
                0.5,
                leaves
            );
            leaf.scale.set(0.7, 1.5, 0.7);
        }
    }

    function addCurtains() {
        const fabric = mat("#b5a58e");
        const dark = mat("#806f5d");

        block(room, -4.1, 5.4, -8.0, 0.8, 5.2, 0.35, fabric);
        block(room, 4.1, 5.4, -8.0, 0.8, 5.2, 0.35, fabric);

        block(room, 0, 8.1, -7.9, 9.5, 0.15, 0.18, dark);
    }

    function addWallArt() {
        const frame = mat("#b99a68", 0.3, 0.6);
        const canvas = mat("#d4c5ae");

        for (let x of [-8.3, 8.3]) {
            block(room, x, 5, -7.9, 1.7, 2.5, 0.16, frame);
            block(room, x, 5, -7.78, 1.45, 2.2, 0.08, canvas);
        }
    }

    function addChair(x, z, color = "#a87952") {
        const fabric = mat(color);
        const legs = mat("#3d3730");

        block(room, x, 1.1, z, 2, 0.4, 2, fabric);
        block(room, x, 2.1, z - 0.8, 2, 2, 0.3, fabric);

        for (let dx of [-0.75, 0.75]) {
            for (let dz of [-0.7, 0.7]) {
                block(room, x + dx, 0.5, z + dz, 0.12, 1, 0.12, legs);
            }
        }
    }

    function addBed(color) {
        const frame = mat("#76543c");
        const bedding = mat(color);
        const pillow = mat("#f1ece4");

        block(room, 0, 0.8, -4, 10, 1.1, 8, frame);
        block(room, 0, 1.5, -4, 9.5, 0.5, 7.5, bedding);
        block(room, 0, 2.2, -7, 9.5, 1.2, 0.5, frame);
        block(room, -2.3, 1.9, -6.4, 3, 0.4, 1.4, pillow);
        block(room, 2.3, 1.9, -6.4, 3, 0.4, 1.4, pillow);
        block(room, 0, 0.6, 0.4, 10, 0.6, 0.8, frame);
        block(room, 0, 1.1, 0.4, 9.7, 0.5, 0.7, bedding);
    }

    function addCabinet(x, z, width = 8, color = "#795b42") {
        const wood = mat(color);
        const dark = mat("#302d2a");

        block(room, x, 3, z, width, 6, 1.3, wood);

        for (let i = 1; i < 4; i++) {
            block(
                room,
                x - width / 2 + i * width / 4,
                3,
                z + 0.7,
                0.08,
                5.7,
                0.06,
                dark
            );
        }
    }

    function addLights() {
        const glow = new THREE.MeshStandardMaterial({
            color: "#fff0c9",
            emissive: "#ffcf79",
            emissiveIntensity: 1.3
        });

        for (const x of [-6, 0, 6]) {
            block(room, x, roomHeight - 0.25, 0, 1.2, 0.12, 1.2, glow, false);
        }
    }

    function addCeiling() {
        block(room, 0, roomHeight, 0, roomWidth, 0.35, roomDepth, mat("#eeeae1"));
        const trim = mat("#c5b69d");

        block(room, 0, roomHeight - 0.45, -roomDepth / 2 + 0.4, roomWidth - 1, 0.18, 0.3, trim);
        block(room, 0, roomHeight - 0.45, roomDepth / 2 - 0.4, roomWidth - 1, 0.18, 0.3, trim);
    }

    function buildRoom() {
        clearRoom();

        const type = document.getElementById("roomType").value;
        const style = document.getElementById("designStyle").value;
        const floorType = document.getElementById("floorMaterial").value;
        const furnitureColor = document.getElementById("furnitureColor").value;
        const furnitureOn = document.getElementById("furniture").checked;
        const decorOn = document.getElementById("decor").checked;
        const ceilingOn = document.getElementById("ceiling").checked;
        const lightsOn = document.getElementById("lights").checked;

        const floors = {
            marble: "#e2ded6",
            wood: "#986e4a",
            dark: "#55565a",
            cream: "#d8cbb7"
        };

        const floorMat = mat(floors[floorType] || floors.marble, 0.28);
        const wallMat = mat(wallColor);
        const sideMat = mat(wallColor);
        const trim = mat("#b59b76");

        // Room floor and walls
        block(room, 0, -0.2, 0, roomWidth, 0.4, roomDepth, floorMat);
        block(room, 0, roomHeight / 2, -roomDepth / 2, roomWidth, roomHeight, 0.4, wallMat);
        block(room, -roomWidth / 2, roomHeight / 2, 0, 0.4, roomHeight, roomDepth, sideMat);
        block(room, roomWidth / 2, roomHeight / 2, 0, 0.4, roomHeight, roomDepth, sideMat);

        // Window
        block(room, 0, 5.4, -roomDepth / 2 + 0.38, 7, 4.8, 0.12, mat("#7894a2", 0.18, 0.35), false);
        block(room, 0, 5.4, -roomDepth / 2 + 0.5, 0.12, 4.8, 0.12, mat("#333a40"));
        block(room, 0, 5.4, -roomDepth / 2 + 0.5, 7, 0.12, 0.12, mat("#333a40"));

        if (ceilingOn) {
            if (type === "living") addLuxuryCeiling();
            else addCeiling();
        }

        if (style === "classic") {
            block(room, 0, 8.2, -roomDepth / 2 + 0.4, 12, 0.25, 0.3, trim);
            block(room, -5.8, 5, -roomDepth / 2 + 0.4, 0.25, 6, 0.3, trim);
            block(room, 5.8, 5, -roomDepth / 2 + 0.4, 0.25, 6, 0.3, trim);
        }

        if (style === "minimal") {
            block(room, 0, 5, -roomDepth / 2 + 0.5, 8, 0.12, 0.12, mat("#b4b4ac"));
        }

        if (furnitureOn) {
            if (type === "living") {
                addTVFeatureWall();
                addLuxurySofa();
                addLuxuryTable();

                // Luxury side chairs
                addChair(-7, 2, furnitureColor);
                addChair(7, 2, furnitureColor);
            }

            if (type === "bedroom") {
                addBed(furnitureColor);
                addCabinet(-7, -8.3, 5, "#604b3c");
                addCabinet(0, -8.3, 8, "#795b42");
                addTable(-6.8, 1, 2, 2);
                addTable(6.8, 1, 2, 2);
                block(room, 0, 4, -8.1, 6, 2, 0.2, mat("#30353a"));
            }

            if (type === "kitchen") {
                addCabinet(0, -8.2, 17, "#8a725a");
                block(room, 0, 4.5, -7.3, 15, 3, 0.25, mat("#d4c9b8"));
                block(room, 0, 2, 2, 12, 2.8, 3, mat("#8a725a"));
                block(room, 0, 3.5, 2, 12, 0.3, 3.2, mat("#d1d1cc"));

                for (let x of [-4, 0, 4]) {
                    block(room, x, 4, 2, 0.3, 0.1, 1.4, mat("#303438"));
                }

                block(room, 7.5, 2.5, -5, 2.5, 5, 2, mat("#a8a9a5"));
            }

            if (type === "dining") {
                addTable(0, -1, 9, 5);

                for (let x of [-4, 0, 4]) {
                    addChair(x, -5, furnitureColor);
                    addChair(x, 3, furnitureColor);
                }

                addCabinet(0, -8.3, 9, "#75583f");
            }

            if (type === "bathroom") {
                block(room, -6, 1.6, -5, 5, 3, 5, mat("#d6d7d3"));
                block(room, -6, 3.2, -5, 5, 0.25, 5, mat("#c4c9ca"));
                block(room, 5, 1.5, -6, 4, 2.8, 3, mat("#f1f0eb"));
                cylinder(room, 5, 3.5, -6, 0.7, 0.2, mat("#b9bec1"));
                block(room, 5, 0.8, 4, 3.5, 1.5, 3, mat("#f4f1e9"));
                cylinder(room, 5, 1.7, 4, 0.8, 0.3, mat("#e5e4df"));
                block(room, 0, 4.5, -8.1, 7, 5, 0.2, mat("#7897a5", 0.2, 0.3));
            }
        }

        if (decorOn) {
            addPlant(-8, 6);
            addPlant(8, 6);

            if (type === "living") {
                addCurtains();
                addWallArt();

                // Large designer rug
                block(room, -0.5, 0.12, 0, 12, 0.12, 9, mat("#c6b8a5", 0.95));
                block(room, -0.5, 0.2, 0, 11.5, 0.04, 8.5, mat("#e6dfd3", 0.95));
            } else if (type !== "bathroom") {
                block(room, -8, 2, -8.1, 3, 4, 0.25, mat("#77583e"));
                block(room, -8, 4.3, -8, 2.5, 0.1, 0.1, mat("#d9c7a9"));
            }
        }

        if (lightsOn) {
            addLights();
        }

        const titles = {
            living: ["Luxury Living Room", "Living Space"],
            bedroom: ["Master Bedroom", "Private Suite"],
            kitchen: ["Modern Kitchen", "Kitchen Space"],
            dining: ["Elegant Dining Room", "Dining Space"],
            bathroom: ["Luxury Bathroom", "Bathroom Suite"]
        };

        document.getElementById("roomTitle").textContent = titles[type][0];
        document.getElementById("roomLabel").textContent = titles[type][0].toUpperCase();
        document.getElementById("category").textContent = titles[type][1];
        document.getElementById("styleLabel").textContent =
            document.getElementById("designStyle").selectedOptions[0].text;

        if (controls) {
            controls.target.set(0, 4, 0);
            camera.position.set(24, 19, 27);
            controls.update();
        }

        persistProjectDesign();
    }

    function setLighting(mode) {
        if (mode === "night") {
            scene.background.set("#172234");
            scene.fog.color.set("#172234");
            ambient.intensity = 0.55;
            sun.intensity = 0.45;
            sun.color.set("#9fb9e5");
        } else if (mode === "warm") {
            scene.background.set("#d9a987");
            scene.fog.color.set("#d9a987");
            ambient.intensity = 0.85;
            sun.intensity = 1.2;
            sun.color.set("#ffbd7a");
        } else {
            scene.background.set("#c5d0d4");
            scene.fog.color.set("#c5d0d4");
            ambient.intensity = 1.5;
            sun.intensity = 2;
            sun.color.set("#ffffff");
        }
    }

    function restoreProjectDesign() {
        if (!projectDesignStorageKey) return;

        let storedDesign;
        try {
            const storedValue = localStorage.getItem(projectDesignStorageKey);
            if (!storedValue) return;
            storedDesign = JSON.parse(storedValue);
        } catch (error) {
            console.error("ARQVANTA: Unable to read the saved interior design.", error);
            return;
        }

        if (
            !storedDesign ||
            typeof storedDesign !== "object" ||
            storedDesign.projectId !== projectId
        ) {
            console.error("ARQVANTA: Saved interior design does not match this project.");
            return;
        }

        const restoreSelect = (elementId, settingName) => {
            const value = storedDesign[settingName];
            const select = document.getElementById(elementId);

            if (
                typeof value === "string" &&
                Array.from(select.options).some(option => option.value === value)
            ) {
                select.value = value;
            }
        };

        restoreSelect("roomType", "roomType");
        restoreSelect("designStyle", "designStyle");
        restoreSelect("floorMaterial", "floorMaterial");
        restoreSelect("furnitureColor", "furnitureColor");
        restoreSelect("lighting", "lighting");

        if (typeof storedDesign.wallColor === "string") {
            const swatch = Array.from(document.querySelectorAll(".swatch"))
                .find(button => button.dataset.color === storedDesign.wallColor);

            if (swatch) {
                document.querySelectorAll(".swatch").forEach(button => {
                    button.classList.toggle("active", button === swatch);
                });
                wallColor = storedDesign.wallColor;
            }
        }

        [
            ["furniture", "furniture"],
            ["ceiling", "ceiling"],
            ["decor", "decor"],
            ["lights", "lights"]
        ].forEach(([elementId, settingName]) => {
            if (typeof storedDesign[settingName] === "boolean") {
                document.getElementById(elementId).checked = storedDesign[settingName];
            }
        });

        setLighting(document.getElementById("lighting").value);
    }

    function persistProjectDesign() {
        if (!projectDesignStorageKey || !projectDesignPersistenceReady) return;

        const design = {
            projectId,
            roomType: document.getElementById("roomType").value,
            designStyle: document.getElementById("designStyle").value,
            wallColor,
            floorMaterial: document.getElementById("floorMaterial").value,
            furnitureColor: document.getElementById("furnitureColor").value,
            furniture: document.getElementById("furniture").checked,
            ceiling: document.getElementById("ceiling").checked,
            decor: document.getElementById("decor").checked,
            lights: document.getElementById("lights").checked,
            lighting: document.getElementById("lighting").value
        };

        try {
            localStorage.setItem(projectDesignStorageKey, JSON.stringify(design));
        } catch (error) {
            console.error("ARQVANTA: Unable to save this project's interior design.", error);
        }
    }

    function resize() {
        const w = sceneElement.clientWidth;
        const h = sceneElement.clientHeight;

        if (!w || !h) return;

        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }

    document.getElementById("applyBtn").addEventListener("click", buildRoom);

    document.getElementById("roomType").addEventListener("change", buildRoom);
    document.getElementById("designStyle").addEventListener("change", buildRoom);
    document.getElementById("floorMaterial").addEventListener("change", buildRoom);
    document.getElementById("furnitureColor").addEventListener("change", buildRoom);

    ["furniture", "ceiling", "decor", "lights"].forEach(id => {
        document.getElementById(id).addEventListener("change", buildRoom);
    });

    document.getElementById("lighting").addEventListener("change", function () {
        setLighting(this.value);
        persistProjectDesign();
    });

    document.querySelectorAll(".swatch").forEach(button => {
        button.addEventListener("click", function () {
            document.querySelectorAll(".swatch").forEach(el => el.classList.remove("active"));
            this.classList.add("active");
            wallColor = this.dataset.color;
            buildRoom();
        });
    });

    document.getElementById("resetBtn").addEventListener("click", function () {
        document.getElementById("roomType").value = "living";
        document.getElementById("designStyle").value = "modern";
        document.getElementById("floorMaterial").value = "marble";
        document.getElementById("furnitureColor").value = "#a87952";
        document.getElementById("lighting").value = "day";

        ["furniture", "ceiling", "decor", "lights"].forEach(id => {
            document.getElementById(id).checked = true;
        });

        wallColor = "#e9e2d6";

        document.querySelectorAll(".swatch").forEach((el, i) => {
            el.classList.toggle("active", i === 0);
        });

        setLighting("day");
        buildRoom();
    });

    document.getElementById("frontView").addEventListener("click", function () {
        camera.position.set(0, 9, 30);
        if (controls) controls.target.set(0, 4, 0);
    });

    document.getElementById("topView").addEventListener("click", function () {
        camera.position.set(0, 38, 0.1);
        if (controls) controls.target.set(0, 0, 0);
    });

    document.getElementById("resetView").addEventListener("click", function () {
        camera.position.set(24, 19, 27);
        if (controls) controls.target.set(0, 4, 0);
    });

    restoreProjectDesign();
    window.addEventListener("resize", resize);

    function animate() {
        requestAnimationFrame(animate);

        if (controls) controls.update();

        renderer.render(scene, camera);
    }

    resize();
    buildRoom();
    projectDesignPersistenceReady = true;
    animate();

    loading.style.display = "none";
})();
