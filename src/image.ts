export function readLogoFile(file: File | undefined, onLoad: (logoUrl: string) => void, onError: (message: string) => void) {
  if (!file) return;
  if (!/^image\/((png|jpeg|svg\+xml))$/.test(file.type)) {
    onError("Use uma imagem PNG, JPG ou SVG.");
    return;
  }
  if (file.size > 500_000) {
    onError("A imagem deve ter no máximo 500 KB.");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => onLoad(typeof reader.result === "string" ? reader.result : "");
  reader.onerror = () => onError("Não foi possível ler a imagem.");
  reader.readAsDataURL(file);
}
