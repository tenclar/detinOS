import { runSeed } from '../src/scripts/seed';

runSeed()
  .catch((e) => {
    console.error('❌ Erro durante a execução do seed:', e);
    process.exit(1);
  });
