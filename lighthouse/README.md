# Francis and Basil, full screen

The three lighthouse rooms for the iPad inside the printed lighthouse. `b/` holds the built files the iPad runs. `src/` holds the code they are built from (esbuild src/house.js --bundle --format=esm --minify --target=safari15, with three 0.187).

Open `index.html` through a web address, then Share > Add to Home Screen.

**Always build with `--target=safari15`.** The iPad mini 4 stops at iPadOS 15, and without that flag the game sticks on "Lighting the stove".
