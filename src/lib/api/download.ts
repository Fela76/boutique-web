/**
 * Récupère un fichier (rapport PDF ou Excel) par le proxy `/api/…`. Renvoie `null` si le serveur
 * refuse ou si le réseau est coupé : l'appelant le dit à l'utilisateur.
 */
export async function fetchFile(href: string): Promise<Blob | null> {
  try {
    const response = await fetch(href, { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) return null;
    return await response.blob();
  } catch {
    return null;
  }
}

/** Enregistre un fichier sur l'appareil (téléchargement). */
export function saveFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
