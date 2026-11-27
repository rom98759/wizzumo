import fs from 'node:fs';
import path from 'node:path';

const MARKER = '.seeded';

/**
 * Copies the example quizzes on first start only: the marker keeps a deleted example deleted.
 */
export function seedExamples(dataDir: string, examplesDir: string): void {
  const quizzesDir = path.join(dataDir, 'quizzes');
  const marker = path.join(dataDir, MARKER);
  fs.mkdirSync(quizzesDir, { recursive: true });
  if (fs.existsSync(marker)) return;
  const hasQuizzes = fs.readdirSync(quizzesDir).some((f) => f.endsWith('.json'));
  if (!hasQuizzes && fs.existsSync(examplesDir)) {
    for (const f of fs.readdirSync(examplesDir).filter((x) => x.endsWith('.json'))) {
      fs.copyFileSync(path.join(examplesDir, f), path.join(quizzesDir, f));
    }
  }
  fs.writeFileSync(marker, `${new Date().toISOString()}\n`);
}
