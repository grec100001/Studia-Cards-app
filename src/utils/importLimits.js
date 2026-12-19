const MiB = 1024 * 1024;
export const IMPORT_LIMITS = Object.freeze({
  backup: 16 * MiB,
  text: 1 * MiB,
  image: 2 * MiB,
  imagesTotal: 3 * MiB,
  imagesCount: 16,
});

export function assertFileSize(file, limit) {
  if (!file || !Number.isFinite(file.size) || file.size < 0 || file.size > limit) {
    throw new Error("Arquivo muito grande. Limite: " + (limit / MiB) + " MB.");
  }
}

export function assertImageFiles(files) {
  if (files.length > IMPORT_LIMITS.imagesCount) {
    throw new Error("Selecione no máximo " + IMPORT_LIMITS.imagesCount + " imagens por vez.");
  }
  let total = 0;
  for (const file of files) {
    assertFileSize(file, IMPORT_LIMITS.image);
    total += file.size;
  }
  if (total > IMPORT_LIMITS.imagesTotal) {
    throw new Error("O conjunto de imagens ultrapassa " + IMPORT_LIMITS.imagesTotal / MiB + " MB.");
  }
}

export function assertTextSize(text, limit) {
  if (typeof text !== "string" || text.length > limit || new TextEncoder().encode(text).length > limit) {
    throw new Error("O conteúdo ultrapassa o limite de " + limit / MiB + " MB.");
  }
}
