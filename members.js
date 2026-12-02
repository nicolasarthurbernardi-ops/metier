/* metier — membros autorizados
   A lista guarda hashes SHA-256, não os e-mails, para não expor endereços no site.
   Para liberar um e-mail, gere o hash do endereço em minúsculas e sem espaços:

   PowerShell:
   [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash(
     [Text.Encoding]::UTF8.GetBytes("email@exemplo.com"))).Replace("-","").ToLower()

   Cole o hash entre as aspas da lista. Entradas com "@" também funcionam como
   e-mail puro, mas ficam visíveis no código-fonte. */

window.METIER_MEMBERS = [
  "71ad33be70cd92785f017ed342dd74f6b8bbaaca44976c9b4a74c48692ed7821",
];

window.MetierIsMember = async function (email) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return false;

  const members = Array.isArray(window.METIER_MEMBERS) ? window.METIER_MEMBERS : [];
  const entries = members.map((entry) => String(entry).trim().toLowerCase()).filter(Boolean);
  if (!entries.length) return false;
  if (entries.includes(normalized)) return true;

  if (!(window.crypto && window.crypto.subtle && window.TextEncoder)) return false;

  try {
    const bytes = new TextEncoder().encode(normalized);
    const digest = await window.crypto.subtle.digest("SHA-256", bytes);
    const hex = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");
    return entries.includes(hex);
  } catch (error) {
    return false;
  }
};
