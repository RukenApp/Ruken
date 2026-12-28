// How a web build made with Unreal 5 is told from its files. No imports, so the browser and the games Worker can bundle it.

/** Unreal puts the engine in `<Project>/Binaries/Wasm/`. */
export const UNREAL_FOLDER = "/Binaries/Wasm/";
const ENGINE = new RegExp(`^[^/]+${UNREAL_FOLDER}[^/]+\\.wasm$`);

/** Whether this file is Unreal's engine. The engine runs on threads, which a browser gives only to a page set apart from every other site. */
export const isUnrealEngine = (path: string) => ENGINE.test(path);
