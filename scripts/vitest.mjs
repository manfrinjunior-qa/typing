/**
 * Inicia o Vitest a partir do caminho real da pasta. No Windows, um terminal aberto em
 * "c:\" (minúsculo) faz o Vitest carregar dois módulos distintos e falhar com "reading 'config'".
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const raiz = fs.realpathSync.native(process.cwd()).replace(/^[a-z]:/, (d) => d.toUpperCase());
const vitest = path.join(raiz, "node_modules", "vitest", "vitest.mjs");
const r = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], { cwd: raiz, stdio: "inherit" });
process.exit(r.status ?? 1);
