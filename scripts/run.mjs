import { run } from './tooling.mjs';
const [command, ...args] = process.argv.slice(2);
if (!command) throw new Error('A command is required');
run(command, args);
