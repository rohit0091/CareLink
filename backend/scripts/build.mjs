import { build } from "esbuild";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const handlersDir = join(process.cwd(), "src", "handlers");
const files = readdirSync(handlersDir).filter((f) => f.endsWith(".ts"));

for (const file of files) {
  const name = file.replace(/\.ts$/, "");
  await build({
    entryPoints: [join(handlersDir, file)],
    bundle: true,
    platform: "node",
    target: "node22",
    format: "esm",
    outfile: join(process.cwd(), "dist", name, "index.mjs"),
    banner: {
      js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);",
    },
  });
  console.log(`Built dist/${name}/index.mjs`);
}
