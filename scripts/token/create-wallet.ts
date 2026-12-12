/**
 * Create a LOCAL owner keypair. Run this only on the owner's own machine.
 * The keypair file is gitignored. Never upload/share it or its contents.
 * Usage: npm run token:wallet [-- path]   (default: keys/owner-keypair.json)
 * Import into Phantom/Solflare via the keypair file / private key shown
 * ONLY inside your own wallet app if you choose; this script prints the
 * public address only.
 */
import { Keypair } from "@solana/web3.js";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { dirname } from "path";

const path = process.argv[2] ?? "keys/owner-keypair.json";
if (existsSync(path)) {
  console.error(`Refusing to overwrite existing keypair: ${path}`);
  process.exit(1);
}
const keypair = Keypair.generate();
mkdirSync(dirname(path), { recursive: true });
writeFileSync(path, JSON.stringify(Array.from(keypair.secretKey)), {
  mode: 0o600,
});
console.log(`Owner wallet created locally: ${path} (gitignored, keep offline backup)`);
console.log(`Public address: ${keypair.publicKey.toBase58()}`);
console.log("Never share the keypair file or recovery phrase with anyone, including Muse.");
